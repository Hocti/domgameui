// domgameui component template — yours after `domgameui add checkbox`. Edit freely.
import { DguCheckBox, register, html } from 'domgameui';

export class Check extends DguCheckBox {
	static readonly tag = 'app-check';
	render() {
		return html`<div
			class="flex items-center gap-3 px-4 py-2 rounded ${this.active ? 'bg-white/10' : ''}
			${this.lock || this.unselectable ? 'opacity-40' : ''}"
		>
			<span class="w-6 h-6 border-2 border-white rounded grid place-items-center">${this.value ? '✓' : ''}</span>
			<span>${this.label ?? ''}${this.content}</span>
		</div>`;
	}
}
register(Check);
