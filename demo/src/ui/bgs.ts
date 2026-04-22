import { html } from 'lit';
import { UIBG, register, delay } from 'domgameui';
import ani from 'ani-lib';

export class UIBGFade extends UIBG {
  async enterAni() {
    ani.start(this).hide().now.fadeIn(1000);
    return delay(500);
  }
  async exitAni() {
    ani.start(this).fadeOut(1000).do(super.exitAni.bind(this));
    return delay(500);
  }
}

export class BG1 extends UIBGFade {
  static readonly tag = 'demo-bg-1';
  render() { return html``; }
}
register(BG1);

export class BG2 extends UIBGFade {
  static readonly tag = 'demo-bg-2';
  enterAni(): Promise<void> {
    ani.start(this)
      .css({ background: 'radial-gradient(circle, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%, rgba(0,212,255,1) 100%)' })
      .now
      .mark('start')
      .animate({ background: 'radial-gradient(circle, rgba(60,60,129,1) 0%, rgba(0,212,255,1) 63%, rgba(2,0,36,1) 100%)' }, 5000)
      .animate({ background: 'radial-gradient(circle, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%, rgba(0,212,255,1) 100%)' }, 5000)
      .jump('start');
    return super.enterAni();
  }
  render() { return html``; }
}
register(BG2);
