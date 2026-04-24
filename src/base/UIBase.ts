import { LitElement, html, TemplateResult } from 'lit';
import type { CSSResultGroup } from 'lit';
import type { UI } from '../interface/UIInterface';

const _classStylesCache = new WeakMap<object, string>();
const _injectedStyles = new WeakSet<object>();

function flattenCSSGroup(styles: CSSResultGroup): string {
	if (Array.isArray(styles)) {
		return (styles as CSSResultGroup[]).map(flattenCSSGroup).join('\n');
	}
	return String(styles);
}

export function collectClassStyles(ctor: object, tag: string): string {
	if (_classStylesCache.has(ctor)) return _classStylesCache.get(ctor)!;
	const parts: string[] = [];
	let proto = ctor;
	while (proto && proto !== LitElement) {
		if (Object.prototype.hasOwnProperty.call(proto, 'styles')) {
			const s = (proto as { styles?: CSSResultGroup }).styles;
			if (s) parts.unshift(flattenCSSGroup(s));
		}
		proto = Object.getPrototypeOf(proto) as object;
	}
	const raw = parts.join('\n');
	const resolved = raw
		? raw
				.replace(/::slotted\(([^)]*)\)/g, '$1')
				.replace(/:host\(([^)]*)\)/g, `${tag}$1`)
				.replace(/:host(?!\()/g, tag)
		: '';
	_classStylesCache.set(ctor, resolved);
	return resolved;
}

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

	connectedCallback() {
		super.connectedCallback();
		const ctor = this.constructor;
		if (!_injectedStyles.has(ctor)) {
			_injectedStyles.add(ctor);
			const tag = (ctor as { tag?: string }).tag ?? this.localName;
			const css = collectClassStyles(ctor, tag);
			if (css) {
				const style = document.createElement('style');
				style.textContent = css;
				document.head.appendChild(style);
			}
		}
	}

	constructor() {
		super();
		const observer = new IntersectionObserver(
			() => {
				this.requestUpdate();
			},
			{ threshold: 0.05 }
		);
		observer.observe(this);
	}

	show(): void {
		this.style.display = 'block';
		this._isDisplay = true;
	}
	hide(): void {
		this.style.display = 'none';
		this._isDisplay = false;
	}

	async enterAni() {
		this.show();
	}
	async suspend() {
		this.hide();
	}
	async resume() {
		this.show();
	}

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

	inAnimation(): boolean {
		return this._inAnimation;
	}
	isDisplay(): boolean {
		return this._isDisplay;
	}
}
