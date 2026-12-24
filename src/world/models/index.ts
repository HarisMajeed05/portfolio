// The story room: one plinth, one patch of sun, and the model of one project. Only the group that is needed is loaded.
import { V } from "../util"; import { Kit, FONT, type Model } from "../pieces"; import type { Lamp } from "../mats"; import type { Exhibit } from "../exhibits";
const LOAD: [string[], () => Promise<Record<string, Model>>][] = [
  [["document-field-detection", "footfall-counter", "yolo-training-deployment", "ai-photo-selector", "object-defect-detection"], () => import("./vision").then((m) => m.vision)],
  [["gestvox", "legal-ai-chatbot", "pashto-speech-recognition", "ai-meeting-summarizer", "ai-file-organizer", "scratchgpt", "persian-bridge", "mini-jarvis", "ai-voice-note-to-task", "brainbox-ai-chatbot-app"], () => import("./language").then((m) => m.language)],
  [["furuta-pendulum-rl", "self-driving-rl", "cpp-compiler", "usb-kernel-module", "search-engine", "dos-shell-and-games", "vending-machine-circuit", "live-whiteboard", "airbnb-clone", "hours-planner"], () => import("./systems").then((m) => m.systems)],
  [["solitaire", "board-games", "snake-game", "paint-brush", "calculator-c-sharp"], () => import("./games").then((m) => m.games)],
];
export async function story(lp: Lamp, small: boolean, tall: boolean, slug: string): Promise<Exhibit> {
  const [all] = await Promise.all([LOAD.find((x) => x[0].includes(slug))![1](), document.fonts.load(`600 40px ${FONT}`).catch(() => {})]), K = new Kit(lp, small, tall, [7, .5, 2.7]), frame = await all[slug](K); let b = 0, T = 0;
  return { group: K.group, cast: K.cast, focus: V(7, 1.35, 2.7), radius: 2.7, spots: [], beat: (n) => { if (n !== b) { b = n; T = 0; } }, things: [["plinth", 5, 0, 1.5, 9, .5, 3.9], ["bench", 1.1, 0, .45, 3.3, .45, 1]], strokes: () => K.strokes, marks: () => K.marks, update(dt, t) { T += dt; K.frame(frame, b, t, T, dt); } };
}
/** the extra pieces of a story in one of the six big rooms */
export async function joins(ex: Exhibit, lp: Lamp, small: boolean, tall: boolean, slug: string) {
  const [{ rooms }] = await Promise.all([import("./rooms"), document.fonts.load(`600 40px ${FONT}`).catch(() => {})]); if (!rooms[slug]) return; const K = new Kit(lp, small, tall, [0, 0, 0]), marks = ex.marks.bind(ex), strokes = ex.strokes?.bind(ex), update = ex.update.bind(ex); K.base = { marks, lab: ex.lab }; const frame = await rooms[slug](K); let b = 0, T = 0;
  ex.group.parent?.add(K.group); ex.cast.push(...K.cast); ex.beat = (n) => { if (n !== b) { b = n; T = 0; } }; ex.marks = () => [...K.marks, ...marks()]; ex.strokes = () => [...K.strokes, ...(strokes?.() ?? [])]; ex.update = (dt, t, ray, u) => { update(dt, t, ray, u); T += dt; K.frame(frame, b, t, T, dt); };
}
