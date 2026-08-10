// Where control hints come from: the tree, not a list somebody remembered to push.
//
// The old arrangement had a screen's legend written out by hand at the navigation site, one file
// away from the `captureInput` that actually handled those keys. Nothing tied the two together,
// so they drifted — a screen grew a gesture and the legend did not, a legend named a button the
// screen had stopped reading. Worse, it could only ever describe a whole screen: the row under
// the cursor had no way to say that *its* confirm is a toggle, not a confirm.
//
// So a hint is declared where the behaviour lives. Any element or container implements
// `getHints()` and says what it accepts; the bar walks from the cursor outward and adds them up.
// The chain is the one `UIMaster.findScrollTarget` already walks — selection, then each parent,
// then the screen — so "which hints apply" and "which container scrolls" cannot disagree.
//
// Two rules make the addition well-defined:
//
//   • **Nearest wins.** A row's `confirm` shadows the screen's `confirm`, because the row is what
//     the press will actually reach. (This is the same precedence the input bubbling has, said in
//     the legend instead of in the routing.)
//   • **A silenced entry still shadows.** `show: false` means "I handle this, do not advertise
//     it": it claims the slot and prints nothing, so a volume row can hide the outer `Confirm`
//     that would otherwise lie about what pressing A does there, and a main menu can hide a
//     `Back` it does not want to draw attention to. Without this, hiding would need a special
//     case at every level instead of one entry at the level that knows.
import type { UIChild } from '../interface/UIInterface';
import { isUIChild } from '../interface/UIInterface';

/** The UI actions a hint can describe. `ui_scroll` is the odd one — an axis, not a press. */
export type HintActionName =
	| 'confirm'
	| 'cancel'
	| 'escape'
	| 'info'
	| 'prevTab'
	| 'nextTab'
	| 'up'
	| 'down'
	| 'left'
	| 'right'
	| 'ui_scroll';

/** One declared interaction. See the header for how several of these are merged. */
export type HintEntry = {
	/**
	 * What this describes. An array is one sentence covering several keys — `['left','right']`
	 * is "left/right adjusts", drawn as a single combined glyph on a pad.
	 *
	 * It is also the identity used for shadowing: an entry claims every action it names, so
	 * `['left','right']` on a slider shadows a bare `left` declared further out.
	 */
	action: HintActionName | HintActionName[];
	/** Untranslated (mark it with the app's `t2`); the shared hint translator runs at render. */
	label: string;
	/** Default true. False = handled here, deliberately not advertised — and still shadows. */
	show?: boolean;
	/** What clicking it does. Default: send the named action, exactly as a real press would. */
	run?: () => void;
	/** Deliver the click as a *player's* input (a lobby seat), as `playerAction()` means it. */
	player?: boolean | number;
	/** Escape hatch: draw this concrete key/button name instead of resolving the action. */
	glyph?: string;
};

/**
 * Implemented by anything that wants a say in the legend — a control, a container, a screen.
 *
 * Returning **`null`** is different from returning `[]`, and the difference matters:
 *
 *   • `[]` — "I have nothing to add". The walk carries on and the outer levels are heard.
 *   • `null` — "**no legend at all while I am here**". Collection stops dead and the bar draws
 *     nothing. A title screen saying "press any key" means it, and a remap row waiting for a
 *     keypress swallows every input there is — in both cases every hint on screen would be a
 *     lie, and silencing them one action at a time would need the level that wants silence to
 *     know what the levels above it happen to offer.
 *
 * Duck-typed rather than a class contract (same as `isUIScrollable`) so a game's own element can
 * join in without inheriting from anything, and so this module depends on no implementation.
 */
export interface HintSource {
	getHints(): HintEntry[] | null;
}

export function isHintSource(element: unknown): element is HintSource {
	return typeof (element as HintSource | undefined)?.getHints === 'function';
}

/** Every action an entry claims, as an array whatever it was written as. */
export function actionsOf(entry: HintEntry): HintActionName[] {
	return Array.isArray(entry.action) ? entry.action : [entry.action];
}

//collection==================================================================

/**
 * Walk from `from` outward, adding up what each level declares.
 *
 * Order is inside-out, so the first entry to claim an action keeps it. Silenced entries are
 * dropped only at the end, after they have had their shadowing effect (see the header).
 *
 * `root` is the active screen or panel. It bounds the walk — a cursor left behind under an open
 * modal belongs to a screen the player cannot reach, and its hints must not leak into the
 * modal's legend, the same guard `findScrollTarget` applies to scrolling — and it is asked for
 * hints last, since it is a `UIParent` but not a `UIChild` so the walk stops just short of it.
 *
 * `extra` comes after everything, for the entries an app wants on every screen. Being last is
 * what makes them defaults: any level nearer the cursor shadows them.
 */
export function collectHints(from: UIChild | undefined, root?: unknown, extra: HintEntry[] = []): HintEntry[] {
	const claimed = new Set<HintActionName>();
	const out: HintEntry[] = [];

	// No root means no bound — a bare tree in a test. With one, a stale cursor is ignored but
	// the root still speaks, so a screen with nothing selectable still gets its legend.
	const start = !root || (from && from.getRoot() === root) ? from : undefined;

	let node: UIChild | undefined = start;
	for (let guard = 0; node && guard < 64; guard++) {
		if (!addHints(node, claimed, out)) return [];
		const parent: unknown = node.getParent();
		node = parent && isUIChild(parent) ? (parent as UIChild) : undefined;
	}
	if (root && !addHints(root, claimed, out)) return [];
	addEntries(extra, claimed, out);

	return out.filter((entry) => entry.show !== false);
}

/** False when this level asked for silence (`getHints()` → null) — see {@link HintSource}. */
function addHints(node: unknown, claimed: Set<HintActionName>, out: HintEntry[]): boolean {
	if (!isHintSource(node)) return true;
	const entries = node.getHints();
	if (entries === null) return false;
	addEntries(entries, claimed, out);
	return true;
}

function addEntries(entries: HintEntry[], claimed: Set<HintActionName>, out: HintEntry[]): void {
	for (const entry of entries) {
		const actions = actionsOf(entry);
		if (actions.some((a) => claimed.has(a))) continue;
		for (const a of actions) claimed.add(a);
		out.push(entry);
	}
}

//change notification=========================================================
// A cursor move is an event the bar can hear (UIMaster fires `activeComponent`), but "this list
// became long enough to scroll" and "this toggle now reads Off" are not. Rather than have every
// container reach for the bar, they poke this and whoever is listening re-collects.

const listeners = new Set<() => void>();

/** Re-collect the hints. Call it when what a `getHints()` would answer has changed. */
export function notifyHintsChanged(): void {
	for (const fn of [...listeners]) fn();
}

/** Subscribe to {@link notifyHintsChanged}; returns the unsubscribe. */
export function onHintsChanged(fn: () => void): () => void {
	listeners.add(fn);
	return () => listeners.delete(fn);
}
