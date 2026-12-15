// Which device a hint names: whoever pressed something last, not whoever claimed the title.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ControlWrap, ControllerId, UIInputMode, buttonLayout } from 'controlwrap';
import { hintGlyphCtx, hintPlayerIndex } from '../src/hud/hintDevice';

function stub(main: number, last: number) {
	const cw = ControlWrap.getInstance();
	cw.mainControllerIndex = main;
	Object.defineProperty(cw, 'lastInputIndex', { configurable: true, get: () => last });
}

describe('hintPlayerIndex', () => {
	afterEach(() => {
		const cw = ControlWrap.getInstance();
		delete (cw as unknown as Record<string, unknown>).lastInputIndex;
		cw.mainControllerIndex = -1;
	});

	it('names the pad that pressed last, though a keyboard claimed the title', () => {
		stub(ControllerId.KEYBOARD_1, ControllerId.GAMEPAD_1);
		expect(hintPlayerIndex()).toBe(ControllerId.GAMEPAD_1);
	});

	it('falls back to the claimed controller before anything was pressed', () => {
		stub(ControllerId.GAMEPAD_2, -1);
		expect(hintPlayerIndex()).toBe(ControllerId.GAMEPAD_2);
	});

	it('falls back to the first keyboard when nobody has claimed or pressed anything', () => {
		stub(-1, -1);
		expect(hintPlayerIndex()).toBe(ControllerId.KEYBOARD_1);
	});
});

describe('hintGlyphCtx', () => {
	it('names Escape and CapsLock on a keyboard when every seat has its own keys', () => {
		const cw = ControlWrap.getInstance();
		const mode = cw.uiInputMode;
		const nav = vi.spyOn(cw, 'preserveNavKeys', 'get').mockReturnValue(false);
		const own = vi
			.spyOn(cw, 'renewSystemButtonLayout')
			.mockReturnValue({ layout: buttonLayout.keyboard, mapping: { confirm: 'KeyF' } } as never);
		cw.uiInputMode = UIInputMode.multi;
		try {
			expect(hintGlyphCtx(ControllerId.KEYBOARD_1).mapping).toEqual({
				confirm: 'KeyF',
				escape: 'Escape',
				info: 'CapsLock',
			});
		} finally {
			cw.uiInputMode = mode;
			nav.mockRestore();
			own.mockRestore();
		}
	});
});
