let presses = 0;

/**
 * How many presses the UI has routed so far — a pad, a key, or a click on a control hint, which
 * walks the same path. A counter rather than a flag, so anything that hands the screen to the
 * pointer can remember the count and later ask "has anyone pressed since?" without being told.
 */
export function pressCount(): number {
	return presses;
}

export function countPress(): void {
	presses++;
}
