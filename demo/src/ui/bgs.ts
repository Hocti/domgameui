import {html, css, CSSResultGroup, TemplateResult} from 'lit';
import { Layer,UI, UIBG,utils } from "domgameui";
import ani from 'ani-lib'



export class UIBGFade extends UIBG {
    async enterAni() {
        //await super.enterAni();
        ani.start(this).hide().now.fadeIn(1000);//.do(super.exitAni.bind(this));
        return utils.delay(500)
    }
    exitAni()  {
        ani.start(this).fadeOut(1000).do(super.exitAni.bind(this));
        return utils.delay(500)
    }
}

export class BG1 extends UIBGFade {
    static styles:CSSResultGroup = [
        super.styles,
        css`
        :host {
            
            background: linear-gradient(141deg, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%, rgba(0,212,255,1) 100%);
        }
        `
    ]
}
export class BG2 extends UIBGFade {
    static styles:CSSResultGroup = [
        super.styles,
        css`
        :host {
            background: radial-gradient(circle, rgba(63,94,251,1) 0%, rgba(252,70,107,1) 100%);
        }
        `
    ]
    enterAni(): Promise<void> {
        ani.start(this).css({background: `radial-gradient(circle, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%, rgba(0,212,255,1) 100%)`}).now.mark('start').animate({background: "radial-gradient(circle, rgba(60,60,129,1) 0%, rgba(0,212,255,1) 63%, rgba(2,0,36,1) 100%)"},5000).animate({background: "radial-gradient(circle, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%, rgba(0,212,255,1) 100%)"},5000).jump('start')
        //console.log('now??')
        return super.enterAni()
    }
    //background: radial-gradient(circle, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%, rgba(0,212,255,1) 100%);
    //background: radial-gradient(circle, rgba(60,60,129,1) 0%, rgba(0,212,255,1) 63%, rgba(2,0,36,1) 100%);
}