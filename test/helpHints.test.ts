import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import { DguHelpHintBar } from '../src/hud/DguHelpHintBar';
import { setHintTranslator } from '../src/hud/hints';
import { DguListContainer } from '../src/containers/DguListContainer';
import { DguScreen } from '../src/containers/DguScreen';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class Help extends DguHelpHintBar {
	static readonly tag = 'test-helphints';
	render() {
		return html`<p class="out">${this.text}</p>`;
	}
}
class Screen extends DguScreen {
	static readonly tag = 'test-help-screen';
}
class List extends DguListContainer {
	static readonly tag = 'test-help-list';
}
class Btn extends DguButton {
	static readonly tag = 'test-help-btn';
	render() {
		return html`${this.content}`;
	}
}
register(Help as any);
register(Screen as any);
register(List as any);
register(Btn as any);

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const shown = (bar: Help) => bar.querySelector('.out')?.textContent ?? '';

async function setup() {
	document.body.innerHTML = '';
	const div = document.createElement('div');
	document.body.appendChild(div);
	const uim = UIMaster.create(div as HTMLDivElement);

	const screen = document.createElement(Screen.tag) as Screen;
	const list = document.createElement(List.tag) as List;
	const first = document.createElement(Btn.tag) as Btn;
	first.setAttribute('help', 'Play against the CPU');
	first.textContent = 'play';
	const second = document.createElement(Btn.tag) as Btn;
	second.setAttribute('help', 'Change the rules');
	second.setAttribute('lockhelp', 'Finish a match first');
	second.textContent = 'rules';
	list.append(first, second);
	screen.appendChild(list);
	await uim.showMain(screen as any);
	await tick();
	await frame();

	const bar = document.createElement(Help.tag) as Help;
	document.body.appendChild(bar);
	await tick();
	return { uim, first, second, bar };
}

describe('DguHelpHintBar', () => {
	beforeEach(() => {
		UIMaster._resetForTest();
		setHintTranslator((s) => s);
	});

	it('shows the selected control’s help text', async () => {
		const { bar } = await setup();
		expect(shown(bar)).toBe('Play against the CPU');
	});

	it('follows the cursor', async () => {
		const { second, bar } = await setup();
		second.active = true; // what a cursor move / mouse hover does
		await tick();
		expect(shown(bar)).toBe('Change the rules');
	});

	it('a locked control explains itself instead', async () => {
		const { second, bar } = await setup();
		second.lock = true;
		second.active = true;
		await tick();
		expect(shown(bar)).toBe('Finish a match first');
	});

	it('falls back and hides when nothing has anything to say', async () => {
		const { uim, bar } = await setup();
		uim.setActiveComponent(undefined);
		await tick();
		expect(shown(bar)).toBe('');
		expect(bar.style.display).toBe('none');
	});

	it('is pure text — no click targets', async () => {
		const { bar } = await setup();
		expect(bar.querySelectorAll('.dgu-interactive').length).toBe(0);
	});

	it('goes through the translator, so a language switch is one re-render', async () => {
		const { bar } = await setup();
		setHintTranslator((s) => (s === 'Play against the CPU' ? '與電腦對戰' : s));
		bar.requestUpdate();
		await tick();
		expect(shown(bar)).toBe('與電腦對戰');
	});
});
