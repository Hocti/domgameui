import { html, type TemplateResult } from 'lit-html';
import { Input, NO, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { UIInput } from '../interface/UIInterface';

/**
 * A one-line text field that is *also* a cursor-navigable control.
 *
 * Two states, and keeping them apart is the whole design: the cursor **landing** on the field
 * selects it like any other control (arrows keep walking the menu, confirm is still confirm);
 * only pressing confirm **enters editing**, and from then until Enter/Esc the keyboard belongs
 * to the text and to nothing else.
 *
 * That second state is why this cannot be a plain `<input>` in a template. controlwrap listens
 * for keydown on `window`, so while someone types "safe" the S moves a cursor, the F fires
 * confirm, and the menu plays itself behind the letters. While editing, keydown is stopped in
 * the **capture** phase before controlwrap's own window listener sees it — `stopPropagation`
 * cancels no default, so the character still lands — and Enter / Escape / Tab are handled here.
 * keyup deliberately passes through: the confirm press that *opened* the editor is still down,
 * and swallowing its release would leave that button stuck for controlwrap. (This is the same
 * arrangement TextPrompt proved out; it is copied deliberately, not reinvented.)
 *
 * A gamepad cannot type. Entering editing with one is allowed — it is the only way a mixed
 * pad+keyboard table works — but a subclass should say so on screen; `editing` is public for
 * exactly that. `cancel` still leaves, so nobody is trapped in a field they cannot fill.
 */
export abstract class DguTextField extends DguControl implements UIInput<string> {
	static readonly tag: string = 'dgu-textfield';

	static observedAttributes = [...DguControl.observedAttributes, 'value', 'placeholder', 'maxlength', 'password'];
	static attributeTypes: Record<string, 'boolean' | 'string' | 'number'> = {
		...DguControl.attributeTypes,
		value: 'string',
		placeholder: 'string',
		maxlength: 'number',
		password: 'boolean',
	};

	placeholder: string = '';
	maxLength: number = 64;
	/** Render as a password field (dots). The value is still plain text — see the store rules. */
	password: boolean = false;
	/**
	 * Characters allowed in the value. Rejected input is dropped as it is typed rather than
	 * flagged afterwards, so the field can never hold something the caller must validate again.
	 */
	filter?: RegExp;

	private _value = '';
	private _editing = false;
	/** Value as it was when editing began — what Esc restores. */
	private _draft = '';

	get value(): string {
		return this._value;
	}
	set value(v: string) {
		if (this._value === v) return;
		this._value = v;
		// While editing, the <input> *is* the source of truth; re-rendering over it would move
		// the caret to the end on every keystroke.
		if (!this._editing) this.requestUpdate();
		this.dispatchEvent(new CustomEvent('input', { detail: { value: v } }));
	}

	getVal(): string {
		return this._value;
	}
	setVal(v: string): void {
		this.value = v;
	}

	/** True while the keyboard belongs to this field rather than to the menus. */
	get editing(): boolean {
		return this._editing;
	}

	// `maxlength` is the HTML attribute's spelling; `maxLength` is the property everyone writes.
	attributeChangedCallback(name: string, old: string | null, v: string | null): void {
		if (name === 'maxlength') {
			this.maxLength = v === null ? 64 : Number(v);
			this.requestUpdate();
			return;
		}
		super.attributeChangedCallback(name, old, v);
	}

	disconnectedCallback(): void {
		// A field can be torn down mid-edit (its panel closed by a right-click, say). The window
		// listener would outlive it and swallow every keystroke in the app.
		this.stopEditing();
		super.disconnectedCallback();
	}

	//the <input>==============================================================

	/** The live input element. Subclass renders exactly one; the base drives it. */
	protected get field(): HTMLInputElement | null {
		return this.querySelector('input');
	}

	protected firstUpdated(): void {
		// Clicking the field is the mouse's way of saying "I want to type here".
		this.addEventListener('mousedown', () => {
			if (!this.lock && !this.unselectable) this.startEditing();
		});
		// `render()` always emits the same `<input>` node (nothing about it is conditional on
		// `editing`), so lit-html never replaces it — one listener here, attached once, outlives
		// every re-render. Without this, a click that moves focus *off* the field (another
		// field, a button, blank space) left `editing` stuck true forever: nothing but Enter/Esc
		// ever cleared it, and neither fires when focus just quietly leaves.
		this.field?.addEventListener('blur', this._onBlur);
	}

	private _onBlur = (): void => {
		if (this._editing) this.commit();
	};

	protected updated(): void {
		const el = this.field;
		if (!el) return;
		// Written imperatively, never bound in the template: a re-render mid-typing (a sibling
		// changed, the language switched) must not overwrite what is half-entered.
		if (!this._editing && el.value !== this._value) el.value = this._value;
		el.readOnly = !this._editing;
	}

	//editing==================================================================

	/** Enter editing: the caret goes in, the keyboard stops driving the menus. */
	startEditing(): void {
		if (this._editing || this.lock || this.unselectable) return;
		this._editing = true;
		this._draft = this._value;
		window.addEventListener('keydown', this._onKeyDown, true);
		this.classList.add('editing');
		this.dataset.editing = 'true';
		this.requestUpdate();
		// after the render that added `editing`, so the input is not still readOnly
		queueMicrotask(() => {
			const el = this.field;
			if (!el || !this._editing) return;
			el.value = this._value;
			el.readOnly = false;
			el.focus();
			el.select();
		});
	}

	/** Leave editing without judging the content — `commit` and `cancel` both come through here. */
	private stopEditing(): void {
		if (!this._editing) return;
		this._editing = false;
		window.removeEventListener('keydown', this._onKeyDown, true);
		this.classList.remove('editing');
		this.dataset.editing = 'false';
		this.field?.blur();
		this.requestUpdate();
	}

	/** Keep the typed text and leave editing. Fires `commit`. */
	commit(): void {
		if (!this._editing) return;
		this.value = this.field?.value ?? this._value;
		this.stopEditing();
		this.dispatchEvent(new CustomEvent('commit', { detail: { value: this._value } }));
	}

	/** Restore the value editing began with and leave. Fires `cancel`. */
	cancelEdit(): void {
		if (!this._editing) return;
		const before = this._draft;
		this.stopEditing();
		const el = this.field;
		if (el) el.value = before;
		this.value = before;
		this.dispatchEvent(new CustomEvent('cancel', { detail: { value: before } }));
	}

	/** Typing. Applies `filter`, then publishes the value without re-rendering over the caret. */
	protected onFieldInput = (e: Event): void => {
		const el = e.target as HTMLInputElement;
		if (this.filter) {
			const kept = [...el.value].filter((c) => this.filter!.test(c)).join('');
			if (kept !== el.value) {
				const at = el.selectionStart ?? kept.length;
				el.value = kept;
				el.setSelectionRange(at - 1, at - 1);
			}
		}
		this.value = el.value;
	};

	private _onKeyDown = (e: KeyboardEvent): void => {
		e.stopPropagation(); // keep it out of controlwrap; the character still lands
		if (e.key === 'Enter') {
			e.preventDefault();
			this.commit();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			this.cancelEdit();
		} else if (e.key === 'Tab') {
			// Tab is "done with this one, on to the next": commit, then hand the move to the
			// container so its own ordering (and its skip rules) decide what "next" is.
			e.preventDefault();
			this.commit();
			// `moveCursor` is DguParent's, not on the UIParent interface — every real container
			// is one, and a parent without it simply does not move.
			const parent = this.getParent() as unknown as { moveCursor?(x: number, y: number): boolean } | undefined;
			parent?.moveCursor?.(0, e.shiftKey ? -1 : 1);
		}
	};

	//input====================================================================

	captureInput(ip: Input): boolean {
		if (this._editing) {
			// A pad user who cannot type still has to be able to get out.
			if (NO(ip)) {
				this.cancelEdit();
				return true;
			}
			if (YES(ip)) {
				this.commit();
				return true;
			}
			// Everything else is swallowed: arrows belong to the caret while editing, and letting
			// them bubble would walk the menu out from under an open field.
			return true;
		}
		if (YES(ip)) {
			this.startEditing();
			return true;
		}
		return super.captureInput(ip);
	}

	render(): TemplateResult | null {
		return html`<label
			>${this.label ?? ''}
			<input
				type=${this.password ? 'password' : 'text'}
				placeholder=${this.placeholder}
				maxlength=${this.maxLength}
				tabindex="-1"
				@input=${this.onFieldInput}
			/></label
		>`;
	}
}
