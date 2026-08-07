import { html, type TemplateResult } from 'lit-html';
import { Input, UDLRpressing } from 'controlwrap';
import { DguContainer } from './DguContainer';
import { clamp } from '../util/misc';
import type { UIChild } from '../interface/UIInterface';

/**
 * Scrollable list: keeps the cursor child in view, or free-scrolls with analog when
 * `scrollFloat` is on. Render must contain a `.dgu-scroll-wrapper` element (the default
 * render provides one); it is the scroll viewport.
 */
export abstract class DguScrollContainer extends DguContainer {
	static readonly tag: string = 'dgu-scroll';
	static ignoreX = true;

	scrollable: boolean = true;
	scrollFloatSpeed: number = 2;
	/** free analog scroll instead of cursor-follow. */
	protected useFloat: boolean = false;

	protected get wrapper(): HTMLElement | null {
		return this.querySelector('.dgu-scroll-wrapper');
	}

	connectedCallback(): void {
		super.connectedCallback();
		if (this.hasAttribute('float')) this.useFloat = true;
	}

	setCursor(com?: UIChild, autoActive: boolean = true): void {
		super.setCursor(com, autoActive);
		const wrapper = this.wrapper;
		if (!this.scrollable || this.useFloat || !this.cursorChild || !wrapper) return;
		this.keepInView(this.cursorChild as unknown as HTMLElement, wrapper);
	}

	/**
	 * Scroll by the smallest amount that brings the WHOLE row inside the viewport.
	 *
	 * Everything is read from the row's own box rather than from an assumed uniform row
	 * height, which is what a rows-per-page estimate could never get right: gaps between rows,
	 * rows of different heights and non-row content (headings, separators) all shifted that
	 * estimate, and the row it landed on ended up flush against — or past — the clipped edge.
	 *
	 * The viewport's own padding is then treated as a gutter that belongs to the selection:
	 * the row is placed *inside* it, never against the clip. That is what keeps the parts a
	 * row paints outside its box — a focus ring, a border glow, a `scale()`d selected state —
	 * from being trimmed away by `overflow`, so give the wrapper the padding those need.
	 *
	 * Every length is re-read on each call and converted into one unit first — see toLayout().
	 */
	protected keepInView(row: HTMLElement, wrapper: HTMLElement): void {
		const viewH = wrapper.clientHeight;
		const box = row.getBoundingClientRect();
		// Nothing laid out yet (hidden, mid-transition, or a DOM with no layout engine):
		// leave the scroll alone — the next setCursor after layout places it properly.
		if (viewH === 0 || box.height === 0) return;

		const view = wrapper.getBoundingClientRect();
		const k = this.toLayout(wrapper, view);
		const style = getComputedStyle(wrapper);
		const padTop = parseFloat(style.paddingTop) || 0;
		const padBottom = parseFloat(style.paddingBottom) || 0;

		// the row in the wrapper's scroll coordinates (origin = top of its padding box)
		const top = wrapper.scrollTop + (box.top - view.top) * k - wrapper.clientTop;
		const bottom = top + box.height * k;

		let newY = wrapper.scrollTop;
		if (top - padTop < newY)
			newY = top - padTop; // off the top edge
		else if (bottom + padBottom > newY + viewH) newY = bottom + padBottom - viewH; // off the bottom
		// max(0, …): content shorter than the viewport has nowhere to scroll at all
		const maxY = Math.max(0, wrapper.scrollHeight - viewH);
		if (newY !== wrapper.scrollTop) wrapper.scrollTop = clamp(newY, 0, maxY);
	}

	/**
	 * Factor that turns a getBoundingClientRect() length into a layout px length.
	 *
	 * These are two different units and mixing them is what broke this: `scrollTop`,
	 * `clientHeight` and `scrollHeight` are layout px, while rects come back in screen px —
	 * i.e. multiplied by every `transform: scale()` above the element. UIMaster puts one
	 * there permanently: the UI root is contain-scaled to fit its container, so the factor is
	 * whatever `min(containerW / renderW, containerH / renderH)` happens to be — below 1 when
	 * the window is smaller than the render resolution, above 1 when it is larger, and it
	 * changes on every resize and every Resolution change. Untranslated, the scroll target was
	 * off by exactly that ratio: short of the row (factor < 1) or past it (factor > 1), and
	 * the error grew with distance down the list, so the selected row ended up part-clipped.
	 *
	 * Derived from the viewport element itself — `view.height` (screen px) over
	 * `offsetHeight` (layout px, same border box, transform-immune) — so it stays right no
	 * matter where the scale comes from, and needs no reference to UIMaster. Falls back to 1
	 * when the ratio is unusable (offsetHeight is 0 in a DOM with no layout engine).
	 */
	private toLayout(wrapper: HTMLElement, view: DOMRect): number {
		const scale = view.height / wrapper.offsetHeight;
		return scale > 0 && Number.isFinite(scale) ? 1 / scale : 1;
	}

	captureInput(ip: Input): boolean {
		const r = super.captureInput(ip);
		const wrapper = this.wrapper;
		if (!r && this.useFloat && this.scrollable && wrapper) {
			const y = UDLRpressing(ip).y;
			if (y) wrapper.scrollTop += y * this.scrollFloatSpeed;
		}
		return r;
	}

	render(): TemplateResult | null {
		return html`<div class="dgu-scroll-wrapper" style="height:100%;overflow-y:auto">${this.content}</div>`;
	}
}
