import { html, type TemplateResult } from 'lit-html';
import { Input, LR, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { UIInput } from '../interface/UIInterface';

export abstract class DguSelector extends DguControl implements UIInput<string> {
	static readonly tag: string = 'dgu-selector';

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

	/** Cycle by delta, wrapping. The one way the value changes by *interaction*, and therefore the
	 *  one place `lock` is enforced — see `DguRadioGroup.add` for why the input is still consumed. */
	add(delta: -1 | 1): void {
		if (this.lock || this.unselectable) return;
		let id = this.optionArray.indexOf(this._value) + delta;
		if (id < 0) id = this.optionArray.length - 1;
		else if (id >= this.optionArray.length) id = 0;
		this.value = this.optionArray[id];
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
