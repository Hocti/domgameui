import { fromTouch } from './pointer';
import { render, type TemplateResult } from 'lit-html';
import type { Input, XY } from 'controlwrap';
import { UIButtonOptional } from 'controlwrap';
import { captureChildren } from './registry';
import { getRoot } from '../util/parent';

/** Position payload handed to a custom `onContext` handler. */
export type ContextInfo = {
	/** cursor position in viewport (client) coordinates */
	cursorGlobal: XY;
	/** cursor position relative to the element's top-left corner */
	local: XY;
	/** the element's own bounding rect (global position + size) */
	elementRect: DOMRect;
	/** the element parent's bounding rect, or null if there is no parent element */
	parentRect: DOMRect | null;
};

/**
 * What a right-click (or gamepad `info`, see `contextByInfo`) does on an element:
 *  - `null`     — nothing (the native context menu is still suppressed by UIMaster);
 *  - `'cancel'` — acts as a UI cancel, dismissing the owning screen/panel;
 *  - a function — called with a {@link ContextInfo} describing where the click landed.
 */
export type ContextAction = null | 'cancel' | ((info: ContextInfo) => void);

/** A one-frame synthetic UI input carrying a single `cancel` tap. */
function makeCancelInput(): Input {
	return { ui_tap: [UIButtonOptional.cancel], ui_pressing: [], ui_repeat: [] };
}

/**
 * Base custom element for domgameui v3. Light-DOM only (no shadow root), rendered
 * with standalone lit-html so DOM nodes are preserved across renders — animations
 * that touch `style` directly (ani-lib) are never interrupted.
 *
 * Rules (must not be broken by subclasses):
 *  1. no `console.*` inside `render()` — use debugLog;
 *  2. no IntersectionObserver / MutationObserver unless disconnected symmetrically
 *     in `disconnectedCallback` (v3 deliberately has no visibility observer);
 *  3. all logging goes through `debugLog`.
 */
export abstract class DguElement extends HTMLElement {
	static readonly tag: string;
	static suspendOnExit: boolean = false;

	/** Attribute → property type map; subclasses list observed attrs + their types. */
	static observedAttributes: string[] = [];
	static attributeTypes: Record<string, 'boolean' | 'string' | 'number'> = {};

	/** Original children captured on first connect (see captureChildren). */
	protected content: DocumentFragment = document.createDocumentFragment();
	private _captured = false;

	private _updatePending = false;
	private _hasRendered = false;

	protected _inAnimation: boolean = false;
	protected _isDisplay: boolean = false;

	/**
	 * Right-click behaviour for this element (see {@link ContextAction}). Right-clicks
	 * bubble, so setting this on a panel makes a right-click anywhere inside it fire —
	 * unless an inner element handles its own onContext first. Defaults to `null`.
	 */
	onContext: ContextAction = null;
	/** When true, the gamepad `info` button also triggers {@link onContext}. */
	contextByInfo: boolean = false;
	/** Opt in only for a real menu. Touch never invokes the 'cancel' shorthand. */
	contextByTouch = false;

	get hasTouchMenu(): boolean {
		return this.contextByTouch && typeof this.onContext === 'function';
	}

	/** Subclasses implement. Return null to opt out of DOM ownership (hand-build in connectedCallback). */
	protected render(): TemplateResult | null {
		return null;
	}

	/** Runs after each render (subclass hook — equivalent to old updated()). */
	protected updated(): void {}
	/** Runs once, after the first render. */
	protected firstUpdated(): void {}

	/** microtask-batched; multiple calls in one tick render once. */
	requestUpdate(): void {
		if (this._updatePending || !this.isConnected) return;
		this._updatePending = true;
		queueMicrotask(() => {
			this._updatePending = false;
			if (!this.isConnected) return;
			const t = this.render();
			if (t !== null) render(t, this);
			if (!this._hasRendered) {
				this._hasRendered = true;
				this.firstUpdated();
			}
			this.updated();
		});
	}

	connectedCallback(): void {
		if (!this._captured) {
			this.content = captureChildren(this);
			this._captured = true;
		}
		this.addEventListener('contextmenu', this._onContextMenu);
		this.requestUpdate();
	}

	disconnectedCallback(): void {
		this.removeEventListener('contextmenu', this._onContextMenu);
	}

	//context (right-click / gamepad `info`)===================================

	private _onContextMenu = (e: MouseEvent): void => {
		if (fromTouch(e) && !this.hasTouchMenu) return;
		// No handler here: let it bubble to an ancestor that may have one; the native
		// menu is suppressed globally by UIMaster regardless.
		if (!this.onContext) return;
		e.preventDefault();
		e.stopPropagation();
		const rect = this.getBoundingClientRect();
		this.triggerContext({ x: e.clientX, y: e.clientY }, { x: e.clientX - rect.left, y: e.clientY - rect.top });
	};

	/** Run the configured {@link onContext} action. `local` is the cursor pos relative to this element. */
	triggerContext(cursorGlobal: XY, local: XY): void {
		const action = this.onContext;
		if (!action) return;
		if (action === 'cancel') {
			this.sendCancel();
			return;
		}
		const parent = this.parentElement;
		action({
			cursorGlobal,
			local,
			elementRect: this.getBoundingClientRect(),
			parentRect: parent ? parent.getBoundingClientRect() : null,
		});
	}

	/**
	 * Handle a gamepad `info` press as an onContext trigger (positions default to the
	 * element centre, since there is no pointer). Returns true when it consumed the input.
	 * Call from a subclass `captureInput` that wants the `info` shortcut.
	 */
	protected handleContextInput(ip: Input): boolean {
		if (!this.contextByInfo || !this.onContext) return false;
		if (!ip.ui_tap.includes(UIButtonOptional.info)) return false;
		const rect = this.getBoundingClientRect();
		this.triggerContext(
			{ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
			{ x: rect.width / 2, y: rect.height / 2 }
		);
		return true;
	}

	/** Feed a synthetic `cancel` UI input to the owning screen/panel (or to self, if it captures input). */
	sendCancel(): void {
		const ip = makeCancelInput();
		const self = this as unknown as { captureInput?: (ip: Input) => boolean };
		if (typeof self.captureInput === 'function' && self.captureInput(ip)) return;
		const root = getRoot(this) as unknown as { captureInput?: (ip: Input) => boolean } | undefined;
		root?.captureInput?.(ip);
	}

	attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
		const type = (this.constructor as typeof DguElement).attributeTypes[name] ?? 'string';
		let v: unknown;
		if (type === 'boolean') v = value !== null;
		else if (type === 'number') v = value === null ? undefined : Number(value);
		else v = value === null ? undefined : value;
		(this as Record<string, unknown>)[name] = v;
		this.requestUpdate();
	}

	//display / lifecycle (bodies from old UIBase)==============================

	/**
	 * The inline `display` to put back when this element is shown again.
	 *
	 * `show()` used to hard-code `block`, which quietly destroyed the layout of anything that
	 * declared its own — a panel styling itself `display:flex; flex-direction:column` so that a
	 * scrolling body fills the space between a fixed header and a fixed footer came back as a
	 * block, the `flex:1` on that body meant nothing, and the panel grew past the bottom of the
	 * screen with its buttons out of reach. Whatever the element was displayed as is what it is
	 * displayed as next time.
	 */
	private _shownDisplay = '';

	show(): void {
		const current = this.style.display;
		if (current && current !== 'none') this._shownDisplay = current;
		this.style.display = this._shownDisplay || 'block';
		this._isDisplay = true;
	}
	hide(): void {
		const current = this.style.display;
		if (current && current !== 'none') this._shownDisplay = current;
		this.style.display = 'none';
		this._isDisplay = false;
	}

	async enterAni(): Promise<void> {
		this.show();
	}
	async suspend(): Promise<void> {
		this.hide();
	}
	async resume(): Promise<void> {
		this.show();
	}
	async exitAni(): Promise<void> {
		this.hide();
		if (!(this.constructor as typeof DguElement).suspendOnExit) this.destroy();
	}

	destroy(): void {
		this.remove();
	}

	inAnimation(): boolean {
		return this._inAnimation;
	}
	isDisplay(): boolean {
		return this._isDisplay;
	}
}
