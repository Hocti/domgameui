// Where the mouse last really was. A browser also fires `mouseover` when the page moves under a
// mouse that is lying still — a list scrolling to follow a pad, a screen opening where the mouse
// happens to rest — and nobody hovered anything then. Such an event carries the position of the
// last `mousemove`; a real hover arrives from somewhere else, one event *before* its `mousemove`.
let x = NaN;
let y = NaN;

export function recordPointer(e: MouseEvent): void {
	x = e.clientX;
	y = e.clientY;
}

/** False when `e` was caused by the page moving under a resting mouse. */
export function pointerMoved(e: MouseEvent): boolean {
	return e.clientX !== x || e.clientY !== y;
}
