import { PropertyValueMap } from 'lit';
import { property } from 'lit/decorators.js';
import { UIChildBase } from './UIChildBase';
import { UIMaster } from '../core/UIMaster';
import type { UISelectable } from '../interface/UIInterface';

export abstract class UISelectableBase extends UIChildBase implements UISelectable {
  selected: boolean = false;
  triggered: boolean = false;
  label?: string;
  hints: string = '';
  title: string = '';

  @property({ type: Boolean, reflect: true })
  lock: boolean = false;

  @property({ type: Boolean, reflect: true })
  active: boolean = false;

  @property({ type: Function })
  callback?: (t?: CustomEvent) => void;

  constructor() {
    super();
    const maybeActivate = () => {
      if (!this.lock && !this.unselectable) this.active = true;
    };
    this.addEventListener('mouseover', maybeActivate);
    this.addEventListener('touchstart', maybeActivate, { passive: true });
  }

  protected update(changed: PropertyValueMap<unknown> | Map<PropertyKey, unknown>): void {
    super.update(changed);
    if (changed.has('active') && this.active) {
      const ok = UIMaster.instance.setActiveComponent(this);
      if (!ok) this.active = false;
      else this.setParentsCursorToMe();
    }
    const flags: Record<string, boolean> = {
      active: this.active,
      lock: this.lock,
      unselectable: this.unselectable,
    };
    for (const cls in flags) {
      if (changed.has(cls)) {
        this.classList.toggle(cls, flags[cls]);
        this.dataset[cls] = flags[cls] ? 'true' : 'false';
      }
    }
  }

  getHints(): string {
    return this.lock ? 'locked!' : this.hints;
  }
}
