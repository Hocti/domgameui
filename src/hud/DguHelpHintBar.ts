// Help hints: the line that explains *what the currently selected control does* — "Play a
// quick match against the CPU", "Locked until you finish the tutorial". It follows the cursor
// and is **pure text**: no click targets, no cursor of its own, nothing to press. (The other
// kind of hint — which button does what — is DguControlHintBar, and that one is clickable.)
//
// The text comes from the control: `help` (or `lockhelp` while locked) on any DguControl, read
// through `getHelp()`. It is stored untranslated and run through the shared hint translator at
// render time, so a language switch is one re-render. A `%token%` in it is drawn as the key of
// the device the control hints name (`hintGlyphCtx()`), and re-dressed when the player picks up
// another device.
import { html, type TemplateResult } from 'lit-html';
import { DguElement } from '../core/DguElement';
import { UIMaster } from '../core/UIMaster';
import type { UISelectable } from '../interface/UIInterface';
import { hintText } from './hints';
import { hintGlyphCtx, watchHintDevice } from './hintDevice';
import { onHintsChanged } from './hintSource';
import { renderKeyText, type GlyphCtx } from './keyGlyph';

/** Read the help text off a selected control (interface-optional, so anything may supply it). */
function helpOf(com?: UISelectable): string {
	if (!com) return '';
	return (typeof com.getHelp === 'function' ? com.getHelp() : com.help) ?? '';
}

/**
 * Base for a help-hint bar. Mount it in the foreground layer (`uim.showFG(...)`); it listens
 * to the UIMaster's `activeComponent` event and re-reads the selection's help text on every
 * cursor move. Subclass for looks — override `render()`, printing `this.text` (already
 * translated) through `renderKeyText(this.text, this.glyphCtx())`.
 */
export abstract class DguHelpHintBar extends DguElement {
	/** Shown when nothing is selected, or the selection says nothing. Untranslated. */
	fallback: string = '';
	/** Hide the element entirely while there is nothing to say. */
	hideWhenEmpty: boolean = true;

	/** Current help text, untranslated (see `text` for what to render). */
	protected raw: string = '';

	/** Current help text, translated — what a subclass `render()` should print. */
	protected get text(): string {
		return this.raw ? hintText(this.raw) : '';
	}

	/** The device whose keys a `%token%` names: the one the control hints name. */
	protected glyphCtx(): GlyphCtx {
		return hintGlyphCtx();
	}

	private stopHints?: () => void;

	connectedCallback(): void {
		super.connectedCallback();
		if (UIMaster.hasInstance) UIMaster.instance.addEventListener('activeComponent', this.onActiveComponent);
		watchHintDevice();
		this.stopHints = onHintsChanged(() => this.requestUpdate());
		this.refresh();
	}

	disconnectedCallback(): void {
		super.disconnectedCallback();
		if (UIMaster.hasInstance) UIMaster.instance.removeEventListener('activeComponent', this.onActiveComponent);
		this.stopHints?.();
		this.stopHints = undefined;
	}

	private onActiveComponent = (): void => {
		this.refresh();
	};

	/**
	 * Re-read the selection's help text. Called on every cursor move; call it yourself after
	 * changing a control's `help` while it is the selected one.
	 */
	refresh(): void {
		const next = helpOf(UIMaster.hasInstance ? UIMaster.instance.activeComponent : undefined) || this.fallback;
		if (next === this.raw) return;
		this.raw = next;
		if (this.hideWhenEmpty) {
			if (this.raw) this.show();
			else this.hide();
		}
		this.requestUpdate();
	}

	render(): TemplateResult | null {
		return html`<div class="dgu-help-hint">${renderKeyText(this.text, this.glyphCtx())}</div>`;
	}
}
