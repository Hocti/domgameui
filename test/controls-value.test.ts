import { describe, it, expect, vi } from 'vitest';
import { DguSelector } from '../src/controls/DguSelector';
import { DguRangeSlider } from '../src/controls/DguRangeSlider';
import { DguCheckBox } from '../src/controls/DguCheckBox';
import { DguKeyListenButton } from '../src/controls/DguKeyListenButton';
import { register } from '../src/core/registry';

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
