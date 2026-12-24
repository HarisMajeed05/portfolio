// Short technical notes. One idea each, about a minute to read. of: the project it comes from.
export type Note = { slug: string; title: string; lead: string; date: string; of: string; seo: string; body: { h?: string; p: string }[] };
export const NOTES: Note[] = [
  { slug: "count-touches-not-people", title: "Count touches, not people", of: "hygiene-ai", date: "2026-12-25", seo: "Why Hygiene AI counts touches by hands and feet instead of people, and how a dwell time of about one second separates a real touch from a hand passing by.",
    lead: "Why a busy room and a dirty table are not the same thing.", body: [
      { p: "The easy way to guess how dirty a table is would be to count the people near it. It is also wrong. Ten people can walk past a table without touching it, and one person can sit there for an hour with both hands on it." },
      { h: "A touch needs time", p: "From one camera I cannot measure how far a hand is above the table. A hovering hand and a touching hand look almost the same. What helps is time. A hand that passes over is gone in a moment, a hand that touches stays. So a contact counts only after about a second, and after half a second on a door handle, where touches are short." },
      { h: "Dirt has a shape", p: "Every surface is split into small cells and each cell adds up its own touches. The edge of a table gets red long before the middle does. When somebody wipes it, only the cells under the cloth go back to clean." },
      { h: "What it cannot do", p: "Telling hovering from touching stays an estimate. And the camera cannot see detergent, so how well a wipe cleans is a setting, not a measurement. I would rather write that down than hide it in a nice number." }] },
  { slug: "a-kick-is-a-rule", title: "A kick is a rule, not a model", of: "taekwondo-analytics", date: "2026-12-25", seo: "Finding taekwondo kicks in video with a simple rule on pose joints instead of a trained classifier, and why that was the better choice.",
    lead: "Sometimes three conditions beat a neural network.", body: [
      { p: "To find kicks in a taekwondo clip you could train a classifier. You would need hundreds of labelled kicks, from many angles. I had a match clip and a pose model." },
      { h: "Three conditions", p: "A kick is an ankle that rises, a knee that straightens and a foot that ends up near the opponent. All three can be read from the joints. Bouncing lifts both feet a little. Stepping never straightens the knee up in the air. So both stay below the rule." },
      { h: "Why I like it", p: "It needs no training data. When it is wrong, I can open that frame, look at three numbers and see which one was wrong. With a classifier I would only know that it was wrong." },
      { h: "Where it ends", p: "One camera shortens every motion that comes toward it, so the foot speeds are lower bounds. The camera has to stand still, too. The result is good for coaching. It is not a judge, and I say so in the project." }] },
  { slug: "a-camera-that-does-not-drift", title: "A camera path that does not drift", of: "football-analytics", date: "2026-12-25", seo: "How bundle adjustment over 901 keyframes brought the camera motion error of a panning football camera down to 0.41 pixels, after chained homographies drifted away.",
    lead: "Small errors add up, unless you solve them together.", body: [
      { p: "The football camera turns and zooms the whole time. To put a player on a map I have to know where the camera looks in every single frame." },
      { h: "The obvious way", p: "Compare each picture with the one before it and multiply the results. It works for a few seconds. But every step has a small error, and the next step is built on top of it. In the end my pitch lines were hundreds of pixels away from the real ones." },
      { h: "All at once", p: "The camera does not move, it only turns and zooms. That is four numbers per keyframe. So I took 901 keyframes, matched each with many others and solved all of them together. This is called bundle adjustment. A mistake can no longer travel, because frames far apart check each other." },
      { h: "The result", p: "The median error is 0.41 pixels. The drawn lines are 0.33 metres from the real ones, measured in 60 random frames. And the average player comes out at 1.77 metres tall, a number I never used in the calculation." }] },
  { slug: "four-small-cores", title: "What I dropped on four small cores", of: "kitchen-edge", date: "2026-12-25", seo: "Lessons from running kitchen hygiene checks on an ARM TV box without a GPU: which speedups cost accuracy, and which ones were free.",
    lead: "Four good ideas that a test took away from me.", body: [
      { p: "The kitchen project runs on a TV box with four small ARM cores and no graphics card. There is one second per picture. There are well known tricks to save time. Four of them did not survive the test." },
      { h: "Check less often", p: "Gloves do not change every second, so why check them every second? On real videos it looked free. In a harder test it missed 8 to 36% of the changes." },
      { h: "Smaller numbers", p: "8-bit weights are the standard advice. Here they made the cap check worse, and on this chip they were not always faster." },
      { h: "A tiny model of my own", p: "It was better than the large one in good light and much worse in dim or yellow light. Kitchens have both." },
      { h: "Recognise people by their looks", p: "The tracker can compare how people look. In a kitchen everybody wears the same black shirt." },
      { p: "What did work was boring: taking turns. Gloves every second, the cap every two, washing every four. The average is 0.85 seconds of work, and no picture was late." }] },
  { slug: "one-model-instead-of-three", title: "One model instead of three", of: "document-field-detection", date: "2026-12-25", seo: "Replacing a three-model pipeline for PDF form fields with one fine-tuned RF-DETR-Base: recall from 0.7875 to 0.8496 at about the same precision.",
    lead: "In a chain, every link can only lose.", body: [
      { p: "A client looked for the fields in PDF forms with three models in a row: YOLO, FFDNet and a geometry classifier. The precision was very good, 0.9394. The recall was 0.7875. One field in five was simply gone." },
      { h: "Where the fields went", p: "A chain like this can only remove things. What the first model does not see, the second one cannot save. Making a later step better does not bring anything back." },
      { h: "Start with labels", p: "Before touching a model I annotated the client's own forms: where each field is, its type and its role. Then I compared the options on the same data and logged every run." },
      { h: "The result", p: "A single RF-DETR-Base reached 0.9335 precision and 0.8496 recall. F1 went from 0.8568 to 0.8896. The precision is almost the same, and there is one model to run instead of three." },
      { p: "Some of the errors that were left were not detection errors. Tesseract misread the checkbox signs. DocTR did not. So before you train again, check who is really wrong." }] },
  { slug: "word-error-rate-needs-a-baseline", title: "An error rate needs a neighbour", of: "pashto-speech-recognition", date: "2026-12-25", seo: "Why I measure the stock Whisper model before fine-tuning it on Pashto, and why a word error rate on its own says very little.",
    lead: "A number alone says very little.", body: [
      { p: "Speech recognition is measured with the word error rate: how many words are wrong, missing or invented, compared with what was said. Lower is better. But is 40% good or bad? For English it would be terrible. For a language with little data it can be a big step." },
      { h: "Measure the old one first", p: "In my Pashto project the first step is not training. It is running the stock Whisper-small on the test recordings and writing its error rate down. Only then does the fine-tuning start, and the same test runs again on the same recordings." },
      { h: "Same rules for both", p: "The text has to be cleaned in the same way for both models. Otherwise a comma can look like progress. The recordings used for testing must never be used for training." },
      { p: "It costs one more test run. In return the gain is measured and not claimed, and anyone can run it again." }] },
  { slug: "placeholders-must-come-back", title: "Placeholders have to come back", of: "persian-bridge", date: "2026-12-25", seo: "How Persian Bridge hides phone numbers and card numbers from a translation model with placeholders, and why a missing one rejects the whole message.",
    lead: "How to translate a message without showing the phone number in it.", body: [
      { p: "Persian Bridge translates chats. Chats are full of things a server does not need to see: phone numbers, cards, bank accounts, IDs." },
      { h: "Hide it", p: "Before a text leaves the phone, private parts are replaced. A phone number becomes [PHONE_1]. Cards, bank accounts and national IDs have check digits, so the app can tell a real one from a random row of numbers." },
      { h: "Then be strict", p: "A language model is helpful, and that is the risk. It may translate the placeholder, drop it or write it twice. So the rule is simple: every placeholder has to come back exactly once. If not, the whole translation is rejected. A missing phone number is annoying. A wrong one is worse." },
      { h: "The last step is a person", p: "You see the text before it goes out, and the app never presses send. The default mode does not need any of this, because it translates on the phone itself." }] },
  { slug: "one-document-per-shape", title: "One document per shape", of: "live-whiteboard", date: "2026-12-25", seo: "A shared whiteboard without edit conflicts: each shape is stored as its own document, so two people can draw at the same time.",
    lead: "The easiest conflict is the one that cannot happen.", body: [
      { p: "Two people draw on the same board at the same time. If the board is one big document, the second save deletes what the first person did. There are clever algorithms for this. This board does without them." },
      { h: "Split it", p: "Every shape is its own document with its own ID. When you move a circle, only the circle is sent and only the circle is saved. Somebody else can change a line in the same moment, and the two never meet." },
      { h: "What is left", p: "If two people move the same shape at the same moment, the last one wins. On a whiteboard that is fine, because both see it happen and nobody loses more than one move." },
      { h: "Small rules that help", p: "Cursors are sent but never saved. Undo only takes back your own work. The login is checked when the connection opens, not later. What is still missing: the eraser takes whole shapes, not parts of them." }] },
];
