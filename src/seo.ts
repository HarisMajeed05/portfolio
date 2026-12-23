// What a search result shows: a title that says what the project is, and one full sentence or two. The pages keep their short names.
export const SEO: Record<string, [string, string]> = {
  "hygiene-ai": ["Hygiene AI: hygiene monitoring with CCTV", "Hygiene AI turns ordinary CCTV into a live hygiene index. It counts real touches on every surface, alerts the staff and sees when a table was wiped."],
  "kitchen-edge": ["Kitchen hygiene detection on a TV box", "Gloves, sleeves, cap and hand washing, detected in live kitchen video on a small ARM TV box with no GPU. 0.85 seconds of work per second of video."],
  "football-analytics": ["Football tracking from one camera", "Football match analytics from one panning camera: player tracking, speed, possession and space control in metres, with no football training data."],
  "taekwondo-analytics": ["Taekwondo video analytics with pose AI", "Pose estimation for taekwondo video. It follows both athletes, measures joint angles, finds the kicks, reads the scoreboard and cuts a highlight reel."],
  "document-field-detection": ["PDF form field detection with RF-DETR", "One fine-tuned RF-DETR-Base replaced a client's three-model pipeline for finding fields in PDF forms. F1 went from 0.8568 to 0.8896."],
  "multimodal-deepfake-detection": ["Explainable deepfake video detection", "ExDDV-Judge detects a deepfake, explains in plain language what looks wrong and scores its own explanation. Final year project on a single consumer GPU."],
  "rice-grain-grading": ["Rice grain grading with DINOv2", "Computer vision that grades rice grains into Full, Broken, Rejected, Weak and Fatty with DINOv2-B features, then names the variety of the full ones."],
  "footfall-counter": ["Footfall counter with YOLO11", "People counting from a video file or a webcam, on a CPU. YOLO11 finds people, ByteTrack keeps their IDs and a line you draw counts entries and exits."],
  "yolo-training-deployment": ["Train and deploy YOLO11 detectors", "A small Python toolkit to train your own YOLO11 object detector and run it on CPU or GPU. Numbered checkpoints mean a stopped run is never lost."],
  "ai-photo-selector": ["AI photo selector: keep the best shot", "Finds photos of the same scene, scores sharpness, exposure and faces with OpenCV and copies the best shot out. The originals are never touched."],
  "gestvox": ["GestVox: control a PC with hand gestures", "Control a Windows PC with hand gestures and your voice. MediaPipe tracks 21 hand points, and the assistant understands English, Urdu and Punjabi."],
  "legal-ai-chatbot": ["Legal AI chatbot with RAG and sources", "A legal assistant that chats over your own documents with RAG. Every answer lists its sources and says if it came from the documents."],
  "pashto-speech-recognition": ["Pashto speech recognition with Whisper", "Whisper-small fine-tuned on Pashto Common Voice, with the word error rate of the stock and the fine-tuned model side by side."],
  "ai-meeting-summarizer": ["AI meeting summarizer", "Upload a meeting recording and get a transcript, a summary and a list of action items as a PDF. Built with Django, Whisper and BART."],
  "ai-file-organizer": ["AI file organizer with an LLM", "Watches a folder and lets an LLM propose a name and a place for each new file, in a category tree you approve. Nothing moves until you say so."],
  "live-whiteboard": ["Real-time collaborative whiteboard", "A shared whiteboard where several people draw at once and see each other's cursors live. Built with React, Fabric.js, FastAPI and WebSockets."],
  "airbnb-clone": ["Airbnb clone with React and Express", "A rental booking site in the style of Airbnb, with guest, host and admin accounts. Built with React, Express, MongoDB and JWT login."],
  "furuta-pendulum-rl": ["Furuta pendulum reinforcement learning", "A SAC reinforcement learning agent balances a rotary inverted pendulum in a Gymnasium simulator, and ships as a C header without dependencies."],
  "cpp-compiler": ["C++ compiler from scratch", "A compiler for a subset of C++ in about 5,000 lines: lexer, parser, type checks, three-address code and an x86 assembler. Written by a team of four."],
  "usb-kernel-module": ["Linux USB kernel module in C", "A Linux kernel module that notices when a USB device is plugged in or removed and switches file access by running a user-space script."],
  "search-engine": ["Search engine in C++", "A document search engine in C++ with an inverted index. It answers word, exact sentence, two-word and exclusion queries."],
  "dos-shell-and-games": ["DOS shell, chess and mini Excel in C++", "C++ coursework: a DOS-style shell over an in-memory file tree, a chess game with check, checkmate and undo, and a small spreadsheet with linked cells."],
};
/** what the still picture of a scene shows */
export const ALT: Record<string, string> = {
  table: "A worker at a table seen from a ceiling camera, with the touched cells of the table glowing in a detection box",
  sink: "A kitchen worker washing hands at a sink, with detection boxes on the hands, the cap and the sleeves",
  pitch: "Football players on a pitch, with a box that shows which team controls the grass and how fast each player runs",
  mat: "Two taekwondo athletes on a mat, one of them inside a detection box with a skeleton of joints",
  bust: "A marble bust with detection boxes on the mouth and the eyes, as in a deepfake check",
  rice: "Rice grains sorted by grade, each one cut out by the model",
};
