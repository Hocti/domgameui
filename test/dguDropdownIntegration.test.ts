// Full-pipeline reproduction of the bug DguDropdown exists to fix, and of the fix's own two
// failure modes — this goes through the real UIMaster (frameUpdate → routeUIInput →
// bubbleInput), not a bare `el.captureInput()` call, because that bare call bypasses exactly
// the bubbling behaviour a screen-level group router depends on.
import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import { DguScreen } from '../src/containers/DguScreen';
import { DguHoriContainer } from '../src/containers/DguHoriContainer';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguButton } from '../src/controls/DguButton';
import { DguDropdown } from '../src/controls/DguDropdown';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';
import type { Input } from 'controlwrap';

class Dropdown extends DguDropdown {
	static readonly tag = 'i-dropdown';
}
class Row extends DguButton {
	static readonly tag = 'i-row';
	render() {
		return html`${this.content}`;
	}
}
class Filters extends DguHoriContainer {
	static readonly tag = 'i-filters';
}
class Rows extends DguListContainer {
	static readonly tag = 'i-rows';
}
/** Mirrors RoomListScreen.moveBetweenGroups: filters ↓ → rows, nothing else crosses. */
class Screen extends DguScreen {
	static readonly tag = 'i-screen';
	render() {
		return html`<i-filters name="filters">
				<i-dropdown name="mode" options="a,b,c" value="a"></i-dropdown>
				<i-row name="region">region</i-row>
			</i-filters>
			<i-rows name="rows">
				<i-row>row0</i-row>
			</i-rows>`;
	}
	captureInput(ip: Input): boolean {
		const from = this.cursorChild?.getAttribute('name');
		if (from === 'filters' && (ip.ui_tap.includes('down') || ip.ui_tap.includes('up'))) {
			const rows = this.getChildren(true).find((c) => c.getAttribute('name') === 'rows');
			if (rows) {
				this.setCursor(rows, true);
				return true;
			}
		}
		return false;
	}
}
register(Filters as never);
register(Rows as never);
register(Row as never);
register(Dropdown as never);
register(Screen as never);

const tick = () => new Promise((r) => setTimeout(r, 0));
const tap = (button: string): Input => ({ ui_tap: [button], ui_pressing: [], ui_repeat: [] });

describe('DguDropdown through the real UIMaster pipeline', () => {
	let uim: UIMaster;
	let screen: Screen;

	beforeEach(async () => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);
		screen = document.createElement(Screen.tag) as Screen;
		await uim.showMain(screen as never);
		await tick();
		await tick();
	});

	it('does not leak a direction press to the screen router while the popup is open', async () => {
		const dropdown = screen.querySelector('i-dropdown') as Dropdown;
		dropdown.active = true;
		expect(uim.activeComponent).toBe(dropdown as never);

		uim.frameUpdate({ ui: tap('confirm'), player: [] } as never);
		expect(dropdown.open).toBe(true);

		// The exact reported bug: pressing a direction while the popup is open must stay inside
		// the dropdown, not fall through to the screen's own group router and jump the cursor
		// down into the row list below.
		uim.frameUpdate({ ui: tap('down'), player: [] } as never);
		expect(dropdown.open).toBe(true);
		expect(dropdown.highlightIndex).toBe(1); // moved *inside* the popup, not out of it
		expect(uim.activeComponent).toBe(dropdown as never); // still the dropdown, not a row
	});

	it('closes itself when the mouse moves the selection to a sibling while it is open', async () => {
		const dropdown = screen.querySelector('i-dropdown') as Dropdown;
		const region = screen.querySelector('i-row[name=region]') as Row;
		dropdown.active = true;
		uim.frameUpdate({ ui: tap('confirm'), player: [] } as never);
		expect(dropdown.open).toBe(true);

		// A mouseover on the sibling is exactly what a real mouse move produces (DguControl's
		// own constructor listener) — it steals `active` without asking the dropdown first.
		region.dispatchEvent(new Event('mouseover'));
		await tick();

		expect(uim.activeComponent).toBe(region as never);
		expect(dropdown.open).toBe(false); // must not be left floating with no live anchor
	});
});
