import { html } from 'lit';
import { createButton } from 'domgameui';
import ani from 'ani-lib';

export const MenuButton = createButton({
	tag: 'demo-menu-button',
	render: ({ content, hitArea }) =>
		html` <div class="relative w-fit h-fit">
			<div class="hidden">${content}</div>
			<div class="selecting absolute inset-0 hidden data-[active=true]:block bg-brand"></div>
			<div class="chars"></div>
			${hitArea()}
		</div>`,
	mounted: (el: HTMLElement) => {
		extractChars(el);
	},
	updated: (el: HTMLElement, changed: Map<PropertyKey, unknown>, state: { active: boolean }) => {
		if (changed.has('active') && state.active) animateChars(el);
	},
	onPress: (el: HTMLElement) => {
		el.dispatchEvent(new Event('callback'));
		const par = (el as any).getParent?.();
		if (par && typeof par.callFromChild === 'function') {
			par.callFromChild(el);
			return true;
		}
		return false;
	},
});

function extractChars(el: HTMLElement) {
	const txt = (el.querySelector('.hidden')?.textContent ?? '').trim();
	const charsDiv = el.querySelector('.chars') as HTMLElement | null;
	if (!charsDiv) return;
	charsDiv.innerHTML = '';
	for (const ch of txt) {
		const span = document.createElement('span');
		span.className = 'inline-block';
		span.textContent = ch.replace(' ', ' ');
		charsDiv.appendChild(span);
	}
}

function animateChars(el: HTMLElement) {
	const charsDiv = el.querySelector('.chars');
	if (!charsDiv) return;
	let t = 0;
	for (const span of Array.from(charsDiv.children) as HTMLElement[]) {
		t += 0.5;
		ani.start(span)
			.css({ y: -5 })
			.now.delay(t * 40)
			.animate({ y: 0 }, 200);
	}
}
