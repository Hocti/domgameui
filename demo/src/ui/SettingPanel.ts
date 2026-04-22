import {Input,YES,NO, PAUSE} from 'controlwrap'
import {MI,UIParentRoot,UIPanelBase,TabContainer,Container,HoriContainer, examples,AlertPanel,styled, utils} from 'domgameui'
import {CSSResultGroup, html, css, PropertyValueMap,CSSResult} from 'lit';
import {customElement, property,query,state} from 'lit/decorators.js';
import i18next,{ t as ot } from 'i18next';
import { translate as t } from 'lit-i18n';
import {unsafeHTML} from 'lit/directives/unsafe-html.js';
import ani from 'ani-lib';


//ScrollContainer.prepare();
//Container.prepare();

class TabSetting extends TabContainer{
    static readonly eleName:string="tab-setting"
    static useTempCss:boolean=true;
}
TabSetting.prepare();

styled('my-horiselector',css` 
`,examples.ExampleRadioGroup)

class TabList extends Container{
    static readonly eleName:string="tab-list"
    static readonly useTempCss:boolean=true;
    static styles:CSSResultGroup = [super.styles,css`
    :host {
        display: block;
        padding: 10px;
        color:red;
    }`];
    @property({type:String}) title:string='';
    
}
TabList.prepare();


class myBox extends examples.ExampleButton{
    static readonly useTempCss:boolean=true;
    static readonly eleName:string="my-base"

}
myBox.prepare();

//CheckBox.prepare();
//Selector.prepare();

const GameTab=styled('game-tab-list',css`
    :host {
        background-color: #f0f0f0;
        display: inline-block;
        min-height: 100px;
    }
    ::slotted(button) {
        width: 400px;
        rotate: 45deg;
    }    
`,TabList);

//ListContainer.prepare();
//GridContainer.prepare();

class ConfirmCancel extends HoriContainer{
    static readonly eleName:string="confirm-cancel-default"
    @property({type:Function}) onYes:Function=()=>{};
    @property({type:Function}) onNo:Function=()=>{};
    renderCore(){
        return html`
        <domui-button @callback=${this.onYes}>confirm</domui-button>
        <domui-button @callback=${this.onNo}>default</domui-button>
        `
    }
}
ConfirmCancel.prepare();



export default class SettingPanel extends UIPanelBase{ //} extends UIMain{

    static suspendOnExit: boolean=true;

    static readonly eleName:string="setting-panel";

    static styles:CSSResultGroup = [super.styles,css`
        :host{
            width: 80%;
            height: 80%;
        }
        domui-grid-container,domui-scroll-container{
            display: block;
            height: ${utils.h(50)};
        }
    `]

    @query('tab-setting')
    tabGroup?:TabSetting;

    async enterAni() {
        super.show();
        ani.start(this).hide().now.fadeIn();

        utils.nextTick(()=>{
            this.autoFindCursor(true);
            this.findAndActiveFirstSelectable();
            this.tabGroup?.switchTab(2);
            //console.log('show',this.tabGroup,this.tabGroup?.currentTab); 
        })
    }

    protected firstUpdated(_changedProperties: PropertyValueMap<any> | Map<PropertyKey, unknown>): void {
        super.firstUpdated(_changedProperties);
        //console.log('firstUpdated',this.tabGroup,this.tabGroup?.currentTab);
        i18next.on('languageChanged',(lng)=>{
            this.tabGroup?.requestUpdate();
        });
    }

    render(){

        let h100='';
        for(let i=1;i<=100;i++){
            h100+=`<my-base>option${i}</my-base>`
        }
        let h200='';
        for(let i=1;i<=200;i++){
            h200+=`<p>text${i}</p>`
        }

        return html`
            <tab-setting>

                <game-tab-list title=${t('game')} >
                
                    <p>${t('game')} content~~</p>
                    <my-horiselector title='difficulty' options='easy,normal,hard,very hard' value='hard' callback=''>
                        ${t('easy')},${t('normal')},${t('hard')},${t('very hard')}
                    </my-horiselector>
                    <my-horiselector title='language' options='english,中文'></my-horiselector>
                        <domui-check-box title='fullscreen' @callback=${this.changeFullScreen}></domui-check-box>
                        <domui-check-box title='zxc'></domui-check-box>
                    <my-base>ui button</my-base>
                    <button>normal button</button>
                    <confirm-cancel-default></confirm-cancel-default>

                </game-tab-list>

                <tab-list title=${t('video')} scroll='free'>
                    <p>${t('video')} content~~</p>
                    <domui-grid-container eachRow=6 scrollDisplayBlock=6 title='video scroll'>
                        <domui-check-box title='fullscreen'></domui-check-box>
                        ${unsafeHTML(h100)}
                    </domui-grid-container>
                        <confirm-cancel-default></confirm-cancel-default>
                </tab-list>

                <tab-list title=${t('audio')} scroll='none'>
                    <p>${t('audio')} content</p>
                    <domui-scroll-container scrollDisplayBlock=6 title='audio scroll'>
                        <domui-selector  options='english,中文,Math' @callback=${this.changeSelector}></domui-selector>
                        <hr/>
                        <div>asd<div>zxc</div></div>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <my-horiselector title='language' options='english,中文' callback=''></my-horiselector>
                        <domui-range-component title='sound' value=80 min=0 max=100 each=5 @callback=${this.setVolume}></domui-range-component>
                        <domui-range-component title='music' value=80 min=0 max=100 each=5 @callback=${this.setVolume}></domui-range-component>
                        <confirm-cancel-default></confirm-cancel-default>
                    </domui-scroll-container>
                </tab-list>

                <domui-scroll-container title=${t('control')} scrollFloat  >
                    <p>${t('control')} content~~</p>
                        ${unsafeHTML(h200)}
                </domui-scroll-container>
            </tab-setting>
        `;
    }

    changeSelector(e:CustomEvent){
        console.log('changeSelector',e.detail.value)
    }

    changeFullScreen(e:CustomEvent){
        console.log('changeFullScreen',e.detail.value)
    }

    setVolume(e:CustomEvent){
        console.log('setVolume',e.detail.value)
    }
    
    captureInput(ip: Input): boolean {
        if(NO(ip)){
            AlertPanel.confirm(html`${t('exit')}?`).then((r)=>{
                if(r){
                    this.close();
                }
            })
            return true;
        }
        return false;
    }
}

/*
FullScreenDIV

tabContainerLR

tabList

confirm-cancel-default

Alert panel
Confirm/cancel panel
text input +Confirm(cancel) panel


*/