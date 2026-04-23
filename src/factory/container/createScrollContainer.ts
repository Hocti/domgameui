import { html, TemplateResult } from 'lit';
import { property, query } from 'lit/decorators.js';
import { Input, UDLRpressing } from 'controlwrap';
import { UIParentBase } from '../../base/UIParentBase';
import type { UIChild, UIParent, UIParentRoot } from '../../interface/UIInterface';
import { getParent, getRoot, setParentsCursorToMe } from '../../util/parent';
import { register, captureChildren, withStyles } from '../shared';
import { clamp } from '../../util/misc';
import type { FactoryBaseConfig } from '../../types';

export interface ScrollContainerConfig extends FactoryBaseConfig<{ scrollTop: number }> {
  render?: (ctx: { content: DocumentFragment }) => TemplateResult<1>;
  scrollFloat?: boolean;
  scrollDisplayBlock?: number;
}

export function createScrollContainer(cfg: ScrollContainerConfig) {
  const useFloat = cfg.scrollFloat ?? false;
  const block = cfg.scrollDisplayBlock ?? 0;

  class Scroll extends UIParentBase implements UIChild {
    static readonly tag = cfg.tag;

    @property({ type: Boolean }) scrollable: boolean = true;
    @property({ type: Number }) scrollFloatSpeed: number = 2;

    @query('.dgu-scroll-wrapper') wrapper!: HTMLElement;

    private _content: DocumentFragment = document.createDocumentFragment();
    private _captured = false;

    getParent() { return getParent(this); }
    getRoot() { return getRoot(this); }
    setParentsCursorToMe(): void { return setParentsCursorToMe(this); }

    connectedCallback(): void {
      super.connectedCallback();
      if (!this._captured) {
        this._content = captureChildren(this);
        this._captured = true;
      }
      cfg.mounted?.(this);
    }

    setCursor(com?: UIChild, autoActive: boolean = true): void {
      super.setCursor(com, autoActive);
      if (!this.scrollable || useFloat || !this.cursorChild || !this.wrapper) return;
      const WB = this.getBoundingClientRect();
      const targetY = Math.round(
        this.wrapper.scrollTop + this.cursorChild.getBoundingClientRect().top - WB.top
      );
      const containerHeight = WB.bottom - WB.top;
      let newY = this.wrapper.scrollTop;
      const frame = (containerHeight / (block || 1)) * ((block || 1) - 1);
      if (targetY < this.wrapper.scrollTop) newY = targetY;
      else if (targetY > this.wrapper.scrollTop + frame) newY = targetY - frame;
      this.wrapper.scrollTop = clamp(newY, 0, this.wrapper.scrollHeight);
    }

    render() {
      const body = cfg.render
        ? cfg.render({ content: this._content })
        : html`${this._content}` as TemplateResult<1>;
      return withStyles(cfg.styles, html`<div class="dgu-scroll-wrapper" style="height:100%;overflow-y:auto">${body}</div>`);
    }

    captureInput(ip: Input): boolean {
      const r = super.captureInput(ip);
      if (!r && useFloat && this.scrollable) {
        const y = UDLRpressing(ip).y;
        if (y) this.wrapper.scrollTop += y * this.scrollFloatSpeed;
      }
      return r;
    }

    updated(changed: Map<PropertyKey, unknown>): void {
      super.updated(changed);
      cfg.updated?.(this, new Set(Array.from(changed.keys()).map(String)), {
        scrollTop: this.wrapper?.scrollTop ?? 0,
      });
    }
  }
  register(Scroll);
  return Scroll;
}
