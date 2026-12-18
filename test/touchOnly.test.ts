// A player using touch alone is shown no key glyphs and no hint bar.
import { describe, it, expect, beforeAll } from 'vitest';
import { ControllerId, type InputGroup } from 'controlwrap';
import { hintsSuppressed } from '../src/hud/hintDevice';
import { isTouchOnly, noteControllerInput, setTouchOnly, watchTouchOnly, TOUCH_ATTRIBUTE } from '../src/hud/touchOnly';

function pointer(pointerType: string): void {
	const e = new Event('pointerdown', { bubbles: true }) as Event & { pointerType: string };
	Object.defineProperty(e, 'pointerType', { value: pointerType });
	document.body.dispatchEvent(e);
}

function inputs(index: number, tapped: boolean): InputGroup {
	const ip = { ui_tap: tapped ? ['confirm'] : [], ui_pressing: [], ui_repeat: [] };
	return { player: { [index]: ip } } as unknown as InputGroup;
}

describe('touch-only mode', () => {
	beforeAll(() => watchTouchOnly());

	it('starts on a touch, marks the page, and silences the hint bars', () => {
		pointer('touch');
		expect(isTouchOnly()).toBe(true);
		expect(document.documentElement.hasAttribute(TOUCH_ATTRIBUTE)).toBe(true);
		expect(hintsSuppressed()).toBe(true);
	});

	it('ends on a mouse press or a key', () => {
		pointer('touch');
		pointer('mouse');
		expect(isTouchOnly()).toBe(false);
		pointer('touch');
		document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', bubbles: true }));
		expect(isTouchOnly()).toBe(false);
		expect(document.documentElement.hasAttribute(TOUCH_ATTRIBUTE)).toBe(false);
	});

	it('is kept while typing into a text box with the on-screen keyboard', () => {
		pointer('touch');
		const box = document.body.appendChild(document.createElement('input'));
		box.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', bubbles: true }));
		expect(isTouchOnly()).toBe(true);
		box.remove();
	});

	it('ends on a gamepad press, but not on the on-screen pad', () => {
		setTouchOnly(true);
		noteControllerInput(inputs(ControllerId.VIRTUAL, true));
		expect(isTouchOnly()).toBe(true);
		noteControllerInput(inputs(ControllerId.GAMEPAD_1, false));
		expect(isTouchOnly()).toBe(true);
		noteControllerInput(inputs(ControllerId.GAMEPAD_1, true));
		expect(isTouchOnly()).toBe(false);
	});
});
