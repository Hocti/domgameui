// Shared open/close transition machinery for DguScreen/DguPanel subclasses, built on ani-lib and
// driven through the enterAni/exitAni/suspend/resume lifecycle hooks.
//
// The animation is the *visible* half of the feature; the *functional* half — freezing input for
// the duration — is `DguElement._inAnimation`, which `UIMaster.frameUpdate` already checks on
// every element. So any subclass of the bases below gets the freeze for free: a player mashing a
// confirm button twice can't open a panel with the first press and blindly confirm its first row
// with the second.
//
// Two rules keep the resting layout pristine (an earlier version got these wrong and left the UI
// scaled about the top-left corner with stale transforms):
//   1. Scale/rotate must pivot about the element's own centre. A screen custom-element is a
//      zero-height static box at the layer's top-left, so for the *duration* of the animation it
//      is stretched to fill the layer (position/inset/size) — only then is its centre the screen
//      centre. A panel already centres itself, so its box is left alone.
//   2. When the animation ends, every inline style the tween (and ani-lib) wrote is stripped, so
//      the element falls back to exactly its CSS-class layout — no residual transform, no
//      residual positioning. ani-lib writes the individual translate/scale/rotate properties (not
//      the transform shorthand), so a panel's own `transform:translate(-50%,-50%)` survives.
import ani from 'ani-lib';
import { DguScreen, DguPanel } from '../containers';

type Kind = 'screen' | 'panel';

/** The tunable numbers a game supplies; the lifecycle/geometry plumbing above is fixed. */
export type TransitionCurve = {
	enterMs: number;
	exitMs: number;
	enterFrom?: { opacity?: number; scale?: number; y?: number };
	exitTo?: { opacity?: number; scale?: number; y?: number };
	enterEasing?: (t: number) => number;
	exitEasing?: (t: number) => number;
	/** Extra ms held after the enter tween lands, before enterAni's promise resolves. */
	enterHoldMs?: number;
};

const DEFAULT_ENTER_FROM = { opacity: 0, scale: 0.9, y: 16 };
const DEFAULT_EXIT_TO = { opacity: 0, scale: 0.94, y: -12 };

/** Give a screen a real, centred box for the animation; a panel keeps its own centring. */
function fill(el: HTMLElement, kind: Kind): void {
	el.style.transformOrigin = 'center';
	if (kind === 'screen') {
		el.style.position = 'absolute';
		el.style.inset = '0';
		el.style.width = '100%';
		el.style.height = '100%';
	}
	// rotate/scale only read as depth with a perspective on the parent; idempotent, harmless to repeat.
	const parent = el.parentElement;
	if (parent) parent.style.perspective = '1200px';
}

/** Remove everything the transition (and ani-lib) touched, so `el` rests in its class layout. */
function clean(el: HTMLElement, kind: Kind): void {
	ani.stop(el);
	el.style.opacity = '';
	el.style.scale = '';
	el.style.rotate = '';
	el.style.translate = '';
	el.style.transformOrigin = '';
	if (kind === 'screen') {
		el.style.position = '';
		el.style.inset = '';
		el.style.width = '';
		el.style.height = '';
	}
}

function enter(el: HTMLElement, kind: Kind, curve: TransitionCurve): Promise<void> {
	const from = { ...DEFAULT_ENTER_FROM, ...curve.enterFrom };
	ani.stop(el);
	fill(el, kind);
	el.style.opacity = '0'; // synchronous, so there is no full-opacity flash before the first frame
	return new Promise<void>((resolve) => {
		let chain = ani
			.start(el)
			.css({ opacity: from.opacity, scale: from.scale, y: from.y })
			.animate(
				{ opacity: 1, scale: 1, y: 0 },
				{ duration: curve.enterMs, easing: curve.enterEasing ?? ani.time.easeOutCubic },
			);
		if (curve.enterHoldMs) chain = chain.delay(curve.enterHoldMs);
		chain.do(() => {
			clean(el, kind); // land in the pristine, centred resting state
			resolve();
		});
	});
}

function exit(el: HTMLElement, kind: Kind, curve: TransitionCurve): Promise<void> {
	const to = { ...DEFAULT_EXIT_TO, ...curve.exitTo };
	ani.stop(el);
	fill(el, kind);
	return new Promise<void>((resolve) => {
		ani.start(el)
			.animate(to, { duration: curve.exitMs, easing: curve.exitEasing ?? ani.time.easeInCubic })
			.do(() => resolve());
	});
}

/**
 * Build a DguScreen base that fades/scales in on enter and out on exit, freezing input for the
 * duration, per `curve`. Subclasses that need side effects (audio, phase setup) override
 * enterAni/exitAni and `await super.…()` around them.
 */
export function makeAnimScreen(curve: TransitionCurve): typeof DguScreen {
	abstract class AnimScreen extends DguScreen {
		async enterAni(): Promise<void> {
			this.show();
			this._inAnimation = true;
			await enter(this, 'screen', curve);
			this._inAnimation = false;
		}

		async exitAni(): Promise<void> {
			this._inAnimation = true;
			await exit(this, 'screen', curve);
			this._inAnimation = false;
			this.hide();
			clean(this, 'screen'); // element stays hidden, but leave no stale transform behind
			if (!(this.constructor as typeof DguScreen).suspendOnExit) this.destroy();
		}

		async suspend(): Promise<void> {
			this._inAnimation = true;
			await exit(this, 'screen', curve);
			this._inAnimation = false;
			this.hide();
			clean(this, 'screen');
		}

		async resume(): Promise<void> {
			this.show();
			this._inAnimation = true;
			await enter(this, 'screen', curve);
			this._inAnimation = false;
		}
	}
	return AnimScreen;
}

/**
 * Build a DguPanel base that fades/scales in on enter and out on exit, freezing input for the
 * duration, per `curve`. The panel counterpart of {@link makeAnimScreen}.
 */
export function makeAnimPanel(curve: TransitionCurve): typeof DguPanel {
	abstract class AnimPanel extends DguPanel {
		async enterAni(): Promise<void> {
			this.show();
			this._inAnimation = true;
			await enter(this, 'panel', curve);
			this._inAnimation = false;
		}

		async exitAni(): Promise<void> {
			this._inAnimation = true;
			await exit(this, 'panel', curve);
			this._inAnimation = false;
			this.hide();
			clean(this, 'panel');
			if (!(this.constructor as typeof DguPanel).suspendOnExit) this.destroy();
		}

		async suspend(): Promise<void> {
			this._inAnimation = true;
			await exit(this, 'panel', curve);
			this._inAnimation = false;
			this.hide();
			clean(this, 'panel');
		}

		async resume(): Promise<void> {
			this.show();
			this._inAnimation = true;
			await enter(this, 'panel', curve);
			this._inAnimation = false;
		}
	}
	return AnimPanel;
}

export type FloatInOptions = {
	/** ms between one element starting and the next. */
	stagger?: number;
	duration?: number;
	easing?: (t: number) => number;
	/** translate() value each element starts offset by, e.g. '0 1.5rem'. */
	from?: string;
};

const DEFAULT_FLOAT: Required<FloatInOptions> = {
	stagger: 60,
	duration: 300,
	easing: ani.time.easeOutCubic,
	from: '0 1.5rem',
};

/**
 * Float a row of elements up into place, one after the next.
 *
 * The "before" state (transparent, pushed down) is applied to *every* element synchronously,
 * before the returned promise exists — so a caller can un-hide its screen right after calling and
 * never show a frame of the resting layout. The promise settles when the last one lands.
 */
export function floatIn(els: HTMLElement[], opts: FloatInOptions = {}): Promise<void> {
	const o = { ...DEFAULT_FLOAT, ...opts };
	if (els.length === 0) return Promise.resolve();
	for (const el of els) {
		ani.stop(el);
		el.style.opacity = '0';
		el.style.translate = o.from;
	}
	return new Promise<void>((resolve) => {
		els.forEach((el, i) => {
			const isLast = i === els.length - 1;
			ani.start(el)
				// 1ms, not 0: ani-lib measures a delay as elapsed/duration, and 0/0 is NaN — a zero
				// delay would silently cost an extra frame instead of none.
				.delay(1 + i * o.stagger)
				.animate({ opacity: 1, y: 0 }, { duration: o.duration, easing: o.easing })
				.do(() => {
					ani.stop(el);
					el.style.opacity = '';
					el.style.scale = '';
					el.style.translate = '';
					if (isLast) resolve();
				});
		});
	});
}
