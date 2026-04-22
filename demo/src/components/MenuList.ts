import { html } from 'lit';
import { createListContainer, UIChild } from 'domgameui';
import ani from 'ani-lib';

export const MenuList = createListContainer({
  tag: 'demo-menu-list',
  render: ({ content }) => html`
    <div class="demo-menu-list w-[300px] relative">${content}</div>`,
  mounted: (el) => {
    const items = Array.from(el.querySelectorAll('demo-menu-button')) as HTMLElement[];
    items.forEach((item, i) => {
      ani.start(item).css({ y: 1000, rotate: 90 })
        .delay(300 + i * 300)
        .animate({ y: i * 70, rotate: -20 + i * 5 }, 500);
    });
  },
});

(MenuList.prototype as any).callFromChild = function (child: UIChild) {
  this.dispatchEvent(new CustomEvent('callback', {
    detail: { name: child.getAttribute('name') },
  }));
};
