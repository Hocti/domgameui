import { TemplateResult } from 'lit';
import { state } from 'lit/decorators.js';
import { Input, YES, NO } from 'controlwrap';
import { UIPanelBase } from '../../base/UIPanelBase';
import { register, withStyles } from '../shared';
import type { FactoryBaseConfig } from '../../types';

export type AlertType = 'alert' | 'confirm' | 'input';

export interface AlertPanelRenderCtx {
  type: AlertType;
  title: DocumentFragment;
  body: DocumentFragment;
  buttons: {
    onYes: () => void;
    onNo: () => void;
    onCancel: () => void;
    withCancel: boolean;
  };
}

export interface AlertPanelConfig extends FactoryBaseConfig<{ type: AlertType }> {
  render: (ctx: AlertPanelRenderCtx) => TemplateResult<1>;
}

export function createAlertPanel(cfg: AlertPanelConfig) {
  class AP extends UIPanelBase {
    static readonly tag = cfg.tag;

    @state() alertType: AlertType = 'alert';
    @state() withCancel: boolean = false;

    private _title: DocumentFragment = document.createDocumentFragment();
    private _body: DocumentFragment = document.createDocumentFragment();
    private _captured = false;

    connectedCallback(): void {
      super.connectedCallback();
      if (!this._captured) {
        // Same rationale as captureChildren in shared.ts: park nodes in a live
        // DocumentFragment (returned by reference, not snapshot-copied) so any
        // pending async directives (e.g. lit-i18n) can still setValue on their
        // marker nodes, and lit-html's ${this._title} / ${this._body} commits
        // via _commitNode instead of _commitIterable.
        const titleEl = this.querySelector('[slot="title"]');
        if (titleEl) {
          while (titleEl.firstChild) this._title.appendChild(titleEl.firstChild);
          titleEl.remove();
        }
        while (this.firstChild) this._body.appendChild(this.firstChild);
        this._captured = true;
      }
      cfg.mounted?.(this);
    }

    private _endAlert = () => {
      dispatchEvent(new Event('Response'));
      this.close();
    };

    private _endConfirm = (yes: boolean) => {
      dispatchEvent(new CustomEvent('Response', { detail: { yes } }));
      this.close();
    };

    private _cancel = () => {
      dispatchEvent(new CustomEvent('Response', { detail: { cancel: true } }));
      this.close();
    };

    private _onYes = () => {
      if (this.alertType === 'alert') this._endAlert();
      else if (this.alertType === 'confirm') this._endConfirm(true);
    };

    private _onNo = () => {
      if (this.alertType === 'alert') this._endAlert();
      else if (this.alertType === 'confirm') this._endConfirm(false);
    };

    render() {
      return withStyles(cfg.styles, cfg.render({
        type: this.alertType,
        title: this._title,
        body: this._body,
        buttons: { onYes: this._onYes, onNo: this._onNo, onCancel: this._cancel, withCancel: this.withCancel },
      }));
    }

    captureInput(ip: Input): boolean {
      if (YES(ip)) { this._onYes(); return true; }
      if (NO(ip)) {
        if (this.withCancel) this._cancel();
        else this._onNo();
        return true;
      }
      return super.captureInput(ip);
    }
  }
  register(AP);
  return AP;
}
