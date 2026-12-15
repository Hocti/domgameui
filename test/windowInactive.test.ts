// A window without focus is a window nobody is driving. The keyboard and the mouse already know
// that — an unfocused window is sent no events — but a gamepad is polled, so a pad resting on a
// button keeps pressing buttons in a game the player has alt-tabbed away from. controlwrap stops
// that at the source; UIMaster stops it again here, for a host that feeds frameUpdate from
// somewhere else.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { html } from 'lit-html';
import type { Input, InputGroup } from 'controlwrap';
import { DguScreen } from '../src/containers/DguScreen';
import { DguPanel } from '../src/containers/DguPanel';
import { DguButton } from '../src/controls/DguButton';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class Screen extends DguScreen {
	static readonly tag = 'inactive-screen';
}
class Btn extends DguButton {
	static readonly tag = 'inactive-btn';
	pressed = 0;
	onPress() {
		this.pressed++;
		return true;
	}
	render() {
		return html`${this.content}`;
	}
}
register(Screen as never);
register(Btn as never);

const tick = () => new Promise((r) => setTimeout(r, 0));
const tap = (button: string): Input => ({ ui_tap: [button], ui_pressing: [], ui_repeat: [] });
const empty = (): Input => ({ ui_tap: [], ui_pressing: [], ui_repeat: [] });
const group = (button: string): InputGroup =>
	({ ui: tap(button), system: empty(), player: {} }) as unknown as InputGroup;

describe('UIMaster.ignoreInputWhenWindowInactive', () => {
	let uim: UIMaster;
	let btn: Btn;
	let focused = true;
	const realHasFocus = document.hasFocus;

	beforeEach(async () => {
		focused = true;
		document.hasFocus = () => focused;
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);

		const screen = document.createElement(Screen.tag) as Screen;
		btn = document.createElement(Btn.tag) as Btn;
		btn.textContent = 'play';
		screen.appendChild(btn);
		await uim.showMain(screen as never);
		await tick();
		await tick();
	});

	afterEach(() => {
		document.hasFocus = realHasFocus;
	});

	it('is on by default', () => {
		expect(uim.ignoreInputWhenWindowInactive).toBe(true);
	});

	it('takes input while the window has focus', () => {
		uim.frameUpdate(group('confirm'));
		expect(btn.pressed).toBe(1);
	});

	it('drops input while the window is inactive', () => {
		focused = false;
		uim.frameUpdate(group('confirm'));
		expect(btn.pressed).toBe(0);
		focused = true;
		uim.frameUpdate(group('confirm'));
		expect(btn.pressed).toBe(1);
	});

	it('can be switched off for a UI meant to be driven unfocused', () => {
		uim.ignoreInputWhenWindowInactive = false;
		focused = false;
		uim.frameUpdate(group('confirm'));
		expect(btn.pressed).toBe(1);
	});

	it('leaves the synthetic path alone — a click focuses the window it lands in', () => {
		focused = false;
		expect(uim.sendUITap('confirm')).toBe(true);
		expect(btn.pressed).toBe(1);
	});
});

// Ignoring *input* is not the same as stopping the *game*, and conflating the two froze every
// unfocused window's simulation — which for a networked match means hanging every other machine
// in it, since a peer that stops running stops sending. See `UIMaster.runGameWhenWindowInactive`.
describe('UIMaster.runGameWhenWindowInactive', () => {
	// A game screen is one that implements `wantsGameInput()` — the same declaration the app loop
	// reads to decide whether to poll full input, and now the only thing that says "this screen is
	// a running simulation". A menu implements nothing and correctly stops when nobody is looking.
	class Game extends DguScreen {
		static readonly tag = 'inactive-game';
		frames = 0;
		running = true;
		wantsGameInput(): boolean {
			return this.running;
		}
		captureAllInput(): boolean {
			this.frames++;
			return true;
		}
	}
	register(Game as never);

	let uim: UIMaster;
	let game: Game;
	let focused = true;
	const realHasFocus = document.hasFocus;

	beforeEach(async () => {
		focused = true;
		document.hasFocus = () => focused;
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);
		game = document.createElement(Game.tag) as Game;
		await uim.showMain(game as never);
		await tick();
	});

	afterEach(() => {
		document.hasFocus = realHasFocus;
	});

	it('is on by default', () => {
		expect(uim.runGameWhenWindowInactive).toBe(true);
	});

	it('keeps driving the game with the window in the background', () => {
		focused = false;
		uim.frameUpdate(group('confirm'));
		uim.frameUpdate(group('confirm'));
		expect(game.frames).toBe(2);
	});

	it('can be switched off for a game that would rather stop when nobody is looking', () => {
		uim.runGameWhenWindowInactive = false;
		focused = false;
		uim.frameUpdate(group('confirm'));
		expect(game.frames).toBe(0);
	});

	it('does not run a screen that is not a game — a menu unattended must stay put', () => {
		game.running = false; // e.g. paused, or a screen that never implements wantsGameInput()
		focused = false;
		uim.frameUpdate(group('confirm'));
		expect(game.frames).toBe(0);
	});

	it('regression: it must be driven with nothing but showMain — no private field to set', () => {
		// The first version of this checked a private `activeGame` the library never assigned, so
		// it passed while the real app froze. The screen here is mounted exactly as an app mounts
		// one, and nothing else is touched.
		focused = false;
		uim.frameUpdate(group('confirm'));
		expect(game.frames).toBe(1);
	});
});

describe('a panel over a running match', () => {
	class Match extends DguScreen {
		static readonly tag = 'over-match';
		seen: InputGroup[] = [];
		running = true;
		wantsGameInput(): boolean {
			return this.running;
		}
		captureAllInput(ips: InputGroup): boolean {
			this.seen.push(ips);
			return true;
		}
	}
	class Over extends DguPanel {
		static readonly tag = 'over-panel';
		static readonly overGame = true;
	}
	class Modal extends DguPanel {
		static readonly tag = 'over-modal';
	}
	for (const c of [Match, Over, Modal]) register(c as never);

	let uim: UIMaster;
	let match: Match;
	const open = async (tag: string) => {
		const panel = document.createElement(tag);
		await uim.showPanel(panel as never);
		await tick();
		return panel as unknown as DguPanel;
	};

	beforeEach(async () => {
		UIMaster._resetForTest();
		document.body.innerHTML = '';
		const div = document.createElement('div');
		document.body.appendChild(div);
		uim = UIMaster.create(div as HTMLDivElement);
		match = document.createElement(Match.tag) as Match;
		await uim.showMain(match as never);
		await tick();
	});

	it('keeps it running with nobody at the controls, and the presses go to the panel', async () => {
		await open(Over.tag);
		expect(uim.wantGameInput()).toBe(false);
		uim.frameUpdate(group('confirm'));
		expect(match.seen).toHaveLength(1);
		expect(match.seen[0]!.ui.ui_tap).toEqual([]);
		expect(match.seen[0]!.player).toEqual({});
	});

	it('keeps it running under a confirm opened from that panel, and in an inactive window', async () => {
		await open(Over.tag);
		await open(Modal.tag);
		uim.frameUpdate(group('confirm'));
		const realHasFocus = document.hasFocus;
		document.hasFocus = () => false;
		uim.frameUpdate(group('confirm'));
		document.hasFocus = realHasFocus;
		expect(match.seen).toHaveLength(2);
	});

	it('leaves a match alone that is paused, or behind an ordinary panel', async () => {
		match.running = false;
		const over = await open(Over.tag);
		uim.frameUpdate(group('confirm'));
		match.running = true;
		await over.close();
		await open(Modal.tag);
		uim.frameUpdate(group('confirm'));
		expect(match.seen).toHaveLength(0);
	});
});
