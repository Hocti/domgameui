import { html, TemplateResult } from 'lit';
import { createScrollContainer, ScrollContainerConfig } from './createScrollContainer';

export interface GridContainerConfig extends ScrollContainerConfig {
  eachRow?: number;
}

export function createGridContainer(cfg: GridContainerConfig) {
  const baseCfg: ScrollContainerConfig = {
    ...cfg,
    render: (ctx) => {
      const each = (cfg.eachRow ?? 4);
      const cells = cfg.render ? cfg.render(ctx) : (html`${ctx.content}` as TemplateResult<1>);
      return html`<div style=${`display:grid;grid-template-columns:repeat(${each},1fr)`}>${cells}</div>`;
    },
  };
  const Klass = createScrollContainer(baseCfg);

  Klass.prototype.moveCursor = function (this: InstanceType<typeof Klass>, x: number, y: number): boolean {
    const each = cfg.eachRow ?? 4;
    const [stayInside, cursor] = this.getNewCursor(x !== 0 ? x : y * each);
    if (stayInside) { this.setCursorById(cursor, true); return true; }
    if (cursor === -1 && this.cursorIndex >= each) { this.setCursorById(0, true); return true; }
    if (cursor === 1 && this.cursorIndex < this.uiChildren.length - 1) {
      this.setCursorById(this.uiChildren.length - 1, true);
      return true;
    }
    return false;
  };

  return Klass;
}
