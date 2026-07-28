import { describe, expect, it } from 'vitest';
import {
	COMMON_FONT_FAMILY,
	KEYBOARD_FONT_FAMILY,
	commonGlyphChar,
	fontFamily,
	glyphChar,
	kbGlyphChar,
	stickPressGlyphChar,
} from 'gamepad_fonts';
import { parseKeyText, resolveGlyphToken } from '../src/hud/keyGlyph';

/** The glyph a token resolves to, or undefined when it resolved to nothing. */
const charOf = (token: string, ctx = {}) => {
	const piece = resolveGlyphToken(token, ctx);
	return piece && 'char' in piece ? piece.char : undefined;
};
const familyOf = (token: string, ctx = {}) => {
	const piece = resolveGlyphToken(token, ctx);
	return piece && 'family' in piece ? piece.family : undefined;
};

describe('pad button tokens', () => {
	it('resolves slots and their common spellings', () => {
		expect(charOf('a')).toBe(glyphChar('a'));
		expect(charOf('Y')).toBe(glyphChar('y'));
		expect(charOf('right_trigger')).toBe(glyphChar('rt'));
		expect(charOf('r2')).toBe(glyphChar('rt'));
		expect(charOf('cross')).toBe(glyphChar('a'));
		expect(charOf('start')).toBe(glyphChar('start'));
	});

	it('draws them in the family the context names', () => {
		expect(familyOf('a')).toBe(fontFamily('xbox-one'));
		expect(familyOf('a', { font: 'playstation' })).toBe(fontFamily('playstation'));
	});
});

describe('direction tokens', () => {
	it('treats a bare direction as the d-pad', () => {
		expect(charOf('left')).toBe(commonGlyphChar('dpad_left'));
		expect(familyOf('left')).toBe(COMMON_FONT_FAMILY);
	});

	it('reads fighting-game numpad notation', () => {
		expect(charOf('dpad_6')).toBe(commonGlyphChar('dpad_right'));
		expect(charOf('dpad_2')).toBe(commonGlyphChar('dpad_down'));
		expect(charOf('dpad_5')).toBe(commonGlyphChar('dpad'));
		expect(charOf('dpad_6')).toBe(charOf('dpad_right'));
	});

	it('resolves each stick, by any of its spellings', () => {
		expect(charOf('l_up')).toBe(commonGlyphChar('lstick_up'));
		expect(charOf('lstick_up')).toBe(commonGlyphChar('lstick_up'));
		expect(charOf('left_analog_up')).toBe(commonGlyphChar('lstick_up'));
		expect(charOf('r_8')).toBe(commonGlyphChar('rstick_up'));
		expect(charOf('l')).toBe(commonGlyphChar('lstick'));
	});

	it('resolves double taps', () => {
		expect(charOf('L_double_right')).toBe(commonGlyphChar('lstick_right2'));
		expect(charOf('dpad_double_6')).toBe(commonGlyphChar('dpad_right2'));
		//only the four cardinals have a double-tap glyph
		expect(charOf('L_double_upright')).toBe(commonGlyphChar('lstick_upright'));
	});

	it('resolves stick presses', () => {
		expect(charOf('L3')).toBe(stickPressGlyphChar('lstick'));
		expect(charOf('R3')).toBe(stickPressGlyphChar('rstick'));
		//`ls` is still the vendor sheet's stick-click *button*
		expect(charOf('ls')).toBe(glyphChar('ls'));
	});
});

describe('keyboard tokens', () => {
	it('resolves codes and short spellings', () => {
		expect(charOf('KeyW')).toBe(kbGlyphChar('KeyW'));
		expect(charOf('Enter')).toBe(kbGlyphChar('Enter'));
		expect(charOf('Esc')).toBe(kbGlyphChar('Escape'));
		expect(familyOf('KeyW')).toBe(KEYBOARD_FONT_FAMILY);
	});

	it('lets a pad button win the spellings they share', () => {
		//`%a%` is the A button; the keyboard key is `%KeyA%`
		expect(charOf('a')).toBe(glyphChar('a'));
		expect(charOf('KeyA')).toBe(kbGlyphChar('KeyA'));
	});
});

describe('action tokens resolved through a mapping', () => {
	it('draws a pad player their own button', () => {
		const ctx = { mapping: { confirm: 'a', special: 'rightshoulder' }, font: 'playstation' as const };
		expect(charOf('confirm', ctx)).toBe(glyphChar('a'));
		expect(familyOf('confirm', ctx)).toBe(fontFamily('playstation'));
		//SDL spellings out of a gamepad mapping still land on the right slot
		expect(charOf('special', ctx)).toBe(glyphChar('rb'));
	});

	it('draws a keyboard player their own key cap', () => {
		const ctx = { mapping: { confirm: 'Space', attack: ['KeyF', 'KeyG'] }, keyboard: true };
		expect(charOf('confirm', ctx)).toBe(kbGlyphChar('Space'));
		//a multi-key binding shows the first
		expect(charOf('attack', ctx)).toBe(kbGlyphChar('KeyF'));
	});

	it('falls through to the plain vocabulary when the action is unmapped', () => {
		expect(charOf('a', { mapping: { confirm: 'b' } })).toBe(glyphChar('a'));
	});
});

describe('parseKeyText', () => {
	it('splits literals from tokens', () => {
		const pieces = parseKeyText('請按 %y% 攻擊');
		expect(pieces).toHaveLength(3);
		expect(pieces[0]).toEqual({ text: '請按 ' });
		expect(pieces[1]).toMatchObject({ char: glyphChar('y') });
		expect(pieces[2]).toEqual({ text: ' 攻擊' });
	});

	it('prints an unknown token as written, rather than dropping it', () => {
		expect(parseKeyText('%nope%')).toEqual([{ text: '%nope%' }]);
	});

	it('leaves a bare percent alone', () => {
		expect(parseKeyText('100% done')).toEqual([{ text: '100% done' }]);
	});
});
