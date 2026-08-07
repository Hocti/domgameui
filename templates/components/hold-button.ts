// domgameui component template — this file is yours after `domgameui add hold-button`.
// Edit the render() template and classes freely.
import { DguHoldButton, register, html } from 'domgameui';

/**
 * A destructive-action button: it only fires after being held. The bottom bar makes the
 * in-flight hold visible on every input method (mouse, touch, keyboard, or gamepad).
 */
export class HoldBtn extends DguHoldButton {
	static readonly tag = 'app-hold-btn';
	holdMs = 800;

	render() {
		return html`<button
			type="button"
			class="dgu-hit relative overflow-hidden rounded px-6 py-2 text-[1.6rem] transition-colors touch-none
				${this.active ? 'bg-white text-black' : 'text-white'}
				${this.lock ? 'opacity-40' : ''} ${this.unselectable ? 'opacity-20' : ''}"
		>
			<span class="relative">${this.active ? '▶ ' : ''}${this.content}</span>
			<span
				aria-hidden="true"
				class="absolute inset-x-0 bottom-0 h-1 bg-current origin-left opacity-70"
				style="transform:scaleX(var(--dgu-hold-progress));transition:transform 60ms linear"
			></span>
		</button>`;
	}
}
register(HoldBtn);
