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
		if (cursor === -1 && this.cursorIndex >= each) {
			this.setCursorById(0, true);
			return true;
		}
		if (cursor === 1 && this.cursorIndex < this.uiChildren.length - 1) {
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
