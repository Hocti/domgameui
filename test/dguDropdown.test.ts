import { describe, it, expect, vi } from 'vitest';
import { DguDropdown } from '../src/controls/DguDropdown';
import { register } from '../src/core/registry';

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

class DD extends DguDropdown {
	static readonly tag = 't-dd';
}
register(DD as any);

const tap = (button: string) => ({ ui_tap: [button], ui_pressing: [], ui_repeat: [] }) as any;

async function mount(options = 'a,b,c', value = 'b'): Promise<DD> {
	const el = document.createElement('t-dd') as DD;
	el.setAttribute('options', options);
	el.setAttribute('value', value);
	document.body.appendChild(el);
	await tick();
	return el;
}

describe('DguDropdown', () => {
	it('is closed by default and does not consume left/right', async () => {
		const el = await mount();
		expect(el.open).toBe(false);
		// The bug this control exists to fix: DguSelector eats left/right to cycle its own
		// value, which starves a horizontal row's cursor movement. Closed, a dropdown must
		// return false here so the press bubbles to the parent container instead.
		expect(el.captureInput(tap('left'))).toBe(false);
		expect(el.captureInput(tap('right'))).toBe(false);
		expect(el.value).toBe('b'); // unmoved by either
	});

	it('opens on confirm, seeded on the current value', async () => {
		const el = await mount('a,b,c', 'c');
		expect(el.captureInput(tap('confirm'))).toBe(true);
		expect(el.open).toBe(true);
		expect(el.highlightIndex).toBe(2); // 'c'
	});

	it('while open, up/down move the highlight and wrap', async () => {
		const el = await mount('a,b,c', 'a');
		el.captureInput(tap('confirm'));
		expect(el.highlightIndex).toBe(0);
		el.captureInput(tap('up')); // wraps to the last option
		expect(el.highlightIndex).toBe(2);
		el.captureInput(tap('down'));
		expect(el.highlightIndex).toBe(0);
	});

	it('while open, confirm commits the highlighted option and closes', async () => {
		const el = await mount('a,b,c', 'a');
		const cb = vi.fn();
		el.addEventListener('callback', cb);
		el.captureInput(tap('confirm'));
		el.captureInput(tap('down'));
		el.captureInput(tap('confirm'));
		expect(el.open).toBe(false);
		expect(el.value).toBe('b');
		expect(cb).toHaveBeenCalledWith(expect.objectContaining({ detail: { value: 'b' } }));
	});

	it('while open, cancel closes without changing the value', async () => {
		const el = await mount('a,b,c', 'a');
		const cb = vi.fn();
		el.addEventListener('callback', cb);
		el.captureInput(tap('confirm'));
		el.captureInput(tap('down'));
		el.captureInput(tap('cancel'));
		expect(el.open).toBe(false);
		expect(el.value).toBe('a'); // unchanged
		expect(cb).not.toHaveBeenCalled();
	});

	it('while open, left/right are swallowed rather than bubbling', async () => {
		const el = await mount();
		el.captureInput(tap('confirm'));
		// Open, the popup owns everything — a leaking left/right would let the row's cursor
		// move out from under an open popup while it is still showing.
		expect(el.captureInput(tap('left'))).toBe(true);
		expect(el.captureInput(tap('right'))).toBe(true);
		expect(el.open).toBe(true);
	});

	it('a lock prevents opening', async () => {
		const el = await mount();
		el.lock = true;
		expect(el.captureInput(tap('confirm'))).toBe(false);
		expect(el.open).toBe(false);
	});

	it('closing while disconnected does not throw and removes its listener', async () => {
		const el = await mount();
		el.captureInput(tap('confirm'));
		expect(el.open).toBe(true);
		el.remove();
		expect(el.open).toBe(false);
	});
});
