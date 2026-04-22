import { LitElement } from 'lit';

export class Layer extends LitElement {
  static readonly tag = 'dgu-layer';
  protected createRenderRoot(): HTMLElement { return this; }
}

if (!customElements.get(Layer.tag)) customElements.define(Layer.tag, Layer);
