// The single sanctioned logging path for domgameui. Defaults to dev mode; prod is silent.

function detectDev(): boolean {
	try {
		// `import.meta.env` exists under Vite; typeof-guarded for non-vite consumers.
		return (import.meta as { env?: { DEV?: boolean } }).env?.DEV ?? false;
	} catch {
		return false;
	}
}

let enabled = detectDev();

/** Force debug logging + overlay on/off (default: dev mode). */
export function setDebug(on: boolean): void {
	enabled = on;
}

export function isDebug(): boolean {
	return enabled;
}

/** Log only when debug is enabled — no `console.*` may appear anywhere else in src/. */
export function debugLog(...args: unknown[]): void {
	if (enabled) console.log('[domgameui]', ...args);
}
