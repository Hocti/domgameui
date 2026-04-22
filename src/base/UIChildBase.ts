import { UIInteractiveBase } from './UIInteractiveBase';
import type { UIChild, UIParent, UIParentRoot } from '../interface/UIInterface';
import { getParent, getRoot, setParentsCursorToMe } from '../util/parent';

export abstract class UIChildBase extends UIInteractiveBase implements UIChild {
  getParent(): UIParent | undefined { return getParent(this); }
  getRoot(): UIParentRoot | undefined { return getRoot(this); }
  setParentsCursorToMe(): void { return setParentsCursorToMe(this); }
}
