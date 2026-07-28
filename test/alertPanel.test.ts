import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import { AlertPanel } from '../src/panels/AlertPanel';
import { UIMaster } from '../src/core/UIMaster';

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

describe('AlertPanel (B12 element-scoped events)', () => {
	beforeEach(() => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		UIMaster.create(div as HTMLDivElement);
	});

	it('two stacked confirms resolve independently', async () => {
		let r1: boolean | undefined;
		let r2: boolean | undefined;
		const p1 = AlertPanel.confirm(html`one`).then((v) => (r1 = v));
		const p2 = AlertPanel.confirm(html`two`).then((v) => (r2 = v));
		await tick();

		const panels = document.querySelectorAll('dgu-alert-panel');
		expect(panels.length).toBe(2);

		// resolve the top (second) panel with "yes" — the first must stay pending
		panels[1].dispatchEvent(new CustomEvent('Response', { detail: { yes: true } }));
		await p2;
		expect(r2).toBe(true);
		expect(r1).toBeUndefined();

		// now resolve the first with "no"
		panels[0].dispatchEvent(new CustomEvent('Response', { detail: { yes: false } }));
		await p1;
		expect(r1).toBe(false);
	});
});
