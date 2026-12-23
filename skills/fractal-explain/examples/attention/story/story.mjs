// The attention film, line by line: what's said, what's on screen, how long it
// rests after. `draw` is the sketch (see build.mjs). Numbers come from ../model.mjs.
export const GOAL = "After this, you can explain to someone else why “bank” means a different thing in two sentences.";
export const SCENES = [
  { title: "One word, two pictures", idea: "You need the other words.", lines: [
    { say: "Here’s a word. Bank.", see: "Only the word, in the middle of an empty screen.", rest: 1, draw: { big: true } },
    { say: "What did you picture? Maybe the side of a river. Maybe the place that keeps your money.", see: "Nothing moves. The word waits.", rest: 1, draw: { big: true } },
    { say: "All you had was one word. From that alone, you can’t know which bank it is.", see: "Still only the word.", rest: 0.5, draw: { big: true } },
    { say: "Now here’s the rest of the sentence.", see: "The other words fade in around it. Time to read them.", rest: 1.8, draw: { row: "river" } },
    { say: "And now you know. You didn’t even have to try.", see: "Holds.", rest: 0.6, draw: { row: "river" } },
    { say: "The word itself didn’t change. What settled it was another word in the sentence.", see: "“river” lights up on “another word”.", rest: 0.6, draw: { row: "river", lit: ["river"] } },
    { say: "A language model has to do the same thing. The part that does it is called attention.", see: "The sentence slides down to the bottom of the screen, where it stays for the rest of the film.", rest: 2.4, draw: { row: "river", low: true } },
  ] },
  { title: "A word is a place", idea: "“bank” starts in between, and has to move.", lines: [
    { say: "A model can’t picture a river. It only has numbers. So let’s use its numbers as a place on a map.", see: "An empty map draws itself above the sentence.", rest: 0.5, draw: { row: "river", map: {} } },
    { say: "Going right means more to do with water. Going up means more to do with money.", see: "Each side gets its name as it’s spoken.", rest: 0.6, draw: { row: "river", map: { axes: true } } },
    { say: "River goes far to the right. Cash goes near the top.", see: "“river” lifts out of the sentence and lands on the map. “cash” drops in from above.", rest: 0.6, draw: { row: "river", map: { axes: true, dots: ["river", "cash"] } } },
    { say: "So where would you put bank?", see: "“bank” lifts out and hovers. Time to think.", rest: 2, draw: { row: "river", map: { axes: true, dots: ["river", "cash"], ask: true } } },
    { say: "Somewhere in between, because it could be either. On its own, that’s the best the model can do.", see: "“bank” lands in between.", rest: 0.8, draw: { row: "river", map: { axes: true, dots: ["river", "cash", "bank"] } } },
    { say: "So the job is to move this dot. In our sentence, bank should slide towards water.", see: "A dashed arrow shows where it ought to go. “cash” fades: it isn’t in this sentence.", rest: 1, draw: { row: "river", map: { axes: true, dots: ["river", "bank"], hope: true } } },
  ] },
  { title: "Listening to everyone doesn’t work", idea: "It has to choose.", lines: [
    { say: "To move, bank needs help from the other words. The simplest way is to listen to all of them equally.", see: "Six lines of the same thickness run from the words to “bank”.", rest: 0.5, draw: { row: "river", arcs: "even", map: { axes: true, dots: ["river", "bank"] } } },
    { say: "But most of them have nothing to say about banks. They drown out river, and bank only moves a little.", see: "The dot creeps a short way and stops, well short of the dashed arrow.", rest: 1, draw: { row: "river", arcs: "even", map: { axes: true, dots: ["river", "bank"], hope: true, move: "even" } } },
    { say: "That isn’t how you read it. You picked out river, and skipped the rest.", see: "The dot goes back. Every line fades except the one from “river”.", rest: 0.6, draw: { row: "river", arcs: "one", lit: ["river"], map: { axes: true, dots: ["river", "bank"] } } },
    { say: "So bank needs a way to choose who to listen to.", see: "The map fades out. Only the sentence is left.", rest: 1.2, draw: { row: "river", low: true } },
  ] },
  { title: "A question and a label", idea: "Matching is how it chooses.", lines: [
    { say: "So let’s give bank a question. Which of you names a thing?", see: "The question appears above “bank”.", rest: 1, draw: { row: "river", question: "Which of you names a thing?" } },
    { say: "And let’s give the other words a label that says what they are.", see: "Labels appear one at a time, left to right.", rest: 1.2, draw: { row: "river", question: "Which of you names a thing?", labels: true } },
    { say: "Now bank checks its question against each label. Rose? That’s an action, so no. The words the and above? Just helpers, so no. But river? River is a thing. Yes!", see: "Each label dims on its “no”. “river” lights up on “yes”.", rest: 1.2, draw: { row: "river", question: "Which of you names a thing?", labels: true, verdict: true, lit: ["river"] } },
    { say: "That’s the heart of it. The question has a name: it’s called the query. And each label is called a key.", see: "“query” is written by the question on that word. “key” is written by the labels on that word.", rest: 1.5, draw: { row: "river", question: "Which of you names a thing?", labels: true, verdict: true, lit: ["river"], names: true } },
    { say: "Nobody writes these by hand. The model learns them from a huge amount of text, and they’re rarely this easy to put into words.", see: "Holds.", rest: 0.8, draw: { row: "river", question: "Which of you names a thing?", labels: true, verdict: true, lit: ["river"], names: true } },
  ] },
  { title: "Turning a match into a number", idea: "Arrows that agree get the attention.", lines: [
    { say: "But a model can’t read a label. So the question becomes an arrow.", see: "The question folds into an arrow.", rest: 0.6, draw: { row: "river", keys: [] } },
    { say: "And so does each label. Here is the one for river.", see: "The label “a thing” folds into a second arrow, from the same point.", rest: 0.6, draw: { row: "river", keys: ["river"], lit: ["river"] } },
    { say: "They point almost the same way. That’s a match.", see: "The two arrows light up together.", rest: 1, draw: { row: "river", keys: ["river"], lit: ["river"], angle: true } },
    { say: "Here’s rose. It points off to the side. And here’s the word the. It points further away still. No match.", see: "Each arrow comes in as it’s named, then dims.", rest: 1, draw: { row: "river", keys: ["river", "rose", "The"], lit: ["river"] } },
    { say: "The better the match, the more attention that word gets.", see: "The arrows drop down onto their words and become bars.", rest: 0.4, draw: { row: "river", shares: true, bare: true } },
    { say: "River gets eighty-four percent. Bank keeps thirteen for itself. The other four split what’s left.", see: "Each number appears as it’s spoken.", rest: 1.4, draw: { row: "river", shares: true } },
  ] },
  { title: "Bank moves", idea: "Attention changes what the word means.", lines: [
    { say: "Now back to the map. Bank is in between, where we left it.", see: "The map returns, exactly as it was. The shares stay under the words.", rest: 0.6, draw: { row: "river", numbers: true, map: { axes: true, dots: ["river", "bank"] } } },
    { say: "Each word passes on some of what it means, in those shares. What it passes on is called its value.", see: "A coloured line runs from “river” to “bank”, as thick as its share. The other lines are hair-thin.", rest: 0.8, draw: { row: "river", numbers: true, arcs: "real", lit: ["river"], map: { axes: true, dots: ["river", "bank"] } } },
    { say: "River means water, and it has nearly all the attention. So bank slides towards water.", see: "The dot slides a long way right, on “slides”. A trail shows where it came from.", rest: 1.2, draw: { row: "river", numbers: true, arcs: "real", lit: ["river"], map: { axes: true, dots: ["river", "bank"], move: "real" } } },
    { say: "It’s still the same word. But now, its spot on the map means river bank.", see: "Holds.", rest: 2, draw: { row: "river", map: { axes: true, dots: ["river"], move: "real" } } },
  ] },
  { title: "Change one word", idea: "The same steps, and the other meaning.", lines: [
    { say: "Let’s test it. Put bank back where it started, and change the sentence.", see: "The dot goes back. The words swap to “The cash went into the bank”.", rest: 1.2, draw: { row: "cash", map: { axes: true, dots: ["cash", "bank"] } } },
    { say: "And bank asks exactly the same question. Which of you names a thing?", see: "The question and the labels return.", rest: 0.8, draw: { row: "cash", question: "Which of you names a thing?", labels: true } },
    { say: "This time, the answer is cash.", see: "“cash” lights up. Its line grows thick.", rest: 0.8, draw: { row: "cash", numbers: true, arcs: "real", lit: ["cash"], map: { axes: true, dots: ["cash", "bank"] } } },
    { say: "So bank goes up, towards money.", see: "The dot slides up.", rest: 1.5, draw: { row: "cash", numbers: true, arcs: "real", lit: ["cash"], map: { axes: true, dots: ["cash", "bank"], move: "real" } } },
    { say: "Nobody told it that bank has two meanings. All we changed was the sentence.", see: "Both landing places show together, one for each sentence.", rest: 1.2, draw: { row: "cash", map: { axes: true, dots: ["cash", "river"], move: "both" } } },
  ] },
  { title: "Every word, all at once", idea: "One line to take away.", lines: [
    { say: "We only followed bank. But every word does this at the same moment, each with a question of its own.", see: "The map fades. Lines run between all the words, thickness from the real shares.", rest: 0.8, draw: { row: "river", arcs: "all" } },
    { say: "Then the model does it again, dozens of times over, and each time the words start from what they learned the time before.", see: "The lines pulse again, and again.", rest: 0.6, draw: { row: "river", arcs: "all" } },
    { say: "So that’s attention. Each word asks a question, finds the words that answer it, and takes on some of what they mean.", see: "Everything fades but “bank” and “river”: the question, the match, then the slide, each on its own phrase.", rest: 1.2, draw: { row: "river", arcs: "real", lit: ["river"] } },
    { say: "And that’s how one word can be a river in one sentence, and money in the next.", see: "Only the word “bank”, as at the start.", rest: 2, draw: { big: true } },
  ] },
];
export const LEFT_OUT = [
  "Dividing the scores by a fixed number. It keeps training steady, and the story works without it.",
  "Not looking ahead at words that haven’t been written yet.",
  "Several heads, each asking a different question. These three make a good second video.",
];
export const SIMPLER = [
  "The map has two directions. A real model’s has thousands, and most of them have no name.",
  "The positions, questions and labels are chosen by hand. The steps and the sums are the real ones.",
  "Longer arrows also score higher. The film only talks about direction, and the shares count both.",
];
