import i18next from 'i18next';
import { translate as t } from 'lit-i18n';
import { unsafeHTML } from 'lit-html/directives/unsafe-html.js';
import ani from 'ani-lib';

import {
	html,
	DguPanel,
	DguTabContainer,
	DguScrollContainer,
	DguGridContainer,
	DguHoriContainer,
	DguButton,
	DguCheckBox,
	DguSelector,
	DguRadioGroup,
	DguRangeSlider,
	register,
	nextTick,
	type TabRenderCtx,
	type PrevRenderCtx,
	type NextRenderCtx,
	type TabContainerRenderCtx,
} from 'domgameui';
import { Input, NO } from 'controlwrap';

// ---- owned demo components (were factory calls) ----

class TabSetting extends DguTabContainer {
	static readonly tag = 'demo-tab-setting';
	loop = true;
	switchType = 'shoulder' as const;

	protected renderPrev({ prevTab }: PrevRenderCtx) {
		return html`<a class="cursor-pointer" @click=${prevTab}>⬅️</a>`;
	}
	protected renderNext({ nextTab }: NextRenderCtx) {
		return html`<a class="cursor-pointer" @click=${nextTab}>➡️</a>`;
	}
	protected renderTab({ tab, index, isActive, switchTab }: TabRenderCtx) {
		return html`<div
			class="cursor-pointer px-4 py-2 ${isActive ? 'border border-red-500' : ''}"
			@click=${() => switchTab(index)}
		>
			${(tab as HTMLElement).getAttribute('title')}
		</div>`;
	}
	protected renderContainer({ prev, tabs, next, activeTab }: TabContainerRenderCtx) {
		return html`<div class="flex items-center gap-4 justify-between">
				${prev}
				<div class="flex justify-center gap-2">${tabs}</div>
				${next}
			</div>
			${activeTab}`;
	}
}
register(TabSetting);

class TabList extends DguScrollContainer {
	static readonly tag = 'demo-tab-list';
	render() {
		return html`<div class="dgu-scroll-wrapper p-2 text-red-500" style="height:100%;overflow-y:auto">${this.content}</div>`;
	}
}
register(TabList);

class GameTab extends DguScrollContainer {
	static readonly tag = 'demo-game-tab';
	render() {
		return html`<div class="dgu-scroll-wrapper bg-neutral-200 inline-block min-h-[100px]" style="overflow-y:auto">
			${this.content}
		</div>`;
	}
}
register(GameTab);

class MyGrid extends DguGridContainer {
	static readonly tag = 'demo-grid-container';
	eachRow = 6;
}

// cursor-follow needs no page-size hint: the scroller measures the row it is following
class MyScroll extends DguScrollContainer {
	static readonly tag = 'demo-scroll-container';
}
register(MyScroll);

class MyScrollFloat extends DguScrollContainer {
	static readonly tag = 'demo-scroll-float';
	protected useFloat = true;
}
register(MyScrollFloat);

class MyRadio extends DguRadioGroup {
	static readonly tag = 'dgu-radio-group';
}
register(MyRadio);

class MyCheckBox extends DguCheckBox {
	static readonly tag = 'demo-check-box';
}
register(MyCheckBox);

class MySelector extends DguSelector {
	static readonly tag = 'demo-selector';
}
register(MySelector);

class MyRange extends DguRangeSlider {
	static readonly tag = 'demo-range';
}
register(MyRange);

class MyButton extends DguButton {
	static readonly tag = 'demo-plain-button';
}
register(MyButton);

class ConfirmCancel extends DguHoriContainer {
	static readonly tag = 'demo-confirm-cancel';
	render() {
		return html`${this.content}`;
	}
}
register(ConfirmCancel);

// ---- the panel ----

export default class SettingPanel extends DguPanel {
	static readonly tag = 'demo-setting-panel';
	static suspendOnExit = true;

	private get tabGroup(): (HTMLElement & { switchTab: (n: number) => void; requestUpdate: () => void }) | null {
		return this.querySelector('demo-tab-setting');
	}

	connectedCallback() {
		this.style.cssText =
			'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:80%;height:80%;background:rgba(255,255,255,0.5);border:2px solid yellow;border-radius:8px;padding:2rem;overflow:auto';
		super.connectedCallback();
	}

	async enterAni() {
		super.show();
		ani.start(this).hide().now().fadeIn();
		nextTick(() => {
			this.autoFindCursor(true);
			this.findAndActiveFirstSelectable();
			this.tabGroup?.switchTab(2);
		});
	}

	protected firstUpdated() {
		i18next.on('languageChanged', () => this.tabGroup?.requestUpdate());
	}

	render() {
		let h100 = '';
		for (let i = 1; i <= 100; i++) h100 += `<demo-plain-button>option${i}</demo-plain-button>`;
		let h200 = '';
		for (let i = 1; i <= 200; i++) h200 += `<p>text${i}</p>`;

		return html`<demo-tab-setting>
			<demo-game-tab title=${t('game')}>
				<p>${t('game')} content~~</p>
				<dgu-radio-group label="difficulty" options="easy,normal,hard,very hard" value="hard"></dgu-radio-group>
				<dgu-radio-group label="${t('video')} language" options="english,中文"></dgu-radio-group>
				<demo-check-box label="fullscreen" @callback=${this.changeFullScreen}></demo-check-box>
				<demo-check-box label="zxc"></demo-check-box>
				<demo-plain-button>ui button</demo-plain-button>
				<button>normal button</button>
				<demo-confirm-cancel>
					<demo-plain-button>confirm</demo-plain-button>
					<demo-plain-button>cancel</demo-plain-button>
				</demo-confirm-cancel>
			</demo-game-tab>

			<demo-tab-list title=${t('video')}>
				<p>${t('video')} content~~</p>
				<demo-grid-container label="video scroll">
					<demo-check-box label="fullscreen"></demo-check-box>
					${unsafeHTML(h100)}
				</demo-grid-container>
			</demo-tab-list>

			<demo-tab-list title=${t('audio')}>
				<p>${t('audio')} content</p>
				<demo-scroll-container title="audio scroll">
					<demo-selector options="english,中文,Math" @callback=${this.changeSelector}></demo-selector>
					<hr />
					<dgu-radio-group title="language" options="english,中文"></dgu-radio-group>
					<demo-range title="sound" value="80" min="0" max="100" each="5" @callback=${this.setVolume}></demo-range>
					<demo-range title="music" value="80" min="0" max="100" each="5" @callback=${this.setVolume}></demo-range>
				</demo-scroll-container>
			</demo-tab-list>

			<demo-scroll-float title=${t('control')}>
				<p>${t('control')} content~~</p>
				${unsafeHTML(h200)}
			</demo-scroll-float>
		</demo-tab-setting>`;
	}

	changeSelector(_e: CustomEvent) {}
	changeFullScreen(_e: CustomEvent) {}
	setVolume(_e: CustomEvent) {}

	captureInput(ip: Input): boolean {
		if (NO(ip)) {
			AlertPanelConfirmExit(this);
			return true;
		}
		return false;
	}
}
register(SettingPanel);

// keep the AlertPanel import lazy to avoid a circular import at module load
import { AlertPanel } from 'domgameui';
function AlertPanelConfirmExit(panel: SettingPanel) {
	AlertPanel.confirm(html`${t('exit')}?`).then(
		(r) => {
			if (r) panel.close();
		},
		() => {}
	);
}
