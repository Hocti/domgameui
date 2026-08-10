// What this file pins: the control-hint bar assembles its legend from the *tree*, and the two
// merge rules that makes possible — nearest wins, and a silenced entry still shadows. Plus the
// part that has always mattered: every key it draws is a mouse target that sends the real input.
//
// Controlwrap is deliberately left uninitialised here. That is a supported state (it is where
// the bar is on the first frame) and it resolves through controlwrap's fixed keyboard table, so
// these tests read in terms of `Enter` / `Backspace` without wiring a device.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { html } from 'lit-html';
import type { Input, InputGroup } from 'controlwrap';
import { DguControlHintBar, type ControlHintToken } from '../src/hud/DguControlHintBar';
import { setHintTranslator } from '../src/hud/hints';
import { notifyHintsChanged, type HintEntry } from '../src/hud/hintSource';
import { setHintsSuppressed } from '../src/hud/hintDevice';
import { DguScreen } from '../src/containers/DguScreen';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class Bar extends DguControlHintBar {
	static readonly tag = 'test-hintbar';
	protected defaults: HintEntry[] = [
		{ action: 'confirm', label: 'Confirm' },
		{ action: 'cancel', label: 'Back' },
	];
	/** The concrete key name, not a glyph — these tests are about *which* key, not how it looks. */
	protected renderKey(token: ControlHintToken) {
		return html`<span class="cap">${token.name}</span>`;
	}
}

class Screen extends DguScreen {
	static readonly tag = 'test-hint-screen';
	hints: HintEntry[] = [];
	/** what the lobby-style path receives: taps read straight off ips.player */
	playerTaps: string[] = [];
	getHints(): HintEntry[] {
		return this.hints;
	}
	captureAllInput(ipg: InputGroup): boolean {
		for (const k in ipg.player) this.playerTaps.push(...ipg.player[k].ui_tap);
		return this.playerTaps.length > 0;
	}
}

class List extends DguListContainer {
	static readonly tag = 'test-hint-list';
	hints: HintEntry[] = [];
	getHints(): HintEntry[] {
		return this.hints;
	}
}

class Btn extends DguButton {
	static readonly tag = 'test-hint-btn';
	pressed = 0;
	cancelled = 0;
	hints?: HintEntry[] | null;
	getHints(): HintEntry[] | null {
		return this.hints === undefined ? super.getHints() : this.hints;
	}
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
register(List as any);
register(Btn as any);

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

async function setup() {
	document.body.innerHTML = '';
	const div = document.createElement('div');
	document.body.appendChild(div);
	const uim = UIMaster.create(div as HTMLDivElement);

	const screen = document.createElement(Screen.tag) as Screen;
	const list = document.createElement(List.tag) as List;
	const btn = document.createElement(Btn.tag) as Btn;
	btn.textContent = 'play';
	list.appendChild(btn);
	screen.appendChild(list);
	await uim.showMain(screen as any);
	await tick();
	await frame();

	const bar = document.createElement(Bar.tag) as Bar;
	document.body.appendChild(bar);
	await tick();
	return { uim, screen, list, btn, bar };
}

/** The legend as pairs, in order: [key name, label]. */
function legend(bar: Bar): [string, string][] {
	return [...bar.querySelectorAll<HTMLElement>('.dgu-hint')].flatMap((entry) => {
		const label = entry.querySelector('.dgu-hint-label')?.textContent?.trim() ?? '';
		return [...entry.querySelectorAll<HTMLElement>('.cap')].map(
			(cap) => [cap.textContent?.trim() ?? '', label] as [string, string]
		);
	});
}

async function redraw(bar: Bar) {
	bar.refresh();
	await tick();
}

describe('DguControlHintBar', () => {
	beforeEach(() => {
		UIMaster._resetForTest();
		setHintTranslator((s) => s);
		setHintsSuppressed(false);
	});
	afterEach(() => setHintsSuppressed(false));

	describe('collecting from the tree', () => {
		it('names one key per action, from the device in use', async () => {
			const { bar } = await setup();
			// The old bar drew `Enter / A` side by side whatever was plugged in. Only one of those
			// is ever the truth, and this is the one for a keyboard.
			expect(legend(bar)).toEqual([
				['Enter', 'Confirm'],
				['Backspace', 'Back'],
			]);
		});

		it('the selected element shadows the same action declared further out', async () => {
			const { btn, bar } = await setup();
			btn.hints = [{ action: 'confirm', label: 'Toggle' }];
			await redraw(bar);
			// One Confirm entry, and it is the row's word for it — not the screen's.
			expect(legend(bar)).toEqual([
				['Enter', 'Toggle'],
				['Backspace', 'Back'],
			]);
		});

		it('a container is heard when the selection says nothing about that action', async () => {
			const { list, bar } = await setup();
			list.hints = [{ action: 'nextTab', label: 'Switch tab' }];
			await redraw(bar);
			expect(legend(bar)).toEqual([
				['Enter', 'Confirm'],
				['Tab', 'Switch tab'],
				['Backspace', 'Back'],
			]);
		});

		it('show:false hides an action *and* the outer entry that would have described it', async () => {
			const { btn, bar } = await setup();
			// A slider's case: confirm genuinely does nothing on it, so neither its own hint nor
			// the screen's generic Confirm may appear.
			btn.hints = [{ action: 'confirm', label: 'Toggle', show: false }];
			await redraw(bar);
			expect(legend(bar)).toEqual([['Backspace', 'Back']]);
		});

		it('drops an action the device cannot perform at all', async () => {
			const { screen, bar } = await setup();
			// Nothing on a keyboard produces ui_scroll — controlwrap fills it from the right
			// stick alone — so the entry must not be drawn as some placeholder key.
			screen.hints = [{ action: 'ui_scroll', label: 'Scroll' }];
			await redraw(bar);
			expect(legend(bar).map(([, label]) => label)).not.toContain('Scroll');
		});

		it('notifyHintsChanged re-collects without anyone touching the bar', async () => {
			const { btn, bar } = await setup();
			btn.hints = [{ action: 'confirm', label: 'Toggle' }];
			notifyHintsChanged();
			await tick();
			expect(legend(bar)).toContainEqual(['Enter', 'Toggle']);
		});

		it('null means "no legend while I am here", where [] only means "nothing to add"', async () => {
			const { btn, list, bar } = await setup();
			list.hints = [{ action: 'nextTab', label: 'Switch tab' }];
			btn.hints = [];
			await redraw(bar);
			// [] — the outer levels are still heard
			expect(legend(bar).length).toBeGreaterThan(0);
			// null — collection stops dead, so not even the screen's defaults survive. What a
			// remap row waiting for a keypress needs: it swallows every input there is.
			btn.hints = null;
			await redraw(bar);
			expect(legend(bar)).toEqual([]);
		});

		it('draws nothing at all while hints are suppressed', async () => {
			const { bar } = await setup();
			// What an on-screen touch pad wants: the controls are already on the glass.
			setHintsSuppressed(true);
			await redraw(bar);
			expect(legend(bar)).toEqual([]);
		});
	});

	describe('clicking', () => {
		it('a key token presses the selected control, like the button it names', async () => {
			const { btn, bar } = await setup();
			const caps = bar.querySelectorAll<HTMLElement>('.dgu-hint-key');
			expect(caps.length).toBe(2);
			caps[0].click();
			expect(btn.pressed).toBe(1);
			caps[1].click();
			expect(btn.cancelled).toBe(1);
		});

		it('a run function runs instead of sending an input', async () => {
			const { btn, bar } = await setup();
			let ran = 0;
			bar.set([{ action: 'confirm', label: 'Custom', run: () => ran++ }]);
			await tick();
			bar.querySelector<HTMLElement>('.dgu-hint-key')!.click();
			expect(ran).toBe(1);
			expect(btn.pressed).toBe(0);
		});

		it('a player-scoped entry reaches a screen that reads ips.player itself', async () => {
			const { screen, bar } = await setup();
			bar.set([{ action: 'confirm', label: 'Join', player: 2 }]);
			await tick();
			bar.querySelector<HTMLElement>('.dgu-hint-key')!.click();
			expect(screen.playerTaps).toEqual(['confirm']);
		});

		it('a combined-axis token is decoration — one click cannot mean two directions', async () => {
			const { btn, bar } = await setup();
			btn.hints = [{ action: ['left', 'right'], label: 'Adjust' }];
			await redraw(bar);
			const adjust = [...bar.querySelectorAll<HTMLElement>('.dgu-hint')].find((e) =>
				e.textContent?.includes('Adjust')
			)!;
			// On a keyboard the axis is two separate caps, and each one is its own click target.
			expect(adjust.querySelectorAll('.dgu-hint-key').length).toBe(2);
			expect([...adjust.querySelectorAll('.cap')].map((c) => c.textContent)).toEqual([
				'ArrowLeft',
				'ArrowRight',
			]);
		});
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
