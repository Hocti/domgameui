// domgameui component template — yours after `domgameui add keylisten-button`. Edit freely.
// onListen must be wired to your remap flow (which controllerIndex to listen on is app-specific).
import { DguKeyListenButton, register, html } from 'domgameui';

export class KeyListen extends DguKeyListenButton {
	static readonly tag = 'app-keylisten';

	// TODO: replace with your controlwrap remap call, e.g.
	//   const key = await ControlWrap.getInstance().listenKeyFromControllerIndex(this.controllerIndex);
	//   ControlWrap.getInstance().setMapping(this.controllerIndex, buttonName, key);
	onListen(_buttonName: string): Promise<string> {
		return Promise.reject(new Error('wire onListen() to controlwrap remap'));
	}

	render() {
		return html`<div class="flex items-center justify-between gap-4 px-4 py-2 rounded ${this.active ? 'bg-white/10' : ''}">
			<span>${this.buttonName}${this.content}</span>
			<span class="px-3 py-1 rounded border ${this.listening ? 'animate-pulse border-white' : 'border-white/40'}">
				${this.listening ? 'press a key…' : this.keyName}
			</span>
		</div>`;
	}
}
register(KeyListen);
