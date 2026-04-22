import { html, TemplateResult } from 'lit';
import type { UIBase } from '../base/UIBase';

interface TagOwner { readonly tag: string }

export function register<T extends CustomElementConstructor & TagOwner>(ctor: T): void {
  const tag = ctor.tag;
  if (!tag) throw new Error(`register: class ${ctor.name} is missing static readonly tag`);
  if (!tag.includes('-')) throw new Error(`register: tag "${tag}" must contain a hyphen`);
  if (customElements.get(tag)) return;
  customElements.define(tag, ctor);
}

export interface HitAreaOptions {
  class?: string;
  style?: string;
}

export function hitArea(opts: HitAreaOptions = {}): TemplateResult<1> {
  const cls = opts.class ? `dgu-hit ${opts.class}` : 'dgu-hit';
  const style = opts.style ?? '';
  return html`<div class=${cls} style=${style}></div>`;
}

const cacheInstance = new Map<string, UIBase>();

export function getSingletonUI<T extends UIBase & { new(): T }>(
  classRef: (new () => T) & TagOwner
): T {
  const key = classRef.tag || classRef.name;
  const cached = cacheInstance.get(key);
  if (cached) return cached as T;
  register(classRef as unknown as CustomElementConstructor & TagOwner);
  const instance = document.createElement(classRef.tag) as T;
  cacheInstance.set(key, instance);
  return instance;
}

export function captureChildren(el: HTMLElement): Node[] {
  const nodes = Array.from(el.childNodes);
  el.replaceChildren();
  return nodes;
}
