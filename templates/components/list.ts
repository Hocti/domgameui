// domgameui component template — yours after `domgameui add list`. Edit freely.
import { DguListContainer, register, html } from 'domgameui';

export class List extends DguListContainer {
	static readonly tag = 'app-list';
	render() {
		return html`<div class="flex flex-col gap-2">${this.content}</div>`;
	}
}
register(List);
