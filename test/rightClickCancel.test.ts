// Right-click is cancel — the mouse's half of the confirm/cancel pair.
//
// A mouse could press things and nothing else: every screen's cancel exists as a *gesture* (back
// out of the colour I am holding, the CPU seat I am standing on, the panel I opened), and a
// mouse-only player had no way to make it. Right-click is that gesture, routed as an ordinary
// synthetic cancel tap so it walks the same chain a real press walks — which is what makes the
// cancel *stacks* screens implement keep working with no per-screen mouse code.
import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import type { Input } from 'controlwrap';
import { DguScreen } from '../src/containers/DguScreen';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class Screen extends DguScreen {
	static readonly tag = 'rc-screen';
	cancels = 0;
	captureInput(ip: Input): boolean {
		if (ip.ui_tap.includes('cancel')) {
			this.cancels++;
			return true;
		}
		return false;
	}
}
/** Takes cancel itself, the way a control that owns an "undo" does. */
class Greedy extends DguButton {
	static readonly tag = 'rc-greedy';
	cancels = 0;
	captureInput(ip: Input): boolean {
		if (ip.ui_tap.includes('cancel')) {
			this.cancels++;
			return true;
		}
		return super.captureInput(ip);
	}
	render() {
		return html`${this.content}`;
	}
}
/** Declines everything, so the press bubbles past it to the screen. */
class Plain extends DguButton {
	static readonly tag = 'rc-plain';
	render() {
		return html`${this.content}`;
	}
}
register(Greedy as never);
register(Plain as never);
register(Screen as never);

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

async function setup(btnTag: string) {
	document.body.innerHTML = '';
	const div = document.createElement('div');
	document.body.appendChild(div);
	const uim = UIMaster.create(div as HTMLDivElement);
	const screen = document.createElement(Screen.tag) as Screen;
	const btn = document.createElement(btnTag) as DguButton;
	btn.textContent = 'x';
	screen.appendChild(btn);
	await uim.showMain(screen as never);
	await tick();
	await frame();
	(btn as unknown as { active: boolean }).active = true;
	await tick();
	return { uim, screen, btn, root: div.firstElementChild as HTMLElement };
}

const rightClick = (el: Element) =>
	el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));

describe('right-click is cancel', () => {
	beforeEach(() => UIMaster._resetForTest());

	it('reaches the control the cursor is on, exactly as a cancel press does', async () => {
		const { btn } = await setup(Greedy.tag);
		rightClick(btn);
		expect((btn as unknown as Greedy).cancels).toBe(1);
	});

	it('bubbles to the screen when the control declines it — the cancel stack, unchanged', async () => {
		const { screen, btn } = await setup(Plain.tag);
		rightClick(btn);
		expect(screen.cancels).toBe(1);
	});

	it('suppresses the native menu', async () => {
		const { btn } = await setup(Plain.tag);
		const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
		btn.dispatchEvent(ev);
		expect(ev.defaultPrevented).toBe(true);
	});

	it('can be turned off without giving the native menu back', async () => {
		const { uim, screen, btn } = await setup(Plain.tag);
		uim.rightClickCancels = false;
		rightClick(btn);
		expect(screen.cancels).toBe(0);
		expect(uim.disableContextMenu).toBe(true);
	});

	/** An element with a real context action stops the event, so it is not also a cancel. */
	it('yields to an element that has its own context handler', async () => {
		const { screen, btn } = await setup(Plain.tag);
		(btn as unknown as { onContext: () => void }).onContext = () => {};
		rightClick(btn);
		expect(screen.cancels).toBe(0);
	});
});
