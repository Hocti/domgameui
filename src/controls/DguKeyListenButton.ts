import { html, type TemplateResult } from 'lit-html';
import { Input, YES } from 'controlwrap';
import { DguControl } from './DguControl';
import type { HintEntry } from '../hud/hintSource';

/**
 * A remap button: while listening it swallows all input, waits for the app to resolve a new key
 * (via {@link onListen}), applies it through {@link onRebound} and fires a `callback` event.
 * Subclasses must implement `onListen`.
 *
 * **The owner must re-render on `callback`.** The row draws whatever its `key-name` binding last
 * said, and *only* that — it deliberately does not write the new key into `keyName` itself, even
 * though it knows it. lit-html skips an attribute whose value equals the one it last committed,
 * so a row that quietly moved on from its binding can never be told to move back: bind `KeyW`,
 * let the row put `KeyQ` on itself, then reset the mapping to `KeyW`, and lit compares `KeyW`
 * against the `KeyW` it committed, writes nothing, and the row keeps showing `KeyQ` for the rest
 * of its life. That is what made "Reset to default" look dead on a panel that forgot the
 * `@callback` wiring — the mapping really had been reset; only the rows were lying about it.
 *
 * Keeping the binding the single source of truth also means a rebind the app *refuses*
 * (`setMapping` rejecting a reserved key) shows the key that is really bound, not the one that
 * was asked for.
 */
export abstract class DguKeyListenButton extends DguControl {
	static readonly tag: string = 'dgu-key-listen-button';

	// Both are *live*: a remap list is usually one set of rows rebound to another mapping (the
	// next keyboard seat, another pad), and lit-html reuses the same elements across that
	// re-render — parsing once on connect left every row showing the first device's keys.
	// They also need their own branch because the generic DguElement path would write a
	// `key-name` property rather than `keyName`.
	static observedAttributes = [...DguControl.observedAttributes, 'button-name', 'key-name'];

	listening = false;
	buttonName = '';
	keyName = '';
	private _parsed = false;

	attributeChangedCallback(name: string, old: string | null, value: string | null): void {
		if (name === 'button-name' || name === 'key-name') {
			if (name === 'button-name') this.buttonName = value ?? '';
			else this.keyName = value ?? '';
			this._parsed = true; // connectedCallback must not overwrite this with a stale read
			this.requestUpdate();
			return;
		}
		super.attributeChangedCallback(name, old, value);
	}

	connectedCallback(): void {
		super.connectedCallback();
		if (!this._parsed) {
			this.buttonName = this.getAttribute('button-name') ?? '';
			this.keyName = this.getAttribute('key-name') ?? '';
			this._parsed = true;
		}
	}

	/** Start listening; resolve with the new keyName, reject to cancel. */
	abstract onListen(buttonName: string): Promise<string>;

	/**
	 * Hook after a successful rebind (e.g. call setMapping / dedupe). Default no-op.
	 * This is where the new key is *applied*; the row itself only ever displays what comes
	 * back down the `key-name` binding afterwards — see the class comment.
	 */
	onRebound(_buttonName: string, _keyName: string): void {}

	// A remap row is a button like any other, so it is clickable like any other. It is not a
	// DguButton (a press here starts a listen rather than firing a callback), which is exactly
	// why the click has to be wired here — inheriting from DguControl brought no click with it,
	// and the row was the one control in a settings panel a mouse could not operate.
	protected firstUpdated(): void {
		const target = this.querySelector('.dgu-hit') ?? this;
		target.addEventListener('click', () => {
			if (this.lock || this.unselectable) return;
			this.active = true; // a click is also a selection, as it is on every other control
			this.startListen();
		});
	}

	/** Begin waiting for the new key. No-op while a listen is already running. */
	startListen(): void {
		if (this.listening) return;
		this.listening = true;
		this.requestUpdate();
		this.onListen(this.buttonName).then(
			(keyName) => {
				this.listening = false;
				// `keyName` is applied, not adopted — see the class comment. The re-render the
				// owner does on `callback` is what puts it on screen, through the binding.
				this.onRebound(this.buttonName, keyName);
				this.requestUpdate();
				this.dispatchEvent(new CustomEvent('callback', { detail: { buttonName: this.buttonName, keyName } }));
			},
			() => {
				this.listening = false;
				this.requestUpdate();
			}
		);
	}

	/**
	 * While listening the row swallows everything, so *no* hint is true then — not even the
	 * screen's Back. `null` is the way to say that; `[]` would let the outer levels speak.
	 */
	getHints(): HintEntry[] | null {
		if (this.listening) return null;
		return [{ action: 'confirm', label: 'Rebind', show: !this.lock }];
	}

	captureInput(ip: Input): boolean {
		// Everything is swallowed while listening — including the press that *ends* the listen.
		// The key the player is assigning is also, usually, a key that does something in this
		// menu: Escape cancels the listen, and if that same Escape went on to the panel it would
		// close it too (and its parent after that, on a key held long enough to repeat).
		if (this.listening) return true;
		if (YES(ip)) {
			this.startListen();
			return true;
		}
		return false;
	}

	render(): TemplateResult | null {
		return html`<button>${this.listening ? '…' : this.keyName}${this.content}</button>`;
	}
}
