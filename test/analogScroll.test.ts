// `ui_scroll` (a pad's right stick): it moves the *view*, the d-pad moves the cursor.
//
// A long panel used to be unreadable on a pad — the only way down a forty-row key map was to
// walk the cursor through every row, and a screen with nothing selectable on it could not be
// scrolled at all. This is the wheel a pad never had, and it belongs to exactly one container
// per frame: the innermost scrollable one the cursor is standing in, which is what keeps two
// lists side by side, and a modal over a menu, from all moving at once. It keeps it at the end
// of the list too — the view stops at the bottom rather than wrapping or jumping elsewhere.
//
// happy-dom has no layout engine, so each wrapper's geometry is stubbed (see `stubScroll`).
import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import type { Input, InputGroup } from 'controlwrap';
import { DguScreen } from '../src/containers/DguScreen';
import { DguPanel } from '../src/containers/DguPanel';
import { DguScrollContainer } from '../src/containers/DguScrollContainer';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';
import { PRIMARY, withParticipant } from '../src/core/participants';

class Screen extends DguScreen {
	static readonly tag = 'as-screen';
}
class Panel extends DguPanel {
	static readonly tag = 'as-panel';
}
class Scroll extends DguScrollContainer {
	static readonly tag = 'as-scroll';
	render() {
		return html`<div class="dgu-scroll-wrapper">${this.content}</div>`;
	}
}
class Btn extends DguButton {
	static readonly tag = 'as-btn';
	render() {
		return html`${this.content}`;
	}
}
register(Screen as never);
register(Panel as never);
register(Scroll as never);
register(Btn as never);

const tick = () => new Promise((r) => setTimeout(r, 0));
const empty = (): Input => ({ ui_tap: [], ui_pressing: [], ui_repeat: [] });

/** A frame asking to scroll `y` (-1 = up) on the shared UI channel. */
const stick = (y: number): InputGroup =>
	({ ui: { ...empty(), ui_scroll: { x: 0, y } }, system: empty(), player: {} }) as unknown as InputGroup;

/** A frame where `button` is tapped on the shared UI channel. */
const press = (button: string): InputGroup =>
	({ ui: { ...empty(), ui_tap: [button] }, system: empty(), player: {} }) as unknown as InputGroup;

/** The same, arriving on one player's own channel (the multi-seat path). */
const playerStick = (player: Record<number, number>): InputGroup =>
	({
		ui: empty(),
		system: empty(),
		player: Object.fromEntries(
			Object.entries(player).map(([i, y]) => [i, { ...empty(), ui_scroll: { x: 0, y } }])
		),
	}) as unknown as InputGroup;

/** Give a scroll container's wrapper a viewport/content size and a writable scrollTop. */
function stubScroll(s: Scroll, { view = 100, content = 400 } = {}) {
	const wrapper = s.querySelector('.dgu-scroll-wrapper') as HTMLElement;
	let scrollTop = 0;
	Object.defineProperties(wrapper, {
		clientHeight: { get: () => view },
		scrollHeight: { get: () => content },
		clientWidth: { get: () => 100 },
		scrollWidth: { get: () => 100 },
		scrollLeft: { get: () => 0, set: () => {} },
		scrollTop: { get: () => scrollTop, set: (v: number) => (scrollTop = v) },
	});
	return { at: () => scrollTop, set: (v: number) => (scrollTop = v) };
}

/**
 * Boxes for `keepInView` (cursor-follow), which measures rather than assumes: 40px rows stacked
 * from the top of the content, inside a 100px viewport at y=0 with no root scale. Without these
 * every rect is 0×0 and cursor-follow bails out — i.e. a test that means to watch it fight the
 * stick would quietly be watching nothing at all.
 */
function stubBoxes(el: Scroll, btns: Btn[], at: () => number) {
	const wrapper = el.querySelector('.dgu-scroll-wrapper') as HTMLElement;
	wrapper.getBoundingClientRect = () => ({ top: 0, height: 100 }) as DOMRect;
	Object.defineProperty(wrapper, 'offsetHeight', { configurable: true, get: () => 100 });
	btns.forEach((b, i) => {
		b.getBoundingClientRect = () => ({ top: i * 40 - at(), height: 40 }) as DOMRect;
	});
}

/** One scroll container of `rows` buttons, appended to `parent`. */
function makeScroll(parent: HTMLElement, rows = 3): { el: Scroll; btns: Btn[] } {
	const el = document.createElement(Scroll.tag) as Scroll;
	const btns = Array.from({ length: rows }, (_, i) => {
		const b = document.createElement(Btn.tag) as Btn;
		b.textContent = `r${i}`;
		return b;
	});
	el.append(...btns);
	parent.appendChild(el);
	return { el, btns };
}

describe('right-stick scrolling', () => {
	let uim: UIMaster;

	beforeEach(() => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);
		uim.analogScrollSpeed = 20;
	});

	async function oneScroll() {
		const screen = document.createElement(Screen.tag) as Screen;
		const { el, btns } = makeScroll(screen);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		return { screen, el, btns, geom: stubScroll(el) };
	}

	it('scrolls the container the cursor is in', async () => {
		const { geom } = await oneScroll();
		uim.frameUpdate(stick(1));
		expect(geom.at()).toBe(20);
	});

	it('scales with how far the stick is pushed, and goes both ways', async () => {
		const { geom } = await oneScroll();
		uim.frameUpdate(stick(0.5));
		expect(geom.at()).toBe(10);
		uim.frameUpdate(stick(-1));
		expect(geom.at()).toBe(0);
	});

	it('stops at both ends instead of running past them', async () => {
		const { geom } = await oneScroll();
		uim.frameUpdate(stick(-1));
		expect(geom.at()).toBe(0);
		geom.set(295);
		uim.frameUpdate(stick(1));
		expect(geom.at()).toBe(300); // content 400 − viewport 100
	});

	// The end is a hard stop, not a hand-off and not a wrap: hold the stick down at the bottom of
	// a list and the list stays at the bottom, however long you hold it.
	it('stays at the bottom while the stick is still held there', async () => {
		const { geom } = await oneScroll();
		geom.set(300);
		for (let i = 0; i < 5; i++) uim.frameUpdate(stick(1));
		expect(geom.at()).toBe(300);
	});

	// Cursor-follow re-asserts the selected row on **every re-render** (DguParent.updated →
	// autoFindCursor → setCursor with the same child). Reading to the bottom of a panel and having
	// anything at all re-render — in the keyboard settings, the "more below" cue going away as the
	// last row appears — snapped the view back up to a row deliberately scrolled past.
	it('is not dragged back to the cursor by a re-render', async () => {
		const { el, btns, geom } = await oneScroll();
		stubBoxes(el, btns, geom.at); // the cursor is on row 0, at the very top

		uim.frameUpdate(stick(1));
		uim.frameUpdate(stick(1));
		expect(geom.at()).toBe(40);

		(el as unknown as { requestUpdate(): void }).requestUpdate();
		await tick();
		await tick();
		expect(geom.at()).toBe(40);
	});

	it('is not dragged back at the very bottom either, where nothing is moving', async () => {
		const { el, btns, geom } = await oneScroll();
		stubBoxes(el, btns, geom.at);
		geom.set(280);
		uim.frameUpdate(stick(1)); // reaches 300 and pins there
		uim.frameUpdate(stick(1)); // asks again, moves nothing — still the reader's view
		(el as unknown as { requestUpdate(): void }).requestUpdate();
		await tick();
		await tick();
		expect(geom.at()).toBe(300);
	});

	// …and the way back is the obvious one: press, and the view goes to the selection.
	it('gives the view back to the cursor on the next press', async () => {
		const { el, btns, geom } = await oneScroll();
		stubBoxes(el, btns, geom.at);

		el.setCursor(btns[2] as never, false); // park the selection on the third row
		geom.set(0);

		for (let i = 0; i < 3; i++) uim.frameUpdate(stick(1));
		expect(geom.at()).toBe(60); // read past it with the stick

		uim.frameUpdate(press('up')); // the selection moves to the second row…
		expect(uim.activeComponent).toBe(btns[1] as never);
		expect(geom.at()).toBe(40); // …and the view follows it again
	});

	it('never moves the selection', async () => {
		const { btns, geom } = await oneScroll();
		expect(uim.activeComponent).toBe(btns[0] as never);
		uim.frameUpdate(stick(1));
		expect(geom.at()).toBe(20);
		expect(uim.activeComponent).toBe(btns[0] as never);
	});

	it('does nothing when the content already fits', async () => {
		const screen = document.createElement(Screen.tag) as Screen;
		const { el } = makeScroll(screen);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		const geom = stubScroll(el, { view: 400, content: 400 });
		uim.frameUpdate(stick(1));
		expect(geom.at()).toBe(0);
	});

	it('with two scrollable containers, only the cursor’s one moves', async () => {
		const screen = document.createElement(Screen.tag) as Screen;
		const left = makeScroll(screen);
		const right = makeScroll(screen);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		const l = stubScroll(left.el);
		const r = stubScroll(right.el);

		uim.frameUpdate(stick(1));
		expect(l.at()).toBe(20);
		expect(r.at()).toBe(0);

		// move the cursor into the second one; the stick follows it
		uim.setActiveComponent(right.btns[0] as never);
		uim.frameUpdate(stick(1));
		expect(l.at()).toBe(20);
		expect(r.at()).toBe(20);
	});

	it('leaves the screen under an open modal alone', async () => {
		const screen = document.createElement(Screen.tag) as Screen;
		const under = makeScroll(screen);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		const below = stubScroll(under.el);

		const panel = document.createElement(Panel.tag) as Panel;
		const over = makeScroll(panel);
		await uim.showPanel(panel as never);
		await tick();
		await tick();
		const above = stubScroll(over.el);

		uim.frameUpdate(stick(1));
		expect(above.at()).toBe(20);
		expect(below.at()).toBe(0);
	});

	it('keeps the innermost container even when it is pinned at its end', async () => {
		const screen = document.createElement(Screen.tag) as Screen;
		const outer = makeScroll(screen, 0);
		const inner = makeScroll(outer.el, 3);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		const out = stubScroll(outer.el);
		const inn = stubScroll(inner.el);

		uim.frameUpdate(stick(1));
		expect(inn.at()).toBe(20); // innermost wins
		expect(out.at()).toBe(0);

		inn.set(300); // inner at its end — and it keeps the input
		uim.frameUpdate(stick(1));
		expect(inn.at()).toBe(300);
		expect(out.at()).toBe(0);
	});

	// The one thing that *is* skipped: a container that does not scroll at all. `dgu-grid` is a
	// scroll container by inheritance and usually sits inside a real one with its overflow off —
	// if it took the input, nothing on the panel would move.
	it('skips a nested container whose content fits, so the real one still scrolls', async () => {
		const screen = document.createElement(Screen.tag) as Screen;
		const outer = makeScroll(screen, 0);
		const inner = makeScroll(outer.el, 3);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		const out = stubScroll(outer.el);
		stubScroll(inner.el, { view: 300, content: 300 });

		uim.frameUpdate(stick(1));
		expect(out.at()).toBe(20);
	});

	it('scrolls a screen with nothing selectable on it at all', async () => {
		const screen = document.createElement(Screen.tag) as Screen;
		const { el } = makeScroll(screen, 0);
		el.appendChild(document.createTextNode('plain content'));
		await uim.showMain(screen as never);
		await tick();
		await tick();
		const geom = stubScroll(el);
		expect(uim.activeComponent).toBeUndefined();

		uim.frameUpdate(stick(1));
		expect(geom.at()).toBe(20);
	});

	it('gives each seat their own stick and their own container', async () => {
		const screen = document.createElement(Screen.tag) as Screen;
		const left = makeScroll(screen);
		const right = makeScroll(screen);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		const l = stubScroll(left.el);
		const r = stubScroll(right.el);

		uim.addParticipant({ id: PRIMARY, label: 'P0', color: '#f00', local: true, controllerIndex: 0 });
		uim.addParticipant({ id: 'P1', label: 'P1', color: '#0f0', local: true, controllerIndex: 1 });
		await tick();
		await tick();
		withParticipant(PRIMARY, () => uim.setActiveComponent(left.btns[0] as never));
		withParticipant('P1', () => uim.setActiveComponent(right.btns[0] as never));
		await tick();

		uim.frameUpdate(playerStick({ 0: 1 }));
		expect(l.at()).toBe(20);
		expect(r.at()).toBe(0);

		uim.frameUpdate(playerStick({ 1: 1 }));
		expect(l.at()).toBe(20);
		expect(r.at()).toBe(20);

		// …and both at once is two scrolls, not a fight over one
		uim.frameUpdate(playerStick({ 0: 1, 1: -1 }));
		expect(l.at()).toBe(40);
		expect(r.at()).toBe(0);
	});
});
