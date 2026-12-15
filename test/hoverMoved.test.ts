// Hovering selects; a page moving under a mouse that lies still does not. Browsers fire
// `mouseover` for both — the second with the position of the last `mousemove`.
import { describe, it, expect, beforeEach } from 'vitest';
import { DguScreen } from '../src/containers/DguScreen';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';
import { html } from 'lit-html';

class Screen extends DguScreen {
	static readonly tag = 'hm-screen';
}
class List extends DguListContainer {
	static readonly tag = 'hm-list';
}
class Btn extends DguButton {
	static readonly tag = 'hm-btn';
	render() {
		return html`${this.content}`;
	}
}
register(Screen as never);
register(List as never);
register(Btn as never);

const tick = () => new Promise((r) => setTimeout(r, 0));
const mouse = (type: string, clientX: number, clientY: number) =>
	new MouseEvent(type, { bubbles: true, clientX, clientY });

describe('hover selection', () => {
	let uim: UIMaster;
	let btns: Btn[];

	beforeEach(async () => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);
		const screen = document.createElement(Screen.tag) as Screen;
		const list = document.createElement(List.tag) as List;
		btns = [0, 1, 2].map(() => document.createElement(Btn.tag) as Btn);
		list.append(...btns);
		screen.appendChild(list);
		await uim.showMain(screen as never);
		await tick();
		await tick();
	});

	it('selects the control the mouse moved onto', () => {
		btns[0]!.dispatchEvent(mouse('mousemove', 10, 10));
		btns[2]!.dispatchEvent(mouse('mouseover', 10, 90)); // before its own mousemove, as browsers do
		expect(uim.activeComponent).toBe(btns[2] as never);
	});

	it('ignores a control that slid under a resting mouse', () => {
		btns[0]!.dispatchEvent(mouse('mouseover', 10, 10));
		btns[0]!.dispatchEvent(mouse('mousemove', 10, 10));
		btns[1]!.active = true; // a pad moved the selection, and the list scrolled to follow it
		btns[2]!.dispatchEvent(mouse('mouseover', 10, 10));
		expect(uim.activeComponent).toBe(btns[1] as never);
	});
});
