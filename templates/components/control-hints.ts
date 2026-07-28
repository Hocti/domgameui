// domgameui component template — this file is yours after `domgameui add control-hints`.
// The control-hint bar: which button does what on this screen. Its key tokens are also mouse
// targets — clicking "Enter" sends `confirm` exactly as pressing Enter does.
// (For the other kind of hint — what the *selected* control does — see `help-hints`.)
//
// i18n: labels are stored untranslated and resolved at render time by the translator hook,
// so a language switch only has to re-render. Wire it once (see setHintTranslator below).
import { DguControlHintBar, register, setHintTranslator, html, type ControlHint, type HintAction } from 'domgameui';
// import { t, t2 } from '../i18n';   // ← your app's i18n; t2 only marks a string for extraction
const t = (s: string) => s;
const t2 = (s: string) => s;

setHintTranslator(t);

/** A key token: the cap text plus the button clicking it should send. */
type Key = { text: string; action?: HintAction };
const key = (text: string, action?: HintAction): Key => ({ text, action });

const DEFAULTS: ControlHint<Key>[] = [
	{ label: t2('Move'), keys: [key('↑', 'up'), key('↓', 'down')] },
	{ label: t2('Confirm'), keys: key('Enter'), action: 'confirm' },
	{ label: t2('Back'), keys: key('Esc'), action: 'cancel' },
];

export class ControlHints extends DguControlHintBar<Key> {
	static readonly tag = 'app-controlhints';
	protected defaults = DEFAULTS;
	protected items = DEFAULTS;

	protected renderKey(k: Key) {
		return html`<span>${k.text}</span>`;
	}

	render() {
		return html`<div class="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center pb-4">
			<div class="flex items-center gap-5 rounded-full border border-white/10 bg-black/60 px-6 py-2 backdrop-blur">
				${this.items.map(
					(item) => html`<span class="flex items-center gap-2">
						<kbd
							class="flex items-center gap-1 rounded-md border border-white/25 bg-white/10 px-2 py-0.5
								text-sm font-semibold"
						>
							${this.keysOf(item).map((k) => this.renderKeyToken(k, item))}
						</kbd>
						<span class="text-sm text-white/70">${t(item.label)}</span>
					</span>`
				)}
			</div>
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

export const controlHints = {
	show(items?: ControlHint<Key>[]): void {
		if (!bar) return;
		items ? bar.set(items) : bar.reset();
		bar.show();
	},
	hide(): void {
		bar?.hide();
	},
};
