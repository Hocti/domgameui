import { TemplateResult } from 'lit';
import { property } from 'lit/decorators.js';
import { Input, LR, YES } from 'controlwrap';
import { UISelectableBase } from '../../base/UISelectableBase';
import { register, captureChildren, hitArea, withStyles, HitAreaOptions } from '../shared';
import type { FactoryBaseConfig, ComponentStateCommon } from '../../types';

export interface SelectorState extends ComponentStateCommon {
  value: string;
  options: string[];
}
export interface SelectorRenderCtx extends SelectorState {
  content: DocumentFragment;
  hitArea: (opts?: HitAreaOptions) => TemplateResult<1>;
}
export interface SelectorConfig extends FactoryBaseConfig<SelectorState> {
  render: (ctx: SelectorRenderCtx) => TemplateResult<1>;
}

export function createSelector(cfg: SelectorConfig) {
  class Sel extends UISelectableBase {
    static readonly tag = cfg.tag;
    @property({ type: String }) value: string = '';
    optionArray: string[] = [];

    private _content: DocumentFragment = document.createDocumentFragment();
    private _captured = false;

    connectedCallback(): void {
      super.connectedCallback();
      if (!this._captured) {
        this._content = captureChildren(this);
        this.optionArray = (this.getAttribute('options') ?? '').split(',').filter(Boolean);
        const initValue = this.getAttribute('value');
        if (!initValue || this.optionArray.indexOf(initValue) === -1) {
          this.value = this.optionArray[0] ?? '';
        } else {
          this.value = initValue;
        }
        this._captured = true;
      }
      cfg.mounted?.(this);
    }

    add(delta: -1 | 1): void {
      let id = this.optionArray.indexOf(this.value) + delta;
      if (id < 0) id = this.optionArray.length - 1;
      else if (id >= this.optionArray.length) id = 0;
      this.value = this.optionArray[id];
    }

    render() {
      return withStyles(cfg.styles, cfg.render({
        active: this.active, lock: this.lock, unselectable: this.unselectable,
        value: this.value, options: this.optionArray, content: this._content, hitArea,
      }));
    }

    updated(changed: Map<PropertyKey, unknown>): void {
      super.updated(changed);
      if (changed.has('value') && changed.get('value') !== undefined) {
        this.dispatchEvent(new CustomEvent('callback', { detail: { value: this.value } }));
      }
      cfg.updated?.(this, new Set(Array.from(changed.keys()).map(String)), {
        active: this.active, lock: this.lock, unselectable: this.unselectable,
        value: this.value, options: this.optionArray,
      });
    }

    captureInput(ip: Input): boolean {
      const lr = LR(ip);
      if (lr) { this.add(lr as -1 | 1); return true; }
      if (YES(ip)) { this.add(1); return true; }
      return false;
    }
  }
  register(Sel);
  return Sel;
}
