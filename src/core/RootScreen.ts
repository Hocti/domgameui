export class RootScreen extends HTMLElement {
	static readonly tag = 'dgu-root';
}

if (!customElements.get(RootScreen.tag)) customElements.define(RootScreen.tag, RootScreen);
