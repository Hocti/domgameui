import { UIParentRootBase } from './UIParentRootBase';
import { UIMaster } from '../core/UIMaster';
import type { UIPanel } from '../interface/UIInterface';
import { css, CSSResultGroup } from 'lit';

export abstract class UIPanelBase extends UIParentRootBase implements UIPanel {
	clickBG2Close: boolean = false;
	allowUserClose: boolean = true;
	static styles: CSSResultGroup = css`
		:host {
			position: absolute;
			left: 50%;
			top: 50%;
			transform: translate(-50%, -50%);
			border: 2px solid yellow;
			border-radius: 8px;
			background-color: rgba(255, 255, 255, 0.5);
			padding: 3rem;
			width: auto;
			height: auto;
			min-width: 40rem;
			min-height: 25rem;
			max-width: 95vw;
			max-height: 95vh;
		}
	`;

	async close(): Promise<void> {
		await this.exitAni();
		UIMaster.instance.closedPanel(this);
	}
}
