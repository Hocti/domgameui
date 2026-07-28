export class Layer extends HTMLElement {
	static readonly tag = 'dgu-layer';
}

if (!customElements.get(Layer.tag)) customElements.define(Layer.tag, Layer);
