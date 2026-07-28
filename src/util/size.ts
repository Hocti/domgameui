// Responsive CSS value helpers (plain strings — no lit dependency in v3).
export const s = (v: number) => `calc(${v} * var(--rootS))`;
export const l = (v: number) => `calc(${v} * var(--rootL))`;
export const w = (v: number) => `calc(${v} / 100 * var(--rootWidth))`;
export const h = (v: number) => `calc(${v} / 100 * var(--rootHeight))`;
