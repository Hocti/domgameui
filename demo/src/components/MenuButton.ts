import { html, DguButton, register } from 'domgameui';
import ani from 'ani-lib';

// v3 subclass component (was createButton). Owned demo file — edit freely.
export class MenuButton extends DguButton {
	static readonly tag = 'demo-menu-button';

	private _charsInit = false;
	private _lastActive = false;

	render() {
		const outerCls = ['relative w-fit h-fit', this.lock ? 'opacity-50' : '', this.unselectable ? 'opacity-20' : '']
			.filter(Boolean)
			.join(' ');
		return html`<div class="${outerCls}">
			<div class="hidden">${this.content}</div>
			<div class="selecting absolute inset-0 ${this.active ? 'block bg-brand' : 'hidden'}"></div>
			<div class="chars"></div>
		</div>`;
	}

	protected updated() {
		if (!this._charsInit) {
			this._charsInit = true;
			this.extractChars();
			const hiddenDiv = this.querySelector('.hidden');
			if (hiddenDiv) {
				const obs = new MutationObserver(() => this.extractChars());
				obs.observe(hiddenDiv, { subtree: true, characterData: true, childList: true });
			}
		}
		if (this.active && !this._lastActive) this.animateChars();
		this._lastActive = this.active;
	}

	onPress(): boolean {
		this.dispatchEvent(new Event('callback'));
		const par = this.getParent() as unknown as { callFromChild?: (el: HTMLElement) => void } | undefined;
		if (par && typeof par.callFromChild === 'function') {
			par.callFromChild(this);
			return true;
		}
		return true;
	}

	private extractChars() {
		const txt = (this.querySelector('.hidden')?.textContent ?? '').trim();
		const charsDiv = this.querySelector('.chars') as HTMLElement | null;
		if (!charsDiv) return;
		charsDiv.innerHTML = '';
		for (const ch of txt) {
			const span = document.createElement('span');
			span.className = 'inline-block';
			span.textContent = ch === ' ' ? ' ' : ch;
			charsDiv.appendChild(span);
		}
	}

	private animateChars() {
		const charsDiv = this.querySelector('.chars');
		if (!charsDiv) return;
		let t = 0;
		for (const span of Array.from(charsDiv.children) as HTMLElement[]) {
			t += 0.5;
			ani.start(span)
				.css({ y: -5 })
				.now().delay(t * 40)
				.animate({ y: 0 }, 200);
		}
	}
}
register(MenuButton);
