// domgameui component template — yours after `domgameui add menu-list`. Edit freely.
//
// A list generated from data instead of markup:
//
//   <app-menu .items=${this.menu} .callback=${(key) => …}></app-menu>
//
//   private menu: MenuItem[] = [
//     { key: 'play', label: t2('Play'), help: t2('Start a match.'), callback: () => nav.play() },
//     { key: 'settings', label: t2('Settings') },          // no callback → the list's callback
//     { key: 'dlc', label: t2('DLC'), disabled: true, lockhelp: t2('Not installed.') },
//   ];
//
// Edit that array in place (`menu[0].disabled = true`, `menu.push(row)`) and the list
// re-renders itself. Labels/help stay untranslated and go through the hint translator at
// render time, so a language switch needs no new data.
import { DguMenuList, register, html, type MenuHighlightCtx, type MenuListRenderCtx } from 'domgameui';

export class Menu extends DguMenuList {
	static readonly tag = 'app-menu';
	/** the button element generated per row (any DguButton subclass) */
	itemTag = 'app-btn';

	constructor() {
		super();
		// Optional: an element that follows the selection. Delete both this and moveHighlight
		// if you don't want one.
		const hl = document.createElement('div');
		hl.className = 'rounded bg-white/10 ring-1 ring-white/40';
		this.highlight = hl;
	}

	// `relative` gives the highlight its coordinate space, `isolate` keeps it behind the rows.
	protected renderContainer({ items, highlight }: MenuListRenderCtx) {
		return html`<div class="relative isolate flex flex-col gap-2">${highlight}${items}</div>`;
	}

	/** How the highlight travels — swap in your tween library; `first` = no animation. */
	moveHighlight = ({ highlight, pos, first }: MenuHighlightCtx): void => {
		highlight.style.transition = first
			? 'none'
			: 'translate .18s ease-out, width .18s ease-out, height .18s ease-out';
		highlight.style.translate = `${pos.x}px ${pos.y}px`;
		highlight.style.width = `${pos.width}px`;
		highlight.style.height = `${pos.height}px`;
	};
}
register(Menu);
