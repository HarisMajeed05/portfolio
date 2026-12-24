// How long every room stays on screen, counted in screen heights. The page and the camera both read this.
export const LEN: Record<string, number> = { hero: 1.05, me: 1.7, table: 1.35, sink: 1.35, pitch: 1.35, mat: 1.35, bust: 1.35, rice: 1.35, wall: 4.6 };
export const ORDER = Object.keys(LEN), TOTAL = Object.values(LEN).reduce((a, b) => a + b, 0);
/** widths of the rooms in metres, for the little floor plan */
export const WIDTH: Record<string, number> = { hero: 18, me: 11, table: 12, sink: 12, pitch: 15, mat: 13, bust: 11, rice: 13, wall: 27 };
/** the colour of the page in every room. It follows the sun: ochre in the morning, vermilion at noon, plum at night. All of them carry white text */
export const TONE = ["#b3560b", "#bd4a10", "#c24217", "#c2361c", "#bb2b27", "#ad2334", "#981f40", "#811f4a", "#6a1f4d", "#c2361c"];
/** the smaller projects use the same five colours, one for each kind */
export const KIND: Record<string, string> = { vision: "#b3560b", language: "#c2361c", web: "#ad2334", systems: "#811f4a", games: "#5a1c52" };
