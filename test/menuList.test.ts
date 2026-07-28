import { describe, it, expect, vi } from 'vitest';
import { html } from 'lit-html';
import { DguMenuList, type MenuHighlightCtx, type MenuItem } from '../src/containers/DguMenuList';
import { DguButton } from '../src/controls/DguButton';
import { register } from '../src/core/registry';
import { setHintTranslator } from '../src/hud/hints';

class MBtn extends DguButton {
	static readonly tag = 't-mbtn';
	render() {
		return html`${this.content}`;
	}
}
class Menu extends DguMenuList {
	static readonly tag = 't-menu';
	itemTag = 't-mbtn';
}
/** No itemTag of its own — it takes one from the button written inside it. */
class BareMenu extends DguMenuList {
	static readonly tag = 't-menu-bare';
}
register(MBtn as never);
register(Menu as never);
register(BareMenu as never);

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

async function makeMenu(items: MenuItem[]): Promise<Menu> {
	const m = document.createElement('t-menu') as Menu;
	m.items = items;
	document.body.appendChild(m);
	await tick();
	await tick();
	return m;
}

const rows = (m: Menu) => Array.from(m.querySelectorAll('t-mbtn')) as MBtn[];

describe('DguMenuList', () => {
	it('generates one item element per row, wired from the data', async () => {
		setHintTranslator((s) => s);
		const m = await makeMenu([
			{ key: 'a', label: 'Play', help: 'start it' },
			{ key: 'b', label: 'Quit', disabled: true, lockhelp: 'not here' },
		]);
		const r = rows(m);
		expect(r.length).toBe(2);
		expect(r[0].getAttribute('name')).toBe('a');
		expect(r[0].textContent?.trim()).toBe('Play');
		expect(r[0].help).toBe('start it');
		expect(r[0].lock).toBe(false);
		expect(r[1].lock).toBe(true);
		expect(r[1].getHelp()).toBe('not here');
	});

	it('presses the row callback, and falls back to the list callback by key', async () => {
		const own = vi.fn();
		const list = vi.fn();
		const evt = vi.fn();
		const m = await makeMenu([
			{ key: 'a', label: 'A', callback: own },
			{ key: 'b', label: 'B' },
		]);
		m.callback = list;
		m.addEventListener('callback', evt);

		rows(m)[0].doPress();
		expect(own).toHaveBeenCalledWith('a', expect.objectContaining({ key: 'a' }));
		expect(list).not.toHaveBeenCalled();

		rows(m)[1].doPress();
		expect(list).toHaveBeenCalledWith('b', expect.objectContaining({ key: 'b' }));
		expect(evt).toHaveBeenCalledTimes(1);
	});

	it('a disabled row cannot be pressed', async () => {
		const own = vi.fn();
		const m = await makeMenu([{ key: 'a', label: 'A', disabled: true, callback: own }]);
		rows(m)[0].doPress(); // blocked by `lock` on the button…
		(m as unknown as { press(i: MenuItem): void }).press(m.items[0]); // …and by the list itself
		expect(own).not.toHaveBeenCalled();
	});

	it('re-renders when the array is edited in place', async () => {
		const m = await makeMenu([{ key: 'a', label: 'A' }]);
		m.items.push({ key: 'b', label: 'B' });
		await tick();
		expect(rows(m).length).toBe(2);

		m.items[0].label = 'AA';
		m.items[0].disabled = true;
		await tick();
		expect(rows(m)[0].textContent?.trim()).toBe('AA');
		expect(rows(m)[0].lock).toBe(true);

		m.items.splice(0, 1);
		await tick();
		expect(rows(m).length).toBe(1);
		expect(rows(m)[0].getAttribute('name')).toBe('b');
	});

	it('translates labels at render time, so a language switch is one re-render', async () => {
		setHintTranslator((s) => s);
		const m = await makeMenu([{ key: 'a', label: 'Play' }]);
		expect(rows(m)[0].textContent?.trim()).toBe('Play');

		setHintTranslator((s) => (s === 'Play' ? '遊玩' : s));
		m.requestUpdate();
		await tick();
		expect(rows(m)[0].textContent?.trim()).toBe('遊玩');
		setHintTranslator((s) => s);
	});

	it('moves the highlight to the selected row, without animating the first placement', async () => {
		const moves: MenuHighlightCtx[] = [];
		const m = document.createElement('t-menu') as Menu;
		m.highlight = document.createElement('div');
		m.moveHighlight = (ctx) => moves.push(ctx);
		m.items = [
			{ key: 'a', label: 'A' },
			{ key: 'b', label: 'B' },
		];
		document.body.appendChild(m);
		await tick();
		await tick();

		m.autoFindCursor(true);
		expect(moves.length).toBe(1);
		expect(moves[0].first).toBe(true);
		expect(moves[0].item?.key).toBe('a');
		expect(moves[0].highlight).toBe(m.highlight);
		expect(m.highlight?.style.position).toBe('absolute');

		m.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as never);
		expect(moves.length).toBe(2);
		expect(moves[1].first).toBe(false);
		expect(moves[1].item?.key).toBe('b');
		expect(moves[1].target).toBe(rows(m)[1]);
	});

	it('hides the highlight while nothing is selected', async () => {
		const m = document.createElement('t-menu') as Menu;
		m.highlight = document.createElement('div');
		m.items = [];
		document.body.appendChild(m);
		await tick();
		await tick();
		expect(m.highlight.style.visibility).toBe('hidden');
	});

	it('adopts the item tag from a button written as a child', async () => {
		const m = document.createElement('t-menu-bare') as DguMenuList;
		expect(m.itemTag).toBe('dgu-button'); // the base default, until markup says otherwise
		m.innerHTML = '<t-mbtn></t-mbtn>';
		m.items = [{ key: 'a', label: 'A' }];
		document.body.appendChild(m);
		await tick();
		await tick();
		expect(m.itemTag).toBe('t-mbtn');
		expect(m.querySelectorAll('t-mbtn').length).toBe(1);
	});
});
