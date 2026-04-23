import { TemplateResult } from 'lit';
import { state } from 'lit/decorators.js';
import { Input, LR, L1R1 } from 'controlwrap';
import { UIParentBase } from '../../base/UIParentBase';
import type { UIChild, UIParent, UIParentRoot } from '../../interface/UIInterface';
import { getParent, getRoot, setParentsCursorToMe } from '../../util/parent';
import { register, withStyles } from '../shared';
import type { FactoryBaseConfig } from '../../types';

export type TabSwitchType = 'shoulder' | 'arrow' | 'none';

export interface TabContainerState {
  currentTabIndex: number;
}

export interface TabContainerRenderCtx extends TabContainerState {
  tabs: Element[];
  switchTab: (id: number) => void;
  nextTab: () => void;
  prevTab: () => void;
  content: DocumentFragment;
}

export interface TabContainerConfig extends FactoryBaseConfig<TabContainerState> {
  render: (ctx: TabContainerRenderCtx) => TemplateResult<1>;
  config?: { loop?: boolean; showLR?: boolean; switchType?: TabSwitchType };
}

export function createTabContainer(cfg: TabContainerConfig) {
  const options = { loop: true, showLR: true, switchType: 'shoulder' as TabSwitchType, ...cfg.config };

  class Tab extends UIParentBase implements UIChild {
    static readonly tag = cfg.tag;

    @state() private currentTabIndex: number = 0;
    tabs: Element[] = [];
    private _content: DocumentFragment = document.createDocumentFragment();
    private _captured = false;

    getParent() { return getParent(this); }
    getRoot() { return getRoot(this); }
    setParentsCursorToMe(): void { return setParentsCursorToMe(this); }

    connectedCallback(): void {
      super.connectedCallback();
      if (!this._captured) {
        this.tabs = Array.from(this.children);
        // See captureChildren in shared.ts: park in a live DocumentFragment so
        // async directives inside tabs (e.g. lit-i18n) can still commit, and
        // lit-html takes the single-node _commitNode path on ${content}.
        while (this.firstChild) this._content.appendChild(this.firstChild);
        this._captured = true;
      }
      cfg.mounted?.(this);
    }

    switchTab = (id: number): void => {
      const t = this.tabs.length;
      if (id < 0) id = options.loop ? t - 1 : this.currentTabIndex;
      else if (id >= t) id = options.loop ? 0 : this.currentTabIndex;
      this.currentTabIndex = id;
    };
    nextTab = (): void => this.switchTab(this.currentTabIndex + 1);
    prevTab = (): void => this.switchTab(this.currentTabIndex - 1);

    render() {
      return withStyles(cfg.styles, cfg.render({
        currentTabIndex: this.currentTabIndex,
        tabs: this.tabs,
        switchTab: this.switchTab,
        nextTab: this.nextTab,
        prevTab: this.prevTab,
        content: this._content,
      }));
    }

    updated(changed: Map<PropertyKey, unknown>): void {
      super.updated(changed);
      cfg.updated?.(this, new Set(Array.from(changed.keys()).map(String)), {
        currentTabIndex: this.currentTabIndex,
      });
    }

    captureInput(ip: Input): boolean {
      let num = 0;
      if (options.switchType === 'shoulder') num = L1R1(ip);
      else if (options.switchType === 'arrow') num = LR(ip);
      if (num === -1) { this.prevTab(); return true; }
      if (num === 1) { this.nextTab(); return true; }
      return super.captureInput(ip);
    }
  }
  register(Tab);
  return Tab;
}
