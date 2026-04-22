import { html, TemplateResult } from 'lit';
import { property } from 'lit/decorators.js';
import type { Input } from 'controlwrap';
import { UIChildBase } from '../base/UIChildBase';
import { register } from '../factory/shared';

export class ShortCutButton extends UIChildBase {
  static readonly tag = 'dgu-shortcut';

  @property({ type: String }) buttonName: string = '';
  @property({ type: Function }) callback?: (ip: Input) => boolean;

  firstUpdated(): void {
    if (this.buttonName === '') {
      this.getParent()?.bindButton(this.buttonName, this.callback);
    }
  }

  render(): TemplateResult<1> {
    return html`<button @click=${this.callback}><slot></slot></button>`;
  }
}

register(ShortCutButton);
