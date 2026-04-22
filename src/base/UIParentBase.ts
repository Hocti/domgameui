import { Input, InputGroup, UDLR } from 'controlwrap';
import {
  UIParent,
  UIChild,
  UISelectable,
  nowSelectable,
  isUIParent,
  isUISelectable,
} from '../interface/UIInterface';
import { UIMaster } from '../core/UIMaster';
import { getUIChildren } from '../util/parent';
import { UIInteractiveBase } from './UIInteractiveBase';

export abstract class UIParentBase extends UIInteractiveBase implements UIParent {
  uiChildren: UIChild[] = [];
  cursorChild: UIChild | undefined;
  cursorSelectable: boolean = false;
  cursorIndex: number = -1;

  public loopCursor: boolean = false;
  static ignoreX: boolean = false;
  static ignoreY: boolean = false;

  getChildren(renew: boolean = false): UIChild[] {
    if (renew) this.uiChildren = getUIChildren(this);
    return this.uiChildren;
  }

  updated(_changed: Map<PropertyKey, unknown>): void {
    super.updated(_changed);
    const old = [...this.uiChildren];
    this.getChildren(true);
    if (old.length !== this.uiChildren.length) { this.requestUpdate(); return; }
    for (let i = 0; i < this.uiChildren.length; i++) {
      if (old[i] !== this.uiChildren[i]) { this.requestUpdate(); return; }
    }
    if (this.cursorChild && this.uiChildren.indexOf(this.cursorChild) === -1) {
      UIMaster.instance.removeIfActive(this.cursorChild);
      this.setCursor(undefined);
    }
    setTimeout(() => { this.autoFindCursor(); });
  }

  setCursor(com?: UIChild, autoActive: boolean = true): void {
    this.cursorChild = com;
    if (com) {
      this.cursorIndex = this.uiChildren.indexOf(com);
      if (isUISelectable(com)) {
        if (autoActive) (com as UISelectable).active = true;
      } else if (isUIParent(com)) {
        (com as unknown as UIParent).autoFindCursor();
        if (autoActive) (com as unknown as UIParent).findAndActiveFirstSelectable();
      }
    } else {
      this.cursorIndex = -1;
    }
  }

  setCursorById(id: number, autoActive: boolean = true): void {
    this.setCursor(this.uiChildren[id], autoActive);
  }

  private autoFindChildCursor(selectFirst = false, autoActive = false): void {
    for (const ch of this.uiChildren) {
      if (isUIParent(ch)) (ch as unknown as UIParent).autoFindCursor(selectFirst, autoActive);
    }
  }

  autoFindCursor(selectFirst = false, autoActive = false): void {
    if (this.uiChildren.length > 0) {
      if (selectFirst || !this.cursorChild || this.uiChildren.indexOf(this.cursorChild) === -1) {
        this.setCursor(this.uiChildren[0], autoActive);
      } else {
        this.setCursor(this.cursorChild, autoActive);
      }
      this.autoFindChildCursor(selectFirst, autoActive);
    } else {
      this.setCursor(undefined);
    }
  }

  renewSelectable(): boolean {
    if (this.uiChildren.length > 0) {
      for (const ch of this.uiChildren) {
        if (isUISelectable(ch) && (ch as UISelectable).unselectable === false) {
          this.cursorSelectable = true;
        } else if (isUIParent(ch)) {
          const r = (ch as unknown as UIParent).renewSelectable();
          if (r && !this.cursorSelectable) this.cursorSelectable = true;
        }
      }
    }
    return this.cursorSelectable;
  }

  private findAndActiveIfSelectable(element: UIChild): UISelectable | undefined {
    if (isUISelectable(element) && (element as UISelectable).unselectable === false) {
      (element as UISelectable).active = true;
      return element as UISelectable;
    }
    if (isUIParent(element)) {
      const r = (element as unknown as UIParent).findAndActiveFirstSelectable();
      if (r) return r;
    }
    return undefined;
  }

  findAndActiveFirstSelectable(): UISelectable | undefined {
    if (this.uiChildren.length === 0) return undefined;
    if (this.cursorIndex !== -1 && this.uiChildren[this.cursorIndex]) {
      const r = this.findAndActiveIfSelectable(this.uiChildren[this.cursorIndex]);
      if (r) return r;
    }
    for (let i = 0; i < this.uiChildren.length; i++) {
      if (i === this.cursorIndex) continue;
      const r = this.findAndActiveIfSelectable(this.uiChildren[i]);
      if (r) return r;
    }
    return undefined;
  }

  moveCursor(x: number, y: number): boolean {
    const direction = x !== 0 ? (x === -1 ? 'left' : 'right') : (y === -1 ? 'up' : y === 1 ? 'down' : '');
    const toName = this.cursorChild?.getAttribute('next-' + direction);
    if (toName) {
      for (const ch of this.uiChildren) {
        if (this.cursorChild === ch) continue;
        if (ch.getAttribute('name') === toName) {
          this.setCursor(ch, true);
          return true;
        }
      }
    }
    const [stayInside, cursor] = this.getNewCursor(x !== 0 ? x : y);
    if (stayInside) { this.setCursorById(cursor, true); return true; }
    return false;
  }

  getNewCursor(add: number, fromIndex: number = -1): [boolean, number] {
    if (fromIndex < 0) fromIndex = this.cursorIndex;
    let newIndex = fromIndex + add;
    if (this.loopCursor) {
      newIndex = ((newIndex % this.uiChildren.length) + this.uiChildren.length) % this.uiChildren.length;
    } else if (newIndex < 0) return [false, -1];
    else if (newIndex >= this.uiChildren.length) return [false, 1];
    if (newIndex === this.cursorIndex) return [false, 0];
    if (!nowSelectable(this.uiChildren[newIndex])) return this.getNewCursor(add, newIndex);
    return [true, newIndex];
  }

  captureAllInput(_ipg: InputGroup): boolean { return false; }

  captureInput(ip: Input): boolean {
    const udlr = UDLR(ip);
    if (((udlr.x !== 0 && !(this.constructor as typeof UIParentBase).ignoreX) ||
         (udlr.y !== 0 && !(this.constructor as typeof UIParentBase).ignoreY)) &&
        this.uiChildren.length > 0) {
      if (this.cursorIndex === -1) {
        this.autoFindCursor(true);
        this.findAndActiveFirstSelectable();
        return true;
      }
      this.renewSelectable();
      return this.moveCursor(udlr.x, udlr.y);
    }
    for (const [buttonName, callback] of this.bindedButton) {
      if (ip.ui_tap.indexOf(buttonName) !== -1 && callback(ip)) return true;
    }
    return super.captureInput(ip);
  }

  private bindedButton = new Map<string, (ip: Input) => boolean>();

  bindButton(buttonName: string, callback?: (ip: Input) => boolean) {
    if (callback === undefined) this.bindedButton.delete(buttonName);
    else this.bindedButton.set(buttonName, callback);
  }

  destory(): void {
    this.uiChildren.forEach((c) => c.destory());
    this.uiChildren = [];
    this.cursorChild = undefined;
    super.destory();
  }
}
