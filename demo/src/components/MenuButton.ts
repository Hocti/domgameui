
import {LitElement, CSSResult,html, css, CSSResultGroup,PropertyValueMap,TemplateResult} from 'lit';
import {Input,YES,NO,PAUSE,click, InputGroup, InputSource, ControlWrap, tap, UIButtonOptional} from 'controlwrap'
import {MI, UIParentRoot,UIParentRootBase,ListContainer,AlertPanel,centerCSS,fullScreenCSS,examples,utils,UISelectable,AbstractButton} from 'domgameui'//
import ani from 'ani-lib';
import {customElement, property} from 'lit/decorators.js'

/*


    :host{
        border: 1px solid green;
    }

    :host(.active){
    }
    :host([turnOn]){
    }
    button{
        cursor:pointer;
    }
    :host(.active) button{
        box-shadow: yellow 2px 2px 25px;
        border: 2px solid red;
    }
    :host(.unselectable) button{
        cursor:not-allowed;
        opacity:0.2;
    }
    :host(.lock) button{
        opacity:0.5;
    }

    :host{
        display:inline-block;
    }
    :host(.lock){
        cursor:not-allowed;
    }
    
    button{
        width:200px;
    }
*/


@customElement('domui-mainlist-item')
class MenuButton extends AbstractButton
{

    static readonly useTempCss:boolean=true;

    public static override styles:CSSResultGroup = [...(super.styles?[super.styles]:[]),css`
        :host .hidden{
            display:none;
        }
        :host .chars span{
            position: relative;
            display: inline-block;
        }
        div{
            width:fit-content;
            height:fit-content;
        }
        .btn_container{
            position:relative;

        }
        .selecting{
            display:none;
            width:100%;
            height:100%;
            position:absolute;
            top:0;
            background-color:yellow;
        }
        :host(.active){
            .selecting{
                display:block;
            }
        }

        
        :host(.unselectable) .btn_container{
            opacity:0.2;
        }
        :host(.lock) .btn_container{
            opacity:0.5;
        }
    `];

    show():void{
        super.show();
        console.log('show btn')
    }

    firstUpdated() {
        this.extractTextFromSlot()

        let t=0;
        for(const box of this.charsBoxs){
            t+=0.5
            //ani.start(box).css({x:Math.random()*1000-500,y:Math.random()*1000-500}).now.delay(t*400).animate({x:0,y:0},600);
        }
        console.log('firstUpdated',this.textContent);
    }

    

    private charsBoxs:HTMLSpanElement[]=[];

    @property({ type: String }) textContent = '';
    protected extractTextFromSlot() {
      const slotElement = this.shadowRoot?.querySelector('slot');
      if (slotElement) {
        const nodes = slotElement.assignedNodes({ flatten: true });
        this.textContent = nodes
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((textNode) => textNode.textContent?.trim() || '')
          .join(' ')
      }
      //
        const textDiv=this.shadowRoot?.querySelector('.chars')! as HTMLDivElement;
        textDiv.innerHTML=''
        this.charsBoxs=[];
        this.textContent.split('').forEach((text)=>{
            const div=document.createElement('span');
            div.textContent=text.replace(' ','\u00A0');
            textDiv?.appendChild(div);
            this.charsBoxs.push(div);
        });
      console.log('extractTextFromSlot',this.textContent);
    }

    //<button @click=${this.doPress}><slot/></button>
    renderCore():TemplateResult<1>{
        return html`
        <div class='btn_container' @click=${this.doPress}>
          <div class='hidden'><slot/></div>
          <div class='selecting'></div>
          <div class='chars'></div>
        </div>
        `;
    }

    doPress():boolean{
        const effective=super.doPress();
        
        const par=this.getParent() as ListContainer
        if(effective && par && typeof par.callFromChild!=='undefined'){
            (this.getParent() as ListContainer).callFromChild(this);
            return true;
        }
        return false;
    }

}
//MenuButton.prepare();

export default MenuButton;