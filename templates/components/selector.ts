// domgameui component template — yours after `domgameui add selector`. Edit freely.
import { DguSelector, register, html } from 'domgameui';

export class Selector extends DguSelector {
	static readonly tag = 'app-selector';
	render() {
		return html`<div class="flex items-center justify-between gap-4 px-4 py-2 rounded ${this.active ? 'bg-white/10' : ''}">
			<span>${this.label ?? ''}${this.content}</span>
			<span class="flex items-center gap-2">
				<button class="dgu-hit-none px-2" @click=${() => this.add(-1)}>◀</button>
				<span class="min-w-[6rem] text-center">${this.value}</span>
				<button class="px-2" @click=${() => this.add(1)}>▶</button>
			</span>
		</div>`;
	}
}
register(Selector);
