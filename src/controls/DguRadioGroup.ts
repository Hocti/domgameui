import { html, type TemplateResult } from 'lit-html';
import { Input, LR, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { UIInput } from '../interface/UIInterface';

export abstract class DguRadioGroup extends DguControl implements UIInput<string> {
	static readonly tag: string = 'dgu-radio-group';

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
			// A `.value=${…}` property binding is committed *before* the element is inserted, so by
			// the time this runs the caller may already have said which option is selected. Taking
			// the attribute first threw that away and silently fell back to the first option — a
			// control that reports "1" for a value of 2 lies about the player's own settings, and
			// does it most visibly on a screen rendered entirely from replicated state.
			const initValue = this._value || this.getAttribute('value');
			this._value = initValue && this.optionArray.includes(initValue) ? initValue : (this.optionArray[0] ?? '');
			this._parsed = true;
		}
	}

	add(delta: -1 | 1): void {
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
		return html`<label>${this.label ?? ''}${this.content}</label>
			<div>
				${this.optionArray.map(
					(o) =>
						html`<label
							><input type="radio" name="rg" .checked=${o === this._value} @change=${() => (this.value = o)} />${o}</label
						>`
				)}
			</div>`;
	}
}
