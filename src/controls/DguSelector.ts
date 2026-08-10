import { html, type TemplateResult } from 'lit-html';
import { Input, LR, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { HintEntry } from '../hud/hintSource';
import type { UIInput } from '../interface/UIInterface';

export abstract class DguSelector extends DguControl implements UIInput<string> {
	static readonly tag: string = 'dgu-selector';

	/**
	 * `value` is observed so a row that shows a *fact* stays true. A settings panel is often kept
	 * mounted (suspendOnExit) while the thing it describes moves on without it — the window was
	 * dragged into another shape, a monitor was unplugged — and re-rendering it would otherwise
	 * do nothing at all, because the base only reads `value` once, on connect.
	 *
	 * Nothing is dispatched: an attribute write is the app telling the control what is true, not
	 * a player changing it, and a `callback` there would be the app hearing its own echo. lit-html
	 * only touches the attribute when the bound value actually changes, so a binding that never
	 * moves can never overwrite what the player just picked.
	 *
	 * `options` is observed for the same reason and a stronger one: *what may be chosen* is often
	 * discovered rather than declared — the monitors attached, the refresh rates this screen
	 * offers, the profiles saved so far. Parsing it once on connect left a row offering a list
	 * that had stopped being true, and a row whose list is wrong is worse than a stale value: the
	 * choice the player needs is not on it at all. (A saved profile that never appeared in "Load
	 * profile" was this.)
	 */
	static observedAttributes = [...DguControl.observedAttributes, 'value', 'options'];

	optionArray: string[] = [];
	private _value = '';
	private _parsed = false;

	get value(): string {
		return this._value;
	}
	set value(v: string) {
		if (this._value === v) return;
		this._value = v;
		this.requestUpdate();
		this.dispatchEvent(new CustomEvent('callback', { detail: { value: v } }));
	}

	getVal(): string {
		return this._value;
	}
	setVal(v: string): void {
		this.value = v;
	}

	attributeChangedCallback(name: string, old: string | null, value: string | null): void {
		if (name === 'options') {
			// Before connect the base parses it itself — see connectedCallback.
			if (this._parsed) this.setOptions((value ?? '').split(',').filter(Boolean));
			return;
		}
		if (name === 'value') {
			// Before connect the base does the parsing itself, callback-free — see connectedCallback.
			// An unknown value is ignored rather than shown: the option list is what exists.
			if (this._parsed && value && value !== this._value && this.optionArray.includes(value)) {
				this._value = value;
				this.requestUpdate();
			}
			return;
		}
		super.attributeChangedCallback(name, old, value);
	}

	connectedCallback(): void {
		super.connectedCallback();
		if (!this._parsed) {
			this.optionArray = (this.getAttribute('options') ?? '').split(',').filter(Boolean);
			const initValue = this.getAttribute('value');
			// direct field write — the initial value must not fire a callback event
			this._value =
				!initValue || this.optionArray.indexOf(initValue) === -1 ? (this.optionArray[0] ?? '') : initValue;
			this._parsed = true;
		}
	}

	/**
	 * Replace the choices on offer.
	 *
	 * A value that survives the change is kept — the list being rebuilt is not the player
	 * changing their mind. One that does not survive (its monitor was unplugged, its profile
	 * deleted) falls back to the first option, and that *is* a change, so it dispatches
	 * `callback` like any other: the app asked for a value that no longer exists and has to be
	 * told what it got instead.
	 */
	setOptions(options: string[]): void {
		if (options.length === this.optionArray.length && options.every((o, i) => o === this.optionArray[i])) return;
		this.optionArray = options;
		if (!options.includes(this._value)) this.value = options[0] ?? '';
		this.requestUpdate();
	}

	/** Cycle by delta, wrapping. The one way the value changes by *interaction*, and therefore the
	 *  one place `lock` is enforced — see `DguRadioGroup.add` for why the input is still consumed. */
	add(delta: -1 | 1): void {
		if (this.lock || this.unselectable) return;
		let id = this.optionArray.indexOf(this._value) + delta;
		if (id < 0) id = this.optionArray.length - 1;
		else if (id >= this.optionArray.length) id = 0;
		this.value = this.optionArray[id];
	}

	/**
	 * Left/right is the gesture worth naming. Confirm also advances one step, so it is claimed
	 * but not printed — repeating "Change" twice teaches nothing, and letting the screen's
	 * "Confirm" show through would suggest a press does something different here.
	 */
	getHints(): HintEntry[] {
		if (this.lock) return [{ action: ['left', 'right', 'confirm'], label: 'Change', show: false }];
		return [
			{ action: ['left', 'right'], label: 'Change' },
			{ action: 'confirm', label: 'Change', show: false },
		];
	}

	captureInput(ip: Input): boolean {
		const lr = LR(ip);
		if (lr) {
			this.add(lr as -1 | 1);
			return true;
		}
		if (YES(ip)) {
			this.add(1);
			return true;
		}
		return false;
	}

	render(): TemplateResult | null {
		return html`<label
			>${this.label ?? ''}${this.content}
			<select
				.value=${this._value}
				@change=${(e: Event) => (this.value = (e.target as HTMLSelectElement).value)}
				tabindex="-1"
			>
				${this.optionArray.map((o) => html`<option>${o}</option>`)}
			</select></label
		>`;
	}
}
