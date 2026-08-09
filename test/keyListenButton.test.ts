// A remap row is a button, so it is clickable like any other. It is not a DguButton (a press
// here starts a listen rather than firing a callback) and inheriting from DguControl brought no
// click with it — which left the remap rows the one control in a settings panel that a mouse
// could not operate at all.
import { describe, it, expect } from 'vitest';
import { html } from 'lit-html';
import { DguKeyListenButton } from '../src/controls/DguKeyListenButton';
import { register } from '../src/core/registry';

class Remap extends DguKeyListenButton {
	static readonly tag = 'test-remap';
	listens = 0;
	rebound: string[] = [];
	/** Stands in for controlwrap: resolves with whatever `answer` is set to. */
	answer: string | null = 'KeyJ';
	onListen(): Promise<string> {
		this.listens++;
		return this.answer === null ? Promise.reject('cancelled') : Promise.resolve(this.answer);
	}
	onRebound(_b: string, keyName: string): void {
		this.rebound.push(keyName);
	}
	render() {
		return html`<span>${this.listening ? '…' : this.keyName}</span>`;
	}
}
register(Remap as never);

const tick = () => new Promise((r) => setTimeout(r, 0));

async function makeRow(attrs: Record<string, string> = {}) {
	const el = document.createElement(Remap.tag) as Remap;
	el.setAttribute('button-name', 'jump');
	el.setAttribute('key-name', 'KeyG');
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
	document.body.appendChild(el);
	await tick();
	return el;
}

describe('DguKeyListenButton', () => {
	it('a click starts the rebind, same as pressing confirm on it', async () => {
		const el = await makeRow();
		el.click();
		await tick();
		expect(el.listens).toBe(1);
		expect(el.rebound).toEqual(['KeyJ']);
	});

	// The row applies the new key (onRebound) and announces it (callback), but goes on drawing
	// what its binding says until the owner re-renders with the new mapping. It must not put the
	// key on itself: lit-html declines to rewrite an attribute whose value it already committed,
	// so a row that had moved on from its binding could never be moved back — which is exactly
	// how "Reset to default" came to reset the mapping while the rows kept the replaced keys.
	it('shows the bound key, not the one it just resolved', async () => {
		const el = await makeRow();
		el.click();
		await tick();
		expect(el.keyName).toBe('KeyG');

		el.setAttribute('key-name', 'KeyJ'); // the owner re-rendering on `callback`
		await tick();
		expect(el.keyName).toBe('KeyJ');
	});

	it('goes back to the bound key when the mapping is reset under it', async () => {
		const el = await makeRow();
		el.click();
		await tick();
		el.setAttribute('key-name', 'KeyJ'); // rebound…
		await tick();
		el.setAttribute('key-name', 'KeyG'); // …and reset to default
		await tick();
		expect(el.keyName).toBe('KeyG');
	});

	it('the click also selects the row — a mouse user sees where they are', async () => {
		const el = await makeRow();
		el.click();
		expect(el.active).toBe(true);
	});

	it('a locked row is not rebound by a click', async () => {
		const el = await makeRow({ lock: '' });
		el.click();
		await tick();
		expect(el.listens).toBe(0);
	});

	it('swallows everything while listening — including the press that ends the listen', async () => {
		const el = await makeRow();
		el.answer = null; // never resolves on its own; stays listening
		el.captureInput({ ui_tap: ['confirm'], ui_pressing: [], ui_repeat: [] } as never);
		el.listening = true; // as it is between starting and the promise settling

		// Escape is what cancels a rebind. If the row let it through, it would also close the
		// panel the row lives in — and the panel under that, on a key held long enough to repeat.
		expect(el.captureInput({ ui_tap: ['escape'], ui_pressing: [], ui_repeat: [] } as never)).toBe(true);
		expect(el.captureInput({ ui_tap: ['cancel'], ui_pressing: [], ui_repeat: [] } as never)).toBe(true);
		expect(el.captureInput({ ui_tap: [], ui_pressing: [], ui_repeat: ['escape'] } as never)).toBe(true);
	});

	it('does not start a second listen on top of a running one', async () => {
		const el = await makeRow();
		el.answer = null;
		el.startListen();
		el.startListen();
		el.click();
		expect(el.listens).toBe(1);
	});
});
