// hear <audio>... : prints {"file":..., "words":[[text, start, end], ...]} per file, using the Mac's own speech recognition.
import AVFoundation
import Foundation
import Speech

@main struct Hear {
  static func main() async throws {
    guard let locale = await SpeechTranscriber.supportedLocale(equivalentTo: Locale(identifier: "en-US")) else { fatalError("no en-US speech recognition on this Mac") }
    guard await SpeechTranscriber.installedLocales.contains(where: { $0.identifier(.bcp47) == locale.identifier(.bcp47) }) else { FileHandle.standardError.write(Data("en-US speech model not installed\n".utf8)); exit(2) }
    for path in CommandLine.arguments.dropFirst() {
      let t = SpeechTranscriber(locale: locale, transcriptionOptions: [], reportingOptions: [], attributeOptions: [.audioTimeRange])
      let analyzer = SpeechAnalyzer(modules: [t])
      let file = try AVAudioFile(forReading: URL(fileURLWithPath: path))
      async let words: [[Any]] = {
        var out: [[Any]] = []
        for try await r in t.results {
          for run in r.text.runs {
            let s = String(r.text[run.range].characters).trimmingCharacters(in: .whitespaces)
            if let range = run.audioTimeRange, !s.isEmpty { out.append([s, range.start.seconds, range.end.seconds]) }
          }
        }
        return out
      }()
      if let last = try await analyzer.analyzeSequence(from: file) { try await analyzer.finalizeAndFinish(through: last) } else { await analyzer.cancelAndFinishNow() }
      let data = try JSONSerialization.data(withJSONObject: ["file": path, "words": try await words])
      print(String(data: data, encoding: .utf8)!)
    }
  }
}
