import { html, render, type TemplateResult } from 'lit-html';
import { Input, YES, NO } from 'controlwrap';
import { DguPanel } from '../containers/DguPanel';
import { UIMaster } from '../core/UIMaster';
import { register } from '../core/registry';

export type AlertType = 'alert' | 'confirm';

/**
 * Default alert/confirm panel. `Response` is dispatched on the element itself
 * (element-scoped, fix B12) so stacked panels resolve independently. Subclass and
 * override `render()` for styling; register it via `AlertPanel.use(MyAlertPanel)`.
 */
export class DguAlertPanel extends DguPanel {
	static readonly tag: string = 'dgu-alert-panel';
	static suspendOnExit: boolean = false;

	alertType: AlertType = 'alert';
	withCancel: boolean = false;

	protected _onYes = (): void => {
		this.dispatchEvent(new CustomEvent('Response', { detail: { yes: true } }));
		this.close();
	};
	protected _onNo = (): void => {
		this.dispatchEvent(new CustomEvent('Response', { detail: { yes: false } }));
		this.close();
	};
	protected _cancel = (): void => {
		this.dispatchEvent(new CustomEvent('Response', { detail: { cancel: true } }));
		this.close();
	};

	captureInput(ip: Input): boolean {
		if (YES(ip)) {
			this._onYes();
			return true;
		}
		if (NO(ip)) {
			if (this.withCancel) this._cancel();
			else this._onNo();
			return true;
		}
		return super.captureInput(ip);
	}

	render(): TemplateResult | null {
		return html`<div>
			<p>${this.content}</p>
			${
				this.alertType === 'alert'
					? html`<button @click=${this._onYes}>confirm</button>`
					: html`<button @click=${this._onYes}>yes</button>
							<button @click=${this._onNo}>no</button>
							${this.withCancel ? html`<button @click=${this._cancel}>cancel</button>` : ''}`
			}
		</div>`;
	}
}
register(DguAlertPanel as unknown as CustomElementConstructor & { tag: string });

let ElementClass: typeof DguAlertPanel = DguAlertPanel;

// Render into a detached temp element first (never directly into `ap`): committing a
// lit-html part into `ap` before it is connected would leave marker comment nodes that
// clash with the panel's own render on insert. Moving already-committed nodes in is safe.
function makeAlert(content: TemplateResult, type: AlertType, withCancel = false): DguAlertPanel {
	const ap = document.createElement(ElementClass.tag) as DguAlertPanel;
	ap.alertType = type;
	ap.withCancel = withCancel;
	const temp = document.createElement('div');
	render(html`${content}`, temp);
	while (temp.firstChild) ap.appendChild(temp.firstChild);
	UIMaster.instance.showPanel(ap);
	return ap;
}

export const AlertPanel = {
	Element: DguAlertPanel as typeof DguAlertPanel,

	/** Swap in a custom subclass (registers it). */
	use(cls: typeof DguAlertPanel): void {
		ElementClass = cls;
		register(cls as unknown as CustomElementConstructor & { tag: string });
	},

	alert(content: TemplateResult): Promise<void> {
		const ap = makeAlert(content, 'alert');
		return new Promise<void>((resolve) => {
			const on = () => {
				ap.removeEventListener('Response', on);
				resolve();
			};
			ap.addEventListener('Response', on);
		});
	},

	confirm(content: TemplateResult, withCancel: boolean = false): Promise<boolean> {
		const ap = makeAlert(content, 'confirm', withCancel);
		return new Promise<boolean>((resolve, reject) => {
			const on = (e: Event) => {
				ap.removeEventListener('Response', on);
				const d = (e as CustomEvent).detail;
				if (d?.cancel) reject(new Error('cancelled'));
				else resolve(d.yes as boolean);
			};
			ap.addEventListener('Response', on);
		});
	},
};
