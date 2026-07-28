// The seam between controlwrap and the token vocabulary: given a real ControlWrap set up the
// way a game sets it up, `%confirm%` / `%up%` must come back as that player's actual bindings.
import { describe, expect, it, beforeAll } from 'vitest';
import { ControlWrap, ControllerId } from 'controlwrap';
import { kbGlyphChar } from 'gamepad_fonts';
import { glyphCtxForPlayer, glyphCtxForType } from '../src/hud/keyGlyphPlayer';
import { parseKeyText } from '../src/hud/keyGlyph';

const charAt = (pieces: ReturnType<typeof parseKeyText>, i: number) => {
	const piece = pieces[i];
	return piece && 'char' in piece ? piece.char : undefined;
};

describe('glyphCtxForType', () => {
	it('maps the spellings a game writes onto font ids', () => {
		expect(glyphCtxForType('ps').font).toBe('playstation');
		expect(glyphCtxForType('PS').font).toBe('playstation');
		expect(glyphCtxForType('switch').font).toBe('switch');
		expect(glyphCtxForType('xbox360').font).toBe('xbox-360');
		expect(glyphCtxForType('keyboard')).toEqual({ keyboard: true });
		expect(glyphCtxForType(undefined)).toEqual({});
	});
});

describe('glyphCtxForPlayer', () => {
	beforeAll(() => {
		ControlWrap.getInstance().wrappedInit({
			requirement: {
				direction: { dpad: true, analog: 1 },
				button: ['attack'],
				ui_optional: ['cancel'],
				ui_pair: { confirm: 'attack' },
			},
			defaultGamePadmapping: { attack: 'a' },
			defaultKeyboardmappings: [
				{ up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', attack: 'Space', cancel: 'ShiftLeft' },
			],
		});
	});

	it("resolves a keyboard player's actions to the keys they have bound", () => {
		const ctx = glyphCtxForPlayer(ControllerId.KEYBOARD_1);
		expect(ctx.keyboard).toBe(true);
		//`confirm` is paired to `attack`, which is bound to Space
		expect(charAt(parseKeyText('%confirm%', ctx), 0)).toBe(kbGlyphChar('Space'));
		expect(charAt(parseKeyText('%cancel%', ctx), 0)).toBe(kbGlyphChar('ShiftLeft'));
		expect(charAt(parseKeyText('%attack%', ctx), 0)).toBe(kbGlyphChar('Space'));
		expect(charAt(parseKeyText('%up%', ctx), 0)).toBe(kbGlyphChar('KeyW'));
	});

	it('falls back to a bare context for an index with no controller', () => {
		expect(glyphCtxForPlayer(ControllerId.GAMEPAD_4)).toEqual({});
	});

	it('lets an explicit type override the device font', () => {
		expect(glyphCtxForPlayer(ControllerId.KEYBOARD_1, 'ps').keyboard).toBe(true);
	});
});
