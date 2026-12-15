import { DguScreen } from './DguScreen';
import { notifyPanelClosed } from '../core/activeComponent';
import type { UIPanel } from '../interface/UIInterface';

/**
 * A modal panel (= old UIPanelBase): a root screen that can be closed. Styling
 * (position/size/backdrop) is the subclass's job — the library ships no CSS.
 */
export abstract class DguPanel extends DguScreen implements UIPanel {
	static readonly tag: string = 'dgu-panel';

	/**
	 * The match behind keeps running while this panel is open, with nobody at its controls. For a
	 * panel a player opens over a match that cannot stop for them — a networked one. Whatever is
	 * opened from it (a confirm) belongs to it.
	 */
	static readonly overGame: boolean = false;

	clickBG2Close: boolean = false;
	allowUserClose: boolean = true;

	async close(): Promise<void> {
		await this.exitAni();
		notifyPanelClosed(this);
	}
}
