import { html, type TemplateResult } from 'lit-html';
import { Input, LR, L1R1 } from 'controlwrap';
import { DguContainer } from './DguContainer';
import { getUIChildren, isInInactiveTab } from '../util/parent';
import { isUIChild, UIChild } from '../interface/UIInterface';
import { currentParticipant, withParticipant, type ParticipantId } from '../core/participants';
import { releaseActive, seatSelectionIfEmpty } from '../core/activeComponent';
import type { HintEntry } from '../hud/hintSource';

export type TabSwitchType = 'shoulder' | 'arrow' | 'none';

export interface TabRenderCtx {
	tab: Element;
	index: number;
	isActive: boolean;
	switchTab: (id: number) => void;
}
export interface PrevRenderCtx {
	prevTab: () => void;
	currentTabIndex: number;
	total: number;
}
export interface NextRenderCtx {
	nextTab: () => void;
	currentTabIndex: number;
	total: number;
}
export interface TabContainerRenderCtx {
	currentTabIndex: number;
	prev: TemplateResult;
	tabs: TemplateResult;
	next: TemplateResult;
	activeTab: Element | undefined;
	total: number;
}

/**
 * Tabbed container. Only the active tab is exposed to cursor logic; inactive tabs live
 * in a hidden stash sibling (kept connected so they survive switches). Subclasses override
 * the four `render*` methods for looks; the orchestration + stash is ported verbatim.
 */
export abstract class DguTabContainer extends DguContainer {
	static readonly tag: string = 'dgu-tab';

	loop: boolean = true;
	switchType: TabSwitchType = 'shoulder';

	protected currentTabIndex: number = 0;
	tabs: Element[] = [];
	private _tabsCaptured = false;
	private _selectFirstAfterSwitch?: ParticipantId;

	connectedCallback(): void {
		if (!this._tabsCaptured) {
			this.tabs = Array.from(this.children); // snapshot before super captures children
			this._tabsCaptured = true;
		}
		super.connectedCallback();
	}

	// Only the active tab is traversable — hidden tabs must stay out of the cursor.
	override getChildren(renew: boolean = false): UIChild[] {
		if (renew) {
			const active = this.tabs[this.currentTabIndex];
			if (!active) this.uiChildren = [];
			else if (isUIChild(active)) this.uiChildren = [active as unknown as UIChild];
			else this.uiChildren = getUIChildren(active);
		}
		return this.uiChildren;
	}

	switchTab = (id: number): void => {
		const t = this.tabs.length;
		if (id < 0) id = this.loop ? t - 1 : this.currentTabIndex;
		else if (id >= t) id = this.loop ? 0 : this.currentTabIndex;
		if (id === this.currentTabIndex) return;
		this.currentTabIndex = id;
		// After the switch renders, focus the new tab's first option. Without this the cursor
		// is left pointing at the old tab's (now-detached) child, UIMaster clears the active
		// component, and the *next* prev/next press is eaten by the "auto-select first on tap"
		// fallback instead of switching — so a tab change appeared to need two presses.
		this._selectFirstAfterSwitch = currentParticipant();
		this.requestUpdate();
	};
	/** Which tab is showing (index into {@link tabs}). Change it with {@link switchTab}. */
	get activeTabIndex(): number {
		return this.currentTabIndex;
	}
	nextTab = (): void => this.switchTab(this.currentTabIndex + 1);
	prevTab = (): void => this.switchTab(this.currentTabIndex - 1);

	protected updated(): void {
		for (const child of this.uiChildren) {
			if (isInInactiveTab(child as unknown as Element)) releaseActive(child);
		}
		super.updated(); // renews children to the now-active tab + clears the stale cursor
		const pid = this._selectFirstAfterSwitch;
		if (pid !== undefined) {
			this._selectFirstAfterSwitch = undefined;
			this.selectFirstOfActiveTab(pid, this.currentTabIndex);
			seatSelectionIfEmpty(this);
		}
	}

	/** Activate the first selectable of the freshly-switched tab (retry until its DOM settles). */
	private selectFirstOfActiveTab(pid: ParticipantId, tab: number, tries = 0): void {
		if (!this.isConnected || isInInactiveTab(this) || tab !== this.currentTabIndex) return;
		this.getChildren(true);
		if (withParticipant(pid, () => this.findAndActiveFirstSelectable())) return;
		if (tries < 5) requestAnimationFrame(() => this.selectFirstOfActiveTab(pid, tab, tries + 1));
	}

	/**
	 * Which keys walk the tabs, said by the thing that reads them. A single tab is not a choice,
	 * so it gets no hint — the strip is still drawn, but there is nowhere to go.
	 */
	getHints(): HintEntry[] {
		if (this.tabs.length < 2) return [];
		if (this.switchType === 'shoulder') return [{ action: ['prevTab', 'nextTab'], label: 'Switch tab' }];
		if (this.switchType === 'arrow') return [{ action: ['left', 'right'], label: 'Switch tab' }];
		return [];
	}

	captureInput(ip: Input): boolean {
		let num = 0;
		if (this.switchType === 'shoulder') num = L1R1(ip);
		else if (this.switchType === 'arrow') num = LR(ip);
		if (num === -1) {
			this.prevTab();
			return true;
		}
		if (num === 1) {
			this.nextTab();
			return true;
		}
		return super.captureInput(ip);
	}

	//overridable render pieces (subclass styles these)========================

	protected renderTab({ tab, index, isActive, switchTab }: TabRenderCtx): TemplateResult {
		return html`<div
			class="dgu-tab-btn"
			data-active=${isActive}
			style="cursor:pointer;padding:4px 12px;${isActive ? 'border:1px solid currentColor;' : ''}"
			@click=${() => switchTab(index)}
		>
			${(tab as HTMLElement).getAttribute('title') ?? ''}
		</div>`;
	}
	protected renderPrev({ prevTab }: PrevRenderCtx): TemplateResult {
		return html`<a class="dgu-tab-prev" style="cursor:pointer" @click=${prevTab}>◀</a>`;
	}
	protected renderNext({ nextTab }: NextRenderCtx): TemplateResult {
		return html`<a class="dgu-tab-next" style="cursor:pointer" @click=${nextTab}>▶</a>`;
	}
	protected renderContainer({ prev, tabs, next, activeTab }: TabContainerRenderCtx): TemplateResult {
		return html`<div
				class="dgu-tab-bar"
				style="display:flex;align-items:center;justify-content:space-between;gap:1rem"
			>
				${prev}
				<div class="dgu-tab-tabs" style="display:flex;justify-content:center;gap:.5rem">${tabs}</div>
				${next}
			</div>
			${activeTab}`;
	}

	render(): TemplateResult | null {
		const total = this.tabs.length;
		const prev = this.renderPrev({ prevTab: this.prevTab, currentTabIndex: this.currentTabIndex, total });
		const next = this.renderNext({ nextTab: this.nextTab, currentTabIndex: this.currentTabIndex, total });
		const tabs = html`${this.tabs.map((tab, index) =>
			this.renderTab({ tab, index, isActive: index === this.currentTabIndex, switchTab: this.switchTab })
		)}`;
		const activeTab = this.tabs[this.currentTabIndex];
		const inactiveTabs = this.tabs.filter((_, i) => i !== this.currentTabIndex);

		// active tab committed via ${activeTab}; the rest kept connected in a hidden stash
		// so they survive switches, and getChildren() keeps them out of cursor traversal.
		return html`
			${this.renderContainer({ currentTabIndex: this.currentTabIndex, prev, tabs, next, activeTab, total })}
			<div data-dgu-tab-stash hidden inert aria-hidden="true">${inactiveTabs}</div>
		`;
	}
}
