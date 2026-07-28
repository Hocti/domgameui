import { html, type TemplateResult } from 'lit-html';
import { Input, LR, UDLRpressing } from 'controlwrap';
import { DguControl } from './DguControl';
import { clamp } from '../util/misc';
import type { UIInput } from '../interface/UIInterface';

export abstract class DguRangeSlider extends DguControl implements UIInput<number> {
	static readonly tag: string = 'dgu-range-slider';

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
