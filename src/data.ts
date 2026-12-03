// Everything the site says lives here. It comes from my four resumes and my repo READMEs,
// nothing is invented. I update this file and every page, the sitemap and llms.txt follow.

export const SITE = "https://harismajeed05.github.io/portfolio";
const GH = "https://github.com/HarisMajeed05";

export const ME = {
  name: "Haris Majeed Raja",
  role: "AI Engineer",
  org: "MLBench",
  place: "Lahore, Pakistan",
  email: "harismajeed0501@gmail.com",
  github: GH,
  linkedin: "https://www.linkedin.com/in/haris-majeed-raja",
  title: "Haris Majeed Raja | AI Engineer, Computer Vision",
  description:
    "Haris Majeed Raja is an AI Engineer at MLBench in Lahore, Pakistan. He builds computer vision pipelines, explainable deepfake detection and RAG systems. Projects, experience and resumes.",
  lead: "I build computer vision systems from annotation to production, and I measure every change before it ships.",
  open: "Computer vision roles, graduate research",
};

export const RESUMES = [
  { label: "General", file: "Haris-Majeed-Raja-General.pdf" },
  { label: "AI engineering", file: "Haris-Majeed-Raja-AI.pdf" },
  { label: "Research", file: "Haris-Majeed-Raja-Research.pdf" },
  { label: "Software", file: "Haris-Majeed-Raja-Software.pdf" },
];

// four things I have shipped, said in words first and backed by one fact each
export const PROOF = [
  { head: "Swapped a client's three-model PDF pipeline for one model", fact: "F1 0.8568 to 0.8896" },
  { head: "Made explainable deepfake detection run on one consumer GPU", fact: "Over 80% smaller than prior work" },
  { head: "Distilled a smaller hand and foot pose model for CCTV", fact: "18k images pseudo-labelled" },
  { head: "Trained two custom YOLO11 detectors", fact: "0.99 mAP@50 on both" },
];

export const EXPERIENCE = [
  {
    when: "Jun 2026 to now",
    role: "AI Engineer",
    org: "MLBench Pvt Ltd",
    points: [
      "Build computer vision pipelines for client projects end to end: annotation, training, evaluation and production services.",
      "Replaced a three-model document field pipeline with one fine-tuned RF-DETR-Base. F1 rose from 0.8568 to 0.8896.",
      "Built Hygiene AI, a CCTV backend that turns hand and foot touches into a live per-zone hygiene index and heatmap.",
      "Trained DINOv2-B classifiers that grade rice grains and identify the variety of the full ones.",
    ],
  },
  {
    when: "Aug 2025 to Jun 2026",
    role: "Teaching Assistant",
    org: "Information Technology University",
    points: [
      "Taught system design, version control, testing, search algorithms and machine learning fundamentals.",
      "Mentored student teams on model selection and experiment design, reviewed their code and graded exams.",
    ],
  },
  {
    when: "Jun to Aug 2025",
    role: "Machine Learning Intern",
    org: "Arch Technologies",
    points: ["Built spam detection, housing price regression and digit and iris classifiers with scikit-learn and NLTK."],
  },
  {
    when: "Jul to Aug 2025",
    role: "Front-End Intern",
    org: "Certura",
    points: ["Built a responsive portfolio site, a to-do app and a weather dashboard on the OpenWeather API."],
  },
  {
    when: "Jun to Sep 2024",
    role: "Salesforce Admin Intern",
    org: "Incredibles",
    points: ["Finished the Salesforce Administrator path on Trailhead: data modeling, reports, dashboards, flows and basic Apex."],
  },
];

export const EDUCATION = {
  school: "Information Technology University, Lahore",
  degree: "BS Computer Science",
  detail: "CGPA 3.28 of 4.0",
  when: "Aug 2022 to Jun 2026",
};

export const SKILLS = [
  { group: "Vision", items: ["RF-DETR", "YOLO", "DINOv2", "CLIP", "RTMW / MMPose", "ByteTrack", "MediaPipe", "OpenCV", "ONNX"] },
  { group: "Language and speech", items: ["Transformers", "BLIP-2", "LLaVA-Mini", "Whisper", "LangChain", "FAISS", "RAG", "DocTR", "Tesseract"] },
  { group: "Backend and web", items: ["FastAPI", "Flask", "Django", "Node.js", "React", "MongoDB", "Redis", "WebSockets", "JWT"] },
  { group: "Languages and tools", items: ["Python", "C++", "C", "Java", "SQL", "PyTorch", "scikit-learn", "Git", "RunPod", "Linux"] },
];


// every public repo on github.com/HarisMajeed05 plus the work that is not public, with the tools each one really uses.
// The toolbox counts from this list, so a number there is a number of repos or projects I can point at.
const WORK: string[][] = [
  ["Python", "FastAPI", "PyTorch", "YOLO", "RTMW / MMPose", "ONNX", "MongoDB", "Redis", "RunPod"], // Hygiene AI, client work
  ["Python", "RF-DETR", "YOLO", "DocTR", "Tesseract", "PyTorch"], // document field detection, client work
  ["Python", "PyTorch", "BLIP-2", "LLaVA-Mini", "CLIP", "Transformers", "Flask"], // deepfake detection, research
  ["Python", "DINOv2", "PyTorch"], // rice grain grading, client work
  ["Python", "YOLO", "ByteTrack", "OpenCV", "PyTorch"], // footfall-counter-yolo
  ["Python", "YOLO", "PyTorch", "OpenCV"], // yolo-model-training-deployment
  ["Python", "OpenCV", "CLIP"], // ai-photo-selector
  ["Python", "MediaPipe", "Whisper", "OpenCV", "Flask"], // gestvox
  ["Python", "React", "FastAPI", "MongoDB", "LangChain", "FAISS", "RAG", "Tesseract", "Transformers"], // legal-ai-chatbot
  ["Python", "Whisper", "PyTorch", "Transformers"], // pashto-asr
  ["Python", "Django", "Whisper", "Transformers"], // ai-meeting-summarizer
  ["Python", "Whisper"], // ai-file-organizer
  ["Python", "React", "FastAPI", "WebSockets", "MongoDB", "JWT"], // live-whiteboard
  ["React", "Node.js", "MongoDB", "JWT"], // airbnb-inspired-homepage
  ["Python", "PyTorch", "C"], // furuta-pendulum-rl
  ["C++"], // cpp-compiler-from-scratch
  ["C", "Linux"], // kernel_module
  ["C++"], // search-engine
  ["C++"], // doss-shell-text-editor
  ["Python", "PyTorch", "OpenCV"], // self-driving-rl
  ["Python", "YOLO", "PyTorch"], // object-defect-detection
  ["Python", "PyTorch", "Transformers", "FastAPI", "FAISS", "RAG"], // scratchgpt
  ["Whisper"], // mini-jarvis, Kotlin
  ["Python", "React", "FastAPI", "MongoDB", "JWT", "LangChain", "RAG"], // brainbox-ai-chatbot-app
  ["React"], // hours-planner
  ["Python", "Whisper", "SQL"], // ai-voice-note-to-task
  ["C++"], ["C++"], ["C++"], ["C++"], ["C++"], ["C++"], ["C++"], // shogi, gomuko 1 and 2, solitaire, snake, mini-excel, chess
  ["Python"], ["Python"], ["Python"], // paint-brush, gomuko-py1, gomuko-py2
];
// Git covers all of it, plus the C# calculator and the Kotlin persian-bridge app that use none of the listed tools
const REPO_COUNT = WORK.length + 2;
export const toolUses = (tool: string) => (tool === "Git" ? REPO_COUNT : WORK.filter((w) => w.includes(tool)).length);

export type Project = {
  slug: string;
  title: string;
  group: "vision" | "language" | "web" | "systems";
  kind: string;
  when: string;
  lead: string;
  brief: string; // what the project is, in plain words
  facts: string[]; // a few numbers or details that back it up
  points: string[];
  stack: string[];
  repo?: string;
  note?: string;
  scene: string;
  stages: { t: string; d: string }[];
};

export const GROUPS = [
  { id: "all", label: "All" },
  { id: "vision", label: "Vision" },
  { id: "language", label: "Language and speech" },
  { id: "web", label: "Full stack" },
  { id: "systems", label: "Systems and RL" },
] as const;

export const PROJECTS: Project[] = [
  {
    slug: "hygiene-ai",
    title: "Hygiene AI",
    group: "vision",
    kind: "MLBench client work",
    when: "2026",
    lead: "Existing CCTV streams in, a live hygiene index and heatmap per zone out.",
    brief: "MLBench client work that turns the CCTV cameras a place already has into a live hygiene score. It counts only hand and foot touches inside zones drawn on the camera view, combines them with detected cleaning events, and gives every zone a score and a heatmap. Alerts to the right team are the next phase.",
    facts: ["Hands and feet only, never torso, hips or knees", "Heat grows with how long something stays, blue to red", "18k images pseudo-labelled to distil a smaller pose model", "More than 900 automated tests"],
    points: [
      "Detects hand and foot touches on zones the user draws, and combines them with detected cleaning events into a live per-zone hygiene index.",
      "Two stages: a light YOLO person detector on downscaled frames, then pose estimation on native-resolution zone crops, only when a person is near a zone.",
      "Each zone has a type, surface, material with a confidence, a wet or dry state and an S1 to S4 sensitivity. Below 0.70 confidence a material stays unconfirmed. The type decides which contacts count: hands on counters, feet on floors.",
      "Contact rules use dwell time, per-surface minimum durations and occlusion handling. Settings sit in a versioned registry of 132 settings with audit history, covered by more than 900 automated tests.",
      "Distilled a smaller hand and foot pose model. RTMW3D-X pseudo-labelled about 18k images, an RTMW-l student was fine-tuned on 48 keypoints and shipped as an ONNX drop-in, switchable by config.",
      "Per-user data isolation with MongoDB as the primary store and Redis as a cache that buffers writes during outages. REST and live-update API for the web team's Next.js frontend.",
      "P1 plan: an alert lifecycle with WhatsApp, Teams, SMS and e-mail routing, roles and tenants, SLA reports, and a best-effort two-camera height check to tell hovering from touching.",
    ],
    stack: ["Python", "FastAPI", "PyTorch", "YOLO", "RTMW / MMPose", "ONNX", "MongoDB", "Redis", "RunPod"],
    note: "Client work, no public repo",
    scene: "cctv",
    stages: [
      { t: "Zones", d: "Users draw each zone on the camera view and pick its type from a dropdown. The type fixes which contacts count: hands on counters, feet on floors, never torso, hips or knees." },
      { t: "Two stages", d: "A light person detector scans the downscaled frame. Pose runs on a native-resolution zone crop only when someone is in or next to a zone, so idle frames cost nothing." },
      { t: "Hand and foot events", d: "Only hands and feet count, and only inside a marked zone. A wrist over a zone for about a second becomes a hand event, projected through the surface plane. Ankles go through the floor plane. A torso, an elbow or a wrist outside the zone never counts, and an occluded wrist marks the time as unobserved." },
      { t: "Index and cleaning", d: "Events add to a contamination index per zone cell, drawn as a heatmap. A cloth or mop detector marks the cleaning, and only the cells it actually covered reset, so a floor can read 72% mopped." },
      { t: "Alerts", d: "P1 plan. When the index crosses the zone's S1 to S4 threshold, one alert opens, goes to the right team and closes once cleaning is detected in that zone." },
      { t: "Two views", d: "P1 plan, best effort. A second camera angle can measure how high a fingertip is above the surface, to tell a hover from a touch. If it does not beat the single view, the single view stays." },
    ],
  },
  {
    slug: "document-field-detection",
    title: "Document field detection",
    group: "vision",
    kind: "MLBench client work",
    when: "2026",
    lead: "One fine-tuned RF-DETR-Base replaced a client's three-model pipeline for finding fields in PDF forms.",
    brief: "A client needed the fields of their PDF forms found automatically. Their pipeline chained three models. I annotated their forms, compared the options and replaced the chain with one fine-tuned RF-DETR-Base that finds more fields at about the same precision.",
    facts: ["F1 from 0.8568 to 0.8896", "Recall from 0.7875 to 0.8496", "DocTR read checkboxes and footers that Tesseract got wrong"],
    points: [
      "The old pipeline chained YOLO, FFDNet and a geometry classifier. It scored 0.9394 precision and 0.7875 recall. The single RF-DETR-Base scores 0.9335 precision and 0.8496 recall.",
      "Annotated client PDFs for field geometry, type and role to build the training set, and logged every experiment to decide between models.",
      "Compared Tesseract and DocTR as OCR backends. Part of the extraction errors were the OCR: Tesseract misread checkbox glyphs and garbled low-resolution footers, and DocTR got both right.",
      "Built a missing-field detector for real estate contracts. It cross-checks YOLO detections with FFDNet, maps VLM-proposed fields to page coordinates through OCR anchors and fuzzy matching, and sorts results into confidence tiers to cut false positives.",
    ],
    stack: ["RF-DETR", "YOLO", "FFDNet", "DocTR", "Tesseract", "PyTorch"],
    note: "Client work, no public repo",
    scene: "docs",
    stages: [
      { t: "Annotate", d: "Client PDFs are annotated for field geometry, type and role to build the training set." },
      { t: "Old pipeline", d: "YOLO, FFDNet and a geometry classifier in a chain: precision 0.9394 and recall 0.7875." },
      { t: "One model", d: "A single fine-tuned RF-DETR-Base: precision 0.9335, recall 0.8496, F1 0.8896." },
      { t: "Check the OCR", d: "Tesseract and DocTR side by side. Tesseract misread checkbox glyphs and low-resolution footers, DocTR got both right." },
    ],
  },
  {
    slug: "multimodal-deepfake-detection",
    title: "Explainable deepfake detection",
    group: "vision",
    kind: "Final year project",
    when: "Aug 2025 to Jun 2026",
    lead: "ExDDV-Judge detects a fake, explains the call, then judges its own explanation.",
    brief: "My final year project, supervised by Dr. Waqas Sultani. Most deepfake detectors only answer fake or real, and they fail on high-quality fakes. This one finds the fake, explains in plain language what looks wrong, and then scores how faithful its own explanation is.",
    facts: ["Over 80% smaller than the 11B and 7B models of prior work", "Runs on a single consumer GPU", "Written up as an IEEE-format paper"],
    points: [
      "Benchmarked SBI, AltFreezing and Face Warping Detection on FaceForensics++, Celeb-DF-v2 and HiDF. Binary detectors fell to near-chance on high-quality deepfakes and could not explain their calls.",
      "Replaced the 11B and 7B VLMs of prior work with BLIP-2 T5-XL and LLaVA-Mini. Model size drops by over 80% and the pipeline runs on a single consumer GPU.",
      "Prior work misclassified real frames. A Dual-DB router over a fine-tuned CLIP encoder improved real-frame accuracy.",
      "Paired BLIP-2 explanations with DeepfakeJudge for a faithfulness score per explanation, built a Flask app and wrote up both phases as an IEEE-format paper.",
    ],
    stack: ["PyTorch", "BLIP-2 T5-XL", "LLaVA-Mini", "CLIP", "DeepfakeJudge", "Flask"],
    note: "Supervised by Dr. Waqas Sultani, ITU",
    scene: "face",
    stages: [
      { t: "Benchmark", d: "SBI, AltFreezing and Face Warping Detection on FaceForensics++, Celeb-DF-v2 and HiDF fall to near-chance on high-quality fakes." },
      { t: "Detect", d: "A fine-tuned CLIP encoder with a Dual-DB router improves accuracy on real frames." },
      { t: "Explain", d: "BLIP-2 T5-XL and LLaVA-Mini, in place of 11B and 7B VLMs, say why a frame looks manipulated." },
      { t: "Judge", d: "DeepfakeJudge scores every explanation for faithfulness." },
    ],
  },
  {
    slug: "rice-grain-grading",
    title: "Rice grain grading",
    group: "vision",
    kind: "MLBench client work",
    when: "2026",
    lead: "DINOv2-B classifiers that grade rice grains and name the variety of the full ones.",
    brief: "Grades rice grains into Full, Broken, Rejected, Weak and Fatty, then names the variety of the Full ones. DINOv2-B features feed a small classifier head.",
    facts: ["Five grades, then the variety", "DINOv2-B features with a residual MLP head", "Testing Real-ESRGAN on low-quality images"],
    points: [
      "Grades grains as Full, Broken, Rejected, Weak or Fatty, then identifies the variety of the Full grains.",
      "Uses multi-block CLS and mean-pooled features with a residual MLP head.",
      "Evaluating Real-ESRGAN upscaling for low-quality images.",
    ],
    stack: ["DINOv2", "PyTorch", "Real-ESRGAN"],
    note: "Client work, no public repo",
    scene: "grains",
    stages: [
      { t: "Crop", d: "Each grain is cropped from the image." },
      { t: "Features", d: "DINOv2-B gives multi-block CLS and mean-pooled features." },
      { t: "Grade", d: "A residual MLP head grades the grain as Full, Broken, Rejected, Weak or Fatty." },
      { t: "Variety", d: "The variety of every Full grain is identified by a second classifier." },
    ],
  },
  {
    slug: "footfall-counter",
    title: "Footfall counter",
    group: "vision",
    kind: "Personal project",
    when: "Jun 2026",
    lead: "Counts entries and exits from video or a webcam, on CPU.",
    brief: "Counts how many people walk in and out of a place from a video file or a webcam. YOLO11 finds the people, ByteTrack gives each one a steady ID, and a counting line you draw decides who crossed.",
    facts: ["Runs on a CPU", "Counting line at any angle, drawn with a click", "YOLO11 or RT-DETR as the detector"],
    points: [
      "Detection with YOLO11 or RT-DETR and ByteTrack IDs.",
      "The counting line can sit at any angle and is drawn with a click tool.",
    ],
    stack: ["YOLO11", "RT-DETR", "ByteTrack", "OpenCV"],
    repo: `${GH}/Footfall-counter-Yolo`,
    scene: "footfall",
    stages: [
      { t: "Detect", d: "YOLO11 or RT-DETR finds people in each frame." },
      { t: "Track", d: "ByteTrack keeps one ID per person across frames." },
      { t: "Cross the line", d: "The counting line can sit at any angle. Drag its ends here, the real tool uses a click to draw it." },
      { t: "Tally", d: "Entries and exits are counted apart. It runs on CPU." },
    ],
  },
  {
    slug: "yolo-training-deployment",
    title: "YOLO training and deployment",
    group: "vision",
    kind: "Personal project",
    when: "Aug 2026",
    lead: "Train and run custom YOLO11 detectors on CPU or GPU, with resume that survives Ctrl+C.",
    brief: "A small toolkit to train your own YOLO11 detector and run it on CPU or GPU. Training saves numbered checkpoints, so pressing Ctrl+C never loses the run.",
    facts: ["0.99 mAP@50 on a coin detector", "0.99 mAP@50 on a candy-brand detector", "Safe resume from the last checkpoint"],
    points: [
      "Numbered checkpoints and a safe resume.",
      "Trained a coin detector (0.99 mAP@50) and a candy-brand detector (0.99).",
    ],
    stack: ["YOLO11", "PyTorch", "OpenCV"],
    repo: `${GH}/YOLO-Model-Training-Deployment`,
    scene: "train",
    stages: [
      { t: "Train", d: "Custom YOLO11 detectors, on CPU or GPU." },
      { t: "Checkpoint", d: "Numbered checkpoints are written as training goes." },
      { t: "Resume", d: "Ctrl+C is safe: training resumes from the last checkpoint." },
      { t: "Result", d: "A coin detector at 0.99 mAP@50 and a candy-brand detector at 0.99." },
    ],
  },
  {
    slug: "ai-photo-selector",
    title: "AI photo selector",
    group: "vision",
    kind: "Personal project",
    when: "Oct 2026",
    lead: "Groups photos of the same scene and copies the best shot out.",
    brief: "Finds the photos that show the same scene, scores each one and copies the best shot out, so you do not have to pick through near-duplicates by hand. Your originals are never touched.",
    facts: ["Exact and perceptual duplicate hashes", "Sharpness, exposure and faces scored with OpenCV", "EXIF time keeps different moments apart"],
    points: [
      "Groups with SHA-256 and perceptual hashes, gated by EXIF time.",
      "Scores each photo on sharpness, exposure and faces with OpenCV. Originals are never touched.",
    ],
    stack: ["Python", "OpenCV", "EXIF"],
    repo: `${GH}/ai-photo-selector`,
    scene: "flow:photos",
    stages: [
      { t: "Hash", d: "SHA-256 for exact copies and perceptual hashes for near ones." },
      { t: "Group", d: "Photos of the same scene are grouped, gated by EXIF time." },
      { t: "Score", d: "OpenCV scores sharpness, exposure and faces." },
      { t: "Copy out", d: "The best shot of each group is copied out. Originals are never touched." },
    ],
  },
  {
    slug: "gestvox",
    title: "GestVox",
    group: "language",
    kind: "Personal project",
    when: "Sep 2026",
    lead: "Hands-free Windows control by gesture, plus a voice assistant that speaks English, Urdu and Punjabi.",
    brief: "Lets you run a Windows PC without touching the keyboard or mouse. Hand gestures move the cursor, click, drag and scroll, and a fist switches to a voice assistant that understands English, Urdu and Punjabi.",
    facts: ["More than a dozen gestures", "21 hand landmarks tracked per frame", "Voice login, and a spoken confirmation before anything destructive"],
    points: [
      "MediaPipe hand tracking drives the cursor, clicks, drag, scroll and media keys through more than a dozen gestures. A fist switches into voice mode.",
      "Whisper detects the language of each utterance, an LLM with tool calling runs the PC actions, and Resemblyzer voice login gates access.",
      "Spoken confirmation comes before any destructive command.",
    ],
    stack: ["MediaPipe", "Whisper", "Resemblyzer", "LLM tool calling", "Python"],
    repo: `${GH}/GestVox`,
    scene: "hand",
    stages: [
      { t: "Track", d: "MediaPipe tracks 21 hand landmarks." },
      { t: "Gestures", d: "More than a dozen gestures drive the cursor, clicks, drag, scroll and media keys." },
      { t: "Voice mode", d: "A fist switches into voice mode." },
      { t: "Understand", d: "Whisper detects the language of each utterance, then an LLM with tool calling runs the PC action." },
      { t: "Stay safe", d: "Resemblyzer voice login gates access, and destructive commands need spoken confirmation." },
    ],
  },
  {
    slug: "legal-ai-chatbot",
    title: "Legal AI chatbot",
    group: "language",
    kind: "Full stack RAG",
    when: "Jul 2026",
    lead: "A RAG assistant where every answer lists its sources and says whether it came from the documents.",
    brief: "A legal assistant you chat with over your own documents. Every answer lists its sources and tells you whether it came from the documents or from general knowledge, so you always know what to trust.",
    facts: ["Retrieval per project, deleting a file deletes its vectors", "OCR for scanned PDFs", "Collaborator invites, streaming replies and PDF export"],
    points: [
      "React, FastAPI, MongoDB, LangChain, FAISS and Groq. Retrieval is per project, and deleting a document also removes its vectors.",
      "JWT auth with bcrypt and email password reset, streaming replies, rate limits on chat and uploads, collaborator invites by email, PDF export and OCR for scanned PDFs.",
    ],
    stack: ["React", "FastAPI", "MongoDB", "LangChain", "FAISS", "Groq"],
    repo: `${GH}/legal-ai-chatbot`,
    scene: "rag",
    stages: [
      { t: "Ingest", d: "Documents are split into chunks, with OCR for scanned PDFs. Retrieval stays inside one project." },
      { t: "Retrieve", d: "FAISS finds the chunks closest to the question." },
      { t: "Answer", d: "A Groq-hosted LLM streams the reply." },
      { t: "Cite", d: "Every answer lists its sources and says whether it came from the documents or from general knowledge." },
    ],
  },
  {
    slug: "pashto-speech-recognition",
    title: "Pashto speech recognition",
    group: "language",
    kind: "Personal project",
    when: "Sep 2026",
    lead: "Fine-tunes Whisper-small on Pashto Common Voice.",
    brief: "I fine-tuned Whisper-small on Pashto Common Voice and report the word error rate of the stock and the fine-tuned model side by side, so the gain is measured and not claimed.",
    facts: ["Stock and fine-tuned word error rate side by side", "Trained on Pashto Common Voice"],
    points: ["Reports word error rate for the stock and the fine-tuned model side by side, so the gain is measured and not claimed."],
    stack: ["Whisper", "Common Voice", "PyTorch"],
    repo: `${GH}/pashto-asr`,
    scene: "asr",
    stages: [
      { t: "Listen", d: "Audio becomes a log-mel spectrogram, the input Whisper reads." },
      { t: "Stock model", d: "Whisper-small decodes the Pashto audio as it is." },
      { t: "Fine-tune", d: "The same model is fine-tuned on Pashto Common Voice." },
      { t: "Measure", d: "Word error rate for both models, side by side." },
    ],
  },
  {
    slug: "ai-meeting-summarizer",
    title: "AI meeting summarizer",
    group: "language",
    kind: "Personal project",
    when: "Oct 2026",
    lead: "Meeting audio in, transcript, summary and action items out.",
    brief: "Upload a meeting recording and get a transcript, a summary and a list of action items, exported as a PDF.",
    facts: ["Whisper-small for the transcript", "Long meetings are summarized in chunks by BART", "PDF export"],
    points: ["A Django app. Whisper-small transcribes, a chunked BART model summarizes, and the result exports to PDF."],
    stack: ["Django", "Whisper", "BART", "ReportLab"],
    repo: `${GH}/AI-Meeting-Summarizer`,
    scene: "meeting",
    stages: [
      { t: "Transcribe", d: "Whisper-small turns the recording into a transcript." },
      { t: "Chunk", d: "Long transcripts are cut into chunks that fit the model." },
      { t: "Summarize", d: "BART summarizes each chunk, then the pieces are joined." },
      { t: "Action items", d: "Action items are pulled out and the result exports to PDF." },
    ],
  },
  {
    slug: "ai-file-organizer",
    title: "AI file organizer",
    group: "language",
    kind: "Personal project",
    when: "Oct 2026",
    lead: "A folder watcher that renames and sorts files into a category tree you approve.",
    brief: "Watches a folder and uses an LLM to propose a name and a place for each new file in a category tree you approve. Nothing moves until you say so.",
    facts: ["Dry run by default", "CSV log and undo", "Nothing is ever deleted"],
    points: ["Dry run by default, with a CSV log and undo. Nothing is deleted."],
    stack: ["Python", "LLM"],
    repo: `${GH}/ai-file-organizer`,
    scene: "flow:files",
    stages: [
      { t: "Watch", d: "A watcher sees new files in the folder." },
      { t: "Propose", d: "Each file gets a proposed name and a place in the approved category tree." },
      { t: "Dry run", d: "Dry run by default, with a CSV log." },
      { t: "Apply", d: "Apply, and undo if needed. Nothing is deleted." },
    ],
  },
  {
    slug: "live-whiteboard",
    title: "Live whiteboard",
    group: "web",
    kind: "Full stack",
    when: "Sep 2026",
    lead: "A shared whiteboard with live named cursors.",
    brief: "A shared whiteboard where several people draw at the same time and see each other's named cursors move live.",
    facts: ["One room per board", "Each shape is its own document, so two edits never conflict", "Login is checked when the socket connects"],
    points: [
      "React, Fabric.js, FastAPI WebSockets and MongoDB. One room per board, with JWT checked on the handshake.",
      "Each shape is its own document, so edits to different objects never conflict.",
    ],
    stack: ["React", "Fabric.js", "FastAPI", "WebSockets", "MongoDB"],
    repo: `${GH}/Live-Whiteboard`,
    scene: "board",
    stages: [
      { t: "Join", d: "One room per board. JWT is checked on the WebSocket handshake." },
      { t: "Draw", d: "Every shape is its own document." },
      { t: "Broadcast", d: "FastAPI WebSockets send each change to everyone in the room." },
      { t: "Merge", d: "Edits to different objects never conflict." },
    ],
  },
  {
    slug: "airbnb-clone",
    title: "Airbnb clone",
    group: "web",
    kind: "Full stack",
    when: "Oct to Dec 2024",
    lead: "Guest, host and admin accounts with listings and bookings.",
    brief: "A rental booking site in the style of Airbnb. Guests browse and book, hosts manage their own listings and admins have their own pages.",
    facts: ["Guest, host and admin roles", "bcrypt-hashed passwords and JWT login"],
    points: ["React and Express on MongoDB, with bcrypt-hashed passwords, JWT login, bookings and host listing management."],
    stack: ["React", "Express", "MongoDB", "JWT"],
    repo: `${GH}/Airbnb-Inspired-Homepage`,
    scene: "flow:shop",
    stages: [
      { t: "Log in", d: "Passwords are bcrypt-hashed, login returns a JWT." },
      { t: "Guest", d: "Guests browse listings and book." },
      { t: "Host", d: "Hosts manage their own listings." },
      { t: "Admin", d: "Admins have their own role and pages." },
    ],
  },
  {
    slug: "furuta-pendulum-rl",
    title: "Furuta pendulum RL",
    group: "systems",
    kind: "Reinforcement learning",
    when: "Sep 2026",
    lead: "A SAC agent balances a rotary inverted pendulum and ships as a dependency-free C header.",
    brief: "A reinforcement learning agent learns to balance a rotary inverted pendulum, the arm and pole puzzle from control courses, and ships as a dependency-free C header.",
    facts: ["SAC trained under random disturbances", "Runs in a Gymnasium simulator", "A second project drives in highway-env with PPO"],
    points: [
      "Gymnasium simulator for the pendulum, with the SAC agent trained under random disturbances.",
      "A second project trains a PPO agent in highway-env across five scenarios and estimates crash rate over repeated episodes.",
    ],
    stack: ["Gymnasium", "Stable-Baselines3", "SAC", "PPO", "C"],
    repo: `${GH}/furuta-pendulum-rl`,
    scene: "pendulum",
    stages: [
      { t: "Simulate", d: "A Gymnasium simulator of a rotary inverted pendulum." },
      { t: "Balance", d: "A SAC agent is trained under random disturbances. Here the plant is simulated with a classic controller." },
      { t: "Disturb", d: "Push the pendulum and watch it recover." },
      { t: "Export", d: "The policy is exported as a dependency-free C header." },
    ],
  },
  {
    slug: "cpp-compiler",
    title: "C++ compiler from scratch",
    group: "systems",
    kind: "Team of four",
    when: "Sep to Dec 2025",
    lead: "A compiler for a C++ subset in about 5,000 lines, down to an x86 assembler.",
    brief: "A compiler for a subset of C++, written from scratch by a team of four. It goes from source text all the way down to an x86 assembler.",
    facts: ["About 5,000 lines of C++", "Lexer, parser, type checks, three-address code, assembly", "Team of four"],
    points: ["Lexer, recursive-descent parser, scope and type checker, three-address code, assembly output and an x86 assembler."],
    stack: ["C++", "x86"],
    repo: `${GH}/Cpp-Compiler-From-Scratch`,
    scene: "compiler",
    stages: [
      { t: "Lex", d: "The lexer turns characters into tokens." },
      { t: "Parse", d: "A recursive-descent parser builds the syntax tree." },
      { t: "Check", d: "Scope and type checks walk the tree." },
      { t: "Three-address code", d: "The tree is flattened into three-address code." },
      { t: "Assembly", d: "Assembly is generated, and an x86 assembler turns it into code." },
    ],
  },
  {
    slug: "usb-kernel-module",
    title: "USB kernel module",
    group: "systems",
    kind: "Pair project",
    when: "Dec 2024",
    lead: "A Linux module that switches file access when a USB device comes and goes.",
    brief: "A Linux kernel module that notices when a USB device is plugged in or removed and switches file access by running a user-space script.",
    facts: ["USB notifier inside the kernel", "User-space script started with call_usermodehelper", "Pair project"],
    points: ["Registers a USB notifier and runs a user-space script through call_usermodehelper on plug and unplug."],
    stack: ["C", "Linux kernel"],
    repo: `${GH}/Kernel_module`,
    scene: "flow:usb",
    stages: [
      { t: "Plug", d: "A USB device is plugged in or removed." },
      { t: "Notify", d: "The module's USB notifier fires." },
      { t: "Run script", d: "call_usermodehelper starts a user-space script." },
      { t: "Switch access", d: "File access is switched on plug and unplug." },
    ],
  },
  {
    slug: "search-engine",
    title: "Search engine",
    group: "systems",
    kind: "Coursework",
    when: "Oct to Dec 2023",
    lead: "A C++ inverted index of every word's document and position.",
    brief: "A document search engine in C++. It stores every word with its document and position, which is what lets it answer exact sentences and exclusions.",
    facts: ["Word, exact sentence, two-word and exclusion queries", "Inverted index with word positions"],
    points: ["Word, exact sentence, two-word and exclusion queries."],
    stack: ["C++"],
    repo: `${GH}/Search-Engine`,
    scene: "search",
    stages: [
      { t: "Index", d: "Every word is stored with its document and its position." },
      { t: "Parse", d: "Word, exact sentence, two-word and exclusion queries." },
      { t: "Look up", d: "Posting lists are read for each term." },
      { t: "Match", d: "Positions decide exact sentences, exclusions drop documents." },
    ],
  },
  {
    slug: "dos-shell-and-games",
    title: "DOS shell, chess and mini Excel",
    group: "systems",
    kind: "Coursework",
    when: "2023 to 2024",
    lead: "C++ coursework: a file-tree shell, chess with undo, and a linked-cell spreadsheet.",
    brief: "C++ coursework: a DOS-style shell over an in-memory file tree, a chess game with check, checkmate and undo, and a small spreadsheet with linked cells.",
    facts: ["Chess with undo", "Spreadsheet range sum, average and count"],
    points: ["An in-memory file tree shell, chess with check, checkmate and undo, and a spreadsheet with range sum, average and count."],
    stack: ["C++"],
    repo: `${GH}/Doss-Shell-Text-Editor`,
    scene: "shell",
    stages: [
      { t: "Shell", d: "A DOS-style shell works on an in-memory file tree." },
      { t: "Chess", d: "Check, checkmate and undo." },
      { t: "Mini Excel", d: "Linked cells with range sum, average and count." },
    ],
  },
];
