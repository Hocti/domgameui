// Which device a hint is speaking about, and which key on it to name.
//
// A hint bar that prints `Enter / A — Confirm` is telling half its readers about a device they
// are not holding. Only one of those is true at a time, and controlwrap knows which: this module
// turns "the action `confirm`" into "the key the person driving would actually press", so a hint
// names one key and re-dresses itself when the player picks up something else.
//
// It answers three questions, in order of how often they bite:
//
//   1. *Who is driving?*  — the last controller that pressed anything the UI heard, then the
//      claimed `mainControllerIndex`. The claim is no answer on its own: a browser window needs
//      a click before it has focus, so the title is often claimed by the mouse (keyboard 1) and
//      the menus then played on a pad, and in `UIInputMode.single` every device drives the UI.
//   2. *Which of a keyboard's two binding layers?* — `preserveNavKeys`. With it on, Enter and the
//      arrows are the navigation keys for everyone whatever they mapped, so those are the keys
//      worth naming. With it off they belong to a seat like any other key, and each seat
//      navigates with its own — so name the seat's (`W A S D`, `F`, `G`).
//   3. *Can this device do it at all?* — a keyboard has no right stick, and nothing on it is
//      bound to `prevTab`. An unanswerable action yields `undefined` and the caller drops the
//      hint, because a legend naming a key that does nothing is worse than no legend.
import {
	ControlWrap,
	ControllerId,
	KEYBOARD_HARDCODE_UI_BUTTON,
	KEYBOARD_HARDCODE_UI_BUTTON_STRUCT,
	UIInputMode,
} from 'controlwrap';
import { isDirectionCombo, type DirectionCombo } from 'gamepad_fonts';
import type { GlyphCtx } from './keyGlyph';
import { glyphCtxForPlayer } from './keyGlyphPlayer';
import { notifyHintsChanged } from './hintSource';
import { isTouchOnly } from './touchOnly';

/** The four cursor directions, in the order a combined glyph expects to find them. */
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const;

/**
 * One drawable key in a hint: a concrete key/button name as a *mapping stores it*
 * (`'KeyF'`, `'a'`, `'dpad_lr'`), ready for `renderKeyName()`.
 *
 * `action` is what clicking it sends. It is absent when the piece stands for more than one
 * action at once (the `left/right` combined glyph) — there would be no way to choose which of
 * them a single click meant, and a continuous adjustment is not a click gesture anyway.
 */
export type HintKeyPiece = { name: string; action?: string };

//who is driving==============================================================

/**
 * The controlwrap index whose buttons a hint should name: whoever last pressed something the UI
 * heard. controlwrap only counts a device that feeds the UI channel (every device in
 * `UIInputMode.single`, the main one in `multi`), so a second seat playing a match never takes
 * the legend over.
 *
 * Falls back to the claimed main controller, then to the first keyboard: hints exist to be read
 * before anyone has pressed anything, and on a desktop the keyboard is the safe guess. A
 * mouse-only player lands here too, which is deliberate — clicking a hint sends the same input a
 * key would, so "you are keyboard 1" is the truthful thing to tell them.
 */
export function hintPlayerIndex(): number {
	const cw = ControlWrap.getInstance();
	if (cw.lastInputIndex >= 0) return cw.lastInputIndex;
	if (cw.mainControllerIndex >= 0) return cw.mainControllerIndex;
	return ControllerId.KEYBOARD_1;
}

let watching = false;

/**
 * Follow controlwrap's "who pressed something last", so the legend re-dresses itself the moment
 * a player puts the keyboard down and picks up a pad. Idempotent, and safe to call before
 * controlwrap is initialised — it simply does not take, and the next call tries again.
 *
 * The hint bar calls this when it connects, so no game has to remember to. That is the point:
 * the old arrangement had each app mirror this event into its own module state and push the
 * result at the bar from every navigation site, and a missed call left stale glyphs on screen.
 */
export function watchHintDevice(): void {
	if (watching) return;
	try {
		ControlWrap.getInstance().addListener('changeLastInputIndex', () => notifyHintsChanged());
		watching = true;
	} catch {
		/* not ready yet */
	}
}

let forcedSuppress = false;

/**
 * Hide every hint, whatever the tree says. Set it while an on-screen touch pad is up: the
 * controls are already drawn on the glass and a player who is tapping them has no keyboard and
 * no gamepad to be told about. A legend naming keys that are not in the room is pure noise.
 */
export function setHintsSuppressed(value: boolean): void {
	forcedSuppress = value;
}

/** Whether hints should be hidden entirely right now — see {@link setHintsSuppressed}. */
export function hintsSuppressed(): boolean {
	return forcedSuppress || isTouchOnly() || ControllerId.isVirtual(hintPlayerIndex());
}

//which keys==================================================================

/**
 * The glyph context for `index`, with the keyboard's binding layer chosen by `preserveNavKeys`
 * (question 2 in the header). A pad is left exactly as `glyphCtxForPlayer` reports it — its
 * buttons are its own and there is no second layer to pick from.
 *
 * The two layers are merged rather than swapped, because they do not cover the same actions:
 * only the fixed table binds `nextTab`, and only a seat's own mapping binds the game buttons
 * help text names. Whichever layer the player is being taught wins the overlap; the other fills
 * the gaps — but only while it is *live*, which is controlwrap's rule, not ours
 * (`preserveNavKeys || singleUserUI`, see KeyboardMaster). With one keyboard seat per person in
 * a lobby, Enter belongs to nobody and must not be advertised to anybody. Escape and `info` are
 * live in every mode.
 */
export function hintGlyphCtx(index: number = hintPlayerIndex()): GlyphCtx {
	const base = glyphCtxForPlayer(index);
	// A pad names its own buttons — there is no second layer to choose from.
	if (base.mapping && !base.keyboard) return base;
	// No mapping at all: controlwrap has not been initialised yet, or that index has gone away.
	// Its own fallback in that situation is the fixed table (see `defaultButtonLayout`), and a
	// legend that says Enter before the first frame is better than one that says nothing.
	if (!base.mapping) return { ...base, keyboard: true, mapping: KEYBOARD_HARDCODE_UI_BUTTON };

	const cw = ControlWrap.getInstance();
	if (!(cw.preserveNavKeys || cw.uiInputMode === UIInputMode.single))
		return { ...base, mapping: { ...base.mapping, ...KEYBOARD_HARDCODE_UI_BUTTON_STRUCT } };
	const mapping = cw.preserveNavKeys
		? { ...base.mapping, ...KEYBOARD_HARDCODE_UI_BUTTON }
		: { ...KEYBOARD_HARDCODE_UI_BUTTON, ...base.mapping };
	return { ...base, mapping };
}

/** `['left','right']` → `'lr'`, the whole set of four → `'all'`. Anything else → undefined. */
function comboOf(actions: string[]): DirectionCombo | undefined {
	const set = new Set(actions);
	if (set.size !== actions.length) return undefined;
	if (set.size === 2 && set.has('left') && set.has('right')) return 'lr';
	if (set.size === 2 && set.has('up') && set.has('down')) return 'ud';
	if (set.size === 4 && DIRECTIONS.every((d) => set.has(d))) return 'all';
	return undefined;
}

/** What `action` is bound to on this device, or undefined when nothing is. */
function nameOf(action: string, ctx: GlyphCtx): string | undefined {
	const mapped = ctx.mapping?.[action];
	const first = Array.isArray(mapped) ? mapped[0] : mapped;
	if (first) return first;
	// A pad's mapping does not list the d-pad — it is not remappable, so it never had an entry
	// — but it is still how a pad moves a cursor, so name it directly.
	if (!ctx.keyboard && (DIRECTIONS as readonly string[]).includes(action)) return `dpad_${action}`;
	return undefined;
}

/**
 * The keys to draw for a hint covering `actions`, or **undefined when this device cannot do it**
 * — the caller drops the hint entirely rather than printing a key nobody can press.
 *
 * Several actions collapse into one glyph when they form an axis (`left`+`right` → one
 * `dpad_lr`), because "left/right adjusts this" is one sentence. A keyboard has no such glyph,
 * so there it stays two key caps — which is no loss, as each cap is then separately clickable.
 */
export function resolveHintKeys(actions: string[], index: number = hintPlayerIndex()): HintKeyPiece[] | undefined {
	const ctx = hintGlyphCtx(index);

	// Scrolling the view is a stick gesture and nothing else produces it (controlwrap fills
	// `ui_scroll` from the right stick alone). On a keyboard there is nothing to name.
	if (actions.includes('ui_scroll')) return ctx.keyboard ? undefined : [{ name: 'rstick' }];

	if (!ctx.keyboard) {
		const combo = comboOf(actions);
		if (combo) return [{ name: `dpad_${combo}` }];
	}

	const pieces: HintKeyPiece[] = [];
	for (const action of actions) {
		const name = nameOf(action, ctx);
		if (name) pieces.push({ name, action });
	}
	return pieces.length > 0 ? pieces : undefined;
}

/** True when the device in use is a keyboard — the one thing a bar needs to lay itself out. */
export function hintIsKeyboard(index: number = hintPlayerIndex()): boolean {
	return hintGlyphCtx(index).keyboard === true;
}

/** Re-exported so a hint bar can spell a combined direction without importing gamepad_fonts. */
export { isDirectionCombo };
