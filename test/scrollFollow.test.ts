// Cursor-follow: the scroll viewport keeps the *selected element* in view, and gives the view up
// to a reader who scrolls it themselves until the next press.
//
// happy-dom has no layout engine, so the wrapper's geometry and every row's box are stubbed.
import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import type { Input, InputGroup } from 'controlwrap';
import { DguScreen } from '../src/containers/DguScreen';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguScrollContainer } from '../src/containers/DguScrollContainer';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class Screen extends DguScreen {
	static readonly tag = 'sf-screen';
}
class List extends DguListContainer {
	static readonly tag = 'sf-list';
}
class Scroll extends DguScrollContainer {
	static readonly tag = 'sf-scroll';
	render() {
		return html`<div class="dgu-scroll-wrapper">${this.content}</div>`;
	}
}
class Btn extends DguButton {
	static readonly tag = 'sf-btn';
	render() {
		return html`${this.content}`;
	}
}
register(Screen as never);
register(List as never);
register(Scroll as never);
register(Btn as never);

const tick = () => new Promise((r) => setTimeout(r, 0));
const empty = (): Input => ({ ui_tap: [], ui_pressing: [], ui_repeat: [] });
const press = (button: string): InputGroup =>
	({ ui: { ...empty(), ui_tap: [button] }, system: empty(), player: {} }) as unknown as InputGroup;

const ROW = 40;
const VIEW = 100;

/** A 100px viewport over `rows` 40px rows, with a writable scrollTop. */
function stubGeometry(el: Scroll, rows: HTMLElement[]) {
	const wrapper = el.querySelector('.dgu-scroll-wrapper') as HTMLElement;
	let scrollTop = 0;
	const content = rows.length * ROW;
	Object.defineProperties(wrapper, {
		clientHeight: { get: () => VIEW },
		scrollHeight: { get: () => content },
		clientWidth: { get: () => 100 },
		scrollWidth: { get: () => 100 },
		scrollLeft: { get: () => 0, set: () => {} },
		scrollTop: { get: () => scrollTop, set: (v: number) => (scrollTop = v) },
		offsetHeight: { get: () => VIEW },
	});
	wrapper.getBoundingClientRect = () => ({ top: 0, height: VIEW }) as DOMRect;
	rows.forEach((row, i) => {
		row.getBoundingClientRect = () => ({ top: i * ROW - scrollTop, height: ROW }) as DOMRect;
	});
	return { at: () => scrollTop, set: (v: number) => (scrollTop = v) };
}

describe('scroll cursor-follow', () => {
	let uim: UIMaster;

	beforeEach(() => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);
	});

	/** screen > scroll > list > 6 buttons: the rows are not the scroll container's own children. */
	async function nested() {
		const screen = document.createElement(Screen.tag) as Screen;
		const scroll = document.createElement(Scroll.tag) as Scroll;
		const list = document.createElement(List.tag) as List;
		const btns = Array.from({ length: 6 }, (_, i) => {
			const b = document.createElement(Btn.tag) as Btn;
			b.textContent = `r${i}`;
			return b;
		});
		list.append(...btns);
		scroll.appendChild(list);
		screen.appendChild(scroll);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		const geom = stubGeometry(scroll, btns);
		list.getBoundingClientRect = () => ({ top: -geom.at(), height: btns.length * ROW }) as DOMRect;
		return { scroll, list, btns, geom };
	}

	it('follows a row inside a nested list, not the list', async () => {
		const { btns, geom } = await nested();
		for (let i = 0; i < 4; i++) uim.frameUpdate(press('down'));
		expect(uim.activeComponent).toBe(btns[4] as never);
		expect(geom.at()).toBe(5 * ROW - VIEW); // row 4's bottom edge on the viewport's

		uim.frameUpdate(press('up'));
		uim.frameUpdate(press('up'));
		uim.frameUpdate(press('up'));
		expect(uim.activeComponent).toBe(btns[1] as never);
		expect(geom.at()).toBe(ROW); // row 1's top edge on the viewport's
	});

	it('keeps the reader’s view through a re-render after a touch swipe to the bottom', async () => {
		const { scroll, btns, geom } = await nested();
		btns[0]!.dispatchEvent(new Event('touchstart', { bubbles: true }));
		geom.set(btns.length * ROW - VIEW); // the swipe itself: native scrolling
		(scroll as unknown as { requestUpdate(): void }).requestUpdate();
		await tick();
		await tick();
		expect(geom.at()).toBe(btns.length * ROW - VIEW);
	});

	it('a touch on a half-visible row selects it without moving the list', async () => {
		const { btns, geom } = await nested();
		btns[2]!.dispatchEvent(new Event('touchstart', { bubbles: true }));
		expect(uim.activeComponent).toBe(btns[2] as never);
		expect(geom.at()).toBe(0);
	});

	it('gives the view back to the cursor on the next press', async () => {
		const { btns, geom } = await nested();
		btns[0]!.dispatchEvent(new Event('wheel', { bubbles: true }));
		geom.set(btns.length * ROW - VIEW);
		uim.frameUpdate(press('down'));
		expect(uim.activeComponent).toBe(btns[1] as never);
		expect(geom.at()).toBe(0);
	});

	it('…even when that press has nowhere to move the cursor', async () => {
		const { btns, geom } = await nested();
		btns[0]!.dispatchEvent(new Event('wheel', { bubbles: true }));
		geom.set(btns.length * ROW - VIEW);
		uim.frameUpdate(press('up'));
		expect(uim.activeComponent).toBe(btns[0] as never);
		expect(geom.at()).toBe(0);
	});
});
