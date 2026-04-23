import { html, TemplateResult, unsafeCSS } from 'lit';
import type { CSSResultGroup } from 'lit';
import type { UIBase } from '../base/UIBase';

interface TagOwner {
	readonly tag: string;
}

// Mirrors LitElement's built-in `:host { display: block }` for light-DOM mode.
// Shadow DOM applies that rule automatically; without a shadow root the element
// defaults to display:inline, which breaks CSS transforms used by animations.
let _displaySheet: CSSStyleSheet | null = null;
function getDisplaySheet(): CSSStyleSheet {
	if (!_displaySheet) {
		_displaySheet = new CSSStyleSheet();
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, _displaySheet];
	}
	return _displaySheet;
}

export function register<T extends CustomElementConstructor & TagOwner>(ctor: T): void {
	const tag = ctor.tag;
	if (!tag) throw new Error(`register: class ${ctor.name} is missing static readonly tag`);
	if (!tag.includes('-')) throw new Error(`register: tag "${tag}" must contain a hyphen`);
	if (customElements.get(tag)) return;
	customElements.define(tag, ctor);
	const sheet = getDisplaySheet();
	sheet.insertRule(`${tag} { display: inherit; }`, sheet.cssRules.length);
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

function flattenCSS(styles: CSSResultGroup): string {
	if (Array.isArray(styles)) {
		return (styles as CSSResultGroup[]).map(flattenCSS).join('\n');
	}
	return String(styles);
}

export function withStyles(styles: CSSResultGroup | undefined, content: TemplateResult<1>): TemplateResult<1> {
	if (!styles) return content;
	return html`<style>${unsafeCSS(flattenCSS(styles))}</style>${content}`;
}

const cacheInstance = new Map<string, UIBase>();

export function getSingletonUI<T extends UIBase>(classRef: (new () => T) & TagOwner): T {
	const key = classRef.tag || classRef.name;
	const cached = cacheInstance.get(key);
	if (cached) return cached as T;
	register(classRef as unknown as CustomElementConstructor & TagOwner);
	const instance = document.createElement(classRef.tag) as T;
	cacheInstance.set(key, instance);
	return instance;
}

export function captureChildren(el: HTMLElement): DocumentFragment {
	// Move children into a DocumentFragment (returned live, not as a snapshot
	// array). Two reasons this matters:
	//   1) parentNode stays non-null for every captured node, so any pending Lit
	//      ChildPart inside the captured content — including async directives
	//      like lit-i18n's translate — can still commit values without hitting
	//      "This ChildPart has no parentNode…".
	//   2) An async directive whose render() schedules setValue on a microtask
	//      may commit AFTER this function runs but BEFORE the factory re-inserts
	//      the content via ${content}. A `Node[]` snapshot taken at capture time
	//      would miss those newly-appended nodes (e.g. the text node produced by
	//      lit-i18n), leaving them orphaned in the fragment. Returning the
	//      fragment itself means `_commitNode(fragment)` atomically moves the
	//      children as they are at commit time, keeping each ChildPart's marker
	//      adjacent to its committed value.
	// Passing a DocumentFragment (nodeType 11) into ${content} also keeps the
	// factory's ChildPart on the `_commitNode` path, avoiding the itemPart
	// markers that `_commitIterable` would inject around each child — those
	// extra markers break the implicit boundary of any inner ChildPart whose
	// `_$endNode` is null (i.e. the common `<el>${directive}</el>` shape).
	const frag = document.createDocumentFragment();
	while (el.firstChild) frag.appendChild(el.firstChild);
	return frag;
}
