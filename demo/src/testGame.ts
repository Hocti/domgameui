import {ControlWrap,mappingRequirement,MouseMaster} from 'controlwrap';
import {UIMaster} from 'domgameui';

import mainScreen from './ui/mainScreen';
import i18next from 'i18next';
import { initLitI18n } from 'lit-i18n'; 
import SettingPanel from './ui/SettingPanel';

import './nodePart/saveload.ts';

i18next.use(initLitI18n).init({
    lng: 'en',
    resources: {
        en: {
            translation: {
                press2start: 'press any key to start',
                whatishow: '{{what}} is {{how}}',
                datamodel: '{{person.name}} is a {{person.age}} year old and is male: {{person.male}}',

                exit:'Exit!',
                game:'game'
            },
        },
        tc: {
            translation: {
                press2start: '按任何鍵開始',
                whatishow: '{{what}} est {{how}}',
                datamodel: '{{person.name}} a {{person.age}} ans et est un homme: {{person.male}}',

                exit:'離開',
                yes:'是',
                no:'否',
                pause:'暫停',
                setting:'設定',
                option:'選項',
                back:'返回',
                game:'驚',
                video:'影像',
                audio:'音效',
                control:'控制',

                normal:'中',
                easy:'易',
                hard:'難',
            },
        },
    },
});
/*
i18next.addResource('tc', 'translation','f3','三a');
i18next.addResources('en', 'translation', {
f3: '三b',
});
*/

i18next.on('languageChanged',(lng)=>{
    console.log('langasdasuageChanged',lng);
});
//console.log('root',i18next.language,i18next.resolvedLanguage);

//init ControlWrap's requirement and default mapping
const game_requirement:mappingRequirement={
    direction:{
        dpad:false,
        analog:0
    },
    button:['attack','jump','defend','special'],
    optional:['double','command'],
    ui_optional:['prevTab','nextTab','info'],
    ui_pair:{
        'confirm':'attack',
        'cancel':'jump'
    }
}

ControlWrap.getInstance().wrappedInit(game_requirement,
{

    'attack':'x',
    'jump':'a',
    'defend':'b',
    'special':'y',
    'double':'leftshoulder',
    'command':'rightshoulder',
},
[{
    'up':'KeyW',
    'down':'KeyS',
    'left':'KeyA',
    'right':'KeyD',

    'attack':'KeyF',
    'jump':'KeyG',
    'defend':['KeyH','KeyB'],
    'special':'KeyR',

    'double':'ShiftLeft',
    'info':'Tab',
    'command':'KeyQ',
    'prevTab':'KeyQ',
    'nextTab':'KeyE',
},{
    'up':'KeyI',
    'down':'KeyK',
    'left':'KeyJ',
    'right':'KeyL',

    'attack':'KeyP',
    'jump':'BracketLeft',
    'defend':'BracketRight',
    'special':'Semicolon'
}],
2,              //number of keyboard player
true//true     //listento mouse
);

//init mouse
const mmi=MouseMaster.getInstance();
//mmi.init();
mmi.blockRightClick=true;
mmi.blockPrevNext=true;
mmi.blockMiddle=true;
mmi.listenXY=false;





//init UIMaster , start the main loop , with input update
const main_ui=document.getElementById('main_ui') as HTMLDivElement;
const uim=UIMaster.init(main_ui);
const etf=()=>{
    const Inputs=ControlWrap.getInstance().update();
    //mmi.flush();
    uim.frameUpdate(Inputs);
    window.requestAnimationFrame(etf);
}
etf();




//global hotkey
window.addEventListener("keydown", (event: KeyboardEvent) => {
    if(event.code=='F1'){
        i18next.changeLanguage('tc');
    }else if(event.code=='F2'){
        i18next.changeLanguage('en');
    }else if(event.code=='F3'){//for testing
        //i18next.addResource('tc','translations', 'f3','三');
        i18next.addResources('en', 'translation', {
            'f3': '三',
          });
    }
})

//====================================================

//init main screen
uim.showMain(mainScreen.createInstance() as mainScreen).then(async ()=>{
    ControlWrap.getInstance().mainControllerIndex=0;
    //await uim.showPanel(SettingPanel.createInstance() as SettingPanel);
})









/**
     * 1) main: logo, video, press start,
     *      list menu
     * BG change!
 * 
 * 2) option panel, change volume,language
 *      resolution, fullscreen
 *    save/load setting
 * 
 * 3) i18Next
 * 4) change controller mapping
 *  raw mapping?
 * 7) save controller profile!
 * 
 * 5) select mapping (press A)
 *  grid?
 * 6) select mapping (Left Right?)
 *  mix?
 * 
 * select profile
 * 
 * 
 * 8) game???
 *  HP bar..?
 *      pasue menu!
 *      LR tab
 * win/lose screen
 * 
 * 9) net play!
 * //================================================================
 */