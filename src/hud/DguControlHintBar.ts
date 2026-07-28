// Control hints: the "Enter — Confirm / Esc — Back" legend games park at the bottom of the
// screen. It describes the *input scheme* of the current screen, and it is interactive —
// every key token is also a mouse target: clicking one sends the button it names, so a
// mouse-only player can drive a UI that was designed around a pad (UIMaster.sendUITap).
// For the other kind of hint — what the selected control *does* — see DguHelpHintBar.
// Looks are the app's: subclass, override render()/renderKey(), keep the plumbing.
import { html, type TemplateResult } from 'lit-html';
import { DguElement } from '../core/DguElement';
import { UIMaster } from '../core/UIMaster';
import { hintText, type HintAction } from './hints';

/** Key tokens are the app's own shape (text, glyph, …); domgameui only reads `action`. */
export type ControlHintKey = string | { action?: HintAction };

/**
 * One legend entry: a label plus the key tokens that trigger it. An `action` on the entry is
 * the fallback for tokens that don't carry their own — set it when every token means the same
 * thing (`Enter / A — Confirm`), and put actions on the tokens when they differ (`↑ ↓ — Move`).
 */
export type ControlHint<K extends ControlHintKey = ControlHintKey> = {
	label: string;
	keys: K | K[];
	action?: HintAction;
};

/**
 * Base for a control-hint bar. Mount it in the foreground layer (`uim.showFG(...)`) and drive
 * it with `set()` / `reset()`; it is not part of the cursor tree and never takes the selection.
 */
export abstract class DguControlHintBar<K extends ControlHintKey = ControlHintKey> extends DguElement {
	/** Shown by `reset()` — the bar every ordinary menu screen wants. Set in the subclass. */
	protected defaults: ControlHint<K>[] = [];
	protected items: ControlHint<K>[] = [];

	/** Replace the shown hints. */
	set(items: ControlHint<K>[]): void {
		this.items = items;
		this.requestUpdate();
	}

	/** Back to `defaults`. */
	reset(): void {
		this.set(this.defaults);
	}

	//model=====================================================================

	/** The tokens to draw for an entry. Override to filter by input device. */
	protected keysOf(item: ControlHint<K>): K[] {
		return Array.isArray(item.keys) ? item.keys : [item.keys];
	}

	/** A token's own action, falling back to the entry's. undefined = not clickable. */
	protected actionOf(key: K, item: ControlHint<K>): HintAction | undefined {
		return (typeof key === 'string' ? undefined : key.action) ?? item.action;
	}

	/** Perform a hint action — the same path the named button takes when it is pressed. */
	protected trigger(action?: HintAction): void {
		if (!action) return;
		if (typeof action === 'function') {
			action();
			return;
		}
		if (!UIMaster.hasInstance) return;
		if (typeof action === 'string') {
			UIMaster.instance.sendUITap(action);
			return;
		}
		const { button, player } = action;
		if (player === undefined || player === false) UIMaster.instance.sendUITap(button);
		else UIMaster.instance.sendPlayerTap(button, player === true ? undefined : player);
	}

	//render====================================================================

	/** Wrap `content` in a click region that fires `action` (mouse opts back in via CSS). */
	protected clickable(content: unknown, action: HintAction): TemplateResult {
		return html`<span
			class="dgu-hint-key dgu-interactive"
			role="button"
			@click=${(e: MouseEvent) => {
				e.stopPropagation();
				this.trigger(action);
			}}
			>${content}</span
		>`;
	}

	/** One token, clickable when it (or its entry) names an action. */
	protected renderKeyToken(key: K, item: ControlHint<K>): unknown {
		const action = this.actionOf(key, item);
		const content = this.renderKey(key);
		return action === undefined ? content : this.clickable(content, action);
	}

	/** How one key token looks. Override to draw controller glyphs / key caps. */
	protected renderKey(key: K): unknown {
		return html`<span>${typeof key === 'string' ? key : ''}</span>`;
	}

	/** One label + its keys. Override for styling. */
	protected renderItem(item: ControlHint<K>): TemplateResult {
		return html`<span class="dgu-hint">
			<kbd class="dgu-hint-keys">${this.keysOf(item).map((k) => this.renderKeyToken(k, item))}</kbd>
			<span class="dgu-hint-label">${hintText(item.label)}</span>
		</span>`;
	}

	render(): TemplateResult | null {
		return html`<div class="dgu-hint-bar">${this.items.map((item) => this.renderItem(item))}</div>`;
	}
}
