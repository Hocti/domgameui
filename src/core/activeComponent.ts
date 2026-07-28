// Decouples DguControl from UIMaster to avoid a circular import
// (DguControl → UIMaster → containers → DguControl). UIMaster registers itself
// here on construction (Task 5). When no host is registered — e.g. unit tests —
// a control may still go `active`, it just isn't reported to any UIMaster.

export interface ActiveComponentHost {
	setActiveComponent(component: unknown): boolean;
	removeIfActive(component: unknown): void;
	closedPanel?(panel: unknown): void;
	seatSelectionIfEmpty?(root: unknown): void;
}

let host: ActiveComponentHost | undefined;

export function setActiveComponentHost(h: ActiveComponentHost | undefined): void {
	host = h;
}

export function hasActiveComponentHost(): boolean {
	return host !== undefined;
}

/** Ask the host to accept `component` as the active one. True (allowed) when no host. */
export function requestActive(component: unknown): boolean {
	return host ? host.setActiveComponent(component) : true;
}

/** Tell the host to drop `component` if it is the active one. No-op when no host. */
export function releaseActive(component: unknown): void {
	host?.removeIfActive(component);
}

/** Notify the host that a panel finished closing. No-op when no host. */
export function notifyPanelClosed(panel: unknown): void {
	host?.closedPanel?.(panel);
}

/**
 * Tell the host that `root` just re-rendered, so it can seat a selection if that root is the
 * active one and has none. A screen may hold nothing selectable when it is first shown and
 * grow its first control later (a device list that waits for a device, a panel that swaps its
 * whole body for another view) — and with no selection the keyboard/gamepad path is dead.
 */
export function seatSelectionIfEmpty(root: unknown): void {
	host?.seatSelectionIfEmpty?.(root);
}
