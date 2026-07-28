// domgameui component template — yours after `domgameui add grid`. Edit freely.
// `eachRow` sets the column count (also settable via the `each-row` attribute).
import { DguGridContainer, register, html } from 'domgameui';

export class Grid extends DguGridContainer {
	static readonly tag = 'app-grid';
	eachRow = 6;
	render() {
		return html`<div class="dgu-scroll-wrapper" style="height:100%;overflow-y:auto">
			<div class="grid gap-2" style=${`grid-template-columns:repeat(${this.eachRow},1fr)`}>${this.content}</div>
		</div>`;
	}
}
register(Grid);
