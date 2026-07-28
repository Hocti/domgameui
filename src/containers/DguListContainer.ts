import { DguContainer } from './DguContainer';

/** Vertical list — up/down navigates, left/right ignored. */
export abstract class DguListContainer extends DguContainer {
	static readonly tag: string = 'dgu-list';
	static ignoreX = true;
	loopCursor = false;
}
