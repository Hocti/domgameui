import { html } from 'lit';
import { query } from 'lit/decorators.js';
import i18next from 'i18next';
//import { translate as t } from 'lit-i18n';
const t = (s: string) => s.toLocaleUpperCase();
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import ani from 'ani-lib';

import {
	UIPanelBase,
	AlertPanel,
	createTabContainer,
	createScrollContainer,
	createGridContainer,
	createHoriContainer,
	createButton,
	createCheckBox,
	createSelector,
	createRadioGroup,
	createRangeSlider,
	register,
	nextTick,
} from 'domgameui';
import { Input, NO } from 'controlwrap';

const TabSetting = createTabContainer({
	tag: 'demo-tab-setting',
	render: ({ currentTabIndex, tabs, nextTab, prevTab, switchTab }) =>
		html` <div class="flex items-center gap-4 justify-between">
				<a class="cursor-pointer" @click=${prevTab}>⬅️</a>
				<div class="flex justify-center gap-2">
					${tabs.map(
						(tab, i) =>
							html` <div
								class="cursor-pointer px-4 py-2 ${i === currentTabIndex ? 'border border-red-500' : ''}"
								@click=${() => switchTab(i)}
							>
								${(tab as HTMLElement).getAttribute('title')}
							</div>`
					)}
				</div>
				<a class="cursor-pointer" @click=${nextTab}>➡️</a>
			</div>
			${tabs[currentTabIndex]}`,
	config: { loop: true, showLR: true, switchType: 'shoulder' },
});

const TabList = createScrollContainer({
	tag: 'demo-tab-list',
	render: ({ content }) => html`<div class="p-2 text-red-500">${content}</div>`,
});

const GameTab = createScrollContainer({
	tag: 'demo-game-tab',
	render: ({ content }) => html`<div class="bg-neutral-200 inline-block min-h-[100px]">${content}</div>`,
});

const MyGrid = createGridContainer({
	tag: 'demo-grid-container',
	eachRow: 6,
	scrollDisplayBlock: 6,
});

const MyScroll = createScrollContainer({
	tag: 'demo-scroll-container',
	scrollDisplayBlock: 6,
});

const MyScrollFloat = createScrollContainer({
	tag: 'demo-scroll-float',
	scrollFloat: true,
});

const MyHoriSelector = createRadioGroup({
	tag: 'demo-hori-selector',
	render: ({ options, value }) =>
		html` <div class="flex gap-2">
			${options.map((o) => html` <span class="px-2 ${o === value ? 'border border-red-500' : ''}">${o}</span>`)}
		</div>`,
});

const MyCheckBox = createCheckBox({
	tag: 'demo-check-box',
	render: ({ value }) => html`<input type="checkbox" .checked=${value} />`,
});

const MySelector = createSelector({
	tag: 'demo-selector',
	render: ({ options, value }) =>
		html` <select .value=${value}>
			${options.map((o) => html`<option value=${o}>${o}</option>`)}
		</select>`,
});

const MyRangeComponent = createRangeSlider({
	tag: 'demo-range',
	render: ({ value, min, max, each }) =>
		html` <input type="range" min=${min} max=${max} step=${each} .value=${String(value)} />
			<p>${value}</p>`,
});

const MyButton = createButton({
	tag: 'demo-plain-button',
	render: ({ content }) => html`<button>${content}</button>`,
});

const ConfirmCancel = createHoriContainer({
	tag: 'demo-confirm-cancel',
	render: ({ content }) => html`${content}`,
});

export default class SettingPanel extends UIPanelBase {
	static readonly tag = 'demo-setting-panel';
	static suspendOnExit: boolean = true;

	@query('demo-tab-setting') tabGroup?: HTMLElement & { switchTab: (n: number) => void; requestUpdate: () => void };

	async enterAni() {
		super.show();
		ani.start(this).hide().now.fadeIn();
		nextTick(() => {
			this.autoFindCursor(true);
			this.findAndActiveFirstSelectable();
			this.tabGroup?.switchTab(2);
		});
	}

	firstUpdated() {
		i18next.on('languageChanged', () => this.tabGroup?.requestUpdate());
	}

	render() {
		let h100 = '';
		for (let i = 1; i <= 100; i++) h100 += `<demo-plain-button>option${i}</demo-plain-button>`;
		let h200 = '';
		for (let i = 1; i <= 200; i++) h200 += `<p>text${i}</p>`;

		return html` <div class="w-[80%] h-[80%] bg-white/50 p-12 rounded-xl border-2 border-yellow-500">
			<demo-tab-setting>
				<demo-game-tab title=${t('game')}>
					<p>${t('game')} content~~</p>
					<demo-hori-selector
						title="difficulty"
						options="easy,normal,hard,very hard"
						value="hard"
					></demo-hori-selector>
					<demo-hori-selector title="language" options="english,中文"></demo-hori-selector>
					<demo-check-box title="fullscreen" @callback=${this.changeFullScreen}></demo-check-box>
					<demo-check-box title="zxc"></demo-check-box>
					<demo-plain-button>ui button</demo-plain-button>
					<button>normal button</button>
					<demo-confirm-cancel>
						<demo-plain-button>confirm</demo-plain-button>
						<demo-plain-button>cancel</demo-plain-button>
					</demo-confirm-cancel>
				</demo-game-tab>

				<demo-tab-list title=${t('video')}>
					<p>${t('video')} content~~</p>
					<demo-grid-container title="video scroll">
						<demo-check-box title="fullscreen"></demo-check-box>
						${unsafeHTML(h100)}
					</demo-grid-container>
				</demo-tab-list>

				<demo-tab-list title=${t('audio')}>
					<p>${t('audio')} content</p>
					<demo-scroll-container title="audio scroll">
						<demo-selector options="english,中文,Math" @callback=${this.changeSelector}></demo-selector>
						<hr />
						<demo-hori-selector title="language" options="english,中文"></demo-hori-selector>
						<demo-range
							title="sound"
							value="80"
							min="0"
							max="100"
							each="5"
							@callback=${this.setVolume}
						></demo-range>
						<demo-range
							title="music"
							value="80"
							min="0"
							max="100"
							each="5"
							@callback=${this.setVolume}
						></demo-range>
					</demo-scroll-container>
				</demo-tab-list>

				<demo-scroll-float title=${t('control')}>
					<p>${t('control')} content~~</p>
					${unsafeHTML(h200)}
				</demo-scroll-float>
			</demo-tab-setting>
		</div>`;
	}

	changeSelector(e: CustomEvent) {
		console.log('changeSelector', e.detail.value);
	}
	changeFullScreen(e: CustomEvent) {
		console.log('changeFullScreen', e.detail.value);
	}
	setVolume(e: CustomEvent) {
		console.log('setVolume', e.detail.value);
	}

	captureInput(ip: Input): boolean {
		if (NO(ip)) {
			AlertPanel.confirm(html`${t('exit')}?`).then((r) => {
				if (r) this.close();
			});
			return true;
		}
		return false;
	}
}
register(SettingPanel);
