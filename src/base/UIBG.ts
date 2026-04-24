import { UIBase } from './UIBase';
import { css } from 'lit';

export abstract class UIBG extends UIBase {
	static styles = css`
		:host {
			display: block;
			position: absolute;
			width: 100%;
			height: 100%;
			top: 0;
			left: 0;
			pointer-events: none;
		}
	`;
}
