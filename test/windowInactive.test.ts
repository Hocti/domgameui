// A window without focus is a window nobody is driving. The keyboard and the mouse already know
// that — an unfocused window is sent no events — but a gamepad is polled, so a pad resting on a
// button keeps pressing buttons in a game the player has alt-tabbed away from. controlwrap stops
// that at the source; UIMaster stops it again here, for a host that feeds frameUpdate from
// somewhere else.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { html } from 'lit-html';
import type { Input, InputGroup } from 'controlwrap';
import { DguScreen } from '../src/containers/DguScreen';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class Screen extends DguScreen {
	static readonly tag = 'inactive-screen';
}
class Btn extends DguButton {
	static readonly tag = 'inactive-btn';
	pressed = 0;
	onPress() {
		this.pressed++;
		return true;
	}
	render() {
		return html`${this.content}`;
	}
}
register(Screen as never);
register(Btn as never);

const tick = () => new Promise((r) => setTimeout(r, 0));
const tap = (button: string): Input => ({ ui_tap: [button], ui_pressing: [], ui_repeat: [] });
const empty = (): Input => ({ ui_tap: [], ui_pressing: [], ui_repeat: [] });
const group = (button: string): InputGroup =>
	({ ui: tap(button), system: empty(), player: {} }) as unknown as InputGroup;

describe('UIMaster.ignoreInputWhenWindowInactive', () => {
	let uim: UIMaster;
	let btn: Btn;
	let focused = true;
	const realHasFocus = document.hasFocus;

	beforeEach(async () => {
		focused = true;
		document.hasFocus = () => focused;
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);

		const screen = document.createElement(Screen.tag) as Screen;
		btn = document.createElement(Btn.tag) as Btn;
		btn.textContent = 'play';
		screen.appendChild(btn);
		await uim.showMain(screen as never);
		await tick();
		await tick();
	});

	afterEach(() => {
		document.hasFocus = realHasFocus;
	});

	it('is on by default', () => {
		expect(uim.ignoreInputWhenWindowInactive).toBe(true);
	});

	it('takes input while the window has focus', () => {
		uim.frameUpdate(group('confirm'));
		expect(btn.pressed).toBe(1);
	});

	it('drops input while the window is inactive', () => {
		focused = false;
		uim.frameUpdate(group('confirm'));
		expect(btn.pressed).toBe(0);
		focused = true;
		uim.frameUpdate(group('confirm'));
		expect(btn.pressed).toBe(1);
	});

	it('can be switched off for a UI meant to be driven unfocused', () => {
		uim.ignoreInputWhenWindowInactive = false;
		focused = false;
		uim.frameUpdate(group('confirm'));
		expect(btn.pressed).toBe(1);
	});

	it('leaves the synthetic path alone — a click focuses the window it lands in', () => {
		focused = false;
		expect(uim.sendUITap('confirm')).toBe(true);
		expect(btn.pressed).toBe(1);
	});
});
