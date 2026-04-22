import { html, render, TemplateResult } from 'lit';
import { createAlertPanel } from '../factory/panel/createAlertPanel';
import { UIMaster } from '../core/UIMaster';

const DefaultAlertPanel = createAlertPanel({
  tag: 'dgu-alert-panel',
  render: ({ type, title, body, buttons }) => html`
    <div class="dgu-alert">
      <h1>${title}</h1>
      <hr />
      <p>${body}</p>
      ${type === 'alert' ? html`<button @click=${buttons.onYes}>confirm</button>` : ''}
      ${type === 'confirm' ? html`
        <div>
          <button @click=${buttons.onYes}>yes</button>
          <button @click=${buttons.onNo}>no</button>
          ${buttons.withCancel ? html`<button @click=${buttons.onCancel}>cancel</button>` : ''}
        </div>` : ''}
    </div>`,
});

function makeAlert(str: TemplateResult): InstanceType<typeof DefaultAlertPanel> {
  const ap = document.createElement(DefaultAlertPanel.tag) as InstanceType<typeof DefaultAlertPanel>;
  render(html`${str}`, ap);
  UIMaster.instance.showPanel(ap);
  return ap;
}

export const AlertPanel = {
  Element: DefaultAlertPanel,
  async alert(str: TemplateResult): Promise<void> {
    makeAlert(str).alertType = 'alert';
    return new Promise<void>((resolve) => {
      const on = () => { resolve(); removeEventListener('Response', on); };
      addEventListener('Response', on);
    });
  },
  async confirm(str: TemplateResult, withCancel: boolean = false): Promise<boolean> {
    const ap = makeAlert(str);
    ap.alertType = 'confirm';
    ap.withCancel = withCancel;
    return new Promise<boolean>((resolve, reject) => {
      const on = (e: Event) => {
        const d = (e as CustomEvent).detail;
        if (d?.yes !== undefined) resolve(d.yes as boolean);
        else reject();
        removeEventListener('Response', on);
      };
      addEventListener('Response', on);
    });
  },
};
