import { html, DguElement, register, delay } from 'domgameui';
import ani from 'ani-lib';

// v3: backgrounds are plain DguElement subclasses (the old UIBG base is gone).
export abstract class UIBGFade extends DguElement {
	connectedCallback() {
		this.style.cssText = 'display:block;position:absolute;width:100%;height:100%;top:0;left:0;pointer-events:none';
		super.connectedCallback();
	}
	async enterAni() {
		ani.start(this).hide().now().fadeIn(1000);
		return delay(500);
	}
	async exitAni() {
		ani.start(this)
			.fadeOut(1000)
			.do(() => super.exitAni());
		return delay(500);
	}
}

export class BG1 extends UIBGFade {
	static readonly tag = 'demo-bg-1';
	render() {
		return html``;
	}
}
register(BG1);

export class BG2 extends UIBGFade {
	static readonly tag = 'demo-bg-2';
	enterAni(): Promise<void> {
		ani.start(this)
			.css({ background: 'radial-gradient(circle, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%, rgba(0,212,255,1) 100%)' })
			.now().mark('start')
			.animate(
				{ background: 'radial-gradient(circle, rgba(60,60,129,1) 0%, rgba(0,212,255,1) 63%, rgba(2,0,36,1) 100%)' },
				5000
			)
			.animate(
				{ background: 'radial-gradient(circle, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%, rgba(0,212,255,1) 100%)' },
				5000
			)
			.jump('start');
		return super.enterAni();
	}
	render() {
		return html``;
	}
}
register(BG2);
