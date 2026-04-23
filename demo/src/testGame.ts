import { ControlWrap, mappingRequirement, MouseMaster } from 'controlwrap';
import { UIMaster } from 'domgameui';

import MainScreen from './ui/mainScreen.js';
import i18next from 'i18next';
import { initLitI18n } from 'lit-i18n';
import './nodePart/saveload.js';

i18next.use(initLitI18n).init({
	lng: 'en',
	resources: {
		en: {
			translation: {
				press2start: 'press any key to start',
				exit: 'Exit!',
				game: 'game',
			},
		},
		tc: {
			translation: {
				press2start: '按任何鍵開始',
				exit: '離開',
				yes: '是',
				no: '否',
				pause: '暫停',
				setting: '設定',
				option: '選項',
				back: '返回',
				game: '驚',
				video: '影像',
				audio: '音效',
				control: '控制',
				normal: '中',
				easy: '易',
				hard: '難',
			},
		},
	},
});

i18next.on('languageChanged', (lng) => {
	console.log('languageChanged', lng);
});

const game_requirement: mappingRequirement = {
	direction: { dpad: false, analog: 0 },
	button: ['attack', 'jump', 'defend', 'special'],
	optional: ['double', 'command'],
	ui_optional: ['prevTab', 'nextTab', 'info'],
	ui_pair: { confirm: 'attack', cancel: 'jump' },
};

ControlWrap.getInstance().wrappedInit({
	requirement: game_requirement,
	defaultGamePadmapping: {
		attack: 'x',
		jump: 'a',
		defend: 'b',
		special: 'y',
		double: 'leftshoulder',
		command: 'rightshoulder',
	},
	defaultKeyboardmappings: [
		{
			up: 'KeyW',
			down: 'KeyS',
			left: 'KeyA',
			right: 'KeyD',
			attack: 'KeyF',
			jump: 'KeyG',
			defend: ['KeyH', 'KeyB'],
			special: 'KeyR',
			double: 'ShiftLeft',
			info: 'Tab',
			command: 'KeyQ',
			prevTab: 'KeyQ',
			nextTab: 'KeyE',
		},
		{
			up: 'KeyI',
			down: 'KeyK',
			left: 'KeyJ',
			right: 'KeyL',
			attack: 'KeyP',
			jump: 'BracketLeft',
			defend: 'BracketRight',
			special: 'Semicolon',
		},
	],
	mouse: true,
});

const mmi = MouseMaster.getInstance();
mmi.blockRightClick = true;
mmi.blockPrevNext = true;
mmi.blockMiddle = true;
mmi.listenXY = false;

const main_ui = document.getElementById('main_ui') as HTMLDivElement;
const uim = UIMaster.create(main_ui);

const etf = () => {
	window.requestAnimationFrame(etf);
	const Inputs = ControlWrap.getInstance().update();
	uim.frameUpdate(Inputs);
};
etf();

window.addEventListener('keydown', (event: KeyboardEvent) => {
	if (event.code === 'F1') i18next.changeLanguage('tc');
	else if (event.code === 'F2') i18next.changeLanguage('en');
	else if (event.code === 'F3') i18next.addResources('en', 'translation', { f3: '三' });
});

uim.showMain(new MainScreen()).then(() => {
	ControlWrap.getInstance().mainControllerIndex = 0;
});
