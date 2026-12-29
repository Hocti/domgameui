import { html, type TemplateResult } from 'lit-html';
import { Input, InputGroup, UDLR } from 'controlwrap';
import {
	UIParent,
	UIChild,
	UISelectable,
	nowSelectable,
	isUIParent,
	isUISelectable,
	isPartitioned,
} from '../interface/UIInterface';
import { DguElement } from '../core/DguElement';
import { releaseActive, seatSelectionIfEmpty } from '../core/activeComponent';
import { currentParticipant, withParticipant, type ParticipantId } from '../core/participants';
import { getUIChildren, isInInactiveTab, revealCursorAround } from '../util/parent';

type CursorSlot = { child: UIChild | undefined; index: number };

/**
 * Cursor-owning base (= old UIParentBase). Implements UIParent only — it deliberately
 * has NO getParent, so subclasses that stay parent-only (DguScreen/DguPanel) register
 * as roots via the type guards, while DguContainer adds UIChild to become a container.
 * Cursor/focus algorithm ported verbatim from UIParentBase.
 */
export abstract class DguParent extends DguElement implements UIParent {
	uiChildren: UIChild[] = [];
	cursorSelectable: boolean = false;

	/**
	 * One cursor position per participant (§15.2 of the multiplayer UI plan). `cursorChild`/
	 * `cursorIndex` below are now getters/setters over `slots.get(currentParticipant())` instead
	 * of plain fields, so every existing read/write site in this file (and every subclass) keeps
	 * working completely unmodified — on the single-participant path the ambient id is always
	 * `PRIMARY`, so it's one entry in the map instead of one pair of fields, nothing else differs.
	 */
	private slots = new Map<ParticipantId, CursorSlot>();

	private cursorSlot(pid: ParticipantId = currentParticipant()): CursorSlot {
		let s = this.slots.get(pid);
		if (!s) {
			s = { child: undefined, index: -1 };
			this.slots.set(pid, s);
		}
		return s;
	}

	get cursorChild(): UIChild | undefined {
		return this.cursorSlot().child;
	}
	set cursorChild(v: UIChild | undefined) {
		this.cursorSlot().child = v;
	}
	get cursorIndex(): number {
		return this.cursorSlot().index;
	}
	set cursorIndex(v: number) {
		this.cursorSlot().index = v;
	}

	/** Read another participant's slot without switching the ambient context. */
	cursorChildFor(pid: ParticipantId): UIChild | undefined {
		return this.slots.get(pid)?.child;
	}
	cursorIndexFor(pid: ParticipantId): number {
		return this.slots.get(pid)?.index ?? -1;
	}

	public loopCursor: boolean = false;
	static ignoreX: boolean = false;
	static ignoreY: boolean = false;

	getChildren(renew: boolean = false): UIChild[] {
		if (renew) this.uiChildren = getUIChildren(this);
		return this.uiChildren;
	}

	protected updated(): void {
		const old = [...this.uiChildren];
		this.getChildren(true);
		if (old.length !== this.uiChildren.length) {
			this.requestUpdate();
			return;
		}
		for (let i = 0; i < this.uiChildren.length; i++) {
			if (old[i] !== this.uiChildren[i]) {
				this.requestUpdate();
				return;
			}
		}
		if (this.cursorChild && this.uiChildren.indexOf(this.cursorChild) === -1) {
			releaseActive(this.cursorChild);
			this.setCursor(undefined);
		}
		// §14.2 of the multiplayer UI plan: the ambient participant is one module-level variable,
		// not a per-call context, so it cannot be trusted to still be `pid` once a timer fires —
		// something else may have run (and restored it) in between. Capture it now and re-open a
		// fresh, synchronous `withParticipant` inside the callback instead.
		const pid = currentParticipant();
		setTimeout(() => {
			withParticipant(pid, () => {
				this.autoFindCursor();
				// A re-render can be the moment a screen gains its first selectable — a device list
				// that had nothing plugged in, a panel swapping one view for another. Nothing else
				// would notice: the selection is seated when a screen is *shown*, and a screen shown
				// empty stays empty, i.e. unusable by keyboard or gamepad.
				seatSelectionIfEmpty(this);
			});
		});
	}

	setCursor(com?: UIChild, autoActive: boolean = true): void {
		this.cursorChild = com;
		if (com) {
			this.cursorIndex = this.uiChildren.indexOf(com);
			if (isUISelectable(com)) {
				if (autoActive) (com as UISelectable).active = true;
			} else if (isUIParent(com)) {
				(com as unknown as UIParent).autoFindCursor();
				if (autoActive) (com as unknown as UIParent).findAndActiveFirstSelectable();
			}
		} else {
			this.cursorIndex = -1;
		}
		revealCursorAround(this);
	}

	setCursorById(id: number, autoActive: boolean = true): void {
		this.setCursor(this.uiChildren[id], autoActive);
	}

	private autoFindChildCursor(selectFirst = false, autoActive = false): void {
		for (const ch of this.uiChildren) {
			if (isUIParent(ch)) (ch as unknown as UIParent).autoFindCursor(selectFirst, autoActive);
		}
	}

	autoFindCursor(selectFirst = false, autoActive = false): void {
		// Rebuild the cached list first. `uiChildren` is only refreshed by this element's own
		// updated(), but an ancestor's re-render can add or remove *our* rows without us
		// re-rendering at all (lit-html owns that DOM: e.g. a settings panel re-rendering the
		// remap rows inside its scroll container). A stale entry is a detached element, and
		// moving the cursor onto one asks UIMaster to activate something that is no longer in
		// the DOM — which used to drop activeComponent to undefined and deaden every button.
		// This runs on re-renders and cursor moves, not per frame, so the walk is cheap.
		this.getChildren(true);
		if (this.uiChildren.length > 0) {
			if (selectFirst || !this.cursorChild || this.uiChildren.indexOf(this.cursorChild) === -1) {
				this.setCursor(this.uiChildren[0], autoActive);
			} else {
				this.setCursor(this.cursorChild, autoActive);
			}
			this.autoFindChildCursor(selectFirst, autoActive);
		} else {
			this.setCursor(undefined);
		}
	}

	renewSelectable(): boolean {
		if (this.uiChildren.length > 0) {
			for (const ch of this.uiChildren) {
				if (isUISelectable(ch) && (ch as UISelectable).unselectable === false) {
					this.cursorSelectable = true;
				} else if (isUIParent(ch)) {
					const r = (ch as unknown as UIParent).renewSelectable();
					if (r && !this.cursorSelectable) this.cursorSelectable = true;
				}
			}
		}
		return this.cursorSelectable;
	}

	private findAndActiveIfSelectable(element: UIChild): UISelectable | undefined {
		if (!element.isConnected || isInInactiveTab(element as unknown as Element)) return undefined;
		if (isUISelectable(element) && (element as UISelectable).unselectable === false) {
			(element as UISelectable).active = true;
			return element as UISelectable;
		}
		if (isUIParent(element)) {
			// A partition that doesn't belong to the ambient participant must never receive the
			// "seat a default selection" auto-fill either — otherwise a fresh screen could hand
			// PRIMARY's opening cursor to some other participant's private area just because it
			// happens to come first in DOM order (see DguPartition, §19.5).
			if (isPartitioned(element) && !element.allowsParticipant()) return undefined;
			const r = (element as unknown as UIParent).findAndActiveFirstSelectable();
			if (r) return r;
		}
		return undefined;
	}

	findAndActiveFirstSelectable(): UISelectable | undefined {
		if (this.uiChildren.length === 0) return undefined;
		if (this.cursorIndex !== -1 && this.uiChildren[this.cursorIndex]) {
			const r = this.findAndActiveIfSelectable(this.uiChildren[this.cursorIndex]);
			if (r) return r;
		}
		for (let i = 0; i < this.uiChildren.length; i++) {
			if (i === this.cursorIndex) continue;
			const r = this.findAndActiveIfSelectable(this.uiChildren[i]);
			if (r) return r;
		}
		return undefined;
	}

	moveCursor(x: number, y: number): boolean {
		const direction = x !== 0 ? (x === -1 ? 'left' : 'right') : y === -1 ? 'up' : y === 1 ? 'down' : '';
		const toName = this.cursorChild?.getAttribute('next-' + direction);
		if (toName) {
			for (const ch of this.uiChildren) {
				if (this.cursorChild === ch) continue;
				if (ch.getAttribute('name') === toName) {
					this.setCursor(ch, true);
					return true;
				}
			}
		}
		const [stayInside, cursor] = this.getNewCursor(x !== 0 ? x : y);
		if (stayInside) {
			this.setCursorById(cursor, true);
			return true;
		}
		return false;
	}

	getNewCursor(add: number, fromIndex: number = -1): [boolean, number] {
		if (fromIndex < 0) fromIndex = this.cursorIndex;
		let newIndex = fromIndex + add;
		if (this.loopCursor) {
			newIndex = ((newIndex % this.uiChildren.length) + this.uiChildren.length) % this.uiChildren.length;
		} else if (newIndex < 0) return [false, -1];
		else if (newIndex >= this.uiChildren.length) return [false, 1];
		if (newIndex === this.cursorIndex) return [false, 0];
		const next = this.uiChildren[newIndex];
		// `!next.isConnected` = a leftover of a re-render this container never saw (see
		// autoFindCursor). Never land on one: it can't be activated, so it would swallow the
		// press instead of moving the cursor.
		if (!next.isConnected || isInInactiveTab(next as unknown as Element) || !nowSelectable(next))
			return this.getNewCursor(add, newIndex);
		return [true, newIndex];
	}

	captureAllInput(_ipg: InputGroup): boolean {
		return false;
	}

	captureInput(ip: Input): boolean {
		if (this.handleContextInput(ip)) return true;
		const udlr = UDLR(ip);
		if (
			((udlr.x !== 0 && !(this.constructor as typeof DguParent).ignoreX) ||
				(udlr.y !== 0 && !(this.constructor as typeof DguParent).ignoreY)) &&
			this.uiChildren.length > 0
		) {
			if (this.cursorIndex === -1) {
				this.autoFindCursor(true);
				this.findAndActiveFirstSelectable();
				return true;
			}
			this.renewSelectable();
			return this.moveCursor(udlr.x, udlr.y);
		}
		for (const [buttonName, callback] of this.bindedButton) {
			if (ip.ui_tap.indexOf(buttonName) !== -1 && callback(ip)) return true;
		}
		return false;
	}

	private bindedButton = new Map<string, (ip: Input) => boolean>();

	bindButton(buttonName: string, callback?: (ip: Input) => boolean): void {
		if (callback === undefined) this.bindedButton.delete(buttonName);
		else this.bindedButton.set(buttonName, callback);
	}

	render(): TemplateResult | null {
		return html`${this.content}`;
	}

	destroy(): void {
		this.uiChildren.forEach((c) => (c as unknown as { destroy(): void }).destroy());
		this.uiChildren = [];
		this.slots.clear();
		super.destroy();
	}
}
