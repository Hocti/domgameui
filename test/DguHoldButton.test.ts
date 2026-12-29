// A hold button's whole value is that a *tap* does nothing. These pin both halves of that
// promise: nothing fires early, and the fill drains the moment the press is abandoned.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DguHoldButton } from '../src/controls/DguHoldButton';
import { register } from '../src/core/registry';

class TestHold extends DguHoldButton {
	static readonly tag = 'test-hold-btn';
	fired = 0;
	holdMs = 100;
	onPress(): boolean {
		this.fired++;
		return true;
	}
}
register(TestHold as never);

const frame = () => new Promise((r) => setTimeout(r, 16));
const held = (on: boolean) => ({ ui_tap: [], ui_repeat: [], ui_pressing: on ? ['confirm'] : [] }) as never;
const tapConfirm = () => ({ ui_tap: ['confirm'], ui_repeat: [], ui_pressing: [] }) as never;

async function mount() {
	document.body.innerHTML = '';
	const el = document.createElement(TestHold.tag) as TestHold;
	document.body.appendChild(el);
	await frame();
	return el;
}

/** Hold `confirm` for `ms`, the way UIMaster feeds a held button frame by frame. */
async function holdFor(el: TestHold, ms: number) {
	const until = Date.now() + ms;
	while (Date.now() < until) {
		el.captureInput(held(true));
		await frame();
	}
}

beforeEach(() => vi.restoreAllMocks());

describe('DguHoldButton', () => {
	it('does not fire on a tap — that is the point', async () => {
		const el = await mount();
		el.captureInput(tapConfirm());
		await frame();
		expect(el.fired).toBe(0);
		expect(el.progress).toBe(0);
	});

	it('fires once the hold completes, and only once', async () => {
		const el = await mount();
		await holdFor(el, 200);
		expect(el.fired).toBe(1);
		await holdFor(el, 200); // still held down — must not fire again
		expect(el.fired).toBe(1);
	});

	it('fills as it goes, and drains when released early', async () => {
		const el = await mount();
		expect(el.style.getPropertyValue('--dgu-hold-progress')).toBe('0');
		await holdFor(el, 50); // half of holdMs
		expect(el.progress).toBeGreaterThan(0);
		expect(el.progress).toBeLessThan(1);
		expect(Number(el.style.getPropertyValue('--dgu-hold-progress'))).toBe(el.progress);
		expect(el.fired).toBe(0);

		el.captureInput(held(false)); // let go
		expect(el.progress).toBe(0);
		expect(el.style.getPropertyValue('--dgu-hold-progress')).toBe('0');
		expect(el.holding).toBe(false);
		await frame();
		expect(el.fired).toBe(0);
	});

	it('a locked button never starts filling', async () => {
		const el = await mount();
		el.lock = true;
		await holdFor(el, 200);
		expect(el.fired).toBe(0);
		expect(el.progress).toBe(0);
	});

	it('presses from a pointer held on it', async () => {
		const el = await mount();
		el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		await new Promise((r) => setTimeout(r, 200));
		expect(el.fired).toBe(1);
	});

	it('a pointer that leaves before the bar fills does nothing', async () => {
		const el = await mount();
		el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		await frame();
		el.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }));
		await new Promise((r) => setTimeout(r, 200));
		expect(el.fired).toBe(0);
		expect(el.progress).toBe(0);
	});
});

it('cancels captured touches outside the hit area and ignores other fingers and idle pad frames', async () => {
	const el = await mount();
	const send = (type: string, pointerId: number, clientX = 0) =>
		el.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId, clientX }));
	send('pointerdown', 1);
	el.captureInput(held(false));
	send('pointerup', 2);
	expect(el.holding).toBe(true);
	send('pointermove', 1, -10);
	expect(el.holding).toBe(false);
	send('pointerup', 1);
	expect(el.fired).toBe(0);
});
