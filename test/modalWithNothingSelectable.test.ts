// A modal that has nothing to select must stay at "nothing is selected".
//
// Some panels legitimately hold no selectable at all: a gamepad picker where you choose a pad by
// *pressing a button on it*, not by moving a cursor onto its row. Nothing in there can take the
// selection, and that is the point — the only ways out are cancel and the pad's own press.
//
// UIMaster keeps a second, coarser target for that case: `activeChild`, the deepest cursor child,
// used when there is no activeComponent. It used to survive a change of screen, so a modal with
// nothing selectable bubbled its presses into the *menu underneath* — the player pressed up/down
// over the modal and watched the list behind it move.
import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import { DguPanel } from '../src/containers/DguPanel';
import { DguScreen } from '../src/containers/DguScreen';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class Screen extends DguScreen {
	static readonly tag = 'modal-behind-screen';
}
class List extends DguListContainer {
	static readonly tag = 'modal-behind-list';
}
class Btn extends DguButton {
	static readonly tag = 'modal-behind-btn';
	render() {
		return html`${this.content}`;
	}
}
/** A picker: text and no controls — you answer it on the device, not with the cursor. */
class BlindPanel extends DguPanel {
	static readonly tag = 'modal-blind-panel';
	render() {
		return html`<p>press confirm on the gamepad you want</p>`;
	}
}
register(Screen as never);
register(List as never);
register(Btn as never);
register(BlindPanel as never);

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('a modal with nothing selectable', () => {
	let uim: UIMaster;
	let list: List;
	let panel: BlindPanel;

	beforeEach(async () => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);

		const screen = document.createElement(Screen.tag) as Screen;
		list = document.createElement(List.tag) as List;
		for (const label of ['play', 'settings', 'quit']) {
			const b = document.createElement(Btn.tag) as Btn;
			b.textContent = label;
			list.appendChild(b);
		}
		screen.appendChild(list);
		await uim.showMain(screen as never);
		await tick();
		await tick();
		expect(uim.activeComponent?.textContent).toContain('play'); // menu is live before we cover it

		panel = document.createElement(BlindPanel.tag) as BlindPanel;
		await uim.showPanel(panel as never);
		await tick();
		await tick();
	});

	it('holds no selection at all', () => {
		expect(uim.activeComponent).toBeUndefined();
	});

	it('does not steer the menu underneath it', () => {
		const before = list.cursorIndex;
		for (const button of ['down', 'down', 'up']) uim.sendUITap(button);

		expect(list.cursorIndex).toBe(before); // the list behind never moved
		expect(uim.activeComponent).toBeUndefined();
		expect(list.querySelectorAll('[data-active="true"]').length).toBe(0);
	});

	it('gives the press to the modal itself, so it can swallow or act on it', () => {
		const seen: string[] = [];
		panel.captureInput = (ip) => {
			seen.push(...ip.ui_tap);
			return true;
		};

		expect(uim.sendUITap('down')).toBe(true);
		expect(seen).toEqual(['down']);
		expect(list.cursorIndex).toBe(0);
	});
});
