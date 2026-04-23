import { TemplateResult } from 'lit';
import { Input, YES } from 'controlwrap';
import { UISelectableBase } from '../../base/UISelectableBase';
import { register, captureChildren, hitArea, withStyles, HitAreaOptions } from '../shared';
import type { FactoryBaseConfig, ComponentStateCommon } from '../../types';

export interface ButtonState extends ComponentStateCommon {}
export interface ButtonRenderCtx extends ButtonState {
  content: DocumentFragment;
  hitArea: (opts?: HitAreaOptions) => TemplateResult<1>;
}

export interface ButtonConfig extends FactoryBaseConfig<ButtonState> {
  render: (ctx: ButtonRenderCtx) => TemplateResult<1>;
  onPress?: (el: HTMLElement) => boolean;
}

export function createButton(cfg: ButtonConfig) {
  class Btn extends UISelectableBase {
    static readonly tag = cfg.tag;

    private _content: DocumentFragment = document.createDocumentFragment();
    private _captured = false;

    connectedCallback(): void {
      super.connectedCallback();
      if (!this._captured) {
        this._content = captureChildren(this);
        this._captured = true;
      }
      cfg.mounted?.(this);
    }

    doPress(): boolean {
      if (this.unselectable) return false;
      if (this.lock) return false;
      if (cfg.onPress) return cfg.onPress(this);
      this.dispatchEvent(new Event('callback'));
      return true;
    }

    render() {
      return withStyles(cfg.styles, cfg.render({
        active: this.active,
        lock: this.lock,
        unselectable: this.unselectable,
        content: this._content,
        hitArea,
      }));
    }

    firstUpdated(): void {
      const target = this.querySelector('.dgu-hit') ?? this;
      target.addEventListener('click', () => this.doPress());
    }

    updated(changed: Map<PropertyKey, unknown>): void {
      super.updated(changed);
      cfg.updated?.(this, new Set(Array.from(changed.keys()).map(String)), {
        active: this.active,
        lock: this.lock,
        unselectable: this.unselectable,
      });
    }

    captureInput(ip: Input): boolean {
      if (YES(ip)) { this.doPress(); return true; }
      return false;
    }
  }
  register(Btn);
  return Btn;
}
