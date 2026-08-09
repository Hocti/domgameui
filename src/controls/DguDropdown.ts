import { html, type TemplateResult } from 'lit-html';
import { Input, NO, UD, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { UIInput } from '../interface/UIInterface';

/**
 * A selector safe to place *beside* other controls — a filter row, a toolbar.
 *
 * {@link DguSelector} cycles its value on left/right, which is fine as long as it is the only
 * thing in its row: inside a `pong-hori` with siblings to its left or right, every left/right
 * press that should move the cursor to the next filter is instead eaten by the selector
 * changing its own value, and the cursor can never leave it. `DguSelector` (and its close
 * cousins that read left/right, e.g. a range slider) belong in a **top-to-bottom list only** —
 * never with a sibling control to their left or right. Use `DguDropdown` there instead.
 *
 * The interaction: **closed**, it behaves like a plain button — confirm opens it, and it does
 * not touch left/right at all, so a horizontal row of dropdowns steps between them exactly like
 * a row of buttons. **Open**, it owns the input outright: up/down move the highlight, confirm
 * commits the highlighted option and closes, cancel closes without changing anything. A click
 * outside the popup while open closes it the same way cancel does.
 */
export abstract class DguDropdown extends DguControl implements UIInput<string> {
	static readonly tag: string = 'dgu-dropdown';

	/** Both live, for the reasons spelled out on {@link DguSelector.observedAttributes}. */
	static observedAttributes = [...DguControl.observedAttributes, 'value', 'options'];

	optionArray: string[] = [];
	private _value = '';
	private _parsed = false;
	private _open = false;
	private _highlight = 0;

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

	/** True while the popup is showing and input belongs to it, not to the surrounding row. */
	get open(): boolean {
		return this._open;
	}

	/** Which option the popup is currently on — only meaningful while {@link open}. */
	get highlightIndex(): number {
		return this._highlight;
	}

	// `active` is an accessor pair on DguControl — overriding only the setter would shadow the
	// inherited getter entirely (an accessor descriptor is redefined as a whole, not merged), so
	// both are repeated here even though the getter adds nothing of its own.
	get active(): boolean {
		return super.active;
	}
	set active(v: boolean) {
		super.active = v;
		// The popup's only anchor is "this control is the selection". A mouse moving over a
		// sibling steals `active` directly (DguControl's own mouseover listener), bypassing
		// captureInput entirely — without this, the popup was left open and floating with
		// nothing pointing at it, and the *next* direction press then landed on whatever the
		// mouse had selected instead, which is what made it look like a stray press had reached
		// past the dropdown.
		if (!v) this.closePopup(false);
	}

	attributeChangedCallback(name: string, old: string | null, value: string | null): void {
		if (name === 'options') {
			if (this._parsed) this.setOptions((value ?? '').split(',').filter(Boolean));
			return;
		}
		if (name === 'value') {
			// An attribute write is the app stating a fact, never a player choice — so no callback.
			if (this._parsed && value && value !== this._value && this.optionArray.includes(value)) {
				this._value = value;
				this.requestUpdate();
			}
			return;
		}
		super.attributeChangedCallback(name, old, value);
	}

	/** Replace the choices on offer — see {@link DguSelector.setOptions}. */
	setOptions(options: string[]): void {
		if (options.length === this.optionArray.length && options.every((o, i) => o === this.optionArray[i])) return;
		this.optionArray = options;
		// The popup is a list of things that no longer exist; close it rather than redraw it
		// under the player's highlight.
		this.closePopup(false);
		if (!options.includes(this._value)) this.value = options[0] ?? '';
		this.requestUpdate();
	}

	connectedCallback(): void {
		super.connectedCallback();
		if (!this._parsed) {
			this.optionArray = (this.getAttribute('options') ?? '').split(',').filter(Boolean);
			const initValue = this.getAttribute('value');
			this._value =
				!initValue || this.optionArray.indexOf(initValue) === -1 ? (this.optionArray[0] ?? '') : initValue;
			this._parsed = true;
		}
	}

	disconnectedCallback(): void {
		// A dropdown can leave the DOM open (its panel closed by a right-click, say) — the
		// window listener would otherwise outlive it.
		this.closePopup(false);
		super.disconnectedCallback();
	}

	//popup====================================================================

	protected openPopup(): void {
		if (this._open || this.lock || this.unselectable || this.optionArray.length === 0) return;
		this._open = true;
		const at = this.optionArray.indexOf(this._value);
		this._highlight = at === -1 ? 0 : at;
		window.addEventListener('mousedown', this._onOutside, true);
		this.requestUpdate();
	}

	protected closePopup(commit: boolean): void {
		if (!this._open) return;
		this._open = false;
		window.removeEventListener('mousedown', this._onOutside, true);
		if (commit) this.value = this.optionArray[this._highlight];
		this.requestUpdate();
	}

	private _onOutside = (e: MouseEvent): void => {
		if (this.contains(e.target as Node)) return;
		this.closePopup(false);
	};

	/** Click (or tap) an option directly — picks it and closes, same as confirm on that row. */
	protected pick(i: number): void {
		this._highlight = i;
		this.closePopup(true);
	}

	//input====================================================================

	captureInput(ip: Input): boolean {
		if (this._open) {
			if (NO(ip)) {
				this.closePopup(false);
				return true;
			}
			if (YES(ip)) {
				this.closePopup(true);
				return true;
			}
			const d = UD(ip);
			if (d) {
				const n = this.optionArray.length;
				this._highlight = (((this._highlight + d) % n) + n) % n;
				this.requestUpdate();
				return true;
			}
			// Everything else — including left/right — is swallowed: the popup is a closed
			// world while it is open, exactly like DguTextField while editing.
			return true;
		}
		// Locked/unselectable: nothing here is ours to take, same as a locked DguButton not
		// consuming its own confirm — let it bubble rather than swallowing it for no effect.
		if (YES(ip) && !this.lock && !this.unselectable) {
			this.openPopup();
			return true;
		}
		// Left/right (and everything else) pass through untouched: the whole point of this
		// control over DguSelector is that closed, it makes no claim on either direction.
		return super.captureInput(ip);
	}

	render(): TemplateResult | null {
		return html`<label
			>${this.label ?? ''}${this.content}
			<button
				type="button"
				tabindex="-1"
				@click=${() => (this._open ? this.closePopup(false) : this.openPopup())}
			>
				${this.value}
			</button>
			${
				this._open
					? html`<ul>
							${this.optionArray.map(
							(o, i) =>
								html`<li aria-selected=${i === this._highlight} @click=${() => this.pick(i)}>${o}</li>`
						)}
						</ul>`
					: ''
			}
		</label>`;
	}
}
