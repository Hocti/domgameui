// domgameui component template — yours after `domgameui add hori`. Edit freely.
import { DguHoriContainer, register, html } from 'domgameui';

export class Hori extends DguHoriContainer {
	static readonly tag = 'app-hori';
	render() {
		return html`<div class="flex flex-row gap-2 justify-between items-center">${this.content}</div>`;
	}
}
register(Hori);
