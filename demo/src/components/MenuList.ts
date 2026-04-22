
import {LitElement, CSSResult,html, css, CSSResultGroup,PropertyValueMap} from 'lit';
import {Input,YES,NO,PAUSE,click, InputGroup, InputSource, ControlWrap, tap, UIButtonOptional} from 'controlwrap'
import {MI, UIParentRoot,UIParentRootBase,ListContainer,AlertPanel,centerCSS,fullScreenCSS,examples,utils,UISelectable,getSingletonUI} from 'domgameui'//
import ani from 'ani-lib';
import {customElement, property,query} from 'lit/decorators.js';

@customElement('domui-mainlist')
class MainList extends ListContainer{
    static readonly eleName:string="domui-mainlist"
    static readonly useTempCss:boolean=true;
    
    public static override styles:CSSResultGroup = [...(super.styles?[super.styles]:[]),css`
        :host .wrapper{
            overflow: visible;
            position: relative;
            width:300px;
            >::slotted(*) {
                position: absolute;
                top:0;
            }
        }
    `];

    firstUpdated() {
        const slots=this.getElementsFromSlot()
        for (let i = 0; i < slots.length; i++) {
            const element = slots[i] as HTMLElement;
            ani.start(element).css({y:1000,rotate:90}).delay(300+i*300).animate({y:i*70,rotate:-20+i*5},500);
        }
    }

    callFromChild(child:UISelectable){
        this.dispatchEvent(new CustomEvent('callback',{
            detail:{name:child.getAttribute('name')},
        }))
    }

}
//MainList.prepare();
export default MainList;