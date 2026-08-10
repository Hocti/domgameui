import { html, type TemplateResult } from 'lit-html';
import { Input, UDLRpressing } from 'controlwrap';
import { DguContainer } from './DguContainer';
import { clamp } from '../util/misc';
import type { UIChild, UIScrollable } from '../interface/UIInterface';
import type { HintEntry } from '../hud/hintSource';
import { notifyHintsChanged } from '../hud/hintSource';

/**
 * Scrollable list: keeps the cursor child in view, or free-scrolls with analog when
 * `scrollFloat` is on. Render must contain a `.dgu-scroll-wrapper` element (the default
 * render provides one); it is the scroll viewport.
 *
 * It is also the thing **`ui_scroll`** (a pad's right stick) scrolls: UIMaster finds the
 * innermost scroll container the cursor is standing in and drives it every frame — see
 * {@link analogScroll} and `UIMaster.analogScrollSpeed`. That is separate from the cursor-follow
 * above and from `useFloat`: it moves the view without moving the selection, which is the only
 * way to read past the end of a long panel (a rules screen, a key map) without walking a cursor
 * through every row on the way. The two answers to "where should the view be" would otherwise
 * fight — see {@link readerScrolled} for who wins, and how the cursor takes it back.
 */
export abstract class DguScrollContainer extends DguContainer implements UIScrollable {
	static readonly tag: string = 'dgu-scroll';
	static ignoreX = true;

	scrollable: boolean = true;
	scrollFloatSpeed: number = 2;
	/** free analog scroll instead of cursor-follow. */
	protected useFloat: boolean = false;

	protected get wrapper(): HTMLElement | null {
		return this.querySelector('.dgu-scroll-wrapper');
	}

	//right-stick scrolling====================================================

	/**
	 * True once the reader has scrolled the view away from the cursor themselves, and until the
	 * cursor really moves again. While it is set, {@link keepInView} does nothing.
	 *
	 * Cursor-follow and free scrolling are two answers to "where should the view be", and they
	 * fight: `setCursor` re-asserts the cursor's row, and it is called on **every re-render** (see
	 * `DguParent.updated` → `autoFindCursor` → `setCursor(this.cursorChild)`) — with the same
	 * cursor, so nothing about the selection has actually changed. Read to the bottom of a long
	 * panel with the stick, let anything at all re-render, and the view snapped back up to a row
	 * you had scrolled past on purpose.
	 *
	 * Scrolling wins, because it is the thing the player is doing *right now*. The selection is
	 * left exactly where it was, off-screen and all — the way back is to move it: one press of up
	 * or down re-takes the view (a real cursor change clears this) and brings the new selection
	 * into view, which is both the obvious gesture and the one that says where you want to be.
	 *
	 * `protected` so a container that scrolls by some other means — a wheel handler, a drag —
	 * can claim the same priority by setting it.
	 */
	protected readerScrolled: boolean = false;

	/** How far this wrapper can scroll on each axis, in layout px. Zero = the content fits. */
	private scrollRange(): { x: number; y: number } {
		const wrapper = this.wrapper;
		if (!this.scrollable || !wrapper) return { x: 0, y: 0 };
		return {
			x: Math.max(0, wrapper.scrollWidth - wrapper.clientWidth),
			y: Math.max(0, wrapper.scrollHeight - wrapper.clientHeight),
		};
	}

	canAnalogScroll(): boolean {
		const range = this.scrollRange();
		return range.x > 0 || range.y > 0;
	}

	/**
	 * Right-stick scrolling is invisible, so it is worth a hint — but only where it does
	 * something. An empty list when the content fits, deliberately **not** a silenced claim: a
	 * `dgu-grid` is a scroll container by inheritance and usually fits, and were it to claim the
	 * slot it would shadow the real `dgu-scroll` around it and the hint would vanish exactly
	 * where the gesture works. This is the same trap `canAnalogScroll` exists to avoid in the
	 * routing (see UIMaster.findScrollTarget).
	 */
	getHints(): HintEntry[] {
		return this.canAnalogScroll() ? [{ action: 'ui_scroll', label: 'Scroll' }] : [];
	}

	/**
	 * Both ends are hard stops — reaching the bottom leaves the view *at* the bottom. Nothing
	 * wraps round to the top, nothing is handed on to a container further out, and nothing pulls
	 * it back to the cursor ({@link readerScrolled}): the stick belongs to the container the
	 * cursor is in for as long as the cursor is in it.
	 */
	analogScroll(dx: number, dy: number): boolean {
		const wrapper = this.wrapper;
		if (!wrapper) return false;
		const range = this.scrollRange();
		// Claimed on the *request*, not on the movement: holding the stick against the bottom is
		// still the reader saying where the view belongs, and that is exactly the moment
		// cursor-follow used to win (nothing moves, so nothing else would mark it).
		if ((dx || dy) && (range.x > 0 || range.y > 0)) this.readerScrolled = true;
		const top = clamp(wrapper.scrollTop + dy, 0, range.y);
		const left = clamp(wrapper.scrollLeft + dx, 0, range.x);
		let moved = false;
		if (top !== wrapper.scrollTop) {
			wrapper.scrollTop = top;
			moved = true;
		}
		if (left !== wrapper.scrollLeft) {
			wrapper.scrollLeft = left;
			moved = true;
		}
		return moved;
	}

	connectedCallback(): void {
		super.connectedCallback();
		if (this.hasAttribute('float')) this.useFloat = true;
	}

	/** Whether the content fit, last time anyone asked — see {@link updated}. */
	private wasScrollable = false;

	protected updated(): void {
		super.updated();
		// A list becoming (or ceasing to be) scrollable changes the legend, and it happens
		// without a cursor move or a screen change — the two things the hint bar hears about.
		// Nothing else can notice it, because only this container measures itself.
		const can = this.canAnalogScroll();
		if (can === this.wasScrollable) return;
		this.wasScrollable = can;
		notifyHintsChanged();
	}

	setCursor(com?: UIChild, autoActive: boolean = true): void {
		// A *different* child is the selection genuinely moving — the one thing that outranks a
		// reader who has scrolled away. Re-asserting the same child is not: that is what every
		// re-render does, and treating it as a move is what dragged the view back up.
		if (com !== this.cursorChild) this.readerScrolled = false;
		super.setCursor(com, autoActive);
		const wrapper = this.wrapper;
		if (!this.scrollable || this.useFloat || !this.cursorChild || !wrapper) return;
		if (this.readerScrolled) return;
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
