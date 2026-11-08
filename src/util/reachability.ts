import { ControlWrap, type Input, type InputGroup } from 'controlwrap';
import { UIMaster, type CursorState } from '../core/UIMaster';
import { PRIMARY, withParticipant, type ParticipantId } from '../core/participants';
import { DguTabContainer } from '../containers/DguTabContainer';
import { DguScrollContainer } from '../containers/DguScrollContainer';
import {
	isPartitioned,
	isUIParent,
	isUISelectable,
	type UIChild,
	type UIParent,
	type UISelectable,
} from '../interface/UIInterface';
import { getRoot } from './parent';

/**
 * What happened when one button was pressed with the cursor on one control.
 *
 * - `move` — the cursor ended on a different control (`to`).
 * - `stay` — the cursor is still on `from`. Either nothing took the press, or something took it
 *   without moving the cursor (a screen that blocks a direction on purpose); the audit cannot
 *   tell which, and for reachability it does not matter.
 * - `value` — the press changed `from`'s own value (a selector or slider eating left/right) and
 *   the cursor stayed. The value has already been put back.
 * - `lost` — after the press the participant had no selection at all.
 */
export type ReachabilityOutcome = 'move' | 'stay' | 'value' | 'lost';

export interface ReachabilityEdge {
	from: UISelectable;
	button: string;
	to: UISelectable | undefined;
	outcome: ReachabilityOutcome;
}

export interface ReachabilityReport {
	/** Whose cursor was walked. */
	participant: ParticipantId;
	/** Where the walk started — the participant's selection, or the first one the screen would seat. */
	start: UISelectable | undefined;
	/** Every control under the root that a cursor may rest on (see {@link auditReachability}). */
	selectable: UISelectable[];
	/** Every control the walk landed on, in the order it found them (includes `start`). */
	reachable: UISelectable[];
	/** `selectable` minus `reachable` — the islands. Empty is the only passing answer. */
	unreachable: UISelectable[];
	/** One entry per press made. */
	edges: ReachabilityEdge[];
	/** True when `maxProbes` ran out before the walk did, so `unreachable` may be overstated. */
	truncated: boolean;
}

export interface ReachabilityOptions {
	/** Whose cursor to walk. Defaults to {@link PRIMARY}. Anyone else needs `participants.size > 1`. */
	participant?: ParticipantId;
	/**
	 * The buttons a pad player navigates with. Defaults to the four directions plus
	 * `prevTab`/`nextTab` (shoulder buttons — they switch a {@link DguTabContainer}, and screens use
	 * them to walk between columns). Never put `confirm`, `cancel`, `escape` or `info` here: those
	 * *do* things, and the audit has no way to undo a thing done.
	 */
	buttons?: readonly string[];
	/** Start here instead of at the participant's current selection. */
	from?: Element;
	/**
	 * Single-participant path only: also deliver each press on this controller's
	 * `InputGroup.player` channel, as a real pad press is. Defaults to controlwrap's
	 * `mainControllerIndex` when there is one. (On the multi-seat path the participant's own
	 * `controllerIndex` is always used.)
	 */
	controllerIndex?: number;
	/**
	 * Awaited after every press, and after every tab switch the audit makes itself, so routing
	 * that finishes on a later tick (a re-render, a `setTimeout(0)` focus) has landed before the
	 * audit looks. Default: two macrotask ticks.
	 */
	settle?: () => Promise<void>;
	/** Narrow the set of controls that must be reachable (e.g. to skip a decorative one). */
	include?: (el: UISelectable) => boolean;
	/**
	 * Events swallowed (capture phase, on `window`) while a press is in flight and while a changed
	 * value is put back, so the app never hears a value it did not choose. Default `callback`
	 * and `advisorycursor` — the two events domgameui's own controls dispatch on a change.
	 */
	blockEvents?: readonly string[];
	/** Safety cap on the number of presses. Default 5000. */
	maxProbes?: number;
}

const DEFAULT_BUTTONS = ['up', 'down', 'left', 'right', 'prevTab', 'nextTab'] as const;
const DEFAULT_BLOCKED = ['callback', 'advisorycursor'] as const;

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const defaultSettle = async () => {
	await tick();
	await tick();
};

const emptyInput = (): Input => ({ ui_tap: [], ui_pressing: [], ui_repeat: [] });
const tapInput = (button: string): Input => ({ ui_tap: [button], ui_pressing: [], ui_repeat: [] });

/** The per-participant flags of a `DguControl`, duck-typed so any UISelectable that has them joins in. */
type ActiveFlags = { activeFor(pid: ParticipantId): boolean; setActiveFor(pid: ParticipantId, v: boolean): void };
const hasActiveFlags = (el: unknown): el is ActiveFlags =>
	typeof (el as ActiveFlags).activeFor === 'function' && typeof (el as ActiveFlags).setActiveFor === 'function';

type ValueHolder = { getVal(): unknown; setVal(v: unknown): void };
const hasValue = (el: unknown): el is ValueHolder =>
	typeof (el as ValueHolder).getVal === 'function' && typeof (el as ValueHolder).setVal === 'function';

type SlotReader = {
	cursorChildFor(pid: ParticipantId): UIChild | undefined;
	cursorIndexFor(pid: ParticipantId): number;
};
const hasSlotReader = (el: unknown): el is SlotReader =>
	typeof (el as SlotReader).cursorChildFor === 'function' && typeof (el as SlotReader).cursorIndexFor === 'function';

/** Everything the walk can disturb, for every participant that exists. */
type Snapshot = {
	pids: ParticipantId[];
	uim: Map<ParticipantId, CursorState>;
	slots: { parent: UIParent; selectable: boolean; byPid: Map<ParticipantId, [UIChild | undefined, number]> }[];
	controls: { el: ActiveFlags; byPid: Map<ParticipantId, boolean> }[];
	tabs: Map<DguTabContainer, number>;
	scroll: { el: HTMLElement; top: number; left: number }[];
	readerScrolled: Map<DguScrollContainer, boolean>;
};

/** What the scroll container keeps protected — read and written here only to put it back. */
type ReaderScrolled = { readerScrolled: boolean };

function snapshot(uim: UIMaster, root: Element, pids: ParticipantId[]): Snapshot {
	const all = [root, ...Array.from(root.querySelectorAll('*'))];
	const snap: Snapshot = {
		pids,
		uim: new Map(pids.map((p) => [p, uim._saveCursor(p)])),
		slots: [],
		controls: [],
		tabs: new Map(),
		scroll: [],
		readerScrolled: new Map(),
	};
	for (const el of all) {
		if (isUIParent(el)) {
			const parent = el as unknown as UIParent;
			const byPid = new Map<ParticipantId, [UIChild | undefined, number]>();
			for (const pid of pids) {
				byPid.set(
					pid,
					hasSlotReader(parent)
						? [parent.cursorChildFor(pid), parent.cursorIndexFor(pid)]
						: withParticipant(pid, () => [parent.cursorChild, parent.cursorIndex])
				);
			}
			snap.slots.push({ parent, selectable: parent.cursorSelectable, byPid });
		} else if (hasActiveFlags(el)) {
			snap.controls.push({ el, byPid: new Map(pids.map((p) => [p, el.activeFor(p)])) });
		}
		if (el instanceof DguTabContainer) snap.tabs.set(el, el.activeTabIndex);
		if (el instanceof DguScrollContainer) {
			snap.readerScrolled.set(el, (el as unknown as ReaderScrolled).readerScrolled);
		}
		if (el instanceof HTMLElement && (el.scrollTop !== 0 || el.scrollLeft !== 0)) {
			snap.scroll.push({ el, top: el.scrollTop, left: el.scrollLeft });
		}
	}
	return snap;
}

/** Put back every cursor slot, control flag and UIMaster cursor. Tabs are {@link applyTabs}'s. */
function restoreCursors(uim: UIMaster, snap: Snapshot): void {
	for (const s of snap.slots) {
		for (const [pid, [child, index]] of s.byPid) {
			withParticipant(pid, () => {
				s.parent.cursorChild = child;
				s.parent.cursorIndex = index;
			});
		}
		s.parent.cursorSelectable = s.selectable;
	}
	for (const c of snap.controls) {
		for (const [pid, v] of c.byPid) if (c.el.activeFor(pid) !== v) c.el.setActiveFor(pid, v);
	}
	for (const [pid, state] of snap.uim) uim._restoreCursor(pid, state);
}

function restoreScroll(root: Element, snap: Snapshot): void {
	const saved = new Map(snap.scroll.map((s) => [s.el, s]));
	for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
		if (!(el instanceof HTMLElement)) continue;
		const s = saved.get(el);
		const top = s?.top ?? 0;
		const left = s?.left ?? 0;
		if (el.scrollTop !== top) el.scrollTop = top;
		if (el.scrollLeft !== left) el.scrollLeft = left;
	}
	for (const [el, v] of snap.readerScrolled) (el as unknown as ReaderScrolled).readerScrolled = v;
}

/** The tab of `tabs` that holds `el`, or -1. */
function tabHolding(tabs: DguTabContainer, el: Element): number {
	return tabs.tabs.findIndex((t) => t === el || t.contains(el));
}

/**
 * Show the baseline tab everywhere, except along `target`'s ancestry, where each tab container
 * shows the tab holding it. Outermost first, settling after each switch: an inner tab container
 * only renders its new tab once the outer one has put it on screen.
 */
async function applyTabs(snap: Snapshot, target: Element | undefined, settle: () => Promise<void>): Promise<void> {
	const depth = (e: Element) => {
		let d = 0;
		for (let a = e.parentElement; a; a = a.parentElement) d++;
		return d;
	};
	const ordered = [...snap.tabs.keys()].sort((a, b) => depth(a) - depth(b));
	for (const tabs of ordered) {
		let want = snap.tabs.get(tabs)!;
		if (target && tabs.contains(target)) {
			const i = tabHolding(tabs, target);
			if (i >= 0) want = i;
		}
		if (tabs.activeTabIndex !== want) {
			tabs.switchTab(want);
			await settle();
		}
	}
}

/** Is `el` inside a partition that would refuse `pid`'s cursor? */
function refusedByPartition(el: Element, root: Element, pid: ParticipantId): boolean {
	for (let a: Element | null = el.parentElement; a && a !== root; a = a.parentElement) {
		if (isPartitioned(a) && !withParticipant(pid, () => a.allowsParticipant())) return true;
	}
	return false;
}

/** Hidden or inert by markup — except a tab container's stash, whose contents a tab switch reveals. */
function hiddenByMarkup(el: Element, root: Element): boolean {
	for (let a: Element | null = el; a && a !== root; a = a.parentElement) {
		if ((a.hasAttribute('hidden') || a.hasAttribute('inert')) && !a.hasAttribute('data-dgu-tab-stash')) return true;
	}
	return false;
}

function selectableUnder(root: Element, pid: ParticipantId, include?: (el: UISelectable) => boolean): UISelectable[] {
	const out: UISelectable[] = [];
	for (const el of Array.from(root.querySelectorAll('*'))) {
		if (!isUISelectable(el)) continue;
		const s = el as unknown as UISelectable;
		if (s.unselectable || !s.isConnected) continue;
		if ((getRoot(s) as unknown) !== root) continue; // a nested screen/panel is audited on its own
		if (refusedByPartition(s, root, pid) || hiddenByMarkup(s, root)) continue;
		if (include && !include(s)) continue;
		out.push(s);
	}
	return out;
}

/**
 * Find the controls a gamepad cannot reach — root AGENTS.md rule 13, checked by machine.
 *
 * **It walks the real routing, not a model of it.** Starting from where `participant`'s cursor
 * is, it puts the cursor on each control it has found (the same `active = true` a mouse hover
 * does), presses each navigation button through `UIMaster.frameUpdate` — the entry point a real
 * pad press arrives at, so the control, every container above it, the screen's `captureInput`
 * and its `captureAllInput` all get their say — and records where the cursor lands. Screens that
 * route between sibling groups with their own handlers (`moveBetweenGroups`, LB/RB column walks),
 * `next-*` attributes, grids, partitions and tab strips are all exercised exactly as play would
 * exercise them, which a static walk of the DOM cannot do. Anything it lands on is reachable;
 * every selectable control it never lands on is an island.
 *
 * "Selectable" is the library's own rule: every `UISelectable` under `root` that is not
 * `unselectable` (a `lock`ed control is still a cursor stop — it is how its `lockhelp` is read),
 * belongs to `root` rather than to a nested screen or panel, is not inside a `DguPartition` that
 * refuses `participant`, and is not inside a `hidden`/`inert` element. A tab container's
 * hidden stash is the exception — its tabs are one shoulder press away, and pressing it is part
 * of the walk.
 *
 * **It leaves the UI as it found it.** Every participant's cursor slot in every parent, every
 * control's `active` flags, UIMaster's own cursor state, `cursorSelectable` caches, the showing
 * tab of every tab container and scroll positions are snapshotted first and restored before each
 * probe and at the end. While it runs, `ignoreInputWhenWindowInactive` and
 * `hideMouseWhenKeyPress` are switched off (the audit is not a player, and a dev tool is usually
 * clicked from another window) and put back afterwards.
 *
 * Requirements: `UIMaster` exists, `root` is its active screen or top panel (input only ever
 * reaches that one) and is not mid-transition. For anyone other than `PRIMARY`, more than one
 * participant must be registered and this one must be local with a `controllerIndex`.
 *
 * Limitations, honestly:
 * - **Only navigation is pressed.** Confirm, cancel, escape and info are never sent, so a control
 *   that only becomes reachable after *doing* something — character select's seat column, which
 *   opens once a colour is committed — reads as an island until the test commits first and
 *   audits again. That is the right default (the audit cannot undo a confirm), but it means some
 *   screens need an audit per state.
 * - **A value a press changes is put back; what the press did beyond that is not.** A selector or
 *   slider that eats left/right has its value restored with `setVal`, and `callback` /
 *   `advisorycursor` are swallowed while it happens, so the app never hears either value. State
 *   a control or screen keeps elsewhere — a `DguRadioGroup`'s advisory cursor, a sound effect
 *   already played, anything a custom control does in its own `add()` — is not undone.
 * - Reachability is by **position**, not by **history**: each probe starts from the snapshot with
 *   the cursor placed on one control, so a route that exists only after a particular earlier walk
 *   (a container that remembers where you last were) is found only if some probe recreates it.
 * - A press that opens or closes a screen or panel aborts the audit with an error naming it — the
 *   audit cannot put a screen back.
 */
export async function auditReachability(root: Element, opts: ReachabilityOptions = {}): Promise<ReachabilityReport> {
	if (!UIMaster.hasInstance) throw new Error('auditReachability: no UIMaster — create one and show the screen first');
	const uim = UIMaster.instance;
	if ((uim.activeRoot as unknown) !== root) {
		throw new Error(
			`auditReachability: <${root.tagName.toLowerCase()}> is not the active screen/panel — input only reaches ` +
				(uim.activeRoot ? `<${uim.activeRoot.tagName.toLowerCase()}>` : 'nothing (no active screen)')
		);
	}
	if ((root as unknown as UIParent).inAnimation()) {
		throw new Error(`auditReachability: <${root.tagName.toLowerCase()}> is mid-transition; await it first`);
	}

	const pid = opts.participant ?? PRIMARY;
	const multi = uim.participants.size > 1;
	let padIndex: number | undefined;
	if (multi) {
		const p = uim.participants.get(pid);
		if (!p || !p.local || p.controllerIndex === undefined) {
			throw new Error(`auditReachability: participant ${pid} is not a local participant with a controllerIndex`);
		}
		padIndex = p.controllerIndex;
	} else {
		if (pid !== PRIMARY) {
			throw new Error(`auditReachability: ${pid} has no cursor of its own — only one participant is registered`);
		}
		const main = ControlWrap.getInstance().mainControllerIndex;
		padIndex = opts.controllerIndex ?? (main !== undefined && main >= 0 ? main : undefined);
	}
	const group = (button: string): InputGroup => {
		const player: Record<number, Input> = {};
		if (padIndex !== undefined) player[padIndex] = tapInput(button);
		return { ui: multi ? emptyInput() : tapInput(button), system: emptyInput(), player } as unknown as InputGroup;
	};

	const buttons = opts.buttons ?? DEFAULT_BUTTONS;
	const settle = opts.settle ?? defaultSettle;
	const blocked = opts.blockEvents ?? DEFAULT_BLOCKED;
	const maxProbes = opts.maxProbes ?? 5000;
	const pids = [...new Set([pid, PRIMARY, ...uim.participants.list().map((p) => p.id)])];

	const swallow = (e: Event) => e.stopImmediatePropagation();
	const block = (on: boolean) => {
		for (const type of blocked) {
			if (on) window.addEventListener(type, swallow, true);
			else window.removeEventListener(type, swallow, true);
		}
	};

	const selectable = selectableUnder(root, pid, opts.include);
	const snap = snapshot(uim, root, pids);
	const cursorOf = () => uim._saveCursor(pid).component;

	const savedIgnore = uim.ignoreInputWhenWindowInactive;
	const savedHide = uim.hideMouseWhenKeyPress;
	uim.ignoreInputWhenWindowInactive = false;
	uim.hideMouseWhenKeyPress = false;

	const edges: ReachabilityEdge[] = [];
	const visited = new Set<UISelectable>();
	const order: UISelectable[] = [];
	let start: UISelectable | undefined;
	let truncated = false;

	/** Snapshot state, then the cursor on `el` the way a hover puts it there. */
	const placeOn = async (el: UISelectable): Promise<boolean> => {
		await applyTabs(snap, el, settle);
		restoreCursors(uim, snap);
		withParticipant(pid, () => (el.active = true));
		return cursorOf() === el;
	};

	try {
		start = (opts.from as unknown as UISelectable | undefined) ?? cursorOf();
		if (!start || (start as unknown as Element) === root || !root.contains(start)) {
			// Nothing selected yet: start where the screen itself would seat the cursor.
			start = withParticipant(pid, () => (root as unknown as UIParent).findAndActiveFirstSelectable());
		}
		if (start) {
			visited.add(start);
			order.push(start);
		}
		let probes = 0;
		for (let i = 0; i < order.length; i++) {
			const from = order[i]!;
			for (const button of buttons) {
				if (probes++ >= maxProbes) {
					truncated = true;
					break;
				}
				if (!(await placeOn(from))) break; // could not stand here (it left the DOM): nothing to probe
				const before = hasValue(from) ? from.getVal() : undefined;
				let changed = false;
				block(true);
				try {
					uim.frameUpdate(group(button));
					if (hasValue(from) && from.getVal() !== before) {
						changed = true;
						from.setVal(before);
					}
				} finally {
					block(false);
				}
				await settle();
				if ((uim.activeRoot as unknown) !== root) {
					throw new Error(
						`auditReachability: pressing ${button} on ${describeElement(from)} left the screen — ` +
							`it cannot be audited by navigation alone`
					);
				}
				const to = cursorOf();
				const outcome: ReachabilityOutcome = !to ? 'lost' : to === from ? (changed ? 'value' : 'stay') : 'move';
				edges.push({ from, button, to, outcome });
				if (to && !visited.has(to) && root.contains(to)) {
					visited.add(to);
					order.push(to);
				}
			}
			if (truncated) break;
		}
	} finally {
		await settle();
		await applyTabs(snap, undefined, settle);
		restoreCursors(uim, snap);
		await settle();
		restoreCursors(uim, snap); // again: a re-render the first restore triggered may have re-seated something
		restoreScroll(root, snap);
		uim.ignoreInputWhenWindowInactive = savedIgnore;
		uim.hideMouseWhenKeyPress = savedHide;
	}

	return {
		participant: pid,
		start,
		selectable,
		reachable: order,
		unreachable: selectable.filter((s) => !visited.has(s)),
		edges,
		truncated,
	};
}

/**
 * A readable name for a control in a report: its named ancestors, its tag, `name`/`data-key`,
 * and the start of its text — `pong-settings > pong-list[name=video] > pong-select[name=vsync] "VSync"`.
 */
export function describeElement(el: Element): string {
	const label = (e: Element) => {
		const name = e.getAttribute('name') ?? e.getAttribute('data-key');
		return e.tagName.toLowerCase() + (name ? `[name=${name}]` : '');
	};
	const chain: string[] = [];
	for (let a = el.parentElement; a; a = a.parentElement) {
		if (isUIParent(a)) chain.unshift(label(a));
		if (isUIParent(a) && !(a as unknown as { getParent?: unknown }).getParent) break; // reached a root
	}
	const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
	return [...chain, label(el)].join(' > ') + (text ? ` "${text}"` : '');
}

/** The report as lines of text — for a test failure message or a dev console. */
export function formatReachability(report: ReachabilityReport): string {
	const head =
		`${report.reachable.length}/${report.selectable.length} reachable for ${report.participant}` +
		(report.start ? ` from ${describeElement(report.start)}` : ' (nothing to start from)') +
		(report.truncated ? ' — TRUNCATED, raise maxProbes' : '');
	if (report.unreachable.length === 0) return head;
	return [head, 'unreachable:', ...report.unreachable.map((u) => '  ' + describeElement(u))].join('\n');
}
