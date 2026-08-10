import { html, type TemplateResult } from 'lit-html';
import { Input, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { HintEntry } from '../hud/hintSource';
import type { UIInput } from '../interface/UIInterface';

export abstract class DguCheckBox extends DguControl implements UIInput<boolean> {
	static readonly tag: string = 'dgu-checkbox';

	private _value = false;

	get value(): boolean {
		return this._value;
	}
	set value(v: boolean) {
		if (this._value === v) return;
		this._value = v;
		this.requestUpdate();
		this.dispatchEvent(new CustomEvent('callback', { detail: { value: v } }));
	}

	getVal(): boolean {
		return this._value;
	}
	setVal(v: boolean): void {
		this.value = v;
	}

	protected firstUpdated(): void {
		const target = this.querySelector('.dgu-hit') ?? this;
		target.addEventListener('click', () => {
			if (!this.lock && !this.unselectable) this.value = !this.value;
		});
	}

	/** `confirm` flips it. Saying "Toggle" is the whole reason a row declares its own hint. */
	getHints(): HintEntry[] {
		return [{ action: 'confirm', label: 'Toggle', show: !this.lock }];
	}

	captureInput(ip: Input): boolean {
		if (YES(ip)) {
			this.value = !this.value;
			return true;
		}
		return false;
	}

	render(): TemplateResult | null {
		return html`<label><input type="checkbox" .checked=${this._value} />${this.label ?? ''}${this.content}</label>`;
	}
}
