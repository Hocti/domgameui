// Shared vocabulary for the two hint bars. A game has two different things it calls a "hint",
// and they must not be confused:
//
//   • control hints (DguControlHintBar) — "Enter — Confirm", "Esc — Back". They describe the
//     *input scheme*, are the same for a whole screen, and are interactive: clicking a key
//     token sends the button it names.
//   • help hints (DguHelpHintBar) — "Play a quick match against the CPU." They describe the
//     *currently selected control*, change as the cursor moves, and are pure text — no clicks,
//     no cursor, nothing to press.
//
// Both take their text through the same translator hook, so an app wires i18n once.

/**
 * What clicking a control hint does:
 *  - a string — a UI button name routed through the cursor (`'confirm'`, `'cancel'`, `'up'`…);
 *  - `{ button, player }` — the same button, but delivered as *a player's* input for screens
 *    that read `ips.player[i]` themselves (a lobby); `true` = the main controller, or an index;
 *  - a function — anything else (open a panel, toggle fullscreen…).
 */
export type HintAction = string | { button: string; player?: boolean | number } | (() => void);

/** Shorthand for the player-scoped form: `padKey('a', playerAction('confirm'))`. */
export function playerAction(button: string, controllerIndex?: number): HintAction {
	return { button, player: controllerIndex ?? true };
}

/** How hint text becomes display text. Point it at your i18n `t()` — see the README. */
let translator: (text: string) => string = (text) => text;

/**
 * Translate hint text through `fn` (typically the app's `t`) — control-hint labels and the
 * help text of controls alike. Text can then be stored untranslated (marked with `t2`, or as
 * plain keys) and is resolved at render time, so a language change is one re-render.
 */
export function setHintTranslator(fn: (text: string) => string): void {
	translator = fn;
}

/** Run hint text through the configured translator. */
export function hintText(text: string): string {
	return translator(text);
}
