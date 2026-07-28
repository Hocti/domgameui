import { DguContainer } from './DguContainer';

/** Horizontal row — left/right navigates (wrapping), up/down ignored. */
export abstract class DguHoriContainer extends DguContainer {
	static readonly tag: string = 'dgu-hori';
	static ignoreY = true;
	loopCursor = true;
}
