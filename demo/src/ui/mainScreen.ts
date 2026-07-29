import { InputGroup, InputSource, ControlWrap, PAUSE, tap, UIButtonOptional } from 'controlwrap';
import { html, DguScreen, UIMaster, AlertPanel, anyPress, anyPlayerPress, getSingletonUI, register } from 'domgameui';
import ani from 'ani-lib';
import i18next from 'i18next';
import { translate as t } from 'lit-i18n';

import SettingPanel from './SettingPanel.js';
import { BG1, BG2 } from './bgs.js';
import { isNode } from '../env.js';
import '../components/MenuButton.js';
import '../components/MenuList.js';

export default class MainScreen extends DguScreen {
	static readonly tag = 'demo-main-screen';

	private _phase = 0;
	private _lastPhase = -1;

	get phase(): number {
		return this._phase;
	}
	set phase(v: number) {
		if (this._phase === v) return;
		this._phase = v;
		// (was willUpdate) swap the background when the phase changes
		if (v === 2) UIMaster.instance.showBG(getSingletonUI(BG1));
		else if (v === 3) UIMaster.instance.showBG(getSingletonUI(BG2));
		else UIMaster.instance.showBG();
		this.requestUpdate();
	}

	private get vdo(): HTMLVideoElement | null {
		return this.querySelector(`video[name='opening']`);
	}
	private get logo1(): HTMLImageElement | null {
		return this.querySelector(`dgu-layer[name='logos']>img[name=logo1]`);
	}
	private get logo2(): HTMLImageElement | null {
		return this.querySelector(`dgu-layer[name='logos']>img[name=logo2]`);
	}

	constructor() {
		super();
		window.addEventListener('keydown', (event: KeyboardEvent) => {
			if (event.code === 'F4') i18next.addResources('en', 'translation', { f3: '四' });
		});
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
				.now().delay(1000)
				.fadeIn()
				.do(() => resolve());
		});
	}

	phase0logoState: number = 0;
	phase0Animate: ReturnType<typeof ani.start> | undefined;
	idleTimer: number = 0;

	protected firstUpdated() {
		this.vdo?.addEventListener('ended', () => {
			this.phase = 2;
			this.vdo?.pause();
		});
	}

	protected updated() {
		super.updated();
		const phaseChanged = this._lastPhase !== this._phase;
		this._lastPhase = this._phase;

		if (this._phase === 0) {
			if (phaseChanged) this.runLogoIntro();
		} else if (this.phase0Animate) {
			this.phase0Animate.stop();
		}

		if (this._phase === 1 && this.vdo) {
			this.vdo.currentTime = 0;
			this.vdo.style.display = 'block';
			this.vdo.play();
		} else if (this.vdo) {
			this.vdo.pause();
			this.vdo.style.display = 'none';
		}

		if (this._phase === 2) {
			clearTimeout(this.idleTimer);
			this.idleTimer = window.setTimeout(() => {
				this.phase = 0;
			}, 1000 * 10);
		} else {
			clearTimeout(this.idleTimer);
			this.idleTimer = 0;
		}

		if (this._phase === 3) setTimeout(() => this.findAndActiveFirstSelectable());
	}

	private runLogoIntro() {
		const img1 = this.logo1;
		const img2 = this.logo2;
		if (!img1 || !img2) return;
		this.phase0logoState = 1;
		if (this.phase0Animate) this.phase0Animate.stop();
		this.phase0Animate = ani
			.start(img1)
			.hide()
			.now().delay(400)
			.fadeIn()
			.delay(2000)
			.fadeOut()
			.do(() => {
				a2.resume();
				this.phase0Animate = a2;
				this.phase0logoState = 2;
			});
		const a2 = ani
			.start(img2)
			.hide()
			.now().pause()
			.fadeIn()
			.delay(2000)
			.fadeOut()
			.do(() => {
				this.phase = 1;
			});
	}

	render() {
		const hasSave = false;
		return html`<style>
				demo-main-screen p[name='press_start'] {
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
			</style>
			<video
				name="opening"
				src="https://raw.githubusercontent.com/bower-media-samples/big-buck-bunny-480p-5s/master/video.mp4"
				muted
				crossorigin="anonymous"
			></video>

			${this._phase === 0
				? html`<dgu-layer name="logos" class="bg-neutral-700">
						<img
							class="m-auto w-full max-h-[calc(50*var(--rootS))] object-contain pointer-events-none"
							src="https://lit.dev/images/logo.svg"
							name="logo1"
						/>
						<img
							class="m-auto w-full max-h-[calc(50*var(--rootS))] object-contain pointer-events-none hidden"
							src="https://www.w3.org/html/logo/badge/html5-badge-h-solo.png"
							name="logo2"
						/>
					</dgu-layer>`
				: ''}
			${this._phase === 1 ? html`<dgu-layer name="video"></dgu-layer>` : ''}
			${this._phase >= 2
				? html`<dgu-layer name="mainTitle" class="text-white">
						<div class="absolute left-1/2 top-[10%] -translate-x-1/2">
							<h1 name="title" class="text-4xl">Title!${this._phase}</h1>
							<p name="press_start">${t('press2start')}</p>
						</div>
						${this._phase === 3
							? html`<demo-menu-list
									class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
									@callback=${this.mainlistCall}
								>
									${hasSave ? html`<demo-menu-button name="continue">continue game</demo-menu-button>` : ''}
									<demo-menu-button name="new_game">new game</demo-menu-button>
									<demo-menu-button name="load" lock>load game</demo-menu-button>
									<demo-menu-button name="asd" unselectable>unselectable button</demo-menu-button>
									<demo-menu-button name="setting" @callback=${() => this.mainlistCall2('setting')}>setting</demo-menu-button>
									<demo-menu-button name="exit" @callback=${this.doExit}>${t('exit')}</demo-menu-button>
								</demo-menu-list>`
							: ''}
					</dgu-layer>`
				: ''}
			${this._phase === 1 || this._phase === 2
				? html`<dgu-layer name="on_top">
						<p class="text-center mt-[22rem] text-6xl text-white animate-pulse">${t('press2start')}</p>
					</dgu-layer>`
				: ''}`;
	}

	protected doExit = () => {
		if (isNode) {
			(globalThis as unknown as { nw?: { App?: { quit(): void } } }).nw?.App?.quit();
			return;
		}
		AlertPanel.alert(html`<span>Fight!</span>`);
	};

	protected mainlistCall = (e: CustomEvent) => {
		this.mainlistCall2(e.detail.name);
	};

	protected mainlistCall2 = (eName: string) => {
		switch (eName) {
			case 'new_game':
				AlertPanel.confirm(html`<span>new ${t('game')}~~ asdasdasd</span>`, true).then(
					() => {},
					() => {}
				);
				break;
			case 'setting':
				UIMaster.instance.showPanel(getSingletonUI(SettingPanel));
				break;
		}
	};

	captureAllInput(ips: InputGroup): boolean {
		if (this._phase == 0) {
			if (this.phase0logoState > 0 && anyPress(ips)) {
				this.phase0Animate?.speedup().now();
				if (this.phase0Animate) (this.phase0Animate as unknown as { skipDelay: boolean }).skipDelay = true;
			}
		}
		if (this._phase > 0 && this._phase <= 2) {
			let playerID = anyPlayerPress(ips);
			if (playerID === -1 && anyPress(ips)) playerID = 0;
			if (playerID !== -1) {
				this.phase = 3;
				ControlWrap.getInstance().mainControllerIndex = playerID;
				return true;
			}
		}
		if (this._phase === 1 && anyPress(ips)) {
			this.phase = 2;
			return true;
		}
		if (this._phase === 3 && (PAUSE(ips.system) || tap(ips[InputSource.ui], UIButtonOptional.info))) {
			this.phase = 0;
			ControlWrap.getInstance().mainControllerIndex = -1;
			return true;
		}
		return false;
	}
}
register(MainScreen);
