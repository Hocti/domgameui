import { html, type TemplateResult } from 'lit-html';
import { Input, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { HintEntry } from '../hud/hintSource';

/**
 * Pressable control. Subclasses override `render()` for looks and `onPress()` for
 * behaviour. A click on `.dgu-hit` (or the element) and a `confirm` input both press.
 */
export abstract class DguButton extends DguControl {
	static readonly tag: string = 'dgu-button';

	/**
	 * A locked button still claims `confirm`, it just prints nothing: the press really does
	 * nothing here, so letting the screen's generic "Confirm" show through would be a lie. Why
	 * it is locked is the help hint's job (`lockhelp`), not the legend's.
	 */
	getHints(): HintEntry[] {
		return [{ action: 'confirm', label: 'Confirm', show: !this.lock }];
	}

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
