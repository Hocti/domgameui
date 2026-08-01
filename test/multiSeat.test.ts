// UIMaster's per-seat path (§14-21 of docs/multiplayer-ui-plan.html), added alongside the
// original single-`_activeComponent` implementation rather than replacing it — see the branches
// on `participants.size` in frameUpdate/setActiveUI/setActiveComponent/removeIfActive. Every test
// in this repo that predates this feature never registers a participant, so `participants.size`
// stays 0 and every one of those tests is still exercising the exact original code path.
import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import type { Input, InputGroup } from 'controlwrap';
import { DguScreen } from '../src/containers/DguScreen';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguPartition } from '../src/containers/DguPartition';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';
import { PRIMARY } from '../src/core/participants';

class Screen extends DguScreen {
	static readonly tag = 'ms-screen';
}
class List extends DguListContainer {
	static readonly tag = 'ms-list';
	loopCursor = false;
}
class Part extends DguPartition {
	static readonly tag = 'ms-part';
}
class Btn extends DguButton {
	static readonly tag = 'ms-btn';
	render() {
		return html`${this.content}`;
	}
}
register(Screen as never);
register(List as never);
register(Part as never);
register(Btn as never);

const tick = () => new Promise((r) => setTimeout(r, 0));
const tap = (button: string): Input => ({ ui_tap: [button], ui_pressing: [], ui_repeat: [] });
const empty = (): Input => ({ ui_tap: [], ui_pressing: [], ui_repeat: [] });
const playerGroup = (player: Record<number, Input>): InputGroup =>
	({ ui: empty(), system: empty(), player }) as unknown as InputGroup;

describe('UIMaster multi-seat routing', () => {
	let uim: UIMaster;
	let list: List;
	let btns: Btn[];

	beforeEach(async () => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);

		const screen = document.createElement(Screen.tag) as Screen;
		list = document.createElement(List.tag) as List;
		btns = [0, 1, 2].map((i) => {
			const b = document.createElement(Btn.tag) as Btn;
			b.textContent = `b${i}`;
			return b;
		});
		list.append(...btns);
		screen.appendChild(list);
		await uim.showMain(screen as never);
		await tick();
		await tick();
	});

	it('two local participants move independent cursors from their own controller index', async () => {
		uim.addParticipant({ id: PRIMARY, label: 'P0', color: '#f00', local: true, controllerIndex: 0 });
		uim.addParticipant({ id: 'P1', label: 'P1', color: '#0f0', local: true, controllerIndex: 1 });
		await tick();
		await tick();

		expect(uim.componentOf(PRIMARY)).toBe(btns[0] as never);
		expect(uim.componentOf('P1')).toBe(btns[0] as never);

		// Only controller 1 (P1) moves down twice; controller 0 (P0) never presses.
		uim.frameUpdate(playerGroup({ 1: tap('down') }));
		uim.frameUpdate(playerGroup({ 1: tap('down') }));

		expect(uim.componentOf('P1')).toBe(btns[2] as never);
		expect(uim.componentOf(PRIMARY)).toBe(btns[0] as never); // untouched

		// Now move P0 independently.
		uim.frameUpdate(playerGroup({ 0: tap('down') }));
		expect(uim.componentOf(PRIMARY)).toBe(btns[1] as never);
		expect(uim.componentOf('P1')).toBe(btns[2] as never); // still where it was
	});

	it('activeComponent (the old single-value API) reports PRIMARY only, once multi-seat is active', async () => {
		uim.addParticipant({ id: PRIMARY, label: 'P0', color: '#f00', local: true, controllerIndex: 0 });
		uim.addParticipant({ id: 'P1', label: 'P1', color: '#0f0', local: true, controllerIndex: 1 });
		await tick();
		await tick();

		uim.frameUpdate(playerGroup({ 1: tap('down') }));
		expect(uim.activeComponent).toBe(btns[0] as never); // PRIMARY didn't move
		uim.frameUpdate(playerGroup({ 0: tap('down') }));
		expect(uim.activeComponent).toBe(btns[1] as never); // now it did
	});

	it("a DguPartition owned by one participant is invisible to the other's cursor", async () => {
		// Rebuild the screen with a partition in the middle, owned by P1.
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		UIMaster._resetForTest();
		uim = UIMaster.create(div as HTMLDivElement);

		const screen = document.createElement(Screen.tag) as Screen;
		const l = document.createElement(List.tag) as List;
		const b0 = document.createElement(Btn.tag) as Btn;
		b0.textContent = 'b0';
		const part = document.createElement(Part.tag) as Part;
		part.owner = 'P1';
		const inner = document.createElement(Btn.tag) as Btn;
		inner.textContent = 'inner';
		part.appendChild(inner);
		const b2 = document.createElement(Btn.tag) as Btn;
		b2.textContent = 'b2';
		l.append(b0, part, b2);
		screen.appendChild(l);
		await uim.showMain(screen as never);
		await tick();
		await tick();

		uim.addParticipant({ id: PRIMARY, label: 'P0', color: '#f00', local: true, controllerIndex: 0 });
		uim.addParticipant({ id: 'P1', label: 'P1', color: '#0f0', local: true, controllerIndex: 1 });
		await tick();
		await tick();

		// PRIMARY seats on b0 (first selectable it's allowed into) and moving down must skip the
		// partition entirely, landing on b2 — not on the partition, not inside it.
		expect(uim.componentOf(PRIMARY)).toBe(b0 as never);
		uim.frameUpdate(playerGroup({ 0: tap('down') }));
		expect(uim.componentOf(PRIMARY)).toBe(b2 as never);

		// P1 owns the partition and can enter it normally.
		uim.frameUpdate(playerGroup({ 1: tap('down') }));
		expect(uim.componentOf('P1')).toBe(inner as never);
	});

	it('removeParticipant releases the selection and forgets the seat', async () => {
		uim.addParticipant({ id: PRIMARY, label: 'P0', color: '#f00', local: true, controllerIndex: 0 });
		uim.addParticipant({ id: 'P1', label: 'P1', color: '#0f0', local: true, controllerIndex: 1 });
		await tick();
		await tick();
		expect(uim.componentOf('P1')).toBeTruthy();

		uim.removeParticipant('P1');
		expect(uim.componentOf('P1')).toBeUndefined();
		// PRIMARY is unaffected and the app is back to the single-participant path.
		expect(uim.participants.size).toBe(1);
		expect(uim.componentOf(PRIMARY)).toBe(btns[0] as never);
	});
});
