import { LitElement } from 'lit';

export class RootScreen extends LitElement {
  static readonly tag = 'dgu-root';
  protected createRenderRoot(): HTMLElement { return this; }
}

if (!customElements.get(RootScreen.tag)) customElements.define(RootScreen.tag, RootScreen);
