import type { Input } from 'controlwrap';
import { DguElement } from '../core/DguElement';
import { hasActiveComponentHost, requestActive } from '../core/activeComponent';
import { currentParticipant, type ParticipantId } from '../core/participants';
import { fromTouch, pointerMoved } from '../core/pointer';
import { getParent, getRoot, isInInactiveTab, setParentsCursorToMe } from '../util/parent';
import type { UIParent, UIParentRoot, UISelectable } from '../interface/UIInterface';

/**
 * Selectable, cursor-navigable control (= old UISelectableBase + UIChildBase +
 * UIInteractiveBase merged). `active`/`lock`/`unselectable` reflect to classList +
 * dataset; setting `active` asks the UIMaster host to accept it (see activeComponent).
 */
export abstract class DguControl extends DguElement implements UISelectable {
	static observedAttributes = ['lock', 'unselectable', 'label', 'help', 'lockhelp'];
	static attributeTypes: Record<string, 'boolean' | 'string' | 'number'> = {
		lock: 'boolean',
		unselectable: 'boolean',
		label: 'string',
		help: 'string',
		lockhelp: 'string',
	};

	label?: string;
	/**
	 * Help hint: plain text saying what this control *does*, shown by a DguHelpHintBar while
	 * the control is selected. Store it untranslated (mark it with your `t2`) — the bar runs it
	 * through the hint translator at render time.
	 */
	help: string = '';
	/** Shown instead of `help` while the control is locked — usually *why* it is locked. */
	lockhelp: string = '';
	callback?: (t?: CustomEvent) => void;

	/**
	 * Who currently has this control selected — a `Set`, not a boolean (§15.1 of the
	 * multiplayer UI plan). Two participants resting their cursor on the same control at once is
	 * fine (nothing exclusive about *looking* at a widget), so one boolean can no longer say who.
	 * `active` reads/writes only the ambient participant's membership (`PRIMARY` on every
	 * single-participant path, i.e. everywhere today), which is why nothing below had to change.
	 */
	private _activeBy = new Set<ParticipantId>();
	private _lock = false;
	private _unselectable = false;

	constructor() {
		super();
		const maybeActivate = () => {
			if (!this._lock && !this._unselectable) this.active = true;
		};
		this.addEventListener('mouseover', (e) => {
			if (pointerMoved(e)) maybeActivate();
		});
		this.addEventListener('touchstart', maybeActivate, { passive: true });
	}

	/** Start on down, clean up on abort. Call consume() when the hold wins over a short tap. */
	pointerHold?: (target: HTMLElement, signal: AbortSignal, consume: () => void) => void;

	private pendingPress?: AbortController;

	disconnectedCallback(): void {
		this.pendingPress?.abort();
		super.disconnectedCallback();
	}

	/** Ordinary buttons fire on down. A hold or touch menu reserves the tap until release. */
	protected bindPress(onPress: () => void): void {
		const press = () => {
			if (!isInInactiveTab(this)) onPress();
		};
		const target = this.querySelector<HTMLElement>('.dgu-hit') ?? this;
		target.addEventListener('click', (e) => {
			// Keyboard, assistive technology and element.click() have no pointer down.
			if (!e.detail && !e.pointerType && !fromTouch(e)) press();
		});
		target.addEventListener('pointerdown', (e) => {
			if (e.button !== 0 || this.lock || this.unselectable || this.pendingPress || isInInactiveTab(this)) return;
			const hold = this.pointerHold;
			const menu =
				e.pointerType === 'touch' &&
				e.composedPath().some((node) => node instanceof DguElement && node.hasTouchMenu);
			if (!hold && !menu) {
				press();
				return;
			}
			const pending = new AbortController();
			this.pendingPress = pending;
			const { signal } = pending;
			signal.addEventListener('abort', () => {
				this.pendingPress = undefined;
			});
			const cancel = () => pending.abort();
			const end = (event: PointerEvent) => {
				if (event.pointerId !== e.pointerId) return;
				// Implicit touch capture prevents pointerleave when a finger slides off.
				if (event.type === 'pointermove') {
					const r = target.getBoundingClientRect();
					if (
						event.clientX < r.left ||
						event.clientX > r.right ||
						event.clientY < r.top ||
						event.clientY > r.bottom
					)
						cancel();
					return;
				}
				cancel();
				if (event.type === 'pointerup') press();
			};
			for (const type of [
				'pointermove',
				'pointerup',
				'pointercancel',
				'pointerleave',
				'lostpointercapture',
			] as const) {
				target.addEventListener(type, end, { signal });
			}
			window.addEventListener('blur', cancel, { signal });
			if (menu)
				this.addEventListener(
					'contextmenu',
					(event) => {
						if (fromTouch(event)) cancel();
					},
					{ signal, capture: true }
				);
			hold?.(target, signal, cancel);
		});
	}

	get active(): boolean {
		return this._activeBy.has(currentParticipant());
	}
	set active(v: boolean) {
		if (v && isInInactiveTab(this)) return;
		const pid = currentParticipant();
		if (v && hasActiveComponentHost()) {
			const ok = requestActive(this);
			if (!ok) {
				this._setActive(pid, false);
				return;
			}
			this._activeBy.add(pid);
			this._reflectActiveBy();
			this.setParentsCursorToMe();
			this.requestUpdate();
			return;
		}
		this._setActive(pid, v);
	}

	/** True when *any* participant has this control selected — what `class="active"` now means. */
	get activeAny(): boolean {
		return this._activeBy.size > 0;
	}

	activeFor(pid: ParticipantId): boolean {
		return this._activeBy.has(pid);
	}

	/**
	 * Set selection for a specific participant directly, bypassing host arbitration — for
	 * per-seat input routing, which already knows the ambient pid is allowed to be here (that
	 * gate lives in `DguPartition`/the routing loop, not in this control).
	 */
	setActiveFor(pid: ParticipantId, v: boolean): void {
		this._setActive(pid, v);
	}

	/** Guarded set + reflect + `requestUpdate` — a no-op if membership doesn't actually change. */
	private _setActive(pid: ParticipantId, v: boolean): void {
		const had = this._activeBy.has(pid);
		if (had === v) return;
		if (v) this._activeBy.add(pid);
		else this._activeBy.delete(pid);
		this._reflectActiveBy();
		this.requestUpdate();
	}

	private _reflectActiveBy(): void {
		const any = this._activeBy.size > 0;
		this.classList.toggle('active', any);
		this.dataset.active = any ? 'true' : 'false';
		if (any) this.dataset.activeBy = [...this._activeBy].join(' ');
		else delete this.dataset.activeBy;
	}

	get lock(): boolean {
		return this._lock;
	}
	set lock(v: boolean) {
		this._setFlag('lock', v);
	}

	get unselectable(): boolean {
		return this._unselectable;
	}
	set unselectable(v: boolean) {
		this._setFlag('unselectable', v);
	}

	private _setFlag(name: 'lock' | 'unselectable', v: boolean): void {
		const key = `_${name}` as '_lock' | '_unselectable';
		if (this[key] === v) return;
		this[key] = v;
		this._reflectFlag(name, v);
		this.requestUpdate();
	}

	private _reflectFlag(name: string, v: boolean): void {
		this.classList.toggle(name, v);
		this.dataset[name] = v ? 'true' : 'false';
	}

	/** The help text to show for this control right now (untranslated). */
	getHelp(): string {
		return this._lock && this.lockhelp ? this.lockhelp : this.help;
	}

	//UIChild (util/parent forwarders)=========================================

	getParent(): UIParent | undefined {
		return getParent(this);
	}
	getRoot(): UIParentRoot | undefined {
		return getRoot(this);
	}
	setParentsCursorToMe(): void {
		return setParentsCursorToMe(this as unknown as import('../interface/UIInterface').UIChild);
	}

	captureInput(ip: Input): boolean {
		return this.handleContextInput(ip);
	}
}
