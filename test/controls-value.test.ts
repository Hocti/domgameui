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
	it('updates keyName on resolve and fires callback', async () => {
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
		expect(el.keyName).toBe('KeyZ');
		expect(el.listening).toBe(false);
		expect(cb).toHaveBeenCalled();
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
