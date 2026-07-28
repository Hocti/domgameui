import { describe, it, expect } from 'vitest';
import { html } from 'lit-html';
import { DguButton } from '../src/controls/DguButton';
import { register } from '../src/core/registry';

class MyBtn extends DguButton {
	static readonly tag = 'my-test-btn';
	pressed = 0;
	onPress() {
		this.pressed++;
		return true;
	}
	render() {
		return html`<div class="b ${this.active ? 'on' : ''}">${this.content}</div>`;
	}
}
register(MyBtn as any);
const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

describe('DguButton subclass API', () => {
	it('click triggers onPress', async () => {
		const el = document.createElement('my-test-btn') as MyBtn;
		document.body.appendChild(el);
		await tick();
		el.click();
		expect(el.pressed).toBe(1);
	});
	it('lock blocks press and reflects to dataset', async () => {
		const el = document.createElement('my-test-btn') as MyBtn;
		el.setAttribute('lock', '');
		document.body.appendChild(el);
		await tick();
		el.click();
		expect(el.pressed).toBe(0);
		expect(el.dataset.lock).toBe('true');
	});
	it('captureInput confirm-tap presses', async () => {
		const el = document.createElement('my-test-btn') as MyBtn;
		document.body.appendChild(el);
		await tick();
		const ok = el.captureInput({ ui_tap: ['confirm'], ui_pressing: [], ui_repeat: [] } as any);
		expect(ok).toBe(true);
		expect(el.pressed).toBe(1);
	});
});
