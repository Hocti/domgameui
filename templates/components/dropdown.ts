// domgameui component template — yours after `domgameui add dropdown`. Edit freely.
import { DguDropdown, register, html } from 'domgameui';

export class Dropdown extends DguDropdown {
	static readonly tag = 'app-dropdown';
	render() {
		return html`<div class="relative flex items-center justify-between gap-4 px-4 py-2 rounded ${this.active ? 'bg-white/10' : ''}">
			<span>${this.label ?? ''}${this.content}</span>
			<button
				class="min-w-[6rem] rounded border border-white/20 px-3 py-1 text-left"
				@click=${() => (this.open ? this.closePopup(false) : this.openPopup())}
			>
				${this.value} ${this.open ? '▲' : '▼'}
			</button>
			${this.open
				? html`<ul class="absolute left-0 top-full z-10 mt-1 w-full rounded border border-white/20 bg-black">
						${this.optionArray.map(
							(o, i) =>
								html`<li
									class="cursor-pointer px-3 py-1 ${i === this.highlightIndex ? 'bg-white/20' : ''}"
									@click=${() => this.pick(i)}
								>
									${o}
								</li>`
						)}
					</ul>`
				: ''}
		</div>`;
	}
}
register(Dropdown);
