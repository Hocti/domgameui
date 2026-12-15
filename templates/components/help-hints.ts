// domgameui component template — this file is yours after `domgameui add help-hints`.
// The help-hint line: what the *currently selected* control does. It follows the cursor and is
// pure text — no click targets. Controls supply it with `help="…"` (and `lockhelp="…"` for why
// a locked one is locked); the text is translated by the shared hint translator at render time,
// and a `%token%` in it is drawn as the key of the device in hand (`glyphCtx()`).
// (For "which button does what", see the `control-hints` template — that one is clickable.)
import { DguHelpHintBar, register, html, renderKeyText } from 'domgameui';

export class HelpHints extends DguHelpHintBar {
	static readonly tag = 'app-helphints';
	/** Say something rather than blink out of existence between selections. */
	fallback = '';
	hideWhenEmpty = true;

	render() {
		return html`<div class="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center">
			<p class="max-w-[48rem] px-6 text-center text-sm leading-relaxed text-white/60">
				${renderKeyText(this.text, this.glyphCtx())}
			</p>
		</div>`;
	}
}
register(HelpHints);

/** Create the line (mount it with `uim.showFG(...)`); it then updates itself. */
export function createHelpHints(): HelpHints {
	return document.createElement(HelpHints.tag) as HelpHints;
}
