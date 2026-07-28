import { html, DguListContainer, register, UIChild } from 'domgameui';
import ani from 'ani-lib';

// v3 subclass component (was createListContainer). Owned demo file — edit freely.
export class MenuList extends DguListContainer {
	static readonly tag = 'demo-menu-list';

	render() {
		return html`<div class="demo-menu-list w-[300px] relative">${this.content}</div>`;
	}

	protected updated() {
		super.updated();
		const items = Array.from(this.querySelectorAll('demo-menu-button')) as HTMLElement[];
		items.forEach((item, i) => {
			ani.start(item)
				.css({ y: 1000, rotate: 90 })
				.delay(300 + i * 300)
				.animate({ y: i * 70, rotate: -20 + i * 5 }, 500);
		});
	}

	callFromChild(child: UIChild) {
		this.dispatchEvent(
			new CustomEvent('callback', {
				detail: { name: (child as unknown as HTMLElement).getAttribute('name') },
			})
		);
	}
}
register(MenuList);
