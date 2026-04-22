import { UIParentBase } from './UIParentBase';
import type { UIParentRoot } from '../interface/UIInterface';

export abstract class UIParentRootBase extends UIParentBase implements UIParentRoot {
  static suspendOnExit: boolean = true;
}
