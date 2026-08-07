import { html, type TemplateResult } from 'lit-html';
import { DguScrollContainer } from './DguScrollContainer';

/** Grid: left/right moves within a row, up/down jumps by `eachRow` columns. */
export abstract class DguGridContainer extends DguScrollContainer {
	static readonly tag: string = 'dgu-grid';
	eachRow: number = 4;

	connectedCallback(): void {
		super.connectedCallback();
		if (this.hasAttribute('each-row')) this.eachRow = Number(this.getAttribute('each-row'));
	}

	moveCursor(x: number, y: number): boolean {
		const each = this.eachRow;
		const [stayInside, cursor] = this.getNewCursor(x !== 0 ? x : y * each);
		if (stayInside) {
			this.setCursorById(cursor, true);
			return true;
		}
		// Off the top/bottom edge, but a *shorter* row exists that way: a ragged last row means
		// `index ± eachRow` can overshoot the list while there is still somewhere to land, so
		// clamp to the nearest end of that row instead of refusing the move.
		//
		// Both guards compare **rows**, not indices. Comparing indices made "down" true for every
		// cell of a single-row grid (there is always a later index in the same row), so the cursor
		// jumped sideways to the last cell and the press was consumed — leaving a one-row grid with
		// no way for a caller to route the cursor out of it (see UIParent.moveCursor's `next-*` and
		// any screen that hand-routes between sibling groups). A grid with nothing above/below now
		// returns false and lets the press bubble.
		const row = (i: number) => Math.floor(i / each);
		if (cursor === -1 && row(this.cursorIndex) > 0) {
			this.setCursorById(0, true);
			return true;
		}
		if (cursor === 1 && row(this.cursorIndex) < row(this.uiChildren.length - 1)) {
			this.setCursorById(this.uiChildren.length - 1, true);
			return true;
		}
		return false;
	}

	render(): TemplateResult | null {
		return html`<div class="dgu-scroll-wrapper" style="height:100%;overflow-y:auto">
			<div style=${`display:grid;grid-template-columns:repeat(${this.eachRow},1fr)`}>${this.content}</div>
		</div>`;
	}
}
