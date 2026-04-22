import { UIParentRootBase } from './UIParentRootBase';
import { UIMaster } from '../core/UIMaster';
import type { UIPanel } from '../interface/UIInterface';

export abstract class UIPanelBase extends UIParentRootBase implements UIPanel {
  clickBG2Close: boolean = false;
  allowUserClose: boolean = true;

  async close(): Promise<void> {
    await this.exitAni();
    UIMaster.instance.closedPanel(this);
  }
}
