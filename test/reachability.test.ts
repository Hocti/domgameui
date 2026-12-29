// auditReachability: rule 13 ("no element is an island") checked by pressing real buttons through
// UIMaster, not by reading the DOM. Each fixture is a shape that either is or is not walkable on a
// pad, and the audit must agree with what pressing the buttons by hand would show.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { html } from 'lit-html';
import { UDLR, type Input, type InputGroup } from 'controlwrap';
import { DguScreen } from '../src/containers/DguScreen';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguHoriContainer } from '../src/containers/DguHoriContainer';
import { DguPartition } from '../src/containers/DguPartition';
import { DguTabContainer } from '../src/containers/DguTabContainer';
import { DguButton } from '../src/controls/DguButton';
import { DguSelector } from '../src/controls/DguSelector';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';
import { PRIMARY, withParticipant } from '../src/core/participants';
import { auditReachability, formatReachability } from '../src/util/reachability';
import type { UIChild } from '../src/interface/UIInterface';

class Screen extends DguScreen {
	static readonly tag = 'rc-screen';
}
/** A screen with its own router between two named groups — the MainMenu / RoomListScreen shape. */
class RoutedScreen extends DguScreen {
	static readonly tag = 'rc-routed';
	knowsExtra = true;
	captureInput(ip: Input): boolean {
		const { y } = UDLR(ip);
		const from = this.cursorChild?.getAttribute('name');
		const to =
			from === 'main' && y > 0 && this.knowsExtra ? 'extra' : from === 'extra' && y < 0 ? 'main' : undefined;
		if (!to) return false;
		const group = this.getChildren(true).find((c) => c.getAttribute('name') === to);
		if (!group) return false;
		this.setCursor(group, true);
		return true;
	}
}
class List extends DguListContainer {
	static readonly tag = 'rc-list';
}
class Hori extends DguHoriContainer {
	static readonly tag = 'rc-hori';
	loopCursor = false;
}
class Part extends DguPartition {
	static readonly tag = 'rc-part';
}
class Tabs extends DguTabContainer {
	static readonly tag = 'rc-tabs';
}
class Btn extends DguButton {
	static readonly tag = 'rc-btn';
	render() {
		return html`${this.content}`;
	}
}
class Sel extends DguSelector {
	static readonly tag = 'rc-sel';
}
for (const c of [Screen, RoutedScreen, List, Hori, Part, Tabs, Btn, Sel]) register(c as never);

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => {
	for (let i = 0; i < 4; i++) await tick();
};

/** Build `<tag>…</tag>` from nested [tag, attrs, children] tuples. */
type Spec = [string, Record<string, string>?, (Spec | string)[]?];
function build([tag, attrs = {}, kids = []]: Spec): HTMLElement {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
	for (const k of kids) el.append(typeof k === 'string' ? document.createTextNode(k) : build(k));
	return el;
}
const btn = (name: string): Spec => ['rc-btn', { name }, [name]];

let uim: UIMaster;
async function show(spec: Spec): Promise<HTMLElement> {
	const screen = build(spec);
	await uim.showMain(screen as never);
	await settle();
	return screen;
}
const names = (els: Element[]) => els.map((e) => e.getAttribute('name')).sort();

beforeEach(() => {
	UIMaster._resetForTest();
	document.body.innerHTML = '';
	const div = document.createElement('div');
	document.body.appendChild(div);
	uim = UIMaster.create(div as HTMLDivElement);
});

describe('auditReachability', () => {
	it('a plain list: everything is reachable', async () => {
		const screen = await show(['rc-screen', {}, [['rc-list', {}, [btn('a'), btn('b'), btn('c')]]]]);
		const r = await auditReachability(screen);
		expect(r.unreachable, formatReachability(r)).toEqual([]);
		expect(names(r.reachable)).toEqual(['a', 'b', 'c']);
		expect(r.selectable).toHaveLength(3);
	});

	it('leaves the cursor exactly where it was', async () => {
		const screen = await show(['rc-screen', {}, [['rc-list', {}, [btn('a'), btn('b'), btn('c')]]]]);
		const b = screen.querySelector('[name=b]') as Btn;
		b.active = true;
		const list = screen.querySelector('rc-list') as List;
		await auditReachability(screen);
		expect(uim.activeComponent).toBe(b);
		expect(list.cursorChild).toBe(b as unknown as UIChild);
		expect([...screen.querySelectorAll('.active')]).toEqual([b]);
	});

	it('a control in a second container with no route is an island', async () => {
		// The row's selector eats left/right (rule 6), and the row ignores up/down: nothing walks
		// from the left column to the extra one.
		const screen = await show([
			'rc-screen',
			{},
			[
				[
					'rc-hori',
					{},
					[
						['rc-list', { name: 'left' }, [btn('a1'), btn('a2')]],
						['rc-sel', { name: 'mode', options: 'x,y,z' }],
						['rc-list', { name: 'extra' }, [btn('b1')]],
					],
				],
			],
		]);
		const r = await auditReachability(screen);
		expect(names(r.unreachable)).toEqual(['b1']);
		// …and the selector's value-eating presses were seen and undone
		expect(r.edges.some((e) => e.outcome === 'value')).toBe(true);
	});

	it('the same layout with a `next-*` route: reachable', async () => {
		const screen = await show([
			'rc-screen',
			{},
			[
				[
					'rc-hori',
					{},
					[
						['rc-list', { name: 'left', 'next-left': 'extra' }, [btn('a1'), btn('a2')]],
						['rc-sel', { name: 'mode', options: 'x,y,z' }],
						['rc-list', { name: 'extra' }, [btn('b1')]],
					],
				],
			],
		]);
		const r = await auditReachability(screen);
		expect(r.unreachable, formatReachability(r)).toEqual([]);
	});

	it('a value a press changed is put back, and the app never hears about it', async () => {
		const screen = await show([
			'rc-screen',
			{},
			[['rc-list', {}, [btn('a'), ['rc-sel', { name: 's', options: 'x,y,z' }]]]],
		]);
		const sel = screen.querySelector('rc-sel') as Sel;
		let heard = 0;
		sel.addEventListener('callback', () => heard++);
		await auditReachability(screen);
		expect(sel.value).toBe('x');
		expect(heard).toBe(0);
		// The swallowing is what keeps it quiet: without it the press and the undo are both heard.
		await auditReachability(screen, { blockEvents: [] });
		expect(sel.value).toBe('x');
		expect(heard).toBeGreaterThan(0);
	});

	it("follows a screen's own router between groups — and reports the group it forgot", async () => {
		const spec: Spec = [
			'rc-routed',
			{},
			[
				['rc-list', { name: 'main' }, [btn('a1'), btn('a2')]],
				['rc-hori', { name: 'extra' }, [btn('b1'), btn('b2')]],
			],
		];
		let screen = await show(spec);
		let r = await auditReachability(screen);
		expect(r.unreachable, formatReachability(r)).toEqual([]);

		await uim.showMain(undefined);
		screen = build(spec);
		(screen as RoutedScreen).knowsExtra = false;
		await uim.showMain(screen as never);
		await settle();
		r = await auditReachability(screen);
		expect(names(r.unreachable)).toEqual(['b1', 'b2']);
	});

	it('walks into other tabs with the shoulder buttons, and puts the tab back', async () => {
		const screen = await show([
			'rc-screen',
			{},
			[
				[
					'rc-tabs',
					{},
					[
						['rc-list', { title: 'one' }, [btn('a1'), btn('a2')]],
						['rc-list', { title: 'two' }, [btn('b1')]],
					],
				],
			],
		]);
		const tabs = screen.querySelector('rc-tabs') as Tabs;
		const a1 = screen.querySelector('[name=a1]');
		expect(uim.activeComponent).toBe(a1);
		const r = await auditReachability(screen);
		expect(r.unreachable, formatReachability(r)).toEqual([]);
		expect(names(r.reachable)).toEqual(['a1', 'a2', 'b1']);
		expect(tabs.activeTabIndex).toBe(0);
		expect(uim.activeComponent).toBe(a1);

		// Without the shoulder buttons the second tab is out of reach.
		const flat = await auditReachability(screen, { buttons: ['up', 'down', 'left', 'right'] });
		expect(names(flat.unreachable)).toEqual(['b1']);
	});

	it('moves both participants out of a stashed tab and blocks activation there', async () => {
		const screen = await show([
			'rc-screen',
			{},
			[
				[
					'rc-tabs',
					{},
					[
						['rc-list', {}, [btn('old')]],
						['rc-list', {}, [btn('new'), btn('next')]],
					],
				],
				btn('outside'),
			],
		]);
		const tabs = screen.querySelector('rc-tabs') as Tabs;
		const old = screen.querySelector<Btn>('[name=old]')!;
		const first = screen.querySelector<Btn>('[name=new]')!;
		const next = screen.querySelector<Btn>('[name=next]')!;
		const oldPress = vi.fn();
		old.addEventListener('callback', oldPress);
		uim.addParticipant({ id: PRIMARY, label: 'P0', color: '#f00', local: true, controllerIndex: 0 });
		uim.addParticipant({ id: 'P1', label: 'P1', color: '#0f0', local: true, controllerIndex: 1 });
		await settle();
		expect(uim.componentOf('P1')).toBe(old);

		tabs.switchTab(1);
		await settle();
		expect(old.closest('[inert]')).not.toBeNull();
		expect(old.activeAny).toBe(false);
		expect(uim.componentOf(PRIMARY)).toBe(first);
		expect(uim.componentOf('P1')).toBe(first);
		withParticipant('P1', () => (old.active = true));
		old.click();
		expect(old.activeAny).toBe(false);
		expect(oldPress).not.toHaveBeenCalled();

		const idle = { ui_tap: [], ui_pressing: [], ui_repeat: [] };
		uim.frameUpdate({
			ui: idle,
			system: idle,
			player: { 1: { ...idle, ui_tap: ['down'] } },
		} as InputGroup);
		expect(uim.componentOf('P1')).toBe(next);
		expect(uim.componentOf(PRIMARY)).toBe(first);

		const outside = screen.querySelector<Btn>('[name=outside]')!;
		outside.active = true;
		withParticipant('P1', () => tabs.switchTab(0));
		await settle();
		expect(uim.componentOf(PRIMARY)).toBe(outside);
		expect(uim.componentOf('P1')).toBe(old);
	});

	it('a partition: each participant must reach what is theirs, and only that', async () => {
		const screen = await show([
			'rc-screen',
			{},
			[['rc-list', {}, [btn('a'), ['rc-part', {}, [['rc-list', {}, [btn('mine1'), btn('mine2')]]]], btn('c')]]],
		]);
		const part = screen.querySelector('rc-part') as Part;
		part.owner = 'P1';
		uim.addParticipant({ id: PRIMARY, label: 'P0', color: '#f00', local: true, controllerIndex: 0 });
		uim.addParticipant({ id: 'P1', label: 'P1', color: '#0f0', local: true, controllerIndex: 1 });
		await settle();
		const before = [uim.componentOf(PRIMARY), uim.componentOf('P1')];

		const p0 = await auditReachability(screen);
		expect(names(p0.selectable)).toEqual(['a', 'c']); // P1's partition is not P0's to reach
		expect(p0.unreachable, formatReachability(p0)).toEqual([]);

		const p1 = await auditReachability(screen, { participant: 'P1' });
		expect(names(p1.selectable)).toEqual(['a', 'c', 'mine1', 'mine2']);
		expect(p1.unreachable, formatReachability(p1)).toEqual([]);

		expect([uim.componentOf(PRIMARY), uim.componentOf('P1')]).toEqual(before);
	});

	it('a partition that nothing walks into is an island for its owner', async () => {
		// The partition sits in a row beside a selector that eats left/right; P1 starts outside it.
		const screen = await show([
			'rc-screen',
			{},
			[
				[
					'rc-hori',
					{},
					[
						['rc-sel', { name: 'mode', options: 'x,y' }],
						['rc-part', {}, [['rc-list', {}, [btn('mine')]]]],
					],
				],
			],
		]);
		(screen.querySelector('rc-part') as Part).owner = 'P1';
		uim.addParticipant({ id: PRIMARY, label: 'P0', color: '#f00', local: true, controllerIndex: 0 });
		uim.addParticipant({ id: 'P1', label: 'P1', color: '#0f0', local: true, controllerIndex: 1 });
		await settle();
		const r = await auditReachability(screen, { participant: 'P1', from: screen.querySelector('rc-sel')! });
		expect(names(r.unreachable)).toEqual(['mine']);
	});

	it('refuses a root that input cannot reach', async () => {
		await show(['rc-screen', {}, [['rc-list', {}, [btn('a')]]]]);
		const other = build(['rc-screen', {}, [btn('x')]]);
		await expect(auditReachability(other)).rejects.toThrow(/not the active screen/);
	});
});
