// Responsive CSS value helpers (plain strings — no lit dependency in v3).
//
// These are the UI-area equivalents of the viewport units, which must NOT be used inside the
// UI: the DGU root is letterboxed, may be scaled, and in fixSize mode is a fixed design
// resolution centred in the window, so 1vh is not 1% of the UI. UIMaster writes the variables
// on every resize (see innerSetSize).
//
//   s(v) → v vmin   l(v) → v vmax   w(v) → v vw   h(v) → v vh

/** v% of the short side (vmin). */
export const s = (v: number) => `calc(${v} * var(--rootS))`;
/** v% of the long side (vmax). */
export const l = (v: number) => `calc(${v} * var(--rootL))`;
/** v% of the UI width (vw). */
export const w = (v: number) => `calc(${v} * var(--rootW))`;
/** v% of the UI height (vh). */
export const h = (v: number) => `calc(${v} * var(--rootH))`;
