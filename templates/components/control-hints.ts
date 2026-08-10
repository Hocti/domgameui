// domgameui component template — this file is yours after `domgameui add control-hints`.
//
// The control-hint bar: which button does what, right here. You do not push a list at it —
// the bar walks out from whatever the cursor is on and asks each level what it accepts
// (`getHints()` on a control, a container, a screen), then names the keys of the one device in
// use. So a toggle can say "Toggle" where a button says "Confirm", and a keyboard player is
// never shown a gamepad's buttons. What is below is only the *looks*.
//
// Its key tokens are also mouse targets — clicking the Enter cap sends `confirm` exactly as
// pressing Enter does. (For the other kind of hint — what the *selected* control does — see
// `help-hints`.)
//
// i18n: labels are stored untranslated and resolved at render time by the translator hook,
// so a language switch only has to re-render. Wire it once (see setHintTranslator below).
import {
	DguControlHintBar,
	register,
	setHintTranslator,
	html,
	renderKeyName,
	hintGlyphCtx,
	type ControlHintGroup,
	type ControlHintToken,
	type HintEntry,
} from 'domgameui';
// import { t, t2 } from '../i18n';   // ← your app's i18n; t2 only marks a string for extraction
const t = (s: string) => s;
const t2 = (s: string) => s;

setHintTranslator(t);

/**
 * What every screen gets unless something nearer the cursor says otherwise.
 *
 * Keep it short. A hint is optional — moving the cursor is deliberately absent, because a pad
 * player already knows what the stick does, and a legend that lists everything is one nobody
 * reads. A screen opts out of one of these with `{ action: 'cancel', show: false }`.
 */
const DEFAULTS: HintEntry[] = [
	{ action: 'confirm', label: t2('Confirm') },
	{ action: 'cancel', label: t2('Back') },
];

export class ControlHints extends DguControlHintBar {
	static readonly tag = 'app-controlhints';
	protected defaults = DEFAULTS;

	/** `token.name` is a concrete key/button name; renderKeyName turns it into the right glyph. */
	protected renderKey(token: ControlHintToken, index: number) {
		return html`<span>${renderKeyName(token.name, hintGlyphCtx(index))}</span>`;
	}

	protected renderGroup(group: ControlHintGroup) {
		return html`<div
			class="flex items-center gap-5 rounded-full border border-white/10 bg-black/60 px-6 py-2 backdrop-blur"
		>
			${group.entries.map((entry) => this.renderPill(entry, group.index))}
		</div>`;
	}

	private renderPill(entry: HintEntry, index: number) {
		const tokens = this.tokensOf(entry, index);
		if (!tokens) return ''; // this device cannot do it — say nothing rather than name a dead key
		return html`<span class="flex items-center gap-2">
			<kbd
				class="flex items-center gap-1 rounded-md border border-white/25 bg-white/10 px-2 py-0.5
					text-sm font-semibold"
			>
				${tokens.map((token) => this.renderKeyToken(token, index))}
			</kbd>
			<span class="text-sm text-white/70">${t(entry.label)}</span>
		</span>`;
	}

	render() {
		const groups = this.groups();
		// Empty, not null: DguElement skips a null render, which would leave the last screen's
		// legend on a screen that wants none. One group per person — a couch lobby gets several.
		if (groups.length === 0) return html``;
		return html`<div
			class="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-3 pb-4"
		>
			${groups.map((group) => this.renderGroup(group))}
		</div>`;
	}
}
register(ControlHints);

let bar: ControlHints | undefined;

/** Create the bar (mount it with `uim.showFG(...)`, then keep the reference). */
export function createControlHints(): ControlHints {
	bar = document.createElement(ControlHints.tag) as ControlHints;
	return bar;
}

/**
 * Manual override, for the few gestures no element owns ("hold Start to leave"). Everything else
 * belongs in a `getHints()` next to the code that handles the press — a list set here goes stale
 * the moment the screen changes and nothing will tell you.
 */
export const controlHints = {
	show(items?: HintEntry[]): void {
		if (!bar) return;
		items ? bar.set(items) : bar.reset();
		bar.show();
	},
	hide(): void {
		bar?.hide();
	},
};
