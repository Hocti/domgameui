import {Input,YES,NO,PAUSE,click, InputGroup, InputSource, ControlWrap, tap, UIButtonOptional} from 'controlwrap'
import {MI, UIParentRoot,UIParentRootBase,ListContainer,AlertPanel,centerCSS,fullScreenCSS,examples,utils,UISelectable,getSingletonUI} from 'domgameui'//
import ani from 'ani-lib';

import {LitElement, CSSResult,html, css, CSSResultGroup,PropertyValueMap} from 'lit';
import {customElement, property,state,query, queryAsync} from 'lit/decorators.js';

import i18next,{ t as ot } from 'i18next';
import { translate as t } from 'lit-i18n';

import SettingPanel from './SettingPanel.js'
//import TestRandom from './TestRandom.js'
import {BG1,BG2} from './bgs'
import {isNode} from '../env'

import '../components/MenuButton.js'
import '../components/MenuList.js'
//import {XButton,buttonLayout,nameToKeyboardCode} from '../TextButton'
import {XButton,buttonLayout,nameToKeyboardCode} from 'domgameui'


export default class mainScreen extends UIParentRootBase implements UIParentRoot{//} extends UIMain{

    static readonly eleName:string="domui-mainscreen"

    /*
    static properties = {
        phase: {type: Boolean},//, reflect: false
    };
    */
    @state()
    phase:number=0;

    @query(`video[name='opening']`)
    vdo!: HTMLVideoElement;

    constructor(){
        super();
        this.phase=0;

        //debug only
        window.addEventListener("keydown", (event: KeyboardEvent) => {
            if(event.code=='F4'){
                i18next.addResources('en', 'translation', {
                    'f3': '四',
                  });
            }
        })
        //MI.addListener('resize',(e)=>{
        MI.addEventListener('resize',(e)=>{
            //console.log('resize',mainScreen.eleName,this,e)
        });

    }

    static styles:CSSResultGroup = [super.styles,css`
:host {
    color:white;
    ${fullScreenCSS}
}
domui-layer[name='logos']{
    background-color: grey;
}
domui-layer[name='logos'] img{
    width:100%;
    height:100%;
    max-width:${utils.s(50)};
    max-height:${utils.s(50)};
    pointer-events: none;
    ${centerCSS}
}
domui-layer[name='mainTitle']{
}
domui-layer[name='mainTitle'] .logoContainer{
    ${centerCSS}
    top: 10%;
}

domui-layer[name='mainTitle'] domui-mainlist{
    ${centerCSS}
}
domui-layer[name='mainTitle'] domui-mainlist-item{
    font-size: 2rem;
    height: 3rem;
    padding: 0.5rem;
}
video[name='opening']{
    width:100%;
    height:100%;
}
p[name='press_start']{
    text-align:center;
    margin-top: 22rem;
    font-size: 4rem;
    color: white;
    animation: blink 1s linear infinite;
}
@keyframes blink {
    0% {
        opacity: 0;
    }
    50% {
        opacity: 1;
    }
    100% {
        opacity: 0;
    }
}
    `]

    async enterAni(){
        this.phase=0;
    this.phase=3;
        this.idleTimer=0;
        this.show();

        return

        return new Promise<void>((resolve)=>{    
            ani.start(this).hide().now.delay(2000).fadeIn().do(()=>{
                resolve();
            });
        });
    }

    async resume(){
        this.phase=3;
        this.show();
        return new Promise<void>((resolve)=>{    
            ani.start(this).hide().now.delay(1000).fadeIn().do(()=>{
                resolve();
            });
        });
    }
    /*
    show():void{
        
    }

    hide():void{

    }
    suspend():void{
        
    }
    */

    @queryAsync(`domui-layer[name='logos']>img[name=logo1]`)
    logo1!: Promise<HTMLImageElement>;

    @query(`domui-layer[name='logos']>img[name=logo2]`)
    logo2!: HTMLImageElement;

    phase0logoState:number=0;
    phase0Animate:ani.Animate|undefined;

    protected firstUpdated(_changedProperties: PropertyValueMap<any> | Map<PropertyKey, unknown>): void {
        
        this.vdo.addEventListener('ended',()=>{
            //console.log('vdo ended')
            this.phase=2;
            this.vdo.pause();
        });
    }
    
    protected willUpdate(_changedProperties: PropertyValueMap<any> | Map<PropertyKey, unknown>): void {
        super.willUpdate(_changedProperties);
        if(_changedProperties.has('phase')){
            if(this.phase==2){
                MI.showBG(getSingletonUI(BG1));
            }else if(this.phase==3){
                MI.showBG(getSingletonUI(BG2));
            }else{
                MI.showBG();
            }
        }
    }

    updated(_changedProperties: Map<PropertyKey, unknown>): void {
        super.updated(_changedProperties);
        //console.log('logo2',this.logo2)

        if(this.phase===0){
            this.logo1.then((img1)=>{
                const img2=this.shadowRoot!.querySelector('img[name=logo2]') as HTMLElement;
                this.phase0logoState=1;
                if(this.phase0Animate){
                    this.phase0Animate.stop();
                }
                this.phase0Animate=ani.start(img1).hide().now.delay(400).fadeIn().delay(2000).fadeOut().do(()=>{
                    a2.resume();
                    this.phase0Animate=a2;
                    this.phase0logoState=2;
                })
                const a2=ani.start(img2).hide().now.pause().fadeIn().delay(2000).fadeOut().do(()=>{
                    this.phase=1
                });
            });
        }else{
            if(this.phase0Animate){
                this.phase0Animate.stop();
            }
        }

        //console.log(_changedProperties.get('phase'),this.phase)
        if(this.phase==1){
            if(this.vdo){
                this.vdo.currentTime=0;
                this.vdo.style.display='block';
                this.vdo.play();
            }
        }else {
            if(this.vdo){
                this.vdo.pause();
                this.vdo.style.display='none';
            }
        }

        if(this.phase==2){
            if(this.idleTimer){
                clearTimeout(this.idleTimer);
            }
            this.idleTimer=window.setTimeout(()=>{
                this.phase=0;
            },1000*10);
        }else{
            clearTimeout(this.idleTimer);
            this.idleTimer=0;
        }

        if(this.phase==3){
            //console.log('phase3',this.cursorIndex,this.uiChildren.length,_changedProperties)
            //this.autoFindCursor(true,true);

            setTimeout(()=>{
                this.findAndActiveFirstSelectable();
            });

            //console.log('phase3b',this.cursorIndex)

            /*
            this.shadowRoot!.querySelectorAll('ui-mainlist-item').forEach((e)=>{
                (e as MainListItem).callback=()=>{
                    console.log(e.getAttribute('name'))
                }
            });

            (this.shadowRoot!.querySelector('ui-mainlist-item[name=new_game]') as MainListItem).callback=()=>{
                alert('new game!')
            };
            (this.shadowRoot!.querySelector('ui-mainlist-item[name=exit]') as MainListItem).callback=()=>{
                console.log(ot('exit'))
                //alert(t('exit'))
            };
            */
        }
    }

    render(){
        const hasSave=false;
        return html`
        <video name='opening' src='145320 (360p).mp4' muted></video>

${this.phase==0 ? html`
<domui-layer name='logos'>
    <img src="https://lit.dev/images/logo.svg" name='logo1'/>
    <img src="https://www.w3.org/html/logo/badge/html5-badge-h-solo.png"  name='logo2'/>
</domui-layer>
`:''}

${this.phase==1 ? html`
<domui-layer name='video'>
</domui-layer>
`:''}

${this.phase>=2 ? html`
            <domui-layer name='mainTitle'>
                <div class='logoContainer'>
                <h1 name='title'>Title!</h1>
                    <p>press
                    <text-button keycode=${XButton.B} layout=${buttonLayout.nintendo}></text-button>
                    to start</p>
                    <p>press
                    <text-button keycode=${XButton.L1} layout=${buttonLayout.nintendo}></text-button>
                    <text-button keycode=${XButton.R1} layout=${buttonLayout.sony}></text-button>
                    <text-button keycode=${XButton.R2} layout=${buttonLayout.xbox}></text-button>
                    <text-button keycode=${XButton.R3} layout=${buttonLayout.xbox}></text-button>
                    <text-button keycode=${XButton.HOME} layout=${buttonLayout.xbox}></text-button>
                    
                    <text-button keycode=${XButton.UP} layout=${buttonLayout.xbox}></text-button>
                    
                    <text-button keycode=${XButton.DOWN} layout=${buttonLayout.xbox}></text-button>
                    <text-button keycode=${XButton.LEFT} layout=${buttonLayout.xbox}></text-button>
                    <text-button keycode=${XButton.RIGHT} layout=${buttonLayout.xbox}></text-button>
                    
                    <text-button keycode=${XButton.B} layout=${buttonLayout.nintendo}></text-button>
                    <text-button keycode=${XButton.B} layout=${buttonLayout.sony}></text-button>
                    <text-button keycode=${XButton.B} layout=${buttonLayout.xbox}></text-button>

                    <text-button keycode=${nameToKeyboardCode('space')} layout=${buttonLayout.keyboard}></text-button>
                    <text-button keycode=${nameToKeyboardCode('up')} layout=${buttonLayout.keyboard}></text-button>
                </p>
                </div>
                ${this.phase==3 ? html`
                <domui-mainlist @callback=${this.mainlistCall}>
                    ${hasSave?html`<domui-mainlist-item name='continue'>continue game</domui-mainlist-item>`:''}
                    
                    <domui-mainlist-item name='new_game' >new game</domui-mainlist-item>
                    
                    <domui-mainlist-item name='load' lock>load game</domui-mainlist-item>
                    <domui-mainlist-item name='asd' unselectable>unselectable button</domui-mainlist-item>
                    
                    <domui-mainlist-item name='setting'>setting</domui-mainlist-item>
                    <domui-mainlist-item name='exit' @callback=${this.doExit}>${t('exit')}</domui-mainlist-item>
                </domui-mainlist>
                <p>extra btn:<domui-mainlist-item name='zxc'>zxc</domui-mainlist-item></p>
                `:''}
            </domui-layer>
`:''}

<!--
<p>phase:${this.phase}</p>
<p>mainID:${ControlWrap.getInstance().mainControllerIndex}</p>
    -->

${(this.phase==1 || this.phase==2) ? html`
<domui-layer name='on_top' @click="${() => console.log(this.phase)}">
    <p name='press_start'>${t('press2start')} </p>
</domui-layer>
`:''}
        `;
    }

    protected doExit=()=>{
        console.log(isNode)
        if(isNode){
            nw.App.quit();
        }else{
            AlertPanel.alert(html`
            <span slot='title'>No Escape</span>
            <span>Fight!</span>
            `).then(()=>{
                console.log('alert end')
            })
        }
    }

    protected mainlistCall=(e:CustomEvent)=>{
        switch(e.detail.name){
            case 'new_game':
            
                AlertPanel.confirm(html`
                    <span slot='title'>new ${t('game')}~~</span>
                    <span>asdasdasd</span>
                `,true).then((result:boolean)=>{
                    if(result){
                        //* MI.showMain(getSingletonUI(TestRandom));
                    }
                    console.log('confirm',result)
                }).catch(()=>{
                    console.log('confirm cancel')
                })

                break;
            case 'setting':
                //MI.showPanel(SettingPanel.getInstance() as SettingPanel);
                MI.showPanel(getSingletonUI(SettingPanel));
                //this.phase=4;
                break;
            case 'exit':
                //this.doExit();
                break;
        }
    }

    //protected phase:number=0;
    protected idleTimer:number=0;

    captureAllInput(ips:InputGroup):boolean{

        if(this.phase==0){
            //console.log(InputSource)
            /*
            if(utils.anyPress(ips)){
                this.phase=1;
                return true;
            }
            */
           if(this.phase0logoState>0 && utils.anyPress(ips)){
            this.phase0Animate!.speedup().now;
            this.phase0Animate!.skipDelay=true
           }

        }
        if(this.phase>0 && this.phase<=2){
            let playerID=utils.anyPlayerPress(ips)
            if(playerID===-1 && utils.anyPress(ips)){
                playerID=0;
            }
            if(playerID!=-1){
                this.phase=3;
                console.log('playerID',playerID)
                ControlWrap.getInstance().mainControllerIndex=playerID;
                return true;
            } 
        }
        

        if(this.phase==1){
            if(utils.anyPress(ips)){
                this.phase=2;
                return true;
            }
        }
        if(this.phase==3){
            if(PAUSE(ips.system) || tap(ips[InputSource.ui],UIButtonOptional.info)){
                this.phase=0;
                ControlWrap.getInstance().mainControllerIndex=-1;
                return true;
            }
        }
        //console.log(ips.mouse)
        return false;
    }
}

/*

tabContainerLR

tabList

confirmCancelDefault

Alert panel
Confirm/cancel panel
text input +Confirm(cancel) panel


*/