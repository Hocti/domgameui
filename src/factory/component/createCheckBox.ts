import { TemplateResult } from 'lit';
import { property } from 'lit/decorators.js';
import { Input, YES } from 'controlwrap';
import { UISelectableBase } from '../../base/UISelectableBase';
import { register, captureChildren, hitArea, withStyles, HitAreaOptions } from '../shared';
import type { FactoryBaseConfig, ComponentStateCommon } from '../../types';

export interface CheckBoxState extends ComponentStateCommon { value: boolean; }
export interface CheckBoxRenderCtx extends CheckBoxState {
  content: DocumentFragment;
  hitArea: (opts?: HitAreaOptions) => TemplateResult<1>;
}
export interface CheckBoxConfig extends FactoryBaseConfig<CheckBoxState> {
  render: (ctx: CheckBoxRenderCtx) => TemplateResult<1>;
}

export function createCheckBox(cfg: CheckBoxConfig) {
  class CB extends UISelectableBase {
    static readonly tag = cfg.tag;
    @property({ type: Boolean, reflect: true }) value: boolean = false;

    private _content: DocumentFragment = document.createDocumentFragment();
    private _captured = false;

    connectedCallback(): void {
      super.connectedCallback();
      if (!this._captured) { this._content = captureChildren(this); this._captured = true; }
      cfg.mounted?.(this);
    }

    render() {
      return withStyles(cfg.styles, cfg.render({
        active: this.active, lock: this.lock, unselectable: this.unselectable,
        value: this.value, content: this._content, hitArea,
      }));
    }

    firstUpdated(): void {
      const target = this.querySelector('.dgu-hit') ?? this;
      target.addEventListener('click', () => {
        if (!this.lock && !this.unselectable) this.value = !this.value;
      });
    }

    updated(changed: Map<PropertyKey, unknown>): void {
      super.updated(changed);
      if (changed.has('value') && changed.get('value') !== undefined) {
        this.dispatchEvent(new CustomEvent('callback', { detail: { value: this.value } }));
      }
      cfg.updated?.(this, new Set(Array.from(changed.keys()).map(String)), {
        active: this.active, lock: this.lock, unselectable: this.unselectable, value: this.value,
      });
    }

    captureInput(ip: Input): boolean {
      if (YES(ip)) { this.value = !this.value; return true; }
      return false;
    }
  }
  register(CB);
  return CB;
}
