import { describe, it, expect } from 'vitest';
import { html } from 'lit-html';
import { DguButton } from '../src/controls/DguButton';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguPartition } from '../src/containers/DguPartition';
import { register } from '../src/core/registry';
import { withParticipant, PRIMARY } from '../src/core/participants';

class MB extends DguButton {
	static readonly tag = 'mc-btn';
	render() {
		return html`${this.content}`;
	}
}
class ML extends DguListContainer {
	static readonly tag = 'mc-list';
}
class MP extends DguPartition {
	static readonly tag = 'mc-partition';
}
register(MB as any);
register(ML as any);
register(MP as any);

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

describe('DguControl multi-select (§15.1)', () => {
	it('active reads/writes only the ambient participant, without a host', async () => {
		const b = document.createElement('mc-btn') as MB;
		document.body.appendChild(b);
		await tick();

		withParticipant('P1', () => (b.active = true));
		expect(b.activeFor('P1')).toBe(true);
		expect(b.active).toBe(false); // ambient here is PRIMARY, which never got set
		expect(withParticipant('P1', () => b.active)).toBe(true);
	});

	it('two participants can select the same control at once; activeAny/class reflect the union', async () => {
		const b = document.createElement('mc-btn') as MB;
		document.body.appendChild(b);
		await tick();

		withParticipant('P1', () => (b.active = true));
		withParticipant('P2', () => (b.active = true));
		expect(b.activeFor('P1')).toBe(true);
		expect(b.activeFor('P2')).toBe(true);
		expect(b.activeAny).toBe(true);
		expect(b.classList.contains('active')).toBe(true);
		expect(b.dataset.activeBy?.split(' ').sort()).toEqual(['P1', 'P2']);

		withParticipant('P1', () => (b.active = false));
		expect(b.activeFor('P1')).toBe(false);
		expect(b.activeFor('P2')).toBe(true);
		expect(b.activeAny).toBe(true); // P2 still has it
		expect(b.dataset.activeBy).toBe('P2');

		withParticipant('P2', () => (b.active = false));
		expect(b.activeAny).toBe(false);
		expect(b.classList.contains('active')).toBe(false);
		expect(b.dataset.activeBy).toBeUndefined();
	});

	it('setActiveFor writes a specific participant without touching the ambient one', async () => {
		const b = document.createElement('mc-btn') as MB;
		document.body.appendChild(b);
		await tick();

		b.setActiveFor('R7', true);
		expect(b.activeFor('R7')).toBe(true);
		expect(b.active).toBe(false); // PRIMARY untouched
	});

	it('single-participant path is byte-identical to the old boolean: PRIMARY only, class="active" tracks it 1:1', async () => {
		const b = document.createElement('mc-btn') as MB;
		document.body.appendChild(b);
		await tick();

		expect(b.active).toBe(false);
		b.active = true; // no withParticipant — ambient is PRIMARY, exactly like every screen today
		expect(b.active).toBe(true);
		expect(b.classList.contains('active')).toBe(true);
		expect(b.dataset.activeBy).toBe(PRIMARY);
		b.active = false;
		expect(b.active).toBe(false);
		expect(b.classList.contains('active')).toBe(false);
	});
});

async function makeList(n: number) {
	const l = document.createElement('mc-list') as ML;
	for (let i = 0; i < n; i++) {
		const b = document.createElement('mc-btn');
		b.textContent = `b${i}`;
		l.appendChild(b);
	}
	document.body.appendChild(l);
	await tick();
	await tick();
	return l;
}

describe('DguParent per-participant cursor slots (§15.2)', () => {
	it('two participants keep independent cursor positions in the same container', async () => {
		const l = await makeList(3);
		withParticipant('P1', () => l.autoFindCursor(true));
		withParticipant('P2', () => {
			l.autoFindCursor(true);
			l.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any);
			l.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any);
		});

		expect(withParticipant('P1', () => l.cursorIndex)).toBe(0);
		expect(withParticipant('P2', () => l.cursorIndex)).toBe(2);
		expect(l.cursorIndexFor('P1')).toBe(0);
		expect(l.cursorIndexFor('P2')).toBe(2);
		expect(l.cursorChildFor('P2')).toBe(l.getChildren()[2]);
	});

	it('single-participant path: cursorChild/cursorIndex behave exactly as the old single-slot fields', async () => {
		const l = await makeList(3);
		l.autoFindCursor(true); // no withParticipant, same as every screen today
		expect(l.cursorIndex).toBe(0);
		l.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any);
		expect(l.cursorIndex).toBe(1);
		expect(l.cursorChild).toBe(l.getChildren()[1]);
	});
});

describe('DguPartition per-seat isolation (§19.5)', () => {
	it('owner undefined is open to everyone', () => {
		const p = document.createElement('mc-partition') as MP;
		expect(withParticipant('P1', () => p.allowsParticipant())).toBe(true);
		expect(withParticipant('P2', () => p.allowsParticipant())).toBe(true);
	});

	it('a single-id owner only allows that participant', () => {
		const p = document.createElement('mc-partition') as MP;
		p.owner = 'P1';
		expect(withParticipant('P1', () => p.allowsParticipant())).toBe(true);
		expect(withParticipant('P2', () => p.allowsParticipant())).toBe(false);
	});

	it('an array owner allows any member (team-shared partition)', () => {
		const p = document.createElement('mc-partition') as MP;
		p.owner = ['P1', 'P2'];
		expect(withParticipant('P1', () => p.allowsParticipant())).toBe(true);
		expect(withParticipant('P2', () => p.allowsParticipant())).toBe(true);
		expect(withParticipant('P3', () => p.allowsParticipant())).toBe(false);
	});

	it('captureInput refuses a non-owner outright, even if somehow asked to handle input', async () => {
		const p = document.createElement('mc-partition') as MP;
		p.owner = 'P1';
		const b = document.createElement('mc-btn');
		p.appendChild(b);
		document.body.appendChild(p);
		await tick();
		await tick();

		const ok = withParticipant('P2', () =>
			p.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any)
		);
		expect(ok).toBe(false);

		const ownerOk = withParticipant('P1', () =>
			p.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any)
		);
		expect(ownerOk).toBe(true);
	});

	it("automatic cursor scanning skips a partition that isn't the ambient participant's", async () => {
		// list: [button, partition(owner=P1){button}, button]
		const l = document.createElement('mc-list') as ML;
		const b0 = document.createElement('mc-btn');
		b0.textContent = 'b0';
		const part = document.createElement('mc-partition') as MP;
		part.owner = 'P1';
		const innerBtn = document.createElement('mc-btn');
		innerBtn.textContent = 'inner';
		part.appendChild(innerBtn);
		const b2 = document.createElement('mc-btn');
		b2.textContent = 'b2';
		l.append(b0, part, b2);
		document.body.appendChild(l);
		await tick();
		await tick();

		// P2 (not the owner) auto-seating must never land inside the partition, even though it is
		// the middle child — findAndActiveFirstSelectable / getNewCursor must skip it entirely.
		withParticipant('P2', () => l.autoFindCursor(true));
		expect(withParticipant('P2', () => l.cursorChild)).toBe(b0);
		const movedInto = withParticipant('P2', () =>
			l.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any)
		);
		expect(movedInto).toBe(true);
		// Skipped straight over the partition to b2, not into it.
		expect(withParticipant('P2', () => l.cursorChild)).toBe(b2);

		// P1 (the owner) can land in it normally.
		withParticipant('P1', () => l.autoFindCursor(true));
		withParticipant('P1', () => l.captureInput({ ui_tap: ['down'], ui_pressing: [], ui_repeat: [] } as any));
		expect(withParticipant('P1', () => l.cursorChild)).toBe(part);
	});
});
