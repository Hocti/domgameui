import { html, type TemplateResult } from 'lit-html';
import { Input, YES } from 'controlwrap';
import { DguControl } from './DguControl';

/**
 * Pressable control. Subclasses override `render()` for looks and `onPress()` for
 * behaviour. A click on `.dgu-hit` (or the element) and a `confirm` input both press.
 */
export abstract class DguButton extends DguControl {
	static readonly tag: string = 'dgu-button';

	protected firstUpdated(): void {
		const target = this.querySelector('.dgu-hit') ?? this;
		target.addEventListener('click', () => this.doPress());
	}

	/** Override for click behaviour; return true = handled. Default fires a `callback` event. */
	onPress(): boolean {
		this.dispatchEvent(new Event('callback'));
		return true;
	}

	/** lock/unselectable gate → onPress(). */
	doPress(): boolean {
		if (this.unselectable) return false;
		if (this.lock) return false;
		return this.onPress();
	}

	/**
	 * False in a subclass where a tap must not press — see {@link DguHoldButton}, which only
	 * fires after `confirm` has been *held*.
	 */
	protected get pressOnTap(): boolean {
		return true;
	}

	captureInput(ip: Input): boolean {
		if (this.pressOnTap && YES(ip)) {
			this.doPress();
			return true;
		}
		return super.captureInput(ip);
	}

	render(): TemplateResult | null {
		return html`<button>${this.content}</button>`;
	}
}
