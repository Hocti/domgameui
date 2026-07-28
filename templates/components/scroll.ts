// domgameui component template — yours after `domgameui add scroll`. Edit freely.
// The `.dgu-scroll-wrapper` element is the scroll viewport — keep it.
import { DguScrollContainer, register, html } from 'domgameui';

export class Scroll extends DguScrollContainer {
	static readonly tag = 'app-scroll';
	render() {
		return html`<div class="dgu-scroll-wrapper flex flex-col gap-2" style="height:100%;overflow-y:auto">
			${this.content}
		</div>`;
	}
}
register(Scroll);
