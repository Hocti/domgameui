import { html, type TemplateResult } from 'lit-html';
import { DguElement } from './DguElement';
import { register } from './registry';

/**
 * Mouse-only close affordance. Deliberately NOT a DguControl: it has no `getParent()`,
 * so `getUIChildren()` never collects it and it can never be reached by keyboard or
 * gamepad. Its sole purpose is to give mouse users a visible way to dismiss modals whose
 * only documented close path is the controlwrap `cancel` button (invisible to a mouse) —
 * on click it sends a synthetic `cancel` UI input to the owning screen/panel.
 *
 * It is hidden in lockstep with the mouse cursor: when the root carries `.hideMouse`
 * (keyboard/gamepad in use), these buttons hide too — see baseStyles. Styling/positioning
 * (e.g. a top-right corner) is the caller's job; the library only handles show/hide + click.
 *
 * Set `onClose` when the thing being dismissed is not the whole screen but one item inside
 * it (a row a mouse user should be able to remove): the callback replaces the synthetic
 * `cancel`, which would otherwise close the screen the row lives on.
 */
export class DguMouseClose extends DguElement {
	static readonly tag: string = 'dgu-mouse-close';

	/** Runs instead of sending `cancel` when set. */
	onClose?: () => void;

	connectedCallback(): void {
		super.connectedCallback();
		this.addEventListener('click', this._onClick);
	}

	disconnectedCallback(): void {
		this.removeEventListener('click', this._onClick);
		super.disconnectedCallback();
	}

	private _onClick = (e: MouseEvent): void => {
		e.stopPropagation();
		if (this.onClose) this.onClose();
		else this.sendCancel();
	};

	render(): TemplateResult | null {
		return html`${this.content}`;
	}
}
register(DguMouseClose as unknown as CustomElementConstructor & { tag: string });
