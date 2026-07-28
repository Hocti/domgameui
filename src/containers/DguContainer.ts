import { DguParent } from './DguParent';
import { getParent, getRoot, setParentsCursorToMe } from '../util/parent';
import type { UIChild, UIParent, UIParentRoot } from '../interface/UIInterface';

/**
 * A container = a cursor parent that is also a child of another parent
 * (= old DivContainer). List/Hori/Grid/Scroll/Tab extend this.
 */
export abstract class DguContainer extends DguParent implements UIChild {
	static readonly tag: string = 'dgu-container';

	getParent(): UIParent | undefined {
		return getParent(this);
	}
	getRoot(): UIParentRoot | undefined {
		return getRoot(this);
	}
	setParentsCursorToMe(): void {
		return setParentsCursorToMe(this);
	}
}
