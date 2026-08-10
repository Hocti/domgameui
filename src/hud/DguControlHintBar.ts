// Control hints: the "A — Confirm / B — Back" legend games park at the bottom of the screen. It
// describes the *input scheme* in force right now, and it is interactive — every key token is
// also a mouse target: clicking one sends the button it names, so a mouse-only player can drive
// a UI that was designed around a pad (UIMaster.sendUITap).
//
// The list is not pushed in from outside any more. The bar walks out from the cursor and asks
// each level what it accepts (see hintSource.ts), so the legend is assembled from the same tree
// the input travels through and cannot drift from it. It then names the keys of the one device
// in use (see hintDevice.ts) instead of listing every device's version of the same button.
//
// For the other kind of hint — what the selected control *does* — see DguHelpHintBar.
// Looks are the app's: subclass, override render()/renderKey(), keep the plumbing.
import { html, type TemplateResult } from 'lit-html';
import { DguElement } from '../core/DguElement';
import { UIMaster } from '../core/UIMaster';
import { PRIMARY, type ParticipantId } from '../core/participants';
import type { UIChild } from '../interface/UIInterface';
import { hintText, type HintAction } from './hints';
import {
	actionsOf,
	collectHints,
	onHintsChanged,
	type HintActionName,
	type HintEntry,
	type HintSource,
} from './hintSource';
import {
	hintPlayerIndex,
	hintsSuppressed,
	resolveHintKeys,
	watchHintDevice,
	type HintKeyPiece,
} from './hintDevice';

/**
 * One person's legend: the entries that apply to them, and the controlwrap index whose buttons
 * they are drawn as.
 *
 * There is one group on every ordinary screen. A lobby where four people press their own confirm
 * at their own seat gets one per seat — the same button is a different key for each of them, so
 * a single shared legend could only ever be right for one person.
 */
export type ControlHintGroup = {
	pid: ParticipantId;
	index: number;
	entries: HintEntry[];
};

/** A key token ready to draw: its concrete name, and what clicking it does (if anything). */
export type ControlHintToken = HintKeyPiece & { hintAction?: HintAction };

export abstract class DguControlHintBar extends DguElement {
	/**
	 * Entries offered at the very end of every walk — the ones an app wants on every screen
	 * (`confirm — Confirm`, `cancel — Back`). Anything nearer the cursor shadows them, including
	 * a `show: false` entry, which is how a screen opts out of one.
	 */
	protected defaults: HintEntry[] = [];

	/** Set by `set()`: a hand-written list that replaces collection entirely until `reset()`. */
	private manual?: HintEntry[];

	//model=====================================================================

	/**
	 * Replace the legend with a fixed list, bypassing the tree.
	 *
	 * Kept for the cases the tree genuinely cannot express — a gesture with no element behind it,
	 * like "hold Start to leave the room". Reach for `getHints()` first: a list set here goes
	 * stale exactly the way the old push-based bar did.
	 */
	set(entries: HintEntry[]): void {
		this.manual = entries;
		this.requestUpdate();
	}

	/** Back to collecting from the tree. */
	reset(): void {
		this.manual = undefined;
		this.requestUpdate();
	}

	/** Re-collect and redraw. Wired to cursor moves, screen changes and `notifyHintsChanged`. */
	refresh(): void {
		this.requestUpdate();
	}

	/**
	 * True while several people are being drawn at once. Clicks are then scoped to the seat whose
	 * box was clicked — on a shared-cursor screen the same click must stay on the shared channel,
	 * because that is the channel the screen is reading.
	 */
	private perSeat = false;

	/** Every legend to draw this frame — one per person (see {@link ControlHintGroup}). */
	protected groups(): ControlHintGroup[] {
		this.perSeat = false;
		if (hintsSuppressed()) return [];
		if (!UIMaster.hasInstance) return [];
		const uim = UIMaster.instance;

		const locals = uim.participants.local();
		if (locals.length > 1) {
			this.perSeat = true;
			return locals
				.map((p) => ({
					pid: p.id,
					index: p.controllerIndex ?? hintPlayerIndex(),
					entries: this.entriesFor(uim.componentOf(p.id) ?? uim.cursorTargetOf(p.id)),
				}))
				.filter((g) => g.entries.length > 0);
		}

		const entries = this.entriesFor(uim.activeComponent ?? uim.cursorTarget);
		return entries.length > 0 ? [{ pid: PRIMARY, index: hintPlayerIndex(), entries }] : [];
	}

	private entriesFor(from: UIChild | undefined): HintEntry[] {
		if (this.manual) return this.manual.filter((e) => e.show !== false);
		return collectHints(from, UIMaster.instance.activeRoot, this.defaults);
	}

	/** The keys to draw for one entry, or undefined when this device cannot do it at all. */
	protected tokensOf(entry: HintEntry, index: number): ControlHintToken[] | undefined {
		if (entry.glyph) return [{ name: entry.glyph, hintAction: this.hintActionFor(entry, undefined, index) }];
		const pieces = resolveHintKeys(actionsOf(entry), index);
		if (!pieces) return undefined;
		return pieces.map((piece) => ({ ...piece, hintAction: this.hintActionFor(entry, piece.action, index) }));
	}

	/**
	 * What clicking a token does. An explicit `run` wins; otherwise it is the named action,
	 * delivered on the shared UI channel or as a seat's own input exactly as a real press is.
	 *
	 * A token standing for several actions at once (the combined `left/right` glyph) gets
	 * nothing: there is no honest single answer, and dragging the control is the mouse gesture
	 * for it anyway.
	 */
	protected hintActionFor(entry: HintEntry, action: string | undefined, index: number): HintAction | undefined {
		if (entry.run) return entry.run;
		if (!action) return undefined;
		if (entry.player !== undefined) return { button: action, player: entry.player };
		// One box per seat means each box speaks for one person: a click in it must arrive as
		// *their* input, since the screen drawing several cursors is reading `ips.player`, not the
		// shared channel. With a single box there is only the shared channel to send on.
		if (this.perSeat) return { button: action, player: index };
		return action;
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

	//lifecycle=================================================================

	private offHints?: () => void;
	private onChange = (): void => this.refresh();

	connectedCallback(): void {
		super.connectedCallback();
		watchHintDevice(); // glyphs follow whichever device is in hand, without the app wiring it
		if (UIMaster.hasInstance) {
			const uim = UIMaster.instance;
			uim.addEventListener('activeComponent', this.onChange);
			uim.addEventListener('participantCursor', this.onChange);
			uim.addEventListener('activeRoot', this.onChange);
		}
		this.offHints = onHintsChanged(this.onChange);
	}

	disconnectedCallback(): void {
		if (UIMaster.hasInstance) {
			const uim = UIMaster.instance;
			uim.removeEventListener('activeComponent', this.onChange);
			uim.removeEventListener('participantCursor', this.onChange);
			uim.removeEventListener('activeRoot', this.onChange);
		}
		this.offHints?.();
		this.offHints = undefined;
		super.disconnectedCallback();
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

	/** One token, clickable when it names something to send. */
	protected renderKeyToken(token: ControlHintToken, index: number): unknown {
		const content = this.renderKey(token, index);
		return token.hintAction === undefined ? content : this.clickable(content, token.hintAction);
	}

	/** How one key looks. Override to draw the glyph — `renderKeyName(token.name, ctx)`. */
	protected renderKey(token: ControlHintToken, _index: number): unknown {
		return html`<span>${token.name}</span>`;
	}

	/** One label + its keys, or nothing when the device cannot do it. */
	protected renderEntry(entry: HintEntry, index: number): TemplateResult | null {
		const tokens = this.tokensOf(entry, index);
		if (!tokens) return null;
		return html`<span class="dgu-hint">
			<kbd class="dgu-hint-keys">${tokens.map((t) => this.renderKeyToken(t, index))}</kbd>
			<span class="dgu-hint-label">${hintText(entry.label)}</span>
		</span>`;
	}

	protected renderGroup(group: ControlHintGroup): TemplateResult {
		return html`<div class="dgu-hint-group">
			${group.entries.map((entry) => this.renderEntry(entry, group.index))}
		</div>`;
	}

	/**
	 * An empty template rather than `null` when there is nothing to say: DguElement skips a null
	 * render entirely, which would leave the previous screen's legend on the glass — the exact
	 * bug this bar exists to stop. A subclass that overrides this must keep the empty case.
	 */
	render(): TemplateResult | null {
		const groups = this.groups();
		if (groups.length === 0) return html``;
		return html`<div class="dgu-hint-bar">${groups.map((g) => this.renderGroup(g))}</div>`;
	}
}

export type { HintEntry, HintActionName };
