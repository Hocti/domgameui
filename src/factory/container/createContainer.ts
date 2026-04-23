import { html, TemplateResult } from 'lit';
import { UIParentBase } from '../../base/UIParentBase';
import type { UIParent, UIChild, UIParentRoot } from '../../interface/UIInterface';
import { getParent, getRoot, setParentsCursorToMe } from '../../util/parent';
import { register, captureChildren, withStyles } from '../shared';
import type { FactoryBaseConfig } from '../../types';

export interface ContainerConfig
  extends FactoryBaseConfig<{}> {
  render?: (ctx: { content: DocumentFragment }) => TemplateResult<1>;
}

export function createContainer(cfg: ContainerConfig) {
  class Container extends UIParentBase implements UIChild {
    static readonly tag = cfg.tag;
    private _content: DocumentFragment = document.createDocumentFragment();
    private _captured = false;

    getParent(): UIParent | undefined { return getParent(this); }
    getRoot(): UIParentRoot | undefined { return getRoot(this); }
    setParentsCursorToMe(): void { return setParentsCursorToMe(this); }

    connectedCallback(): void {
      super.connectedCallback();
      if (!this._captured) {
        this._content = captureChildren(this);
        this._captured = true;
      }
      cfg.mounted?.(this);
    }

    render() {
      const ctx = { content: this._content };
      const content = cfg.render ? cfg.render(ctx) : (html`${this._content}` as TemplateResult<1>);
      return withStyles(cfg.styles, content);
    }

    updated(changed: Map<PropertyKey, unknown>): void {
      super.updated(changed);
      cfg.updated?.(this, new Set(Array.from(changed.keys()).map(String)), {});
    }
  }
  register(Container);
  return Container;
}
