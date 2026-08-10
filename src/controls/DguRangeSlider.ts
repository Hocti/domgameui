import { html, type TemplateResult } from 'lit-html';
import { Input, LR, UDLRpressing } from 'controlwrap';
import { DguControl } from './DguControl';
import type { HintEntry } from '../hud/hintSource';
import { clamp } from '../util/misc';
import type { UIInput } from '../interface/UIInterface';

export abstract class DguRangeSlider extends DguControl implements UIInput<number> {
	static readonly tag: string = 'dgu-range-slider';

	/**
	 * The whole range is observed, not just the value: what a slider *may* be set to can depend on
	 * the machine (how small a window this screen allows, how loud a device goes), and a panel that
	 * stays mounted while that changes would otherwise keep offering the old span. Re-parsing on
	 * change also re-clamps the value, so a stored setting that has just become impossible is
	 * corrected rather than displayed.
	 *
	 * See DguSelector for why an attribute write never dispatches `callback`.
	 */
	static observedAttributes = [...DguControl.observedAttributes, 'value', 'min', 'max', 'each'];

	min: number = 0;
	max: number = 100;
	each: number = 1;
	/** set true (subclass or attribute `float`) to use analog pressing instead of LR taps. */
	protected useFloat: boolean = false;

	private _value = 0;
	private _parsed = false;

	get value(): number {
		return this._value;
	}
	set value(v: number) {
		if (this._value === v) return;
		this._value = v;
		this.requestUpdate();
		this.dispatchEvent(new CustomEvent('callback', { detail: { value: v } }));
	}

	getVal(): number {
		return this._value;
	}
	setVal(v: number): void {
		this.value = clamp(v, this.min, this.max);
	}

	attributeChangedCallback(name: string, old: string | null, value: string | null): void {
		if (name !== 'value' && name !== 'min' && name !== 'max' && name !== 'each') {
			super.attributeChangedCallback(name, old, value);
			return;
		}
		if (!this._parsed) return; // connectedCallback parses all four itself, callback-free
		const n = Number(value);
		if (value === null || Number.isNaN(n)) return;
		if (name !== 'value') this[name] = n;
		const next = clamp(name === 'value' ? n : this._value, this.min, this.max);
		if (next === this._value && name === 'value') return;
		this._value = next;
		this.requestUpdate();
	}

	connectedCallback(): void {
		super.connectedCallback();
		if (!this._parsed) {
			const num = (a: string, d: number) => (this.hasAttribute(a) ? Number(this.getAttribute(a)) : d);
			this.min = num('min', this.min);
			this.max = num('max', this.max);
			this.each = num('each', this.each);
			if (this.hasAttribute('float')) this.useFloat = true;
			this._value = clamp(num('value', this._value), this.min, this.max);
			this._parsed = true;
		}
	}

	add(delta: -1 | 1): void {
		this.value = clamp(this._value + delta * this.each, this.min, this.max);
	}

	/**
	 * Confirm does nothing on a slider — `captureInput` below reads left/right and nothing else.
	 * Claiming it silently is what stops the screen's "Confirm" from promising a press that has
	 * no effect, which was the most misleading line in the old fixed legend.
	 */
	getHints(): HintEntry[] {
		if (this.lock) return [{ action: ['left', 'right', 'confirm'], label: 'Adjust', show: false }];
		return [
			{ action: ['left', 'right'], label: 'Adjust' },
			{ action: 'confirm', label: 'Adjust', show: false },
		];
	}

	captureInput(ip: Input): boolean {
		if (this.useFloat) {
			const { x } = UDLRpressing(ip);
			if (x !== 0) {
				this.add(x as -1 | 1);
				return true;
			}
		} else {
			const lr = LR(ip);
			if (lr) {
				this.add(lr as -1 | 1);
				return true;
			}
		}
		return false;
	}

	render(): TemplateResult | null {
		return html`<label
			>${this.label ?? ''}${this.content}
			<input type="range" min=${this.min} max=${this.max} .value=${String(this._value)} step=${this.each} />
			<span>${this._value}</span></label
		>`;
	}
}
