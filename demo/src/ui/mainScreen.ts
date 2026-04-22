import { html } from 'lit';
import { state, query } from 'lit/decorators.js';
import { InputGroup, InputSource, ControlWrap, PAUSE, tap, UIButtonOptional } from 'controlwrap';
import { UIParentRootBase, UIMaster, AlertPanel, anyPress, anyPlayerPress, getSingletonUI, register } from 'domgameui';
import ani from 'ani-lib';
import i18next from 'i18next';
//import { translate as t } from 'lit-i18n';
const t = (s: string) => s.toLocaleUpperCase();

import SettingPanel from './SettingPanel.js';
import { BG1, BG2 } from './bgs.js';
import { isNode } from '../env.js';
import '../components/MenuButton.js';
import '../components/MenuList.js';

export default class MainScreen extends UIParentRootBase {
	static readonly tag = 'demo-main-screen';

	@state() phase: number = 0;
	@query(`video[name='opening']`) vdo!: HTMLVideoElement;

	constructor() {
		super();
		this.phase = 0;

		window.addEventListener('keydown', (event: KeyboardEvent) => {
			if (event.code === 'F4') {
				i18next.addResources('en', 'translation', { f3: '四' });
			}
		});

		UIMaster.instance.addEventListener('resize', () => {});
	}

	async enterAni() {
		this.phase = 3;
		this.idleTimer = 0;
		this.show();
	}

	async resume() {
		this.phase = 3;
		this.show();
		return new Promise<void>((resolve) => {
			ani.start(this)
				.hide()
				.now.delay(1000)
				.fadeIn()
				.do(() => resolve());
		});
	}

	phase0logoState: number = 0;
	phase0Animate: any;
	idleTimer: number = 0;

	firstUpdated() {
		this.vdo.addEventListener('ended', () => {
			this.phase = 2;
			this.vdo.pause();
		});
	}

	willUpdate(changed: Map<PropertyKey, unknown>): void {
		super.willUpdate(changed);
		if (changed.has('phase')) {
			if (this.phase === 2) UIMaster.instance.showBG(getSingletonUI(BG1));
			else if (this.phase === 3) UIMaster.instance.showBG(getSingletonUI(BG2));
			else UIMaster.instance.showBG();
		}
	}

	updated(changed: Map<PropertyKey, unknown>): void {
		super.updated(changed);

		if (this.phase === 1 && this.vdo) {
			this.vdo.currentTime = 0;
			this.vdo.style.display = 'block';
			this.vdo.play();
		} else if (this.vdo) {
			this.vdo.pause();
			this.vdo.style.display = 'none';
		}

		if (this.phase === 2) {
			clearTimeout(this.idleTimer);
			this.idleTimer = window.setTimeout(() => {
				this.phase = 0;
			}, 1000 * 10);
		} else {
			clearTimeout(this.idleTimer);
			this.idleTimer = 0;
		}

		if (this.phase === 3)
			setTimeout(() => {
				this.findAndActiveFirstSelectable();
			});
	}

	render() {
		const hasSave = false;
		return html` <video
				name="opening"
				src="https://raw.githubusercontent.com/bower-media-samples/big-buck-bunny-480p-5s/master/video.mp4"
				muted
				crossorigin="anonymous"
			></video>

			${this.phase === 0
				? html` <dgu-layer name="logos" class="bg-neutral-700">
						<img
							class="m-auto w-full max-h-[50vmin] object-contain pointer-events-none"
							src="https://lit.dev/images/logo.svg"
							name="logo1"
						/>
						<img
							class="m-auto w-full max-h-[50vmin] object-contain pointer-events-none hidden"
							src="https://www.w3.org/html/logo/badge/html5-badge-h-solo.png"
							name="logo2"
						/>
					</dgu-layer>`
				: ''}
			${this.phase === 1 ? html`<dgu-layer name="video"></dgu-layer>` : ''}
			${this.phase >= 2
				? html` <dgu-layer name="mainTitle" class="text-white">
						<div class="absolute left-1/2 top-[10%] -translate-x-1/2">
							<h1 name="title" class="text-4xl">Title!</h1>
							<p>press any key to start</p>
						</div>
						${this.phase === 3
							? html` <demo-menu-list
									class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
									@callback=${this.mainlistCall}
								>
									${hasSave
										? html`<demo-menu-button name="continue">continue game</demo-menu-button>`
										: ''}
									<demo-menu-button name="new_game">new game</demo-menu-button>
									<demo-menu-button name="load" lock>load game</demo-menu-button>
									<demo-menu-button name="asd" unselectable>unselectable button</demo-menu-button>
									<demo-menu-button name="setting">setting</demo-menu-button>
									<demo-menu-button name="exit" @callback=${this.doExit}
										>${t('exit')}</demo-menu-button
									>
								</demo-menu-list>`
							: ''}
					</dgu-layer>`
				: ''}
			${this.phase === 1 || this.phase === 2
				? html` <dgu-layer name="on_top" @click=${() => console.log(this.phase)}>
						<p class="text-center mt-[22rem] text-6xl text-white animate-pulse">${t('press2start')}</p>
					</dgu-layer>`
				: ''}`;
	}

	protected doExit = () => {
		if (isNode) {
			(globalThis as any).nw?.App?.quit();
			return;
		}
		AlertPanel.alert(html`
			<span slot="title">No Escape</span>
			<span>Fight!</span>
		`).then(() => console.log('alert end'));
	};

	protected mainlistCall = (e: CustomEvent) => {
		switch (e.detail.name) {
			case 'new_game':
				AlertPanel.confirm(
					html` <span slot="title">new ${t('game')}~~</span>
						<span>asdasdasd</span>`,
					true
				)
					.then((r) => console.log('confirm', r))
					.catch(() => console.log('confirm cancel'));
				break;
			case 'setting':
				UIMaster.instance.showPanel(getSingletonUI(SettingPanel));
				break;
			case 'exit':
				break;
		}
	};

	captureAllInput(ips: InputGroup): boolean {
		if (this.phase > 0 && this.phase <= 2) {
			let playerID = anyPlayerPress(ips);
			if (playerID === -1 && anyPress(ips)) playerID = 0;
			if (playerID !== -1) {
				this.phase = 3;
				ControlWrap.getInstance().mainControllerIndex = playerID;
				return true;
			}
		}
		if (this.phase === 1 && anyPress(ips)) {
			this.phase = 2;
			return true;
		}
		if (this.phase === 3 && (PAUSE(ips.system) || tap(ips[InputSource.ui], UIButtonOptional.info))) {
			this.phase = 0;
			ControlWrap.getInstance().mainControllerIndex = -1;
			return true;
		}
		return false;
	}
}
register(MainScreen);
