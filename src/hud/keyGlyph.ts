// `%token%` → controller glyph. The one place that knows how a written token like `%a%`,
// `%left%`, `%L_double_right%` or `%confirm%` becomes a character in one of the gamepad_fonts
// families, so hint text, help text and <dgu-keytext> all speak the same vocabulary.
//
// Resolution order for a token, first hit wins:
//   1. a player's mapping — `%confirm%` / `%attack%` become whatever *that* player pressed to
//      do it (a key cap on keyboard, a pad button on a pad). Only when a mapping is supplied.
//   2. a direction — `%left%`, `%dpad_6%`, `%L_up%`, `%L_double_right%`, `%L3%`, or a whole axis
//      `%dpad_lr%` / `%L_all%`: the controller-agnostic common sheet.
//   3. a pad button — `%a%`, `%rt%`, `%right_trigger%`: the vendor sheet, whichever family
//      `font` names.
//   4. a keyboard key — `%Enter%`, `%KeyW%`, `%Esc%`: the key-cap sheet.
//   5. nothing — the token is printed as written, so a typo is visible rather than silent.
import { html } from 'lit-html';
import {
	COMMON_FONT_FAMILY,
	KEYBOARD_FONT_FAMILY,
	commonGlyphChar,
	directionGlyphChar,
	fontFamily,
	glyphChar,
	installPadFonts,
	isDirectionCombo,
	kbGlyphChar,
	numpadDirection,
	stickPressGlyphChar,
	type CommonSlot,
	type Direction8,
	type DirectionSource,
	type FontId,
	type PadSlot,
} from 'gamepad_fonts';

/** What a token is resolved against. */
export type GlyphCtx = {
	/** Vendor family for pad-button tokens. Default `'xbox-one'`. */
	font?: FontId;
	/**
	 * Action name → concrete key/button, as `ControlWrap.renewSystemButtonLayout(i).mapping`
	 * gives it. Supply it and `%confirm%` resolves to that player's real button.
	 */
	mapping?: Record<string, string | string[]>;
	/** True when `mapping`'s values are `KeyboardEvent.code`s rather than pad slots. */
	keyboard?: boolean;
};

/** One character in one of the gamepad_fonts families — what a resolved token comes back as. */
export type KeyGlyph = { char: string; family: string };

/** A resolved token: a glyph in a font, or text to print as-is. */
export type GlyphPiece = KeyGlyph | { text: string };

//vocabulary==================================================================

/** Pad-button spellings people actually write, → the neutral slot name. */
const PAD_ALIAS: Record<string, PadSlot> = {
	a: 'a',
	b: 'b',
	x: 'x',
	y: 'y',
	//PlayStation names for the same four slots — the PS font already draws them as symbols
	cross: 'a',
	circle: 'b',
	square: 'x',
	triangle: 'y',
	lb: 'lb',
	rb: 'rb',
	lt: 'lt',
	rt: 'rt',
	l1: 'lb',
	r1: 'rb',
	l2: 'lt',
	r2: 'rt',
	leftshoulder: 'lb',
	rightshoulder: 'rb',
	lefttrigger: 'lt',
	righttrigger: 'rt',
	left_bumper: 'lb',
	right_bumper: 'rb',
	left_trigger: 'lt',
	right_trigger: 'rt',
	back: 'back',
	select: 'back',
	view: 'back',
	start: 'start',
	menu: 'start',
	options: 'start',
	guide: 'guide',
	home: 'guide',
	ls: 'ls',
	rs: 'rs',
	leftstick: 'ls',
	rightstick: 'rs',
	touch: 'touch',
	share: 'share',
	l4: 'l4',
	r4: 'r4',
	l5: 'l5',
	r5: 'r5',
	//SDL d-pad names, as they appear in a gamepad mapping
	dpup: 'up',
	dpdown: 'down',
	dpleft: 'left',
	dpright: 'right',
};

/** Short spellings for keys whose `KeyboardEvent.code` nobody wants to write out. */
const KB_ALIAS: Record<string, string> = {
	esc: 'Escape',
	escape: 'Escape',
	enter: 'Enter',
	space: 'Space',
	tab: 'Tab',
	shift: 'ShiftLeft',
	ctrl: 'ControlLeft',
	control: 'ControlLeft',
	alt: 'AltLeft',
	backspace: 'Backspace',
	del: 'Delete',
	delete: 'Delete',
	ins: 'Insert',
	arrowup: 'ArrowUp',
	arrowdown: 'ArrowDown',
	arrowleft: 'ArrowLeft',
	arrowright: 'ArrowRight',
};

const DIRECTIONS: Direction8[] = ['up', 'upright', 'right', 'downright', 'down', 'downleft', 'left', 'upleft'];

/** Which stick/pad a direction token is about. Longest spellings first — the regex alternates in order. */
const DIR_SOURCE: Record<string, DirectionSource> = {
	left_analog: 'lstick',
	right_analog: 'rstick',
	lstick: 'lstick',
	rstick: 'rstick',
	dpad: 'dpad',
	dp: 'dpad',
	la: 'lstick',
	ra: 'rstick',
	l: 'lstick',
	r: 'rstick',
};

// `<source>` | `<source>_<dir>` | `<source>_double_<dir>`, where <dir> is a name or a numpad digit
const DIR_TOKEN = /^(left_analog|right_analog|lstick|rstick|dpad|dp|la|ra|l|r)(?:_(?:(double)_)?(.+))?$/;

/** `'up'` / `'6'` → a direction; `''` → centred; anything else → not a direction. */
function toDirection(word: string): Direction8 | null | undefined {
	if (!word) return null;
	if ((DIRECTIONS as string[]).includes(word)) return word as Direction8;
	if (/^[1-9]$/.test(word)) return numpadDirection(Number(word));
	return undefined;
}

//resolution==================================================================

const FALLBACK_FONT: FontId = 'xbox-one';

/**
 * The four d-pad slots come from the common sheet instead of the vendor one — that artwork
 * draws a d-pad with one arm lit, where the vendor sheet has only a bare arrow on a chip.
 * (`gamepad_standardizer`'s `getButtonGlyphs` makes the same swap, so a pad drawn from either
 * side of the library looks the same.) It also means `%up%`, `%dpup%` and a mapping that
 * resolved to `dpup` all render identically, which they did not before.
 */
const DPAD_SLOT: Partial<Record<PadSlot, Direction8>> = { up: 'up', down: 'down', left: 'left', right: 'right' };

function padPiece(slot: PadSlot, ctx: GlyphCtx): KeyGlyph {
	const direction = DPAD_SLOT[slot];
	if (direction) return { char: directionGlyphChar('dpad', direction), family: COMMON_FONT_FAMILY };
	return { char: glyphChar(slot), family: fontFamily(ctx.font ?? FALLBACK_FONT) };
}

function kbPiece(code: string): KeyGlyph | undefined {
	const char = kbGlyphChar(code);
	return char ? { char, family: KEYBOARD_FONT_FAMILY } : undefined;
}

/** A concrete key/button name, as a mapping stores it. */
function resolveConcrete(name: string, ctx: GlyphCtx): KeyGlyph | undefined {
	if (ctx.keyboard) return kbPiece(name) ?? kbPiece(KB_ALIAS[name.toLowerCase()] ?? '');
	const slot = PAD_ALIAS[name.toLowerCase()];
	return slot ? padPiece(slot, ctx) : undefined;
}

/** A direction / stick token: `l_up`, `dpad_6`, `l_double_right`, `l3`, `lstick`. */
function resolveDirection(low: string): KeyGlyph | undefined {
	const common = (slot: string): KeyGlyph | undefined => {
		const char = commonGlyphChar(slot as CommonSlot);
		return char ? { char, family: COMMON_FONT_FAMILY } : undefined;
	};

	if (low === 'l3') return { char: stickPressGlyphChar('lstick'), family: COMMON_FONT_FAMILY };
	if (low === 'r3') return { char: stickPressGlyphChar('rstick'), family: COMMON_FONT_FAMILY };

	//a bare direction is the d-pad: `%left%`, `%lr%`
	const bare = toDirection(low);
	if (bare) return { char: directionGlyphChar('dpad', bare), family: COMMON_FONT_FAMILY };
	if (isDirectionCombo(low)) return { char: directionGlyphChar('dpad', low), family: COMMON_FONT_FAMILY };

	const m = DIR_TOKEN.exec(low);
	if (!m) return undefined;
	const source = DIR_SOURCE[m[1]];
	const word = m[3] ?? '';

	if (word === 'press') return source === 'dpad' ? undefined : common(`${source}_press`);

	//an axis rather than a press: `%dpad_lr%`, `%l_all%` — never a double-tap
	if (isDirectionCombo(word)) return { char: directionGlyphChar(source, word), family: COMMON_FONT_FAMILY };

	const direction = toDirection(word);
	if (direction === undefined) return undefined;
	return { char: directionGlyphChar(source, direction, m[2] === 'double'), family: COMMON_FONT_FAMILY };
}

/**
 * Resolve a **concrete** key or button name — what a mapping *stores* (`'KeyW'`, `'Semicolon'`,
 * `'leftshoulder'`, `'dpup'`), not a `%token%`. Use this wherever the thing on screen is a
 * binding rather than a sentence: a remap row, a key chart, a "press X to continue" built from
 * a live mapping.
 *
 * Deliberately skips the action-mapping step of {@link resolveGlyphToken}: the name here *is*
 * the answer already, so an action called `a` must not turn into the A button on its way out.
 *
 * `ctx.keyboard` picks the sheet — key caps when true, the pad family named by `ctx.font`
 * otherwise. {@link glyphCtxForPlayer} fills both in from a controlwrap index.
 */
export function resolveKeyName(name: string, ctx: GlyphCtx = {}): KeyGlyph | undefined {
	const raw = name.trim();
	if (!raw) return undefined;
	return resolveConcrete(raw, ctx) ?? (ctx.keyboard ? undefined : resolveDirection(raw.toLowerCase()));
}

/**
 * A concrete key/button name as lit-html content: its glyph, or the name printed as written
 * when nothing in the vocabulary matches — an unmapped name has to stay *visible*, since a
 * blank cell in a remap panel is indistinguishable from an unbound action.
 */
export function renderKeyName(name: string, ctx: GlyphCtx = {}): unknown {
	ensureFonts();
	const piece = resolveKeyName(name, ctx);
	return piece ? html`<span class="dgu-keyglyph" style="font-family:'${piece.family}'">${piece.char}</span>` : name;
}

/**
 * Resolve one token (the text between the `%`s). Returns `undefined` when nothing in the
 * vocabulary matches — callers print the token as written so the mistake is visible.
 */
export function resolveGlyphToken(token: string, ctx: GlyphCtx = {}): GlyphPiece | undefined {
	const raw = token.trim();
	if (!raw) return undefined;
	const low = raw.toLowerCase();

	//1. the player's own mapping — `%confirm%`, `%attack%`
	if (ctx.mapping) {
		const key = raw in ctx.mapping ? raw : Object.keys(ctx.mapping).find((k) => k.toLowerCase() === low);
		const mapped = key === undefined ? undefined : ctx.mapping[key];
		const first = Array.isArray(mapped) ? mapped[0] : mapped;
		if (first) {
			const piece = resolveConcrete(first, ctx);
			if (piece) return piece;
		}
	}

	//2. directions and stick presses
	const direction = resolveDirection(low);
	if (direction) return direction;

	//3. pad buttons
	const slot = PAD_ALIAS[low];
	if (slot) return padPiece(slot, ctx);

	//4. keyboard keys — exact code first, so `%KeyA%` beats the alias table
	return kbPiece(raw) ?? kbPiece(KB_ALIAS[low] ?? '');
}

//rendering===================================================================

let fontsReady = false;
function ensureFonts(): void {
	if (fontsReady || typeof document === 'undefined') return;
	fontsReady = true;
	installPadFonts();
}

const TOKEN_SPLIT = /%([^%\s]+)%/g;

/**
 * Split `text` into its literal runs and `%token%`s. Exposed for callers that want the pieces
 * rather than markup (a canvas HUD, a test).
 */
export function parseKeyText(text: string, ctx: GlyphCtx = {}): GlyphPiece[] {
	const out: GlyphPiece[] = [];
	let last = 0;
	for (const m of text.matchAll(TOKEN_SPLIT)) {
		if (m.index > last) out.push({ text: text.slice(last, m.index) });
		out.push(resolveGlyphToken(m[1], ctx) ?? { text: m[0] });
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push({ text: text.slice(last) });
	return out;
}

/**
 * `text` with every `%token%` replaced by its glyph, as lit-html content. Glyphs are sized
 * relative to the surrounding text and nudged onto its baseline; style `.dgu-keyglyph` to
 * change that.
 */
export function renderKeyText(text: string, ctx: GlyphCtx = {}): unknown[] {
	ensureFonts();
	return parseKeyText(text, ctx).map((piece) =>
		'text' in piece
			? piece.text
			: html`<span class="dgu-keyglyph" style="font-family:'${piece.family}'">${piece.char}</span>`
	);
}
