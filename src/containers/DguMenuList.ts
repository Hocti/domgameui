// A vertical list built from *data*, not from markup: you hand it one button element (a tag)
// and an array of rows, and it generates + maintains the whole list. The array stays the app's
// own object — edit it in place (`items[1].disabled = true`, `items.push(...)`, `items.length = 0`)
// and the list re-renders, because it holds the array behind a write-notifying proxy.
//
// Why this exists next to DguListContainer: a hand-written list is fine when the rows are fixed
// markup, but a menu whose rows are conditional, reorderable or lockable ends up as a pile of
// ternaries inside a template — and every row has to repeat the same wiring (name, help,
// lock, @callback). Here that wiring is one `renderItem` the subclass may override for looks.
//
// Two things the base does that a plain list cannot:
//   • labels + help stay *untranslated* in the array and go through the hint translator at
//     render time, so a language switch is one re-render and the app never re-pushes the data;
//   • an optional highlight element follows the selection. The base measures the selected row
//     and calls the app's `moveHighlight` with that geometry — the *motion* is the app's
//     (a tween, a snap, a squash), the bookkeeping is not.
import { html, type TemplateResult } from 'lit-html';
import { html as staticHtml, unsafeStatic, type StaticValue } from 'lit-html/static.js';
import { DguListContainer } from './DguListContainer';
import { debugLog } from '../core/debug';
import { hintText } from '../hud/hints';
import { reactive } from '../util/reactive';
import type { UIChild } from '../interface/UIInterface';

/** One row of a {@link DguMenuList}. Text fields are stored untranslated (mark them with `t2`). */
export type MenuItem<K extends string = string> = {
	/** Unique within the list; identifies the row in callbacks and in `next-*` navigation. */
	key: K;
	/** Button text, untranslated. */
	label: string;
	/** Help hint shown by a DguHelpHintBar while the row is selected, untranslated. */
	help?: string;
	/** Shown instead of `help` while the row is disabled — usually *why* it is. */
	lockhelp?: string;
	/** Visible but not pressable (the cursor still lands on it, so `lockhelp` can explain). */
	disabled?: boolean;
	/** Pressed behaviour for this row only. Without it the press goes to the list's callback. */
	callback?: (key: K, item: MenuItem<K>) => void;
};

/** Where the selected row is, and what to move — the payload of {@link DguMenuList.moveHighlight}. */
export type MenuHighlightCtx = {
	/** The element to move (whatever the app put in `highlight`). */
	highlight: HTMLElement;
	/** The selected row's element. */
	target: HTMLElement;
	/** Target box in the highlight's own coordinate space — animate to exactly this. */
	pos: { x: number; y: number; width: number; height: number };
	/** The same box in viewport coordinates, for anything that needs the page position. */
	rect: DOMRect;
	index: number;
	item: MenuItem | undefined;
	/** True for the first placement: there is nothing to move *from*, so jump, don't tween. */
	first: boolean;
};

/** What {@link DguMenuList.renderContainer} gets to lay out. */
export type MenuListRenderCtx = {
	/** The generated rows. */
	items: TemplateResult;
	/** The highlight element, or null — put it *before* `items` so it paints behind them. */
	highlight: HTMLElement | null;
	count: number;
};

const same = (a: MenuHighlightCtx['pos'], b: MenuHighlightCtx['pos'] | undefined): boolean =>
	!!b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

export abstract class DguMenuList extends DguListContainer {
	static readonly tag: string = 'dgu-menu-list';

	/**
	 * Tag of the button element generated per row. Set it in the subclass — or write one
	 * button as a child in markup (`<app-menu><app-btn></app-btn></app-menu>`) and its tag is
	 * adopted on connect. The element only has to accept `help` / `lock` and fire `callback`,
	 * i.e. be a DguButton.
	 */
	itemTag: string = 'dgu-button';

	/** Pressed rows that carry no `callback` of their own land here (and fire a `callback` event). */
	callback?: (key: string, item: MenuItem) => void;

	/**
	 * Optional element that follows the selection — a bar, a glow, a frame. Set it in the
	 * subclass constructor; the base renders it inside the list, positions it absolutely
	 * behind the rows, and keeps it on the selected one.
	 */
	highlight: HTMLElement | null = null;

	/**
	 * How the highlight travels. Called whenever the selection (or the layout) moves it —
	 * tween `ctx.highlight` to `ctx.pos`. Left unset, the highlight snaps.
	 */
	moveHighlight?: (ctx: MenuHighlightCtx) => void;

	private _raw: MenuItem[] = [];
	private _items: MenuItem[] = [];
	private _adopted = false;
	private _placed = false;
	private _lastKey: string | undefined;
	private _lastPos: MenuHighlightCtx['pos'] | undefined;

	/** The row data. Assign a new array, or edit the one you assigned — both re-render. */
	get items(): MenuItem[] {
		return this._items;
	}
	set items(v: MenuItem[]) {
		if (v === this._raw) return;
		this._raw = v ?? [];
		this._items = reactive(this._raw, () => this.requestUpdate());
		this.checkKeys();
		this.requestUpdate();
	}

	connectedCallback(): void {
		super.connectedCallback();
		// A button written as a child is a *sample*, not a row: it names the element to generate.
		const sample = this.content.firstElementChild;
		if (sample) this.itemTag = sample.tagName.toLowerCase();
		window.addEventListener('resize', this.onResize);
	}

	disconnectedCallback(): void {
		super.disconnectedCallback();
		window.removeEventListener('resize', this.onResize);
	}

	private onResize = (): void => {
		this.placeHighlight();
	};

	/** Duplicate keys silently break `next-*` navigation and make callbacks ambiguous — say so. */
	private checkKeys(): void {
		const seen = new Set<string>();
		for (const it of this._raw) {
			if (seen.has(it.key))
				debugLog(`${(this.constructor as typeof DguMenuList).tag}: duplicate item key "${it.key}"`);
			seen.add(it.key);
		}
	}

	//press====================================================================

	/** Row press: its own callback if it has one, otherwise the list's (+ a `callback` event). */
	protected press(item: MenuItem): void {
		if (item.disabled) return;
		if (item.callback) {
			item.callback(item.key, item);
			return;
		}
		this.callback?.(item.key, item);
		this.dispatchEvent(new CustomEvent('callback', { detail: { key: item.key, item } }));
	}

	//render===================================================================

	/**
	 * How a row's text becomes display text. Defaults to the shared hint translator (your `t`).
	 * (Not `translate` — that name is taken by the HTMLElement attribute of the same name.)
	 */
	protected translateText(text: string): string {
		return hintText(text);
	}

	/** One row. Override to change what is generated; the wiring below is what the list needs. */
	protected renderItem(item: MenuItem, index: number): TemplateResult {
		const tag: StaticValue = unsafeStatic(this.itemTag);
		return staticHtml`<${tag}
			name=${item.key}
			data-key=${item.key}
			data-index=${index}
			help=${item.help ?? ''}
			lockhelp=${item.lockhelp ?? ''}
			?lock=${item.disabled === true}
			@callback=${() => this.press(item)}
		>${this.translateText(item.label)}</${tag}>`;
	}

	/** Override for looks. Keep the highlight before the rows, and keep the box positioned. */
	protected renderContainer({ items, highlight }: MenuListRenderCtx): TemplateResult {
		return html`<div style="position:relative;isolation:isolate;display:flex;flex-direction:column">
			${highlight}${items}
		</div>`;
	}

	render(): TemplateResult | null {
		const items = html`${this._items.map((it, i) => this.renderItem(it, i))}`;
		return this.renderContainer({ items, highlight: this.highlight, count: this._items.length });
	}

	//highlight================================================================

	protected updated(): void {
		super.updated(); // renews uiChildren + clears a stale cursor
		this.placeHighlight();
	}

	// Both keyboard/gamepad moves and mouse hover land here (hover → setParentsCursorToMe).
	setCursor(com?: UIChild, autoActive: boolean = true): void {
		super.setCursor(com, autoActive);
		this.placeHighlight();
	}

	/** Make the highlight an overlay that sits behind the rows, whatever the app styled it as. */
	private adoptHighlight(hl: HTMLElement): void {
		if (this._adopted) return;
		this._adopted = true;
		hl.style.position = 'absolute';
		hl.style.left = '0';
		hl.style.top = '0';
		hl.style.zIndex = '-1'; // behind the rows; renderContainer isolates the stacking context
		hl.style.pointerEvents = 'none';
	}

	/**
	 * Re-measure the selected row and hand the geometry to `moveHighlight`. Runs on every
	 * cursor move, after every render and on resize; it is a no-op when nothing moved, so the
	 * app's mover is not restarted with the values it already animated to.
	 */
	placeHighlight(): void {
		const hl = this.highlight;
		if (!hl || !hl.isConnected) return;
		this.adoptHighlight(hl);
		const target = this.cursorChild as HTMLElement | undefined;
		if (!target || !target.isConnected) {
			hl.style.visibility = 'hidden';
			return;
		}
		hl.style.visibility = '';
		const pos = this.measure(hl, target);
		const item = this._items[this.cursorIndex];
		if (this._placed && this._lastKey === item?.key && same(pos, this._lastPos)) return;
		const first = !this._placed;
		this._placed = true;
		this._lastKey = item?.key;
		this._lastPos = pos;
		const ctx: MenuHighlightCtx = {
			highlight: hl,
			target,
			pos,
			rect: target.getBoundingClientRect(),
			index: this.cursorIndex,
			item,
			first,
		};
		if (this.moveHighlight) this.moveHighlight(ctx);
		else this.snapHighlight(ctx);
	}

	/**
	 * Layout geometry of `target` in the highlight's coordinate space. Offsets are preferred
	 * over getBoundingClientRect because they ignore transforms — a selected button that scales
	 * itself up must not drag the highlight's size with it.
	 */
	private measure(hl: HTMLElement, target: HTMLElement): MenuHighlightCtx['pos'] {
		const base = hl.offsetParent as HTMLElement | null;
		if (base && target.offsetParent === base) {
			return {
				x: target.offsetLeft,
				y: target.offsetTop,
				width: target.offsetWidth,
				height: target.offsetHeight,
			};
		}
		const r = target.getBoundingClientRect();
		const b = (base ?? this).getBoundingClientRect();
		return { x: r.left - b.left, y: r.top - b.top, width: r.width, height: r.height };
	}

	/** Default mover: no animation. Written the way ani-lib writes, so a tween can take over. */
	protected snapHighlight({ highlight, pos }: MenuHighlightCtx): void {
		highlight.style.translate = `${pos.x}px ${pos.y}px`;
		highlight.style.width = `${pos.width}px`;
		highlight.style.height = `${pos.height}px`;
	}
}
