import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import type { Input, InputGroup } from 'controlwrap';
import { DguControlHintBar, type ControlHint } from '../src/hud/DguControlHintBar';
import { setHintTranslator, type HintAction } from '../src/hud/hints';
import { DguScreen } from '../src/containers/DguScreen';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

type Key = { text: string; action?: HintAction };

class Bar extends DguControlHintBar<Key> {
	static readonly tag = 'test-hintbar';
	protected renderKey(k: Key) {
		return html`<span class="cap">${k.text}</span>`;
	}
}
class Screen extends DguScreen {
	static readonly tag = 'test-hint-screen';
	/** what the lobby-style path receives: taps read straight off ips.player */
	playerTaps: string[] = [];
	captureAllInput(ipg: InputGroup): boolean {
		for (const k in ipg.player) this.playerTaps.push(...ipg.player[k].ui_tap);
		return this.playerTaps.length > 0;
	}
}
class Btn extends DguButton {
	static readonly tag = 'test-hint-btn';
	pressed = 0;
	cancelled = 0;
	onPress() {
		this.pressed++;
		return true;
	}
	captureInput(ip: Input): boolean {
		if (ip.ui_tap.includes('cancel')) {
			this.cancelled++;
			return true;
		}
		return super.captureInput(ip);
	}
	render() {
		return html`${this.content}`;
	}
}
register(Bar as any);
register(Screen as any);
register(Btn as any);

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

const HINTS: ControlHint<Key>[] = [
	{ label: 'Confirm', keys: [{ text: 'Enter' }], action: 'confirm' },
	{ label: 'Back', keys: [{ text: 'Esc', action: 'cancel' }, { text: '/' }] },
];

async function setup() {
	document.body.innerHTML = '';
	const div = document.createElement('div');
	document.body.appendChild(div);
	const uim = UIMaster.create(div as HTMLDivElement);

	const screen = document.createElement(Screen.tag) as Screen;
	const btn = document.createElement(Btn.tag) as Btn;
	btn.textContent = 'play';
	screen.appendChild(btn);
	await uim.showMain(screen as any);
	await tick();
	await frame();

	const bar = document.createElement(Bar.tag) as Bar;
	document.body.appendChild(bar);
	bar.set(HINTS);
	await tick();
	return { uim, screen, btn, bar };
}

describe('DguControlHintBar', () => {
	beforeEach(() => {
		UIMaster._resetForTest();
		setHintTranslator((s) => s);
	});

	it('clicking a key token presses the selected control, like the button it names', async () => {
		const { btn, bar } = await setup();
		const caps = bar.querySelectorAll<HTMLElement>('.dgu-hint-key');
		expect(caps.length).toBe(2); // 'Enter' (item action) + 'Esc' (token action); '/' is decoration
		caps[0].click();
		expect(btn.pressed).toBe(1);
		caps[1].click();
		expect(btn.cancelled).toBe(1);
	});

	it('a token with no action is not clickable', async () => {
		const { bar } = await setup();
		const texts = [...bar.querySelectorAll<HTMLElement>('.dgu-hint-key .cap')].map((e) => e.textContent);
		expect(texts).toEqual(['Enter', 'Esc']);
	});

	it('a function action runs instead of an input', async () => {
		const { btn, bar } = await setup();
		let ran = 0;
		bar.set([{ label: 'Custom', keys: [{ text: 'F', action: () => ran++ }] }]);
		await tick();
		bar.querySelector<HTMLElement>('.dgu-hint-key')!.click();
		expect(ran).toBe(1);
		expect(btn.pressed).toBe(0);
	});

	it('a player-scoped action reaches a screen that reads ips.player itself', async () => {
		const { screen, bar } = await setup();
		bar.set([{ label: 'Join', keys: [{ text: 'F', action: { button: 'confirm', player: 2 } }] }]);
		await tick();
		bar.querySelector<HTMLElement>('.dgu-hint-key')!.click();
		expect(screen.playerTaps).toEqual(['confirm']);
	});

	it('labels go through the translator, so a language switch is one re-render', async () => {
		const { bar } = await setup();
		expect(bar.textContent).toContain('Confirm');
		setHintTranslator((s) => (s === 'Confirm' ? '確認' : s));
		bar.requestUpdate();
		await tick();
		expect(bar.textContent).toContain('確認');
	});
});
