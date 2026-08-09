import { describe, it, expect, vi } from 'vitest';
import { DguSelector } from '../src/controls/DguSelector';
import { DguRangeSlider } from '../src/controls/DguRangeSlider';
import { DguCheckBox } from '../src/controls/DguCheckBox';
import { DguKeyListenButton } from '../src/controls/DguKeyListenButton';
import { DguRadioGroup } from '../src/controls/DguRadioGroup';
import { register } from '../src/core/registry';
import { withParticipant } from '../src/core/participants';

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

class Sel extends DguSelector {
	static readonly tag = 't-sel';
}
class RS extends DguRangeSlider {
	static readonly tag = 't-rs';
}
class CB extends DguCheckBox {
	static readonly tag = 't-cb';
}
class KL extends DguKeyListenButton {
	static readonly tag = 't-kl';
	onListen() {
		return Promise.resolve('KeyZ');
	}
}
register(Sel as any);
register(RS as any);
register(CB as any);
register(KL as any);

describe('DguSelector', () => {
	it('selector cycles options', async () => {
		const el = document.createElement('t-sel') as Sel;
		el.setAttribute('options', 'a,b,c');
		el.setAttribute('value', 'c');
		document.body.appendChild(el);
		await tick();
		el.add(1);
		expect(el.value).toBe('a');
	});

	// A row that shows a fact — the window's shape, the monitor it is on — has to follow that
	// fact while it is on screen. Without this the panel could re-render all it liked and the
	// control would still show whatever was true the first time it was connected.
	it('follows a `value` attribute written after connect, and says nothing about it', async () => {
		const el = document.createElement('t-sel') as Sel;
		el.setAttribute('options', 'a,b,c');
		el.setAttribute('value', 'a');
		document.body.appendChild(el);
		await tick();
		const cb = vi.fn();
		el.addEventListener('callback', cb);

		el.setAttribute('value', 'c');
		expect(el.value).toBe('c');
		expect(cb).not.toHaveBeenCalled(); // the app telling us, not the player choosing

		el.setAttribute('value', 'zz'); // not on the list: the list is what exists
		expect(el.value).toBe('c');
	});

	// What may be chosen is discovered as often as it is declared — the monitors attached, the
	// profiles saved so far. Parsing `options` once on connect meant a row that had stopped
	// offering the thing the player needed: a profile saved a moment ago never appeared in the
	// "Load profile" row, which is what made saving one look like it had failed.
	it('follows an `options` attribute written after connect', async () => {
		const el = document.createElement('t-sel') as Sel;
		el.setAttribute('options', 'a,b');
		document.body.appendChild(el);
		await tick();
		expect(el.optionArray).toEqual(['a', 'b']);

		el.setAttribute('options', 'a,b,c');
		expect(el.optionArray).toEqual(['a', 'b', 'c']);
	});

	it('keeps the current pick across a list that still contains it', async () => {
		const el = document.createElement('t-sel') as Sel;
		el.setAttribute('options', 'a,b');
		el.setAttribute('value', 'b');
		document.body.appendChild(el);
		await tick();
		const cb = vi.fn();
		el.addEventListener('callback', cb);

		el.setAttribute('options', 'a,b,c');
		expect(el.value).toBe('b');
		expect(cb).not.toHaveBeenCalled();
	});

	it('falls back to the first option when the current pick is gone — and says so', async () => {
		const el = document.createElement('t-sel') as Sel;
		el.setAttribute('options', 'a,b');
		el.setAttribute('value', 'b');
		document.body.appendChild(el);
		await tick();
		const cb = vi.fn();
		el.addEventListener('callback', cb);

		el.setAttribute('options', 'c,d'); // b's monitor was unplugged / its profile deleted
		expect(el.value).toBe('c');
		expect(cb).toHaveBeenCalled(); // the app asked for something that no longer exists
	});
});

describe('DguRangeSlider', () => {
	it('clamps to max and steps by each', async () => {
		const el = document.createElement('t-rs') as RS;
		el.setAttribute('min', '0');
		el.setAttribute('max', '10');
		el.setAttribute('each', '2');
		el.setAttribute('value', '9');
		document.body.appendChild(el);
		await tick();
		el.add(1);
		expect(el.value).toBe(10); // clamped
		el.add(-1);
		expect(el.value).toBe(8);
	});

	// What a slider *may* be set to can depend on the machine — how small a window this screen
	// allows, say — so the span is followed too, and a value that has just become impossible is
	// pulled back into it rather than left showing.
	it('follows value and span written after connect, re-clamping and staying quiet', async () => {
		const el = document.createElement('t-rs') as RS;
		el.setAttribute('min', '0');
		el.setAttribute('max', '100');
		el.setAttribute('each', '5');
		el.setAttribute('value', '40');
		document.body.appendChild(el);
		await tick();
		const cb = vi.fn();
		el.addEventListener('callback', cb);

		el.setAttribute('value', '65');
		expect(el.value).toBe(65);

		el.setAttribute('min', '75'); // this screen cannot go smaller than 75% any more
		expect(el.min).toBe(75);
		expect(el.value).toBe(75);
		expect(cb).not.toHaveBeenCalled();
	});
});

describe('DguCheckBox', () => {
	it('toggle fires callback with value', async () => {
		const el = document.createElement('t-cb') as CB;
		document.body.appendChild(el);
		await tick();
		const cb = vi.fn();
		el.addEventListener('callback', cb);
		el.setVal(true);
		expect(el.value).toBe(true);
		expect(cb).toHaveBeenCalled();
	});
});

describe('DguKeyListenButton', () => {
	// `keyName` follows the `key-name` binding and nothing else — the resolved key is applied
	// through onRebound and announced through `callback`, and the owner's re-render is what
	// brings it back down. See the class comment for why the row must not adopt it itself.
	it('stops listening and fires callback on resolve, then follows the binding', async () => {
		const el = document.createElement('t-kl') as KL;
		el.setAttribute('button-name', 'attack');
		el.setAttribute('key-name', 'KeyF');
		document.body.appendChild(el);
		await tick();
		const cb = vi.fn();
		el.addEventListener('callback', cb);
		el.captureInput({ ui_tap: ['confirm'], ui_pressing: [], ui_repeat: [] } as any);
		await Promise.resolve();
		await tick();
		expect(el.keyName).toBe('KeyF');
		expect(el.listening).toBe(false);
		expect(cb).toHaveBeenCalled();

		el.setAttribute('key-name', 'KeyZ'); // the owner re-rendering from the new mapping
		await tick();
		expect(el.keyName).toBe('KeyZ');
	});
});

// A radio row is chosen with left/right. Confirm used to advance it, which turned every attempt
// to press the thing under the cursor into a silent settings change — and on a row of five it took
// four more presses to undo. Two options are the exception: "the other one" is unambiguous there,
// and the control is a toggle wearing a radio's clothes.
describe('DguRadioGroup and confirm', () => {
	class RG extends DguRadioGroup {
		static readonly tag = 't-rg';
	}
	register(RG as any);

	const make = async (options: string, value: string) => {
		const el = document.createElement('t-rg') as RG;
		el.setAttribute('options', options);
		el.setAttribute('value', value);
		document.body.appendChild(el);
		await tick();
		return el;
	};
	const press = (key: string) => ({ ui_tap: [key], ui_pressing: [], ui_repeat: [] });

	it('leaves a row of more than two alone, and still consumes the press', async () => {
		const el = await make('1,2,3,4,5', '3');
		expect(el.captureInput(press('confirm'))).toBe(true);
		expect(el.value).toBe('3');
	});

	it('toggles a row of exactly two', async () => {
		const el = await make('on,off', 'on');
		el.captureInput(press('confirm'));
		expect(el.value).toBe('off');
		el.captureInput(press('confirm'));
		expect(el.value).toBe('on');
	});

	it('still moves on left/right, which is how a radio is meant to be driven', async () => {
		const el = await make('1,2,3', '1');
		el.captureInput(press('right'));
		expect(el.value).toBe('2');
		el.captureInput(press('left'));
		expect(el.value).toBe('1');
	});

	it('keeps a guest suggestion separate from the committed value in advisory mode', async () => {
		const el = await make('1,2,3', '1');
		el.mode = 'advisory';
		el.canCommit = false;
		const cursor = vi.fn();
		el.addEventListener('advisorycursor', cursor);

		withParticipant('guest-1', () => el.captureInput(press('right')));

		expect(el.value).toBe('1');
		expect(el.advisoryValueFor('guest-1')).toBe('2');
		expect(cursor).toHaveBeenCalledWith(
			expect.objectContaining({ detail: { participantId: 'guest-1', value: '2' } })
		);
	});

	it('applies the host choice and never lets an advisory mouse click bypass authority', async () => {
		const el = await make('1,2,3', '1');
		el.mode = 'advisory';
		el.canCommit = false;
		withParticipant('guest-1', () => el.selectOption('3'));
		expect(el.value).toBe('1');
		expect(el.advisoryValueFor('guest-1')).toBe('3');

		el.canCommit = true;
		el.selectOption('2');
		expect(el.value).toBe('2');
	});
});
