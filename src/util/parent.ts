import {
	UIParent,
	UIParentRoot,
	UIChild,
	isUIChild,
	isUIParent,
	isUIParentRoot,
	isUICursorRevealer,
} from '../interface/UIInterface';

export function isInInactiveTab(element: Element): boolean {
	return element.closest('[data-dgu-tab-stash]') !== null;
}

export function getParent(self: HTMLElement): UIParent | undefined {
	let p: HTMLElement | null = self.parentElement;
	while (p) {
		if (isUIParent(p)) return p as unknown as UIParent;
		p = p.parentElement;
	}
	return undefined;
}

export function getRoot(self: HTMLElement): UIParentRoot | undefined {
	let p = getParent(self);
	while (p) {
		if (isUIParentRoot(p)) return p as unknown as UIParentRoot;
		p = (p as unknown as UIChild).getParent?.();
	}
	return undefined;
}

export function getUIChildren(obj: Element): UIChild[] {
	const result: UIChild[] = [];
	for (const child of Array.from(obj.children)) {
		if (child.hasAttribute('data-dgu-tab-stash')) continue;
		if (isUIChild(child)) result.push(child as unknown as UIChild);
		else result.push(...getUIChildren(child));
	}
	return result;
}

export function setParentsCursorToMe(me: UIChild): void {
	const parent = me.getParent();
	if (!parent) return;
	if (parent.cursorChild !== me) parent.setCursor(me, false);
	if (isUIChild(parent)) setParentsCursorToMe(parent as unknown as UIChild);
}

/** Ask every container around `self` that keeps the cursor visible to do so. */
export function revealCursorAround(self: HTMLElement): void {
	let p = getParent(self);
	while (p) {
		if (isUICursorRevealer(p)) p.revealCursor();
		p = isUIChild(p) ? (p as unknown as UIChild).getParent() : undefined;
	}
}
