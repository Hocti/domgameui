// domgameui component template — this file is yours after `domgameui add button`.
// Edit the render() template and classes freely.
import { DguButton, register, html } from 'domgameui';

export class Btn extends DguButton {
	static readonly tag = 'app-btn';
	render() {
		return html`<div
			class="px-6 py-2 text-[1.6rem] rounded transition-colors
			${this.active ? 'bg-white text-black' : 'text-white'}
			${this.lock ? 'opacity-40' : ''} ${this.unselectable ? 'opacity-20' : ''}"
		>
			${this.active ? '▶ ' : ''}${this.content}
		</div>`;
	}
}
register(Btn);
