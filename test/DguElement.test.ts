import { describe, it, expect, vi } from 'vitest';
import { html } from 'lit-html';
import { DguElement } from '../src/core/DguElement';
import { register } from '../src/core/registry';

class TEl extends DguElement {
	static readonly tag = 't-el';
	label = 'hi';
	render() {
		return html`<p>${this.label}</p>${this.content}`;
	}
}
register(TEl as any);

const mount = (innerHTML = '') => {
	const el = document.createElement('t-el') as TEl;
	el.innerHTML = innerHTML;
	document.body.appendChild(el);
	return el;
};
const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

describe('DguElement', () => {
	it('renders template into light DOM', async () => {
		const el = mount();
		await tick();
		expect(el.querySelector('p')!.textContent).toBe('hi');
		expect(el.shadowRoot).toBeNull();
	});
	it('captures original children into content', async () => {
		const el = mount('<span class="orig">x</span>');
		await tick();
		expect(el.querySelector('span.orig')).not.toBeNull();
	});
	it('requestUpdate batches within a microtask', async () => {
		const el = mount();
		await tick();
		const spy = vi.spyOn(el as any, 'render');
		el.requestUpdate();
		el.requestUpdate();
		el.requestUpdate();
		await tick();
		expect(spy).toHaveBeenCalledTimes(1);
	});
	it('preserves untouched DOM nodes across renders (animation safety)', async () => {
		const el = mount();
		await tick();
		const p = el.querySelector('p')!;
		p.style.transform = 'translateY(5px)'; // 模擬 ani-lib 直接掂 style
		el.label = 'yo';
		el.requestUpdate();
		await tick();
		expect(el.querySelector('p')).toBe(p); // 同一個 node
		expect(p.style.transform).toBe('translateY(5px)');
		expect(p.textContent).toBe('yo');
	});
	it('destroy removes from DOM', async () => {
		const el = mount();
		await tick();
		el.destroy();
		expect(el.isConnected).toBe(false);
	});
});
