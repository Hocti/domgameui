import type { Input } from 'controlwrap';
import { DguElement } from '../core/DguElement';
import { hasActiveComponentHost, requestActive } from '../core/activeComponent';
import { getParent, getRoot, setParentsCursorToMe } from '../util/parent';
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

	private _active = false;
	private _lock = false;
	private _unselectable = false;

	constructor() {
		super();
		const maybeActivate = () => {
			if (!this._lock && !this._unselectable) this.active = true;
		};
		this.addEventListener('mouseover', maybeActivate);
		this.addEventListener('touchstart', maybeActivate, { passive: true });
	}

	get active(): boolean {
		return this._active;
	}
	set active(v: boolean) {
		if (v && hasActiveComponentHost()) {
			const ok = requestActive(this);
			if (!ok) {
				this._setFlag('active', false);
				return;
			}
			this._active = true;
			this._reflectFlag('active', true);
			this.setParentsCursorToMe();
			this.requestUpdate();
			return;
		}
		this._setFlag('active', v);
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

	private _setFlag(name: 'active' | 'lock' | 'unselectable', v: boolean): void {
		const key = `_${name}` as '_active' | '_lock' | '_unselectable';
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
