// Text with controller glyphs in it. Write the buttons as `%tokens%` and they become the
// right glyph, in the right font, for whoever is being told:
//
//   <dgu-keytext>請按 %y% + %left% + %L3%</dgu-keytext>
//   <dgu-keytext type="ps">跑要按 %right_trigger% + %L_double_right%</dgu-keytext>
//   <dgu-keytext type="xbox">%dpad_2% %dpad_3% %dpad_6%</dgu-keytext>
//   <dgu-keytext player="0">按 %confirm% 確定</dgu-keytext>
//
// `type` picks the controller family to draw pad buttons in. `player` is a controlwrap
// controller index: the element then resolves *action* names (`%confirm%`, `%attack%`) through
// that player's live mapping and picks the family from their device — so the same sentence
// reads "press Ⓐ" on a pad and "press F" on a keyboard. Directions and stick art never depend
// on either, they come from the shared common sheet.
//
// See keyGlyph.ts for the token vocabulary.
import { html, type TemplateResult } from 'lit-html';
import { DguElement } from '../core/DguElement';
import { captureChildren } from '../core/registry';
import { glyphCtxForPlayer, glyphCtxForType } from './keyGlyphPlayer';
import { renderKeyText } from './keyGlyph';

export class DguKeyText extends DguElement {
	static readonly tag: string = 'dgu-keytext';
	static observedAttributes = ['type', 'player', 'text'];
	static attributeTypes: Record<string, 'boolean' | 'string' | 'number'> = {
		type: 'string',
		player: 'number',
		text: 'string',
	};

	/** Controller family for pad buttons: `xbox` / `xbox360` / `ps` / `switch` / `keyboard`. */
	type?: string;
	/** A controlwrap controller index — resolves action names through that player's mapping. */
	player?: number;
	/** The text to render. Defaults to the element's own text content. */
	text?: string;

	/**
	 * Untranslated source text: the `text` attribute, else whatever was written inside. It reads
	 * the *captured* children — `render()` owns this element's DOM, so its own textContent is
	 * the rendered glyphs by the time anyone asks.
	 */
	protected get source(): string {
		if (this.text !== undefined) return this.text;
		// The HTML parser calls connectedCallback on the start tag, before the text between the
		// tags exists — so an element written literally in markup captured nothing. Take it now,
		// on the first render, while the original nodes are still the only ones here.
		if (!this.content.textContent && this.firstChild) this.content = captureChildren(this);
		return this.content.textContent ?? '';
	}

	/**
	 * Hook for i18n — override to run `source` through `t()`. Kept separate from `source` so a
	 * subclass translates without having to know where the text came from.
	 */
	protected get display(): string {
		return this.source;
	}

	render(): TemplateResult | null {
		const ctx = this.player === undefined ? glyphCtxForType(this.type) : glyphCtxForPlayer(this.player, this.type);
		return html`<span class="dgu-keytext">${renderKeyText(this.display, ctx)}</span>`;
	}
}
