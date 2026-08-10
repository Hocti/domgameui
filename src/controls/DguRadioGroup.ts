import { html, type TemplateResult } from 'lit-html';
import { Input, LR, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { HintEntry } from '../hud/hintSource';
import { currentParticipant, type ParticipantId } from '../core/participants';
import type { UIInput } from '../interface/UIInterface';

export type DguRadioMode = 'all' | 'advisory';

export abstract class DguRadioGroup extends DguControl implements UIInput<string> {
	static readonly tag: string = 'dgu-radio-group';
	static observedAttributes = [...DguControl.observedAttributes, 'mode'];
	static attributeTypes = { ...DguControl.attributeTypes, mode: 'string' as const };

	optionArray: string[] = [];
	/**
	 * `all` is an ordinary radio row. In `advisory`, non-committers move a private option cursor
	 * and emit `advisorycursor` instead of changing the shared value. This is deliberately a radio
	 * feature: every option must be visible for an app to draw another player's cursor on it.
	 */
	mode: DguRadioMode = 'all';
	/** The app decides authority; the framework only enforces the resulting input policy. */
	canCommit = true;
	private _value = '';
	private _parsed = false;
	private advisoryValues = new Map<ParticipantId, string>();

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

	/** The option a particular advisory cursor is currently suggesting, if it has moved at all. */
	advisoryValueFor(pid: ParticipantId = currentParticipant()): string | undefined {
		return this.advisoryValues.get(pid);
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

	/** The one way the value changes by *ordinary* interaction — so it enforces `lock`. */
	add(delta: -1 | 1): void {
		if (this.lock || this.unselectable) return;
		let id = this.optionArray.indexOf(this._value) + delta;
		if (id < 0) id = this.optionArray.length - 1;
		else if (id >= this.optionArray.length) id = 0;
		this.value = this.optionArray[id];
	}

	/**
	 * Select an option from either keyboard/gamepad or the mouse. In advisory mode a non-host
	 * writes only their suggestion, so a mouse cannot bypass the same authority check.
	 */
	selectOption(option: string): void {
		if (this.lock || this.unselectable || !this.optionArray.includes(option)) return;
		if (this.mode !== 'advisory' || this.canCommit) {
			this.value = option;
			return;
		}
		const pid = currentParticipant();
		if (this.advisoryValues.get(pid) === option) return;
		this.advisoryValues.set(pid, option);
		this.requestUpdate();
		this.dispatchEvent(new CustomEvent('advisorycursor', { detail: { participantId: pid, value: option } }));
	}

	private moveAdvisory(delta: -1 | 1): void {
		const pid = currentParticipant();
		const from = this.advisoryValues.get(pid) ?? this._value;
		let id = this.optionArray.indexOf(from) + delta;
		if (id < 0) id = this.optionArray.length - 1;
		else if (id >= this.optionArray.length) id = 0;
		this.selectOption(this.optionArray[id] ?? this._value);
	}

	/**
	 * Locked still *consumes* left/right and confirm rather than declining them.
	 *
	 * Declining would bubble the press to the parent container, which would take it as "move the
	 * cursor" — so a locked row would answer a left press by walking the cursor off it. A locked
	 * control is inert, not absent; `add()` above is what refuses to change anything.
	 */
	/**
	 * Confirm is **not** "next option".
	 *
	 * A radio row is chosen with left/right, and that is the whole of it: confirm advancing the
	 * value made every attempt to press the thing under the cursor silently change a setting, and
	 * on a row of five it took four more presses to undo. The one exception is a **two-option**
	 * row, where "the other one" is unambiguous and the control is a toggle wearing a radio's
	 * clothes — there confirm flips it, which is what a player already expects from a check box.
	 *
	 * Consumed either way, and for the reason above: an unhandled confirm bubbles to the container,
	 * which reads it as a press on whatever it holds.
	 */
	/** Left/right walks the options; confirm only flips a two-option group — see DguSelector. */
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
			if (this.mode === 'advisory' && !this.canCommit && !this.lock && !this.unselectable) {
				this.moveAdvisory(lr as -1 | 1);
			} else {
				this.add(lr as -1 | 1);
			}
			return true;
		}
		if (YES(ip)) {
			if (this.mode !== 'advisory' || this.canCommit) {
				if (this.optionArray.length === 2) this.add(1);
			}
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
							><input
								type="radio"
								name="rg"
								.checked=${o === this._value}
							@change=${() => this.selectOption(o)}
							/>${o}</label
						>`
				)}
			</div>`;
	}
}
