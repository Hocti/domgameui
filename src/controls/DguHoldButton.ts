import { html, type TemplateResult } from 'lit-html';
import { Input, UIButton, pressing } from 'controlwrap';
import { DguButton } from './DguButton';
import type { HintEntry } from '../hud/hintSource';

/**
 * A button that only fires once it has been **held** for {@link holdMs}. Releasing early
 * cancels it and the fill drains back to empty — nothing happens.
 *
 * Use it where a mis-press is expensive and undoable only by redoing the work: "reset to
 * defaults", "leave without saving", "delete everything". A confirm dialog asks the same
 * question with two presses and a modal; a hold asks it with one gesture and no modal, which
 * is what you want when the surface underneath is the thing being edited.
 *
 * It presses from all three inputs, and all three fill the same bar:
 *  - pointer — press and keep the finger/button down;
 *  - `confirm` held on a pad or keyboard — the base's tap-to-press is replaced by hold-to-press;
 *  - and it still respects `lock` / `unselectable` like any {@link DguButton}.
 *
 * Progress is exposed as {@link progress} (0..1) and as the instance's inline
 * `--dgu-hold-progress` CSS custom property, so a subclass can decide what "filling" looks like
 * without moving the value through its own render code. The default render is a bar behind the
 * label.
 *
 * ```ts
 * class ResetBtn extends DguHoldButton {
 *   static readonly tag = 'my-hold-btn';
 *   holdMs = 900;
 *   onPress() { resetEverything(); return true; }
 * }
 * ```
 */
export abstract class DguHoldButton extends DguButton {
	static readonly tag: string = 'dgu-hold-button';
	/** CSS custom property set inline on every instance; its value is a unitless number from 0 to 1. */
	static readonly progressCssVariable = '--dgu-hold-progress';
	static observedAttributes = [...DguButton.observedAttributes, 'holdms'];
	static attributeTypes = { ...DguButton.attributeTypes, holdms: 'number' as const };

	/** How long the hold must last, in ms. */
	holdMs: number = 800;

	/** 0..1 — how full the bar is right now. Read it in `render()`. */
	get progress(): number {
		return this._progress;
	}
	/** True while a hold is in flight (finger down, or `confirm` held). */
	get holding(): boolean {
		return this._start > 0;
	}

	private _progress = 0;
	private _start = 0;
	private _raf = 0;
	/** set for one frame after firing, so one long press cannot fire twice */
	private _spent = false;

	//lifecycle================================================================

	connectedCallback(): void {
		// Keep the progress available to CSS from the first render; this preserves any style the
		// application already put on the custom-element instance.
		this.style.setProperty(DguHoldButton.progressCssVariable, '0');
		super.connectedCallback();
	}

	protected firstUpdated(): void {
		const target = (this.querySelector('.dgu-hit') ?? this) as HTMLElement;
		target.addEventListener('pointerdown', this.onPointerDown);
		// Leaving the button, releasing anywhere, or the browser stealing the gesture all
		// count as letting go — otherwise a bar could keep filling after the finger left.
		target.addEventListener('pointerup', this.cancelHold);
		target.addEventListener('pointercancel', this.cancelHold);
		target.addEventListener('pointerleave', this.cancelHold);
		// A plain click must NOT press: the whole point is that only a completed hold fires.
	}

	disconnectedCallback(): void {
		this.cancelHold();
		super.disconnectedCallback();
	}

	//holding==================================================================

	private onPointerDown = (e: PointerEvent): void => {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		this.beginHold();
	};

	/** Start (or continue) a hold. Safe to call every frame — only the first call counts. */
	protected beginHold(): void {
		if (this.lock || this.unselectable || this._spent) return;
		if (this._start) return;
		this._start = performance.now();
		this.tick();
	}

	/** Abandon the hold and drain the bar. */
	protected cancelHold = (): void => {
		if (this._raf) cancelAnimationFrame(this._raf);
		this._raf = 0;
		this._start = 0;
		this._spent = false;
		if (this._progress !== 0) {
			this.setProgress(0);
		}
	};

	private tick = (): void => {
		if (!this._start) return;
		const p = Math.min(1, (performance.now() - this._start) / Math.max(1, this.holdMs));
		if (p !== this._progress) {
			this.setProgress(p);
		}
		if (p >= 1) {
			// Fire once, then stay spent until the button is released — a finger left down on a
			// "reset" button must not reset a second time.
			this._raf = 0;
			this._start = 0;
			this._spent = true;
			this.doPress();
			return;
		}
		this._raf = requestAnimationFrame(this.tick);
	};

	/** A tap must not fire this button — only a completed hold does. */
	protected get pressOnTap(): boolean {
		return false;
	}

	/** A hold is invisible — nothing about the control says it wants more than a tap. */
	getHints(): HintEntry[] {
		return [{ action: 'confirm', label: 'Hold', show: !this.lock }];
	}

	captureInput(ip: Input): boolean {
		// Held `confirm` fills the bar; the first frame it is no longer held, the hold is off.
		if (pressing(ip, UIButton.confirm)) {
			this.beginHold();
			return true;
		}
		if (this.holding || this._spent) {
			this.cancelHold();
			return true;
		}
		return super.captureInput(ip);
	}

	/** Update the public CSS value and redraw only when the displayed value changed. */
	private setProgress(progress: number): void {
		this._progress = progress;
		this.style.setProperty(DguHoldButton.progressCssVariable, String(progress));
		this.requestUpdate();
	}

	render(): TemplateResult | null {
		return html`<button style="position:relative;overflow:hidden">
			<span
				class="dgu-hold-fill"
				style="position:absolute;inset:0;transform:scaleX(var(--dgu-hold-progress));transform-origin:left;opacity:.35;background:currentColor"
			></span>
			<span style="position:relative">${this.content}</span>
		</button>`;
	}
}
