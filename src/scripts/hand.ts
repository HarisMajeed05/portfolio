// Reads one hand from the webcam with MediaPipe. Only loaded after a click, and no picture leaves the page.
const V = "0.10.35", CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}`;
export async function startHand(video: HTMLVideoElement, on: (p: { x: number; y: number; fist: boolean } | null) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: false }); const stop = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const { FilesetResolver, HandLandmarker } = await import(/* @vite-ignore */ `${CDN}/vision_bundle.mjs`);
    const lm = await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(`${CDN}/wasm`), { baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task", delegate: "GPU" }, runningMode: "VIDEO", numHands: 1 });
    video.srcObject = stream; await video.play(); video.hidden = false; let raf = 0, last = -1, sx = .5, sy = .5, fist = 0, lost = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop); if (video.currentTime === last) return; last = video.currentTime; const r = lm.detectForVideo(video, performance.now()).landmarks?.[0];
      if (!r) { if (++lost > 8) on(null); return; } lost = 0; const d = (a: number, b: number) => Math.hypot(r[a].x - r[b].x, r[a].y - r[b].y);
      // fingertips closer to the wrist than the middle joints: a fist
      const f = [8, 12, 16, 20].filter((t) => d(t, 0) < d(t - 2, 0)).length >= 3 ? 1 : 0; fist += (f - fist) * .3; const x = 1 - (r[9].x - .12) / .76, y = (r[9].y - .1) / .8; sx += (x - sx) * .4; sy += (y - sy) * .4; on({ x: Math.min(1, Math.max(0, sx)), y: Math.min(1, Math.max(0, sy)), fist: fist > .5 });
    };
    loop(); return () => { cancelAnimationFrame(raf); stop(); video.hidden = true; video.srcObject = null; on(null); lm.close(); };
  } catch (e) { stop(); throw e; }
}
