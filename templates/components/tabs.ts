// domgameui component template — yours after `domgameui add tabs`. Edit freely.
// Override the four render* methods to style the tab bar; each child element is one tab.
import {
	DguTabContainer,
	register,
	html,
	type TabRenderCtx,
	type PrevRenderCtx,
	type NextRenderCtx,
	type TabContainerRenderCtx,
} from 'domgameui';

export class Tabs extends DguTabContainer {
	static readonly tag = 'app-tabs';

	protected renderPrev({ prevTab }: PrevRenderCtx) {
		return html`<button class="px-3 py-1 opacity-70 hover:opacity-100" @click=${prevTab}>◀</button>`;
	}
	protected renderNext({ nextTab }: NextRenderCtx) {
		return html`<button class="px-3 py-1 opacity-70 hover:opacity-100" @click=${nextTab}>▶</button>`;
	}
	protected renderTab({ tab, index, isActive, switchTab }: TabRenderCtx) {
		return html`<button
			class="px-4 py-2 rounded-t ${isActive ? 'bg-white text-black' : 'text-white/70'}"
			@click=${() => switchTab(index)}
		>
			${(tab as HTMLElement).getAttribute('title') ?? `tab ${index + 1}`}
		</button>`;
	}
	protected renderContainer({ prev, tabs, next, activeTab }: TabContainerRenderCtx) {
		return html`<div class="flex items-center gap-2 border-b border-white/20">
				${prev}
				<div class="flex gap-1 flex-1">${tabs}</div>
				${next}
			</div>
			<div class="p-4">${activeTab}</div>`;
	}
}
register(Tabs);
