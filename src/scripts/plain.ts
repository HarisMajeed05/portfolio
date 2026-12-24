// Pages that are only text.
import { $$, common, scrollIn } from "./page"; import { eye } from "./eye"; import { loading } from "./load";
common(); scrollIn($$(".paper")); loading.end(); const spot = eye(); let l = performance.now(); const go = () => { requestAnimationFrame(go); const n = performance.now(); if (!document.hidden) spot(Math.min(.1, (n - l) / 1000)); l = n; }; go();
