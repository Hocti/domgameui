// domgameui component template — yours after `domgameui add radio-group`. Edit freely.
import { DguRadioGroup, register, html } from 'domgameui';

export class Radio extends DguRadioGroup {
	static readonly tag = 'app-radio';
	render() {
		return html`<div class="px-4 py-2 rounded ${this.active ? 'bg-white/10' : ''}">
			<div class="mb-1 opacity-70">${this.label ?? ''}${this.content}</div>
			<div class="flex gap-2 flex-wrap">
				${this.optionArray.map(
					(o) =>
						html`<button
							class="px-3 py-1 rounded border ${o === this.value ? 'bg-white text-black border-white' : 'border-white/40'}"
							@click=${() => (this.value = o)}
						>
							${o}
						</button>`
				)}
			</div>
		</div>`;
	}
}
register(Radio);
