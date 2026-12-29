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

type CompatibilityEvent = MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } | null };
const inferredTouch = new WeakSet<MouseEvent>();

/** Compatibility mouse events can carry the source device separately from pointerType. */
export function fromTouch(e: CompatibilityEvent): boolean {
	return (
		(e as PointerEvent).pointerType === 'touch' ||
		e.sourceCapabilities?.firesTouchEvents === true ||
		inferredTouch.has(e)
	);
}

/** Guard the original touch target before any screen or control can handle a synthetic mouse event. */
export function filterTouchEvents(root: HTMLElement, allowMenu: (e: MouseEvent) => boolean): void {
	let origin: WeakRef<EventTarget> | undefined;
	root.addEventListener(
		'pointerdown',
		(e) => {
			// Only the primary finger generates compatibility mouse events.
			if (e.pointerType !== 'touch') origin = undefined;
			else if (e.target && (e.isPrimary || !origin)) origin = new WeakRef(e.target);
		},
		true
	);

	const filter = (e: CompatibilityEvent) => {
		// Some browsers send a plain contextmenu without any device metadata. A real
		// right button down resets origin, including on a tablet with a mouse attached.
		if (origin && e.type === 'contextmenu' && !(e as PointerEvent).pointerType && !e.sourceCapabilities) {
			inferredTouch.add(e);
		}
		if (!fromTouch(e)) return;
		// A screen may replace the very node that received down. Do not hover, focus
		// or click whatever appeared at those coordinates on release.
		if (origin && origin.deref() !== e.target) {
			e.preventDefault();
			e.stopImmediatePropagation();
		} else if (e.type === 'contextmenu' && !allowMenu(e)) {
			e.stopImmediatePropagation();
		}
	};
	for (const type of ['mouseover', 'mousedown', 'mouseup', 'click', 'contextmenu'] as const) {
		root.addEventListener(type, filter, true);
	}
}
