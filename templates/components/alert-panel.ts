// domgameui component template — yours after `domgameui add alert-panel`.
// Register this as the default alert/confirm look with `AlertPanel.use(AppAlert)`.
import { DguAlertPanel, register, html } from 'domgameui';

export class AppAlert extends DguAlertPanel {
	static readonly tag = 'app-alert-panel';

	connectedCallback() {
		this.style.cssText =
			'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:32rem;padding:2rem;border-radius:12px;background:#111;color:#fff;box-shadow:0 8px 40px rgba(0,0,0,.6)';
		super.connectedCallback();
	}

	render() {
		return html`<div class="flex flex-col gap-6">
			<div class="text-xl">${this.content}</div>
			<div class="flex justify-end gap-3">
				${this.alertType === 'alert'
					? html`<button class="px-5 py-2 rounded bg-white text-black" @click=${this._onYes}>OK</button>`
					: html`<button class="px-5 py-2 rounded bg-white text-black" @click=${this._onYes}>Yes</button>
							<button class="px-5 py-2 rounded border border-white/40" @click=${this._onNo}>No</button>
							${this.withCancel
								? html`<button class="px-5 py-2 rounded border border-white/40" @click=${this._cancel}>Cancel</button>`
								: ''}`}
			</div>
		</div>`;
	}
}
register(AppAlert);
