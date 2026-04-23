import { html } from 'lit';
import { createButton } from 'domgameui';
import ani from 'ani-lib';

const charsInitialized = new WeakSet<HTMLElement>();

export const MenuButton = createButton({
	tag: 'demo-menu-button',
	render: ({ content, hitArea, active, lock, unselectable }) => {
		const outerCls = [
			'relative w-fit h-fit',
			lock ? 'opacity-50' : '',
			unselectable ? 'opacity-20' : '',
		].filter(Boolean).join(' ');
		return html`<div class="${outerCls}">
			<div class="hidden">${content}</div>
			<div class="selecting absolute inset-0 ${active ? 'block bg-brand' : 'hidden'}"></div>
			<div class="chars"></div>
			${hitArea({ class: unselectable ? 'cursor-not-allowed' : 'cursor-pointer' })}
		</div>`;
	},
	updated: (el: HTMLElement, changed: Set<string>, state: { active: boolean }) => {
		if (!charsInitialized.has(el)) {
			charsInitialized.add(el);
			extractChars(el);
			const hiddenDiv = el.querySelector('.hidden');
			if (hiddenDiv) {
				const obs = new MutationObserver(() => extractChars(el));
				obs.observe(hiddenDiv, { subtree: true, characterData: true, childList: true });
			}
		}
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
		span.textContent = ch === ' ' ? ' ' : ch;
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
