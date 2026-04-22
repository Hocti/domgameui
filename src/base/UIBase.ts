import { LitElement, html, TemplateResult } from 'lit';
import type { UI } from '../interface/UIInterface';

export abstract class UIBase extends LitElement implements UI {
  static suspendOnExit: boolean = false;

  protected createRenderRoot(): HTMLElement | DocumentFragment {
    return this;
  }

  renderCore(): TemplateResult<1> {
    return html`<slot></slot>`;
  }

  renderWrap(content: TemplateResult<1>): TemplateResult<1> {
    return content;
  }

  render() {
    return this.renderWrap(this.renderCore());
  }

  constructor() {
    super();
    const observer = new IntersectionObserver(() => { this.requestUpdate(); }, { threshold: 0.05 });
    observer.observe(this);
  }

  show(): void { this.style.display = 'block'; this._isDisplay = true; }
  hide(): void { this.style.display = 'none';  this._isDisplay = false; }

  async enterAni() { this.show(); }
  async suspend()  { this.hide(); }
  async resume()   { this.show(); }

  async exitAni() {
    this.hide();
    if (!(this.constructor as typeof UIBase).suspendOnExit) this.destory();
  }

  destory(): void {
    if (this.parentNode) this.parentNode.removeChild(this);
    this.remove();
  }

  protected _inAnimation: boolean = false;
  protected _isDisplay: boolean = false;

  inAnimation(): boolean { return this._inAnimation; }
  isDisplay(): boolean { return this._isDisplay; }
}
