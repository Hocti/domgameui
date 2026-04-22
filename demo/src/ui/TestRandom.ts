import {Input,YES,NO,PAUSE,click, InputGroup, InputSource, ControlWrap, tap, UIButtonOptional} from 'controlwrap'
import {MI, UIParentRoot,UIParentRootBase,MixContainer,anyPress,anyPlayerPress,Layer,centerCSS,fullScreenCSS,Button,s,UISelectable,getSingletonUI} from 'domgameui'//
import ani from 'ani-lib';

import {LitElement, render,html, css, CSSResultGroup,PropertyValueMap, TemplateResult} from 'lit';
import {customElement, property,state,query, queryAsync} from 'lit/decorators.js';
import mainScreen from './mainScreen';



//MixContainer.prepare();
//Button.prepare();

export default class TestRandom extends UIParentRootBase implements UIParentRoot{

    static suspendOnExit:boolean=false;

    render(): TemplateResult<1> {
        return html`
        <base-mix-container>
            ${[1,2,3,4,5,6,7,8,9,10].map((v,i)=>{
                return html`<domui-button style=${
                    css`
                        position:absolute;
                        width:${Math.random()*100+100}px;
                        height:${Math.random()*100+100}px;
                        left:${Math.random()*1000}px;
                        top:${Math.random()*600}px;
                    `
                }>${v},${i}</base-button>`
            })}
        </base-mix-container>
        `;
    }

    captureInput(ip: Input): boolean {
        if(PAUSE(ip)){
            MI.showMain(getSingletonUI(mainScreen));
        }
        return super.captureInput(ip)   ;
    }
}