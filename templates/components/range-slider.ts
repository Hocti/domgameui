// domgameui component template — yours after `domgameui add range-slider`. Edit freely.
import { DguRangeSlider, register, html } from 'domgameui';

export class Range extends DguRangeSlider {
	static readonly tag = 'app-range';
	render() {
		const pct = ((this.value - this.min) / (this.max - this.min || 1)) * 100;
		return html`<div class="flex items-center gap-4 px-4 py-2 rounded ${this.active ? 'bg-white/10' : ''}">
			<span class="min-w-[8rem]">${this.label ?? ''}${this.content}</span>
			<span class="relative flex-1 h-2 bg-white/20 rounded">
				<span class="absolute inset-y-0 left-0 bg-white rounded" style=${`width:${pct}%`}></span>
			</span>
			<span class="w-10 text-right">${this.value}</span>
		</div>`;
	}
}
register(Range);
