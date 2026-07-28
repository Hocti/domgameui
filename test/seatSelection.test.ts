// Nothing selected = a dead UI: with no activeComponent every keyboard and gamepad press falls
// into the void and only the mouse still works. The selection is seated when a screen is shown,
// which is not enough on its own — a screen can legitimately be *shown empty* and grow its first
// control later (a device list waiting for a device, a panel that swaps its whole body for a
// second view). Nothing used to notice that moment, so such a screen stayed unusable for good.
import { describe, it, expect, beforeEach } from 'vitest';
import { html, render } from 'lit-html';
import { DguPanel } from '../src/containers/DguPanel';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class Row extends DguButton {
	static readonly tag = 'seat-row';
	render() {
		return html`${this.content}`;
	}
}
class List extends DguListContainer {
	static readonly tag = 'seat-list';
}
/** A panel with two views: an empty "waiting" one, and a list — like a device picker. */
class TwoView extends DguPanel {
	static readonly tag = 'seat-panel';
	ready = false;
	render() {
		return this.ready
			? html`<seat-list><seat-row>one</seat-row><seat-row>two</seat-row></seat-list>`
			: html`<p>nothing plugged in</p>`;
	}
}
register(Row as never);
register(List as never);
register(TwoView as never);

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('seating a selection', () => {
	let uim: UIMaster;

	beforeEach(() => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);
	});

	it('takes the cursor the moment an empty screen grows its first control', async () => {
		const panel = document.createElement(TwoView.tag) as TwoView;
		await uim.showPanel(panel as never);
		await tick();
		// legitimately empty: there is nothing to select yet, and that is not an error
		expect(uim.activeComponent).toBeUndefined();

		panel.ready = true;
		panel.requestUpdate();
		await tick();
		await tick();

		expect(uim.activeComponent).toBeTruthy();
		expect(uim.activeComponent?.textContent).toContain('one');
	});

	it('leaves a selection that already exists alone', async () => {
		const panel = document.createElement(TwoView.tag) as TwoView;
		panel.ready = true;
		await uim.showPanel(panel as never);
		await tick();
		await tick();

		const second = panel.querySelectorAll(Row.tag)[1] as unknown as Row;
		second.active = true;
		expect(uim.activeComponent).toBe(second as never);

		panel.requestUpdate();
		await tick();
		await tick();
		expect(uim.activeComponent).toBe(second as never); // not yanked back to the first row
	});

	it('a background screen re-rendering does not steal the cursor into itself', async () => {
		const behind = document.createElement(TwoView.tag) as TwoView;
		behind.ready = true;
		await uim.showPanel(behind as never);
		await tick();

		const front = document.createElement(TwoView.tag) as TwoView; // empty view on top
		await uim.showPanel(front as never);
		await tick();
		await tick();
		expect(uim.activeComponent).toBeUndefined();

		render(html`<seat-list><seat-row>behind</seat-row></seat-list>`, behind);
		behind.requestUpdate();
		await tick();
		await tick();

		// the modal on top owns the cursor; the screen under it may not take it back
		expect(uim.activeComponent).toBeUndefined();
	});
});
