import { describe, it, expect } from 'vitest';
import { html } from 'lit-html';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguButton } from '../src/controls/DguButton';
import { register } from '../src/core/registry';

class L extends DguListContainer {
	static readonly tag = 't-list';
}
class B extends DguButton {
	static readonly tag = 't-b';
	render() {
		return html`${this.content}`;
	}
}
register(L as any);
register(B as any);

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

async function makeList(n: number, opts: { unselectable?: number[] } = {}) {
	const l = document.createElement('t-list') as L;
	for (let i = 0; i < n; i++) {
		const b = document.createElement('t-b');
		if (opts.unselectable?.includes(i)) b.setAttribute('unselectable', '');
		b.textContent = `b${i}`;
		l.appendChild(b);
	}
	document.body.appendChild(l);
	await tick();
	await tick();
	return l;
}

describe('cursor', () => {
	it('finds children through transparent wrappers', async () => {
		const l = document.createElement('t-list') as L;
		const wrap = document.createElement('div');
		const b = document.createElement('t-b');
		wrap.appendChild(b);
		l.appendChild(wrap);
		document.body.appendChild(l);
		await tick();
		await tick();
		expect(l.getChildren(true).length).toBe(1);
	});
	it('getNewCursor skips unselectable and stops at edge when loop off', async () => {
		const l = await makeList(3, { unselectable: [1] });
		l.autoFindCursor(true);
		expect(l.cursorIndex).toBe(0);
		expect(l.getNewCursor(1)).toEqual([true, 2]); // skip index 1
		l.setCursorById(2);
		expect(l.getNewCursor(1)).toEqual([false, 1]); // edge
	});
	it('loopCursor wraps', async () => {
		const l = await makeList(3);
		l.loopCursor = true;
		l.setCursorById(2);
		expect(l.getNewCursor(1)).toEqual([true, 0]);
	});
	it('captureInput down-tap moves cursor', async () => {
		const l = await makeList(3);
		l.autoFindCursor(true);
		l.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any);
		expect(l.cursorIndex).toBe(1);
	});

	// A container caches its children and only refreshes them in its own updated(). An
	// ancestor that owns this DOM (a lit-html render in the parent screen) can add or remove
	// rows without the container re-rendering at all — leaving detached elements in the cache.
	// Landing the cursor on one asks UIMaster to activate something that is not in the
	// document, which used to clear activeComponent and deaden the whole controller.
	it('never lands the cursor on a child an outside re-render detached', async () => {
		const l = await makeList(4);
		l.autoFindCursor(true);
		expect(l.cursorIndex).toBe(0);

		// remove two rows behind the container's back — the cache still holds all four
		const rows = l.getChildren();
		rows[1].remove();
		rows[2].remove();
		expect(l.getChildren().length).toBe(4);

		l.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any);
		expect(l.cursorChild?.isConnected).toBe(true);
		expect(l.cursorChild).toBe(rows[3]);
	});

	it('autoFindCursor rebuilds the child list before seating the cursor', async () => {
		const l = await makeList(3);
		l.autoFindCursor(true);
		const gone = l.getChildren()[0];
		gone.remove();

		l.autoFindCursor();
		expect(l.getChildren().length).toBe(2);
		expect(l.cursorChild).not.toBe(gone);
		expect(l.cursorChild?.isConnected).toBe(true);
	});
});
