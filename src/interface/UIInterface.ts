import { Input, InputGroup } from 'controlwrap';

export type inputType = string | number | boolean;

export interface UI extends HTMLElement {
	//display

	show(): void;
	hide(): void;
	destroy(): void;

	enterAni(): Promise<void>;
	exitAni(): Promise<void>;
	suspend(): Promise<void>;
	resume(): Promise<void>;

	inAnimation(): boolean;
	isDisplay(): boolean;
}

export interface UIInteractive extends UI {
	captureInput(ip: Input): boolean; //false=pass to parent
}

export interface UIParent extends UIInteractive {
	//UIRoot,Container

	captureAllInput(ipg: InputGroup): boolean; //false=pass to parent

	getChildren(): UIChild[];
	//nowSelectableDeep(element:UIChild):boolean;
	//cursor
	cursorChild: UIChild | undefined;
	cursorIndex: number;
	cursorSelectable: boolean;
	//resetCursor():void;
	setCursor(com?: UIChild, autoActive?: Boolean): void;
	autoFindCursor(selectFirst?: boolean, autoActive?: Boolean): void;
	findAndActiveFirstSelectable(): UISelectable | undefined;
	renewSelectable(): boolean;
	bindButton(buttonName: string, callback?: (ip: Input) => boolean): void;
}

export interface UIChild extends UIInteractive {
	//button,Container
	getParent(): UIParent | undefined;
	getRoot(): UIParentRoot | undefined;
	setParentsCursorToMe(): void;
}

export interface UISelectable extends UIChild {
	//button
	active: boolean;
	lock: boolean;
	unselectable: boolean;

	/** Plain-text "what does this do" for a help-hint bar (see DguControl.help). */
	help?: string;
	getHelp?(): string;
	/*
    label?:string;

    selected:boolean;
    triggered:boolean;
    select():boolean;
    */

	callback?: (t?: any) => void;
}
export interface UIParentRoot extends UIParent {}
export interface UIPanel extends UIParentRoot {
	clickBG2Close: boolean;
	allowUserClose: boolean;
	close(): Promise<void>;
}

export interface UIInput<T extends inputType> extends UISelectable {
	//checkbox,selector
	getVal(): T;
	setVal(val: T): void;
}

/**
 * A container the right stick can scroll (see `DguScrollContainer`).
 *
 * Duck-typed like {@link isPartitioned} rather than imported, so this interface module keeps
 * depending on no container implementation — and so an app that scrolls something of its own
 * (a canvas viewport, a chat log) can join in by implementing the two methods.
 */
export interface UIScrollable {
	/**
	 * Whether this container scrolls **at all** — i.e. its content does not fit.
	 *
	 * Deliberately not "can it move in this direction right now": a container sitting at its
	 * bottom is still the container the cursor is in, and it stays there. Were it to answer no
	 * at the end, the input would fall through to something further out and the view would jump
	 * somewhere else the moment the list ran out — which is exactly the behaviour a scrollbar
	 * does not have. The one thing this *does* filter out is a container whose content happens
	 * to fit, which is not a scrollable thing on screen at all (a `dgu-grid` inside a
	 * `dgu-scroll` is usually one of these) and must not swallow the input from the real one.
	 */
	canAnalogScroll(): boolean;
	/**
	 * Scroll by `dx`/`dy` layout px (negative = towards the top / left), clamped at both ends.
	 * True when it actually moved.
	 */
	analogScroll(dx: number, dy: number): boolean;
}

export function isUIScrollable(element: any): element is UIScrollable {
	return typeof element?.analogScroll === 'function' && typeof element?.canAnalogScroll === 'function';
}

/**
 * A container that keeps the cursor visible. Every cursor move inside it — however deeply
 * nested the container that moved it — calls {@link revealCursor}, so a scroll viewport around
 * a list (around a list…) follows the selected element and not the list.
 */
export interface UICursorRevealer {
	revealCursor(): void;
}

export function isUICursorRevealer(element: any): element is UICursorRevealer {
	return typeof element?.revealCursor === 'function';
}

export function isUIChild(element: any): boolean {
	return element && element.getParent && typeof element.getParent === 'function';
}
export function isUIParent(element: any): boolean {
	return element && typeof element.getChildren === 'function' && typeof element.captureAllInput === 'function';
}

export function isUIParentRoot(element: any): boolean {
	return isUIParent(element) && !isUIChild(element); // && typeof element.singleInstance === 'boolean';
}
export function isUIChildRoof(element: any): boolean {
	return !isUIParent(element) && isUIChild(element);
}
export function isContainer(element: any): boolean {
	return isUIParent(element) && isUIChild(element);
}

export function isUISelectable(element: any): boolean {
	return isUIChildRoof(element) && typeof element.unselectable === 'boolean';
}

/**
 * Duck-typed gate for `DguPartition` (§19.5 of the multiplayer UI plan) — checked here rather
 * than importing the concrete class, which would make this interface module depend on a
 * container implementation. An element with `allowsParticipant()` refuses to even be considered
 * a landing spot for a cursor that does not belong to it: not "shown disabled", genuinely
 * skipped by automatic scanning (`DguParent.getNewCursor` via {@link nowSelectable} below, and
 * the auto-seat-first-selectable walk in `DguParent.findAndActiveFirstSelectable`).
 */
export function isPartitioned(element: any): element is { allowsParticipant(): boolean } {
	return typeof element?.allowsParticipant === 'function';
}

export function nowSelectable(element: any): boolean {
	if (isUISelectable(element)) {
		return !(element as UISelectable).unselectable;
	}
	if (isPartitioned(element) && !element.allowsParticipant()) return false;
	return isContainer(element) && (element as UIParent).cursorSelectable;
}

export function isUIPanel(element: any): boolean {
	return isUIParentRoot(element) && typeof element.clickBG2Close === 'boolean';
}
