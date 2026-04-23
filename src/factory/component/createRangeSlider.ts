import { TemplateResult } from 'lit';
import { property } from 'lit/decorators.js';
import { Input, LR, UDLRpressing } from 'controlwrap';
import { UISelectableBase } from '../../base/UISelectableBase';
import { register, captureChildren, hitArea, withStyles, HitAreaOptions } from '../shared';
import { clamp } from '../../util/misc';
import type { FactoryBaseConfig, ComponentStateCommon } from '../../types';

export interface RangeSliderState extends ComponentStateCommon {
  value: number;
  min: number;
  max: number;
  each: number;
}
export interface RangeSliderRenderCtx extends RangeSliderState {
  content: DocumentFragment;
  hitArea: (opts?: HitAreaOptions) => TemplateResult<1>;
}
export interface RangeSliderConfig extends FactoryBaseConfig<RangeSliderState> {
  render: (ctx: RangeSliderRenderCtx) => TemplateResult<1>;
  useFloat?: boolean;
}

export function createRangeSlider(cfg: RangeSliderConfig) {
  class RS extends UISelectableBase {
    static readonly tag = cfg.tag;
    @property({ type: Number }) value: number = 0;
    @property({ type: Number }) min: number = 0;
    @property({ type: Number }) max: number = 100;
    @property({ type: Number }) each: number = 1;

    private _content: DocumentFragment = document.createDocumentFragment();
    private _captured = false;

    connectedCallback(): void {
      super.connectedCallback();
      if (!this._captured) { this._content = captureChildren(this); this._captured = true; }
      cfg.mounted?.(this);
    }

    add(delta: -1 | 1): void {
      const nv = clamp(this.value + delta * this.each, this.min, this.max);
      if (nv !== this.value) this.value = nv;
    }

    render() {
      return withStyles(cfg.styles, cfg.render({
        active: this.active, lock: this.lock, unselectable: this.unselectable,
        value: this.value, min: this.min, max: this.max, each: this.each,
        content: this._content, hitArea,
      }));
    }

    updated(changed: Map<PropertyKey, unknown>): void {
      super.updated(changed);
      if (changed.has('value') && changed.get('value') !== undefined) {
        this.dispatchEvent(new CustomEvent('callback', { detail: { value: this.value } }));
      }
      cfg.updated?.(this, new Set(Array.from(changed.keys()).map(String)), {
        active: this.active, lock: this.lock, unselectable: this.unselectable,
        value: this.value, min: this.min, max: this.max, each: this.each,
      });
    }

    captureInput(ip: Input): boolean {
      if (cfg.useFloat) {
        const { x } = UDLRpressing(ip);
        if (x !== 0) { this.add(x as -1 | 1); return true; }
      } else {
        const lr = LR(ip);
        if (lr) { this.add(lr as -1 | 1); return true; }
      }
      return super.captureInput(ip);
    }
  }
  register(RS);
  return RS;
}
