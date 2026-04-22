import { UIBase } from './UIBase';

export abstract class UIBG extends UIBase {
  connectedCallback(): void {
    super.connectedCallback();
    this.style.position = 'absolute';
    this.style.width = '100%';
    this.style.height = '100%';
    this.style.top = '0';
    this.style.left = '0';
    this.style.pointerEvents = 'none';
  }
}
