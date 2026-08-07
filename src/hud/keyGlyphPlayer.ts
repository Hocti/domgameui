// The bridge from a controlwrap controller index to a glyph context: which font that player's
// buttons should be drawn in, and what their action names currently map to. Kept apart from
// keyGlyph.ts so the token vocabulary itself stays free of controlwrap — a caller that already
// knows the mapping (a test, a replay viewer) can use `renderKeyText` without a live ControlWrap.
import { ControlWrap, buttonLayout } from 'controlwrap';
import type { FontId } from 'gamepad_fonts';
import type { GlyphCtx } from './keyGlyph';

/** What people write in `type=`, → the gamepad_fonts family id. */
const FONT_ALIAS: Record<string, FontId> = {
	xbox: 'xbox-one',
	xboxone: 'xbox-one',
	'xbox-one': 'xbox-one',
	one: 'xbox-one',
	xbox360: 'xbox-360',
	'xbox-360': 'xbox-360',
	'360': 'xbox-360',
	ps: 'playstation',
	playstation: 'playstation',
	sony: 'playstation',
	ps4: 'playstation',
	ps5: 'playstation',
	switch: 'switch',
	nintendo: 'switch',
	ns: 'switch',
};

const LAYOUT_FONT: Partial<Record<buttonLayout, FontId>> = {
	[buttonLayout.sony]: 'playstation',
	[buttonLayout.nintendo]: 'switch',
	[buttonLayout.xbox]: 'xbox-one',
	[buttonLayout.unknown]: 'xbox-one',
};

/** Resolve a `type=` attribute. `'keyboard'` means "draw everything as key caps". */
export function glyphCtxForType(type?: string): GlyphCtx {
	if (!type) return {};
	const low = type.trim().toLowerCase();
	if (low === 'keyboard' || low === 'kb') return { keyboard: true };
	return { font: FONT_ALIAS[low] };
}

/**
 * The glyph context for a controlwrap controller index: their live action mapping, plus the
 * font their device wants. An explicit `type` still wins, so a screen can force a family while
 * keeping the player's key bindings.
 *
 * Falls back to a bare context if controlwrap has no instance yet or the index is not connected
 * — hint text then still renders, just with the default family and no action lookup.
 */
export function glyphCtxForPlayer(index: number, type?: string): GlyphCtx {
	const forced = glyphCtxForType(type);
	try {
		const { layout, mapping } = ControlWrap.getInstance().renewSystemButtonLayout(index);
		const keyboard = layout === buttonLayout.keyboard;
		return {
			mapping,
			keyboard: forced.keyboard ?? keyboard,
			font: forced.font ?? (keyboard ? undefined : LAYOUT_FONT[layout]),
		};
	} catch {
		return forced;
	}
}
