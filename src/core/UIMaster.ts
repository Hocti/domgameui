import { InputGroup, ControlWrap, InputSource, UIButtonOptional, isWindowActive, type Input } from 'controlwrap';
import {
	UI,
	UIParentRoot,
	UISelectable,
	UIPanel,
	UIParent,
	isUIParent,
	UIChild,
	isUIChild,
	UIScrollable,
	isUIScrollable,
} from '../interface/UIInterface';
import { removeElementWithIndex } from '../util/misc';
import { isDebug, debugLog } from './debug';
import { setActiveComponentHost, type ActiveComponentHost } from './activeComponent';
import { ensureBaseStyles } from './baseStyles';
import { countPress } from './presses';
import { DguElement } from './DguElement';
import { filterTouchEvents, fromTouch, recordPointer } from './pointer';
import { noteControllerInput, watchTouchOnly } from '../hud/touchOnly';
import { isInInactiveTab, revealCursorAround } from '../util/parent';
import {
	ParticipantRegistry,
	PRIMARY,
	currentParticipant,
	withParticipant,
	type Participant,
	type ParticipantId,
} from './participants';
import './RootScreen';
import './Layer';
import * as debugOverlay from '../util/debugOverlay';

const LAYER_NAMES = ['bg', 'game', 'main', 'panel', 'fg'] as const;

/** One participant's share of the state `_activeComponent`/`activeChild`/`_hadActive` hold for
 * the single-participant path — see the `participants` field on `UIMaster`. */
type ParticipantCursor = { component?: UISelectable; child?: UIChild; hadActive: boolean };

function isGameRunning(ui: unknown): boolean {
	const game = ui as { wantsGameInput?: () => boolean } | undefined;
	return typeof game?.wantsGameInput === 'function' && game.wantsGameInput();
}

/** A frame's input with no controller in it. */
function nobody(): InputGroup {
	const idle = { ui_tap: [], ui_pressing: [], ui_repeat: [] };
	return { ui: idle, system: idle, player: {} };
}

/** @internal A copy of one participant's {@link ParticipantCursor}, for `_saveCursor`/`_restoreCursor`. */
export type CursorState = { component?: UISelectable; child?: UIChild; hadActive: boolean };

export class UIMaster extends EventTarget implements ActiveComponentHost {
	//static================================================================

	private static _instance: UIMaster | undefined;

	static get instance(): UIMaster {
		if (!UIMaster._instance) throw new Error('UIMaster.instance accessed before create()');
		return UIMaster._instance;
	}

	static get hasInstance(): boolean {
		return UIMaster._instance !== undefined;
	}

	static create(div: HTMLDivElement): UIMaster {
		if (UIMaster._instance) throw new Error('UIMaster.create() called twice');
		UIMaster._instance = new UIMaster(div);
		return UIMaster._instance;
	}

	/** test-only: drop the singleton so a fresh one can be created. */
	static _resetForTest(): void {
		setActiveComponentHost(undefined);
		UIMaster._instance = undefined;
	}

	//init================================================================

	private _div: HTMLDivElement;
	private rootElement: UI;
	private layers: Record<string, UI> = {};

	private constructor(_div: HTMLDivElement) {
		super();
		ensureBaseStyles();
		this._div = _div;
		this._div.style.overflow = 'hidden';

		window.addEventListener('resize', this.onResize.bind(this));
		this.onResize();
		setTimeout(this.onResize.bind(this), 0);

		const root = document.createElement('dgu-root');
		for (const name of LAYER_NAMES) {
			const layer = document.createElement('dgu-layer');
			layer.setAttribute('name', name);
			if (name === 'bg' || name === 'fg') layer.setAttribute('noninteractive', '');
			root.appendChild(layer);
			this.layers[name] = layer as unknown as UI;
		}
		this._div.appendChild(root);
		this.rootElement = root as unknown as UI;

		ControlWrap.getInstance().addListener('changeLastInputIndex', this.changeInputType);
		watchTouchOnly();

		filterTouchEvents(root, (e) => {
			if (this.disableContextMenu) e.preventDefault();
			return e.composedPath().some(node => node instanceof DguElement && node.hasTouchMenu);
		});
		this.rootElement.addEventListener('mousedown', this.mouseChange.bind(this), true);
		this.rootElement.addEventListener('mousemove', this.mouseChange.bind(this), true);
		this.rootElement.addEventListener('contextmenu', this.onContextMenu.bind(this));

		// this control participates in the DguElement ↔ UIMaster bridge
		setActiveComponentHost(this);

		// The cursor-state overlay is NOT shown here, debug or not: a dev build is not a request
		// to have a table parked over the game. It keeps recording either way — read it with
		// `debugOverlay.entries()` from your own dev overlay, or `show()` it.
		debugOverlay.update('debug', isDebug());
	}

	//resize===============================================================

	private lastSize: { w: number; h: number } = { w: 0, h: 0 };
	private _fontsize: number = 12;

	minRatio: number = 5 / 4; // 4/3(1024x768) 5/4(1280x1024) 9/8(LG) 8:5(steamdeck)
	maxRatio: number = 32 / 9; // 32/9(3840x1080) 16:9

	minWidth: number = 1280;
	minHeight: number = 720;
	fontSizeOnMin: number = 12;

	scaleAble: boolean = true;

	/**
	 * Fixed "render size" mode. When designW/designH are set (see setSize), the root keeps
	 * that logical resolution and is uniformly scaled to *contain*-fit the container —
	 * scaled down when the viewport is smaller, up when it is larger — and centred, so the
	 * whole UI is always visible. Web changes only this render size; a native shell
	 * (electron) is what changes the actual window size.
	 */
	private designW: number = 0;
	private designH: number = 0;
	get fixSize(): boolean {
		return this.designW > 0;
	}

	get width(): number {
		return this.lastSize.w;
	}
	get height(): number {
		return this.lastSize.h;
	}
	get shortSide(): number {
		return Math.min(this.lastSize.h, this.lastSize.w);
	}
	get fontSize(): number {
		return this._fontsize;
	}

	private onResize(_e?: Event): void {
		const viewport = (this.activeMain?.constructor as { viewport?: boolean } | undefined)?.viewport;
		if (this.fixSize && !viewport) {
			this.fitDesign();
			return;
		}

		const rawRatio = this._div.clientWidth / this._div.clientHeight;
		let newWidth = this._div.clientWidth;
		let newHeight = this._div.clientHeight;

		let newRatio = rawRatio;
		if (!viewport && rawRatio < this.minRatio) {
			newRatio = this.minRatio;
			newHeight = newWidth / newRatio;
		} else if (!viewport && rawRatio > this.maxRatio) {
			newRatio = this.maxRatio;
			newWidth = newHeight * newRatio;
		}

		const scale = Math.min(1, newWidth / this.minWidth, newHeight / this.minHeight);
		if (scale < 1) {
			newWidth /= scale;
			newHeight /= scale;
		}

		this.innerSetSize(Math.floor(newWidth), Math.floor(newHeight), scale);
	}

	/**
	 * Set the fixed render (design) resolution. The root keeps this logical size and is
	 * always contain-scaled + centred to fit the current container (see designW docs).
	 * Call again to change the render size (e.g. from the video settings); it re-fits live.
	 */
	public setSize(w: number = 1280, h: number = 720): void {
		this.designW = Math.max(this.minWidth, w);
		this.designH = Math.max(this.minHeight, h);
		this.onResize();
	}

	/**
	 * Leave fixed render-size mode: the root goes back to *being* its container (letterboxed to
	 * minRatio/maxRatio, scaled up only when the container is below minWidth/minHeight).
	 *
	 * That is the right mode wherever the window is already the size the player chose — a browser
	 * tab they resized, or a native window sized by the shell. Rendering at a fixed resolution
	 * there and scaling it back down only costs sharpness: the UI would be drawn at, say, 1920
	 * wide and squeezed into a 1536-wide window. A fixed size earns its keep when the surface is
	 * *not* the player's choice, i.e. fullscreen, where it is the one way to say "draw the UI
	 * bigger than the pixels warrant".
	 */
	public clearSize(): void {
		if (!this.fixSize) return;
		this.designW = this.designH = 0;
		this.onResize();
	}

	/** Contain-fit the fixed design size into the container (scales up and down), centred. */
	private fitDesign(): void {
		const cw = this._div.clientWidth || this.designW;
		const ch = this._div.clientHeight || this.designH;
		const scale = Math.min(cw / this.designW, ch / this.designH);
		this.innerSetSize(this.designW, this.designH, scale);
	}

	private innerSetSize(newWidth: number, newHeight: number, scale: number = 1): void {
		this._fontsize = Math.min(newWidth / this.minWidth, newHeight / this.minHeight) * this.fontSizeOnMin;

		if (this.rootElement) {
			// The UI area is *not* the browser viewport: it is letterboxed (minRatio/maxRatio),
			// possibly larger than the window and scaled down, and in fixSize mode it is a fixed
			// design resolution centred in the container. So vw/vh/vmin/vmax are always wrong
			// inside the UI — these variables are their replacements. --rootWidth/--rootHeight are
			// the full size; --rootW/--rootH/--rootS/--rootL are 1% of width / height / short side
			// / long side, i.e. drop-in stand-ins for 1vw / 1vh / 1vmin / 1vmax
			// (`calc(92 * var(--rootH))` where you would have written `92vh`).
			this.rootElement.style.setProperty('--rootWidth', newWidth + 'px');
			this.rootElement.style.setProperty('--rootHeight', newHeight + 'px');
			this.rootElement.style.setProperty('--rootW', newWidth / 100 + 'px');
			this.rootElement.style.setProperty('--rootH', newHeight / 100 + 'px');
			this.rootElement.style.setProperty('--rootS', Math.min(newHeight, newWidth) / 100 + 'px');
			this.rootElement.style.setProperty('--rootL', Math.max(newHeight, newWidth) / 100 + 'px');
			this.rootElement.style.setProperty('--rootFontsize', this._fontsize + 'px');

			this.rootElement.style.fontSize = this._fontsize + 'px';
			this.rootElement.style.width = newWidth + 'px';
			this.rootElement.style.height = newHeight + 'px';

			if (scale !== 1) {
				this.rootElement.style.scale = scale.toString();
				this.rootElement.style.transformOrigin = 'top left';
			} else {
				this.rootElement.style.scale = '';
				this.rootElement.style.transformOrigin = '';
			}
			this.rootElement.style.left = Math.round((this._div.clientWidth - newWidth * scale) / 2) + 'px';
			this.rootElement.style.top = Math.round((this._div.clientHeight - newHeight * scale) / 2) + 'px';
		}

		if (this.lastSize.w != newWidth || this.lastSize.h != newHeight) {
			this.dispatchEvent(
				new CustomEvent('resize', {
					detail: {
						oldWidth: this.lastSize.w,
						oldHeight: this.lastSize.h,
						newWidth,
						newHeight,
						fontSize: this._fontsize,
					},
				})
			);
			this.lastSize.w = newWidth;
			this.lastSize.h = newHeight;
		}
	}

	//================================================================

	/**
	 * Drop every per-frame input while the window does not have focus (default true).
	 *
	 * In practice this is about gamepads: a blurred window is sent no key or mouse events, but a
	 * pad is polled, so one resting on a button would keep walking the menus of a window nobody
	 * is looking at. controlwrap already stops that at the source
	 * (`ControlWrap.ignoreGamepadWhenWindowInactive`); this is the same rule at the UI end, for a
	 * host that feeds {@link frameUpdate} from somewhere else — a replay, a network peer, its own
	 * polling — and for anyone who wants the two switched independently.
	 *
	 * Set false for a UI that is *meant* to be driven unfocused (an overlay, a second display).
	 * Mouse clicks are unaffected either way: they arrive as DOM events, and clicking a window
	 * focuses it.
	 */
	public ignoreInputWhenWindowInactive: boolean = true;

	/**
	 * Keep driving the **active game** while the window is not the one in front (default true).
	 *
	 * `ignoreInputWhenWindowInactive` is about *input*, and it used to be enforced by returning from
	 * {@link frameUpdate} — which also stopped calling the game, i.e. stopped the simulation. That
	 * is right for a menu (nothing should move that nobody is driving) and wrong for a game in three
	 * different ways: a single-player match freezes the moment you click another window, an
	 * animation-driven screen stops mid-transition, and — worst — **a networked peer that stops
	 * running stops sending, which hangs every other machine in the match**. Two windows side by
	 * side means at most one of them is focused, so this was permanent for one of the two.
	 *
	 * Ignoring input is still honoured: the frame is driven with the same `InputGroup`, and every
	 * source in it is already silent for an inactive window (controlwrap suppresses gamepads at
	 * `GamepadMaster`, and a blurred document is sent no key events and releases what it held). So
	 * an unfocused peer plays *idle* input, which is the truth — nobody is at that keyboard — and
	 * is the whole difference between "that player is standing still" and "everybody is frozen".
	 *
	 * Set false to have an inactive window really stop, e.g. a strictly local game that would rather
	 * pause itself than run unattended.
	 */
	public runGameWhenWindowInactive: boolean = true;

	public frameUpdate(inputs: InputGroup): void {
		noteControllerInput(inputs);
		if (this.ignoreInputWhenWindowInactive && !isWindowActive()) {
			// The UI is not driven — but a simulation is not a UI. See the flag above.
			//
			// **Which screen is "the game" is answered by {@link wantGameInput} and nothing else.**
			// It is the same question the app loop already asks every frame to decide whether to
			// poll full input, so the two can never disagree about what is running: a screen that
			// implements `wantsGameInput()` and returns true is a game in progress, and one that
			// does not is a menu, which correctly stops when nobody is looking. Cursor routing and
			// `captureInput` are both skipped — those are the UI, and the UI is what is being
			// ignored.
			if (!this.runGameWhenWindowInactive) return;
			if (this.wantGameInput()) {
				if (this.activeUI && !this.activeUI.inAnimation()) this.activeUI.captureAllInput(inputs);
			} else this.runGameBehind();
			return;
		}
		this.runGameBehind();
		// Freeze all input while the active screen/panel plays its open/close transition
		// (enterAni / exitAni / suspend / resume set `_inAnimation`). This short window is the
		// point of the transition: it stops a rapid double-press from "leaking" — e.g. the
		// second tap landing on the first button of a screen the player hasn't visually
		// registered yet. Panels with no animation (e.g. the pause menu) never set the flag,
		// so they stay instant and responsive.
		if (this.activeUI?.inAnimation()) return;
		// ui_tap / ui_repeat are one-frame values — process every frame (no deepEqual skip).
		if (inputs.ui.ui_tap.length > 0 && this.hideMouseWhenKeyPress) {
			this.rootElement.classList.add('hideMouse');
		}
		// §25 of the multiplayer UI plan: an explicit early-out, not a claim that the
		// per-participant path "happens to" behave the same at one participant. Below this branch
		// nothing changed — every statement is the one that ran before this feature existed.
		if (this.participants.size > 1) {
			this.frameUpdateMultiSeat(inputs);
			return;
		}
		// Before the button routing, and unconditionally: the stick moves the *view*, never the
		// selection, so it is not something a control can consume and there is nothing for
		// `routeUIInput` to hand it to.
		this.routeAnalogScroll(inputs.ui, this._activeComponent ?? this.activeChild);
		if (this.routeUIInput(inputs.ui)) return;
		if (this.activeUI) {
			this.activeUI.captureAllInput(inputs);
			this.activeUI.captureInput(inputs.ui);
		}
	}

	/**
	 * §15.4: one local participant at a time, each fed *their own* controller's `ui_tap`/
	 * `ui_repeat` (already split out by controlwrap — see `ControlWrap.flushInner`), routed
	 * through the per-participant cursor state in {@link cursors} rather than the single
	 * `_activeComponent`/`activeChild` fields the code above uses. `inputs.ui` (the merged
	 * channel) is deliberately not read here: there is no one meaningful "the" cursor input once
	 * more than one seat is live.
	 */
	private frameUpdateMultiSeat(inputs: InputGroup): void {
		for (const p of this.participants.local()) {
			if (p.controllerIndex === undefined) continue;
			const ip = inputs.player[p.controllerIndex];
			if (!ip) continue;
			withParticipant(p.id, () => {
				// Each seat scrolls the container *their own* cursor is in, with their own stick —
				// two people reading two halves of a split screen are not a conflict to resolve.
				const c = this.cursorSlot(p.id);
				this.routeAnalogScroll(ip, c.component ?? c.child);
				this.routeUIInputFor(p.id, ip);
			});
		}
		if (this.activeUI) this.activeUI.captureAllInput(inputs);
	}

	/**
	 * Hand one UI input to the current selection and let it bubble up its parents. Shared by
	 * the per-frame path and the synthetic path ({@link sendUIInput}), so a click on a control
	 * hint walks exactly the chain a real key/button press walks. True = something consumed it.
	 */
	private routeUIInput(ui: Input): boolean {
		if (UIMaster.isPress(ui)) countPress();
		// A selection that has left the DOM is as dead as no selection at all: it has no parent
		// left to bubble an unhandled press to, so every button would fall into the void. Drop
		// it, and let the no-selection path below re-seat the cursor on the next press.
		if (this._activeComponent && !this.ownsChild(this._activeComponent)) {
			this.setActiveComponent(undefined);
		}
		if (this._activeComponent) return this.bubbleInput(this._activeComponent, ui);
		// Pressing something with nothing selected: either the screen has just appeared and
		// has yet to seat its cursor, or a selection went missing. Either way, re-seat one
		// (recoverActiveComponent shouts if it had to rescue a screen that *did* have a
		// selectable) so the press isn't silently eaten.
		if (this.activeUI && ui.ui_tap.length > 0) {
			this.recoverActiveComponent('a button was pressed with nothing selected', this._hadActive);
		}
		// Same rule for the fallback: it is the deepest cursor child *of the active UI*, so one
		// left over from the screen underneath is not a target — bubbling into it would walk the
		// menu behind an open modal. A screen with genuinely nothing to select (a device picker
		// waiting for a button press) must stay at "nothing is selected" and let the press fall
		// through to its own captureInput.
		if (this.activeChild && !this.ownsChild(this.activeChild)) {
			this.activeChild = undefined;
			debugOverlay.update('activeChild', undefined);
		}
		if (this.activeChild) return this.bubbleInput(this.activeChild, ui);
		return false;
	}

	/** True when `child` is still in the DOM and belongs to the active screen/panel. */
	private ownsChild(child: UIChild): boolean {
		return child.isConnected && child.getRoot() === this.activeUI && !isInInactiveTab(child as unknown as Element);
	}

	private static isPress(ui: Input): boolean {
		return ui.ui_tap.length > 0 || ui.ui_repeat.length > 0;
	}

	/** Feed `ui` to `from`, then to each parent up the chain until one captures it. */
	private bubbleInput(from: UIChild, ui: Input): boolean {
		// Before the press acts: at the end of a list it moves nothing, and a player who had
		// scrolled away would press and see no answer at all.
		if (UIMaster.isPress(ui)) revealCursorAround(from as unknown as HTMLElement);
		let target: UIChild = from;
		let captured = target.captureInput(ui);
		while (!captured) {
			const parent = target.getParent();
			if (parent && isUIChild(parent)) {
				target = parent as unknown as UIChild;
				captured = target.captureInput(ui);
			} else {
				break;
			}
		}
		return captured;
	}

	//scrolling the view (`ui_scroll` — a pad's right stick)=====================
	// The left stick / d-pad moves the *cursor*, and a cursor that has to walk every row to
	// reach the bottom of a forty-row key map is the reason long panels were unreadable on a pad
	// (a mouse wheel and a scrollbar were the only ways down). `ui_scroll` moves the *view*
	// instead, exactly as a wheel does, and touches neither the selection nor any control.

	/**
	 * How far `ui_scroll` scrolls, in layout px per frame at full deflection. Multiplied by the
	 * axis' own deadzone-corrected value (-1…1), so a nudge creeps and a shove flies.
	 */
	public analogScrollSpeed: number = 18;

	/**
	 * Scroll the container `from`'s cursor is standing in, if anything is asking for it.
	 *
	 * `from` is one participant's selection (or their fallback cursor child). Everything about
	 * *which* container moves follows from it, which is the whole rule: with several scrollable
	 * containers on screen only the one holding the cursor scrolls, and a container belonging to
	 * a screen underneath an open modal is never reachable, because the cursor is not in it.
	 */
	private routeAnalogScroll(ip: Input | undefined, from: UIChild | undefined): void {
		const scroll = ip?.ui_scroll;
		if (!scroll || (!scroll.x && !scroll.y)) return;
		this.findScrollTarget(from)?.analogScroll(scroll.x * this.analogScrollSpeed, scroll.y * this.analogScrollSpeed);
	}

	/**
	 * The scrollable container that owns the scroll this frame: the innermost one above the
	 * cursor whose content does not fit.
	 *
	 * It keeps the input even when it is already at the end — `analogScroll` simply stops there.
	 * Passing it outward at that point would mean a list that jumps somewhere else the instant it
	 * runs out, which is not what a scrollbar does and not what "only the container the cursor is
	 * in scrolls" says. The `canAnalogScroll` test is only about content that *fits*: a
	 * `dgu-grid` (a scroll container by inheritance) sitting inside a real `dgu-scroll` would
	 * otherwise swallow the input and nothing would move at all.
	 */
	private findScrollTarget(from: UIChild | undefined): UIScrollable | undefined {
		// A cursor left over from the screen under a modal is not a target — same rule as
		// `ownsChild` applies to the input routing.
		let node = from && this.ownsChild(from) ? from : undefined;
		for (let guard = 0; node && guard < 64; guard++) {
			if (isUIScrollable(node) && node.canAnalogScroll()) return node;
			const parent = node.getParent();
			node = parent && isUIChild(parent) ? (parent as unknown as UIChild) : undefined;
		}
		// No selection, or nothing above it scrolls. Fall back to the active screen's own cursor
		// chain: a screen of plain content (a credits roll, a rules page) has nothing selectable
		// in it at all, and it is exactly the kind of screen this feature exists for.
		return this.findScrollInCursorChain();
	}

	private findScrollInCursorChain(): UIScrollable | undefined {
		let node: UIChild | undefined = this.activeUI?.cursorChild;
		let found: UIScrollable | undefined;
		for (let guard = 0; node && this.ownsChild(node) && guard < 64; guard++) {
			if (isUIScrollable(node) && node.canAnalogScroll()) found = node; // deepest one wins
			node = isUIParent(node) ? (node as unknown as UIParent).cursorChild : undefined;
		}
		return found;
	}

	//synthetic input (mouse-driven hints, scripted presses)====================
	// A control hint ("Enter — Confirm") is also a mouse target: clicking it must do exactly
	// what the named button does. Rather than have every screen grow a parallel click API, the
	// click is turned back into a one-frame UI input and routed like any other press.

	private static tapInput(button: string): Input {
		return { ui_tap: [button], ui_pressing: [], ui_repeat: [] };
	}

	private static emptyInput(): Input {
		return { ui_tap: [], ui_pressing: [], ui_repeat: [] };
	}

	/** Route a synthetic UI input as if it had arrived this frame. True = something took it. */
	public sendUIInput(ip: Input): boolean {
		if (this.activeUI?.inAnimation()) return false;
		if (this.routeUIInput(ip)) return true;
		return this.activeUI ? this.activeUI.captureInput(ip) : false;
	}

	/** Send one UI button tap by name (`'confirm'`, `'cancel'`, `'up'`, …). */
	public sendUITap(button: string): boolean {
		return this.sendUIInput(UIMaster.tapInput(button));
	}

	/**
	 * Send a tap as if it came from *a player's* controller, for screens that read
	 * `ips.player[i]` directly instead of using the cursor (a lobby where every pad acts on its
	 * own seat). Defaults to the main controller — the one whoever is holding the mouse used
	 * to start the game. False when there is no such controller or no screen to take it.
	 */
	public sendPlayerTap(button: string, controllerIndex?: number): boolean {
		if (!this.activeUI || this.activeUI.inAnimation()) return false;
		const index = controllerIndex ?? ControlWrap.getInstance().mainControllerIndex;
		if (index === undefined || index < 0) return false;
		return this.activeUI.captureAllInput({
			[InputSource.ui]: UIMaster.emptyInput(),
			[InputSource.system]: UIMaster.emptyInput(),
			[InputSource.player]: { [index]: UIMaster.tapInput(button) },
		});
	}

	private changeInputType = (e: { buttonLayout?: unknown }): void => {
		debugLog('changeInputType', e.buttonLayout);
	};

	public hideMouseWhenKeyPress: boolean = true;

	private mouseChange(e: MouseEvent): void {
		recordPointer(e);
		if (this.hideMouseWhenKeyPress) {
			this.rootElement.classList.remove('hideMouse');
		}
	}

	/**
	 * Suppress the browser's native right-click menu inside the UI root by default, so a
	 * right-click is free to act as a UI gesture (see DguElement.onContext). Set to false
	 * to let the native menu through. Element-level onContext handlers still run either way.
	 */
	public disableContextMenu: boolean = true;

	/**
	 * **Right-click is cancel.** The mouse's half of the confirm/cancel pair: left-click presses
	 * what is under the pointer, right-click is the same "back" every pad and keyboard already
	 * has. Without it a mouse-only player has no way to say "no" — every screen's cancel is
	 * reachable from a button somewhere, but "back out of what I am holding" (a colour, a ready
	 * flag, a CPU seat) is a *gesture*, and the mouse had none.
	 *
	 * Routed as an ordinary synthetic cancel tap, so it walks exactly the chain a real press
	 * walks — no screen needs a parallel mouse API, and the cancel *stacks* screens implement
	 * (innermost thing first) keep working unchanged.
	 *
	 * An element with its own {@link DguElement.onContext} handler stops the event before it gets
	 * here, so a real context action still wins. Set false for a UI that wants right-click free.
	 */
	public rightClickCancels: boolean = true;

	private onContextMenu(e: MouseEvent): void {
		if (this.disableContextMenu) e.preventDefault();
		if (!fromTouch(e) && this.rightClickCancels) this.sendUITap(UIButtonOptional.cancel);
	}

	//================================================================

	private activeUI?: UIParentRoot;
	private activeChild?: UIChild;
	private _activeComponent?: UISelectable;

	private activeBG?: UI;
	// There was an `activeGame` here, read by two branches of `frameUpdate` and **assigned by
	// nothing** — so both branches were dead and "the game screen" was in fact driven by the
	// ordinary `activeUI.captureAllInput` fallback at the bottom. It is gone rather than wired up:
	// the question it was pretending to answer is `wantGameInput()`'s, which the app loop already
	// asks every frame. Leaving a field that looks like the mechanism is worse than not having one
	// — it cost a whole debugging session of a game that "would not run in the background".
	private activeMain?: UIParentRoot;
	private activePanels: UIPanel[] = [];
	private activeFG?: UI;

	private breadCrumb: UIParentRoot[] = [];

	/**
	 * Who exists (§14 of the multiplayer UI plan). Empty/one entry ⇒ every method above and
	 * below keeps using `_activeComponent`/`activeChild` exactly as it always has — see the
	 * `participants.size > 1` branches in `frameUpdate`, `setActiveUI`, `setActiveComponent` and
	 * `removeIfActive`, the only four places that ever look at this.
	 */
	public readonly participants = new ParticipantRegistry();
	private cursors = new Map<ParticipantId, ParticipantCursor>();

	private cursorSlot(pid: ParticipantId): ParticipantCursor {
		let c = this.cursors.get(pid);
		if (!c) {
			c = { hadActive: false };
			this.cursors.set(pid, c);
		}
		return c;
	}

	/** Register a participant and seat them once the active screen has something selectable. */
	public addParticipant(p: Participant): void {
		this.participants.add(p);
		if (this.activeUI) this.ensureActiveComponentFor(p.id, this.activeUI);
	}

	/** Forget a participant (§22.1), releasing whatever they had selected first. */
	public removeParticipant(pid: ParticipantId): void {
		const c = this.cursors.get(pid);
		if (c?.component) withParticipant(pid, () => (c.component!.active = false));
		this.cursors.delete(pid);
		this.participants.remove(pid);
	}

	/** The control a specific participant's cursor is on, if any. */
	public componentOf(pid: ParticipantId): UISelectable | undefined {
		return this.cursors.get(pid)?.component;
	}

	/**
	 * The screen or top panel currently taking input. Read it to know *what* the player is
	 * looking at — a hint bar bounds its walk up the tree with this, so a cursor left behind
	 * under an open modal cannot contribute to the modal's legend.
	 */
	public get activeRoot(): UIParentRoot | undefined {
		return this.activeUI;
	}

	/** Where input goes when nothing is selected: the deepest cursor container. */
	public get cursorTarget(): UIChild | undefined {
		return this.activeChild;
	}

	/** The per-participant equivalent of {@link cursorTarget}. */
	public cursorTargetOf(pid: ParticipantId): UIChild | undefined {
		return this.cursors.get(pid)?.child;
	}

	/**
	 * The control the cursor is on, if any. Read it to describe the selection — that is what a
	 * help-hint bar does; pair it with the `activeComponent` event to follow the cursor.
	 *
	 * Once more than one participant exists this reports **PRIMARY only** — the old single-player
	 * meaning, preserved on purpose (§15.3) so a help-hint bar never has to know multi-cursor
	 * exists. Use {@link componentOf} for anyone else's selection.
	 */
	public get activeComponent(): UISelectable | undefined {
		if (this.participants.size <= 1) return this._activeComponent;
		return this.cursors.get(PRIMARY)?.component;
	}

	/** Fired on every selection change (`detail.component`, undefined when it was cleared). */
	private emitActiveComponent(): void {
		this.dispatchEvent(new CustomEvent('activeComponent', { detail: { component: this._activeComponent } }));
	}

	/**
	 * The per-participant equivalent of `emitActiveComponent` above, used only once
	 * `participants.size > 1`. Also re-fires the plain `'activeComponent'` event when `pid` is
	 * `PRIMARY`, so anything already listening for it (a help-hint bar) keeps working unchanged.
	 */
	private emitParticipantCursor(pid: ParticipantId): void {
		const component = this.cursors.get(pid)?.component;
		this.dispatchEvent(new CustomEvent('participantCursor', { detail: { pid, component } }));
		if (pid === PRIMARY) {
			this.dispatchEvent(new CustomEvent('activeComponent', { detail: { component } }));
		}
	}

	//================================================================

	public async showMain(ui?: UIParentRoot): Promise<void> {
		if (ui === this.activeMain) return;
		await this.closeMain();
		await this.appendMain(ui);
	}

	private async closeMain(): Promise<void> {
		if (this.activeMain) {
			// suspendOnExit screens (menus) are kept hidden so they resume cheaply; others
			// (e.g. a running game holding a canvas/ticker) are torn down via exitAni so they
			// don't linger in the DOM and leak resources across navigations.
			const keep = (this.activeMain.constructor as { suspendOnExit?: boolean }).suspendOnExit ?? false;
			if (keep) await this.activeMain.suspend();
			else await this.activeMain.exitAni();
		}
		this.activeMain = undefined;
	}

	private async appendMain(ui?: UIParentRoot): Promise<void> {
		this.activeMain = ui;
		this.onResize();
		if (ui) {
			this.layers['main'].appendChild(ui);
			this.setActiveUI(ui);
			await ui.enterAni();
		}
	}

	public async showBG(ui?: UI): Promise<void> {
		if (this.activeBG) {
			await this.activeBG.exitAni();
		}
		this.activeBG = ui;
		if (ui) {
			this.layers['bg'].appendChild(ui);
			return ui.enterAni();
		}
	}

	public async showFG(ui?: UI): Promise<void> {
		if (this.activeFG) {
			await this.activeFG.exitAni();
		}
		this.activeFG = ui;
		if (ui) {
			this.layers['fg'].appendChild(ui);
			return ui.enterAni();
		}
	}

	public async showPanel(panel: UIPanel): Promise<void> {
		if (this.activePanels.indexOf(panel) >= 0) {
			throw new Error('panel already exist');
		}
		this.activePanels.push(panel);
		this.layers['panel'].appendChild(panel);
		this.setActiveUI(panel);
		await panel.enterAni();
	}

	public async closedPanel(panel: UIPanel): Promise<void> {
		const id = this.activePanels.indexOf(panel);
		if (id == this.activePanels.length - 1) {
			this.activePanels.pop();
		} else if (id !== -1) {
			this.activePanels = removeElementWithIndex(this.activePanels, id);
		}
		if (this.activeUI === panel) {
			this.findActiveUI();
		}
	}

	public async closeAllPanel(): Promise<void> {
		await Promise.all(this.activePanels.map((panel) => panel.close()));
		this.findActiveUI();
	}

	public async closeLastPanel(): Promise<void> {
		if (this.activePanels.length > 0) {
			await this.activePanels.pop()!.close();
		}
		this.findActiveUI();
	}

	public async next(ui: UIParentRoot): Promise<void> {
		this.breadCrumb.push(this.activeUI!);
		await this.activeUI?.suspend();

		this.setActiveUI(ui);

		if (isUIParent(ui)) {
			this.showPanel(ui as UIPanel);
		} else {
			this.appendMain(ui);
		}

		await ui.enterAni();
	}

	public async back(): Promise<void> {
		if (this.breadCrumb.length == 0 || !this.activeUI) return;
		await this.activeUI.exitAni();
		this.setActiveUI(this.breadCrumb.pop()!);
		await this.activeUI.resume();
	}

	//================================================================

	public findActiveUI(): void {
		if (this.activePanels.length > 0) {
			this.setActiveUI(this.activePanels[this.activePanels.length - 1]);
		} else if (this.activeMain) {
			this.setActiveUI(this.activeMain);
		} else {
			debugLog('no activeUI');
		}
	}

	private setActiveUI(ui: UIParentRoot): void {
		if (this.activeUI && this.activeUI != ui) {
			this.activeUI.classList.add('nonActive');
		}
		if (this.participants.size > 1) {
			// Every participant loses its selection on a screen change — `activeUI` is
			// deliberately the one thing that stays shared/un-namespaced (§15.3: everyone is
			// always on the same screen), so this is the multi-participant equivalent of the
			// three single-value resets below, done once per participant instead of once.
			for (const p of this.participants.local()) {
				this.setActiveComponentFor(p.id, undefined);
				const c = this.cursorSlot(p.id);
				c.child = undefined;
				c.hadActive = false;
			}
		} else {
			this.setActiveComponent(undefined);
			// The cursor-child fallback belongs to the screen we are leaving; carrying it across would
			// let a modal with nothing selectable steer the menu underneath it.
			this.activeChild = undefined;
			this._hadActive = false; // a fresh screen has yet to seat its first selection
		}
		this.activeUI = ui;
		this.activeUI.classList.remove('nonActive');
		this._noSelectableUI = undefined; // a screen shown again may have grown selectables
		this._noSelectablePids.clear();
		debugOverlay.update('setActiveUI', ui.tagName);
		// A screen of plain content seats no cursor, so `activeComponent` never fires for it —
		// anything describing "the screen we are on" (a control-hint bar) would otherwise still
		// be describing the previous one.
		this.dispatchEvent(new CustomEvent('activeRoot', { detail: { root: ui } }));

		if (this.participants.size > 1) {
			for (const p of this.participants.local()) {
				this.ensureActiveComponentFor(p.id, ui);
				this.setActiveChildFor(p.id);
			}
		} else {
			this.ensureActiveComponent(ui);
			this.setActiveChild(); // re-derive the fallback from the screen we just moved to
		}
	}

	/**
	 * Activate the first selectable of a freshly-shown UI so keyboard/gamepad users see a
	 * default selection immediately — without having to press a direction first. A just-shown
	 * panel renders its children on a later microtask, so a synchronous attempt finds nothing;
	 * we retry across a few frames until the (possibly nested) children exist, then stop. Aborts
	 * if navigation moved on or a selection already landed (e.g. the mouse hovered something).
	 */
	private ensureActiveComponent(ui: UIParentRoot, tries: number = 0): void {
		if (this.activeUI !== ui) return;
		if (this._activeComponent) return;
		const found = ui.findAndActiveFirstSelectable();
		if (found) {
			this.setActiveComponent(found);
			return;
		}
		if (tries < 8) requestAnimationFrame(() => this.ensureActiveComponent(ui, tries + 1));
	}

	/**
	 * Seat a selection on `root` if it is the active UI and has none — called by every parent
	 * after it re-renders (see DguParent.updated).
	 *
	 * The retry loop above gives up after a few frames, which is right for "the children have
	 * not rendered yet" but wrong for the other way a screen ends up with no selection: it was
	 * shown with nothing selectable in it at all, and grew its first control later. A device
	 * list waiting for a device, a panel that swaps its whole body for a second view — both are
	 * legitimately empty for as long as they are empty, and both must take the cursor the moment
	 * they are not. Cheap: it is a re-render hook and it returns immediately in the normal case,
	 * where something is already selected.
	 */
	public seatSelectionIfEmpty(root: unknown): void {
		const ui = this.activeUI;
		if (!ui) return;
		// Only the active screen's own subtree: a background screen re-rendering behind a modal
		// is not a reason to move the cursor into it.
		if (root !== ui && !(root instanceof Element && ui.contains(root) && !isInInactiveTab(root))) return;
		if (this.participants.size > 1) {
			for (const p of this.participants.local()) {
				if (!this.cursorSlot(p.id).component) {
					withParticipant(p.id, () => ui.findAndActiveFirstSelectable());
				}
			}
			return;
		}
		if (this._activeComponent) return;
		const found = ui.findAndActiveFirstSelectable();
		if (found) this.setActiveComponent(found);
	}

	private _recovering = false;
	/** Has the current activeUI ever held a selection? Tells a lost one from a not-yet-seated one. */
	private _hadActive = false;
	/** The screen we have already reported as having nothing selectable. A game screen has no UI to
	 * select by design, so every press would otherwise repeat the same line for the whole match. */
	private _noSelectableUI?: UIParentRoot;
	/** Participants already reported against `_noSelectableUI`, same one-line-per-screen rule. */
	private readonly _noSelectablePids = new Set<ParticipantId>();

	/**
	 * Last-ditch repair for "nothing is selected". With no activeComponent the whole
	 * keyboard/gamepad path is dead — every press is a no-op and the player is stuck with the
	 * mouse — so rather than staying wedged we rebuild the cursor tree (which drops entries a
	 * re-render detached) and re-seat the selection on whatever the active screen can still
	 * select.
	 *
	 * `report` is set by callers whose situation can only be a bug (a cursor pointing at a
	 * detached element, or a screen that had a selection and lost it); those get a
	 * console.error naming the cause, because this is a safety net, not a supported path. A
	 * screen that simply hasn't seated its first selection yet is re-seated quietly.
	 */
	private recoverActiveComponent(why: string, report: boolean = true): boolean {
		const ui = this.activeUI;
		if (!ui || this._recovering) return false;
		this._recovering = true;
		try {
			// keeps every still-valid cursor, re-seats the ones pointing at detached elements
			ui.autoFindCursor();
			const found = ui.findAndActiveFirstSelectable();
			if (!found) {
				// no selectable at all is a legitimate state (a screen of plain content), so
				// this one is never an error — just say so for anyone watching with debug on,
				// and only once per screen: a game screen stays selectable-less for the whole
				// match and every press would land here.
				if (this._noSelectableUI !== ui) {
					this._noSelectableUI = ui;
					debugLog('recoverActiveComponent: nothing selectable in', ui.tagName, '—', why);
				}
				return false;
			}
			this._noSelectableUI = undefined;
			if (report) {
				console.error(
					`[domgameui] activeComponent was lost (${why}) in <${ui.tagName.toLowerCase()}>; ` +
						`forced the selection onto <${found.tagName.toLowerCase()}> to keep the UI usable.`
				);
			}
			this.setActiveComponent(found);
			return true;
		} finally {
			this._recovering = false;
		}
	}

	/**
	 * Whether the active screen wants full game input this frame. False whenever a panel is
	 * open (e.g. the pause menu) or the active screen isn't a game — so the app loop can call
	 * `cw.update(true)` (UI-only) and the game is not driven while a menu has focus. A screen
	 * opts in by implementing `wantsGameInput(): boolean` (e.g. GameScreen returns !paused).
	 */
	public wantGameInput(): boolean {
		return this.activePanels.length === 0 && isGameRunning(this.activeUI);
	}

	public get hasPanel(): boolean {
		return this.activePanels.length > 0;
	}

	/** Drive the match under a panel that says it does not stop it — `DguPanel.overGame`. */
	private runGameBehind(): void {
		const panel = this.activePanels[0];
		const game = this.activeMain;
		if (!panel || !(panel.constructor as { overGame?: boolean }).overGame) return;
		if (game && isGameRunning(game) && !game.inAnimation()) game.captureAllInput(nobody());
	}

	private setActiveChild(): void {
		setTimeout(() => {
			if (!this.activeUI) {
				this.activeChild = undefined;
				debugOverlay.update('activeChild', this.activeChild);
				return;
			}

			if (!this.activeChild && this.activeUI.cursorChild && isUIParent(this.activeUI.cursorChild)) {
				let currChild: UIChild = this.activeUI.cursorChild;
				while (
					(currChild as unknown as UIParent).cursorChild &&
					isUIParent((currChild as unknown as UIParent).cursorChild)
				) {
					currChild = (currChild as unknown as UIParent).cursorChild!;
				}
				this.activeChild = currChild;
				debugOverlay.update('activeChild', this.activeChild.tagName);
			}
		});
	}

	public setActiveComponent(com?: UISelectable): boolean {
		if (this.participants.size > 1) return this.setActiveComponentFor(currentParticipant(), com);
		if (com && isInInactiveTab(com as unknown as Element)) return false;
		if (this._activeComponent === com) return true;
		// A detached element can only come from a cursor that outlived its DOM (a container
		// whose cached children a parent's re-render invalidated). Refuse it *before* letting
		// go of the current selection, and repair the cursor — accepting it would leave
		// activeComponent undefined, i.e. a UI where no button does anything.
		if (com && com.isConnected === false) {
			this.recoverActiveComponent(`<${com.tagName.toLowerCase()}> is no longer in the DOM`);
			return false;
		}
		if (this._activeComponent) {
			this._activeComponent.active = false;
		}
		if (!com) {
			this._activeComponent = undefined;
			debugOverlay.update('activeComponent', undefined);
			this.setActiveChild();
			this.emitActiveComponent();
			return true;
		}
		const comRoot = com.getRoot();
		if (!this.activeUI) {
			this.activeUI = comRoot;
		} else if (this.activeUI != comRoot) {
			return false;
		}
		this._activeComponent = com;
		this._hadActive = true;
		debugOverlay.update('activeComponent', com.tagName + ',' + com.innerHTML);
		this.emitActiveComponent();
		return true;
	}

	public removeIfActive(com: UIChild): void {
		if (this.participants.size > 1) {
			this.clearFromAllParticipants(com);
			return;
		}
		if (this.activeChild === com) {
			this.activeChild = undefined;
			debugOverlay.update('activeChild', this.activeChild);
		}
		if (this._activeComponent === com) {
			this.setActiveComponent(undefined);
		}
		if (isUIParent(com)) {
			(com as unknown as UIParent).getChildren().forEach((child: UIChild) => {
				this.removeIfActive(child);
			});
		}
		if (!com.isConnected) {
			(com as unknown as { destroy(): void }).destroy();
		}
	}

	//multi-participant (§14-21 of the multiplayer UI plan)========================
	// Everything below is additive: none of it runs, and none of the state above is read by it,
	// unless `participants.size > 1`. It is a parallel implementation of the routing/selection
	// methods above it, not a generalisation of them — see the review discussion that settled on
	// this shape over converting `_activeComponent`/`activeChild` into computed properties.

	/** Per-participant equivalent of `routeUIInput` — same control flow, `cursors.get(pid)`
	 * instead of `_activeComponent`/`activeChild`. Reuses `bubbleInput`/`ownsChild` as-is: neither
	 * touches single-participant state, both are pure functions of what's passed in. */
	private routeUIInputFor(pid: ParticipantId, ui: Input): boolean {
		if (UIMaster.isPress(ui)) countPress();
		const c = this.cursorSlot(pid);
		if (c.component && !this.ownsChild(c.component)) {
			this.setActiveComponentFor(pid, undefined);
		}
		if (c.component) return this.bubbleInput(c.component, ui);
		if (this.activeUI && ui.ui_tap.length > 0) {
			this.recoverActiveComponentFor(pid, 'a button was pressed with nothing selected', c.hadActive);
		}
		if (c.child && !this.ownsChild(c.child)) {
			c.child = undefined;
		}
		if (c.child) return this.bubbleInput(c.child, ui);
		return false;
	}

	/** Per-participant equivalent of `setActiveComponent`. */
	private setActiveComponentFor(pid: ParticipantId, com?: UISelectable): boolean {
		return withParticipant(pid, () => {
			const c = this.cursorSlot(pid);
			if (com && isInInactiveTab(com as unknown as Element)) return false;
			if (c.component === com) return true;
			if (com && com.isConnected === false) {
				this.recoverActiveComponentFor(pid, `<${com.tagName.toLowerCase()}> is no longer in the DOM`);
				return false;
			}
			if (c.component) c.component.active = false;
			if (!com) {
				c.component = undefined;
				this.setActiveChildFor(pid);
				this.emitParticipantCursor(pid);
				return true;
			}
			const comRoot = com.getRoot();
			if (!this.activeUI) this.activeUI = comRoot;
			else if (this.activeUI != comRoot) return false;
			c.component = com;
			c.hadActive = true;
			this.emitParticipantCursor(pid);
			return true;
		});
	}

	/** Per-participant equivalent of `recoverActiveComponent`. Shares `_recovering`: the flag
	 * only guards against one recovery attempt re-entering itself mid-call, which can't happen
	 * across two participants' separate top-level loop iterations. */
	private recoverActiveComponentFor(pid: ParticipantId, why: string, report: boolean = true): boolean {
		const ui = this.activeUI;
		if (!ui || this._recovering) return false;
		this._recovering = true;
		try {
			return withParticipant(pid, () => {
				ui.autoFindCursor();
				const found = ui.findAndActiveFirstSelectable();
				if (!found) {
					if (this._noSelectableUI !== ui) {
						this._noSelectableUI = ui;
						this._noSelectablePids.clear();
					}
					if (!this._noSelectablePids.has(pid)) {
						this._noSelectablePids.add(pid);
						debugLog('recoverActiveComponent: nothing selectable in', ui.tagName, '—', why, 'pid', pid);
					}
					return false;
				}
				this._noSelectableUI = undefined;
				this._noSelectablePids.clear();
				if (report) {
					console.error(
						`[domgameui] activeComponent was lost (${why}) in <${ui.tagName.toLowerCase()}> for participant ${pid}; ` +
							`forced the selection onto <${found.tagName.toLowerCase()}> to keep the UI usable.`
					);
				}
				this.setActiveComponentFor(pid, found);
				return true;
			});
		} finally {
			this._recovering = false;
		}
	}

	/** Per-participant equivalent of `ensureActiveComponent`. */
	private ensureActiveComponentFor(pid: ParticipantId, ui: UIParentRoot, tries: number = 0): void {
		if (this.activeUI !== ui) return;
		if (this.cursorSlot(pid).component) return;
		const found = withParticipant(pid, () => ui.findAndActiveFirstSelectable());
		if (found) {
			this.setActiveComponentFor(pid, found);
			return;
		}
		if (tries < 8) requestAnimationFrame(() => this.ensureActiveComponentFor(pid, ui, tries + 1));
	}

	/** Per-participant equivalent of `setActiveChild`. */
	private setActiveChildFor(pid: ParticipantId): void {
		setTimeout(() => {
			withParticipant(pid, () => {
				const c = this.cursorSlot(pid);
				if (!this.activeUI) {
					c.child = undefined;
					return;
				}
				if (!c.child && this.activeUI.cursorChild && isUIParent(this.activeUI.cursorChild)) {
					let currChild: UIChild = this.activeUI.cursorChild;
					while (
						(currChild as unknown as UIParent).cursorChild &&
						isUIParent((currChild as unknown as UIParent).cursorChild)
					) {
						currChild = (currChild as unknown as UIParent).cursorChild!;
					}
					c.child = currChild;
				}
			});
		});
	}

	//reachability audit (util/reachability.ts)=====================================
	// The audit moves a real cursor around with real presses and must leave it exactly where it
	// found it. Everything else it touches is public (parent cursor slots, control `active`
	// flags); these two are the part only UIMaster holds. Not API — the names say so.

	/** @internal Everything UIMaster itself holds about `pid`'s cursor, for an exact restore. */
	public _saveCursor(pid: ParticipantId): CursorState {
		if (this.participants.size > 1) {
			const c = this.cursorSlot(pid);
			return { component: c.component, child: c.child, hadActive: c.hadActive };
		}
		return { component: this._activeComponent, child: this.activeChild, hadActive: this._hadActive };
	}

	/**
	 * @internal Put back what {@link _saveCursor} returned. No arbitration and no side effects
	 * beyond the selection-changed event: the controls' own `active` flags are restored by the
	 * caller, which snapshotted them all.
	 */
	public _restoreCursor(pid: ParticipantId, s: CursorState): void {
		if (this.participants.size > 1) {
			const c = this.cursorSlot(pid);
			const changed = c.component !== s.component;
			c.component = s.component;
			c.child = s.child;
			c.hadActive = s.hadActive;
			if (changed) this.emitParticipantCursor(pid);
			return;
		}
		const changed = this._activeComponent !== s.component;
		this._activeComponent = s.component;
		this.activeChild = s.child;
		this._hadActive = s.hadActive;
		debugOverlay.update('activeComponent', s.component?.tagName);
		debugOverlay.update('activeChild', s.child?.tagName);
		if (changed) this.emitActiveComponent();
	}

	/** Per-participant equivalent of `removeIfActive`'s body — clears `com` out of *every*
	 * registered participant's slot (not just the ambient one: a component being torn down does
	 * not know who currently has it), then destroys it exactly once, same recursion shape as the
	 * single-participant version above. */
	private clearFromAllParticipants(com: UIChild): void {
		for (const p of this.participants.list()) {
			const c = this.cursorSlot(p.id);
			if (c.child === com) c.child = undefined;
			if (c.component === com) this.setActiveComponentFor(p.id, undefined);
		}
		if (isUIParent(com)) {
			(com as unknown as UIParent)
				.getChildren()
				.forEach((child: UIChild) => this.clearFromAllParticipants(child));
		}
		if (!com.isConnected) {
			(com as unknown as { destroy(): void }).destroy();
		}
	}
}
