"""Records a film's lines with Caramel-2, a text-to-speech model that runs offline on a Mac.

  <caramel>/.venv/bin/python voice.py <piece folder> [line numbers...]

Reads film.json, writes film/voice/<id>.wav and film/voice/lines.json, which holds
when every word is said. Only lines that are new or changed are recorded; name a
line's number to record it again. --check only listens again to what is recorded.
Each line is recorded at least eight times and the Mac's own speech recognition
writes down what it hears. The take kept has the right words and pace, a voice that
moves, the film's own pitch, and no stray pause or dragged word. Nothing leaves
the machine.

Set CARAMEL to Caramel-2's folder if it isn't ~/caramel-2.
Needs ffmpeg, and Xcode's command line tools for hear.swift.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

CARAMEL = Path(os.environ.get("CARAMEL", "~/caramel-2")).expanduser()
if not (CARAMEL / "caramel.py").exists():
    sys.exit(f"Caramel-2 isn't in {CARAMEL}. Set CARAMEL to its folder, or install it: https://github.com/naklecha/caramel-2")
sys.path.insert(0, str(CARAMEL))
import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
from caramel import SAMPLE_RATE, STYLES, CaramelEngine, _master_audio  # noqa: E402

HERE = Path(__file__).parent
SEEDS = (697, 11, 23, 42, 77)
# How the recogniser writes what was said, turned back into words.
SAID = {"100%": "a hundred percent", "1st": "first", "toward": "towards"}
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()


def spoken(w):
    m = re.fullmatch(r"(\d\d?)(%?)", w)
    if w in SAID or not m:
        return SAID.get(w)
    n = int(m[1])
    return (ONES[n] if n < 20 else TENS[n // 10 - 2] + (" " + ONES[n % 10] if n % 10 else "")) + (" percent" if m[2] else "")


def plain(text):
    text = " ".join(spoken(w.strip(".,?!:")) or w for w in re.sub(r"<p:\d+>", " ", text).split())
    return re.findall(r"[a-z0-9']+", text.lower().replace("’", "'"))


def wrong(want, got):
    """Words added, dropped or changed."""
    row = list(range(len(got) + 1))
    for i, w in enumerate(want, 1):
        last, row[0] = row[0], i
        for j, g in enumerate(got, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (w != g))
    return row[-1]


def melody(wav):
    """The voice's middle pitch in Hz, and how far it moves around it in semitones."""
    x, sr = sf.read(str(wav))
    x = x if x.ndim == 1 else x.mean(1)
    n, loud, f = int(0.04 * sr), np.sqrt((x**2).mean()), []
    low, high = int(sr / 350), int(sr / 65)
    for i in range(0, len(x) - n, int(0.01 * sr)):
        w = x[i : i + n] - x[i : i + n].mean()
        if np.sqrt((w**2).mean()) < loud * 0.4:
            continue
        a = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * n)) ** 2)[:n]
        k = low + a[low:high].argmax()
        if a[k] > 0.5 * a[0]:
            f.append(sr / k)
    if not f:
        return 0, 0
    mid = float(np.median(f))
    s = 12 * np.log2(np.array(f) / mid)
    return mid, float(s[abs(s) < 10].std())


def listen(hear, takes):
    """What each take says, as it is and with silence round it: a stray sound at
    either end of a clip is only written down when it isn't cut off by the edge."""
    padded = {}
    for wav in takes:
        pad = wav.with_name(f"pad-{wav.name}")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-af", "adelay=700:all=1,apad=pad_dur=0.9", pad], check=True)
        padded[str(wav)] = str(pad)
    out = subprocess.run([hear, *takes, *padded.values()], check=True, capture_output=True, text=True).stdout
    said = {r["file"]: r["words"] for r in map(json.loads, out.splitlines())}
    return {k: (said.get(k) or [], said.get(p) or []) for k, p in padded.items()}


def main():
    piece = Path(sys.argv[1])
    film = json.loads((piece / "film.json").read_text())
    out = piece / "film" / "voice"
    out.mkdir(parents=True, exist_ok=True)
    book = out / "lines.json"
    lines = json.loads(book.read_text()) if book.exists() else {}
    hear = Path(tempfile.gettempdir()) / "fractal-explain-hear"
    if not hear.exists() or hear.stat().st_mtime < (HERE / "hear.swift").stat().st_mtime:
        subprocess.run(["swiftc", "-parse-as-library", "-swift-version", "5", "-suppress-warnings", HERE / "hear.swift", "-o", hear], check=True)
    def key(line):
        return hashlib.sha1("|".join([line.get("voice", film.get("voice", "caramel-2-female")), line.get("tone", film.get("tone", "normal")), line["say"]]).encode()).hexdigest()[:10]

    ids = [key(line) for line in film["lines"]]
    if "--check" in sys.argv:
        with tempfile.TemporaryDirectory() as tmp:
            takes = [Path(tmp) / f"{k}.wav" for k in ids]
            for t in takes:
                t.write_bytes((out / t.name).read_bytes())
            heard = listen(hear, takes)
            for n, (line, t) in enumerate(zip(film["lines"], takes), 1):
                bad = [" ".join(w[0] for w in ws) for ws in heard[str(t)] if wrong(plain(line["say"]), plain(" ".join(w[0] for w in ws)))]
                print(f"{n:>2} " + (f"WRONG: {bad[0]}" if bad else "ok"))
        return
    wanted = [int(n) for n in sys.argv[2:]] or [i for i, k in enumerate(ids, 1) if k not in lines]
    if not wanted:
        return print("every line is recorded")
    pace, pitch = film.get("pace", 180), film.get("pitch")
    # A tone is one of Caramel's names, or a description of one's own.
    for t in {line.get("tone", film.get("tone", "normal")) for line in film["lines"]}:
        STYLES.setdefault(t, t)
    engine = CaramelEngine()
    trim = "silenceremove=start_periods=1:start_threshold=-50dB"
    for n in wanted:
        line, name = film["lines"][n - 1], ids[n - 1]
        text, target = line["say"], line.get("pace", pace)
        want = plain(text)
        with tempfile.TemporaryDirectory() as tmp:
            best = None
            for tried, seed in enumerate(SEEDS, 1):
                takes = []
                for t, (patches, _) in enumerate(engine._patches_batch(text, line.get("voice", film.get("voice", "caramel-2-female")), seed, 16, line.get("tone", film.get("tone", "normal")), "cosine125_180", 4)):
                    raw, wav = Path(tmp) / "raw.wav", Path(tmp) / f"{seed}-{t}.wav"
                    sf.write(str(raw), _master_audio(engine.vocoder.decode(patches), SAMPLE_RATE), SAMPLE_RATE)
                    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", raw, "-af", f"{trim},areverse,{trim},areverse", wav], check=True)
                    takes.append(wav)
                heard = listen(hear, takes)
                for wav in takes:
                    words, alone = heard[str(wav)]
                    secs = sf.info(str(wav)).duration
                    bad = max(wrong(want, plain(" ".join(w[0] for w in ws))) for ws in (words, alone))
                    # A pause is only stray in the middle of a phrase.
                    stray = max([b[1] - a[2] for a, b in zip(words, words[1:]) if a[0][-1] not in ".,?!:"] or [0])
                    wpm = len(want) / secs * 60
                    # Flat, dragged, or not the same speaker as the line before.
                    mid, moves = melody(wav)
                    drag = max([b - a for _, a, b in words] or [0])
                    off = abs(12 * np.log2(mid / pitch)) if pitch and mid else 0
                    score = bad * 10 + abs(wpm - target) / 15 + max(0, stray - 0.35) * 8 + max(0, 3 - moves) * 1.2 + max(0, drag - 0.8) * 4 + max(0, off - 0.5) * 1.5
                    if best is None or score < best[0]:
                        best = (score, wav, words, secs, bad, wpm, mid, moves)
                if tried > 1 and best[0] < 1.5:
                    break
            _, wav, words, secs, bad, wpm, mid, moves = best
            (out / f"{name}.wav").write_bytes(wav.read_bytes())
            lines[name] = {"say": text, "secs": round(secs, 3), "words": [[w, round(a, 3), round(b, 3)] for w, a, b in words]}
            book.write_text(json.dumps(lines, indent=1))
            print(f"{n:>2} {wav.stem:>6} {secs:5.1f}s {wpm:4.0f} wpm {mid:4.0f} Hz ±{moves:.1f}" + (f"  {bad} WRONG: {' '.join(w[0] for w in words)}" if bad else "  ok"), flush=True)


main()
