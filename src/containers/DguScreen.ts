import { DguParent } from './DguParent';
import type { UIParentRoot } from '../interface/UIInterface';

/**
 * A root screen (= old UIParentRootBase): a cursor parent that is NOT a child.
 * The UIMaster drives it via captureAllInput. Suspends (rather than destroys) on exit.
 */
export abstract class DguScreen extends DguParent implements UIParentRoot {
	static readonly tag: string = 'dgu-screen';
	/** Fill the host area, including space normally reserved for letterboxing. */
	static viewport: boolean = false;
	static suspendOnExit: boolean = true;
}
