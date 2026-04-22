import { property } from 'lit/decorators.js';
import { UIBase } from './UIBase';
import type { Input } from 'controlwrap';
import type { UIInteractive } from '../interface/UIInterface';

export abstract class UIInteractiveBase extends UIBase implements UIInteractive {
  @property({ type: Boolean, reflect: true })
  unselectable: boolean = false;

  captureInput(_ip: Input): boolean {
    return false;
  }
}
