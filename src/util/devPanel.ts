// A generic dev panel: a menu of dev commands, an optional editable "state box" for quick
// save/load, and a controlwrap input inspector — all behind one F-key toggle. Nothing renders
// and nothing is computed while it is closed.
//
// This is the chrome + the controlwrap/clock inspector; a game supplies its own commands
// (`setPanelCommands`) and may add a section of its own HTML (`renderExtra`, e.g. a netplay
// readout) that is drawn between the menu and the inspector — the panel itself knows nothing
// about any particular game's wire protocol or state shape.
import { ControlWrap, InputSource, type ButtonState, type Input, type InputGroup } from 'controlwrap';
import * as uiDebug from './debugOverlay';

/** What the panel needs of a dev command; the game owns the real list. */
export type PanelCommand = {
	id: string;
	label: string;
	group?: string;
	checked?: () => boolean;
};

/** The editable quick-save/load textarea's backing store; the game owns what gets written. */
export type DevStateBox = {
	read(): string;
	write(json: string): void;
	/** The panel redraws its textarea when the game writes a new frame into it. */
	watch(cb: (json: string) => void): () => void;
};

export type DevPanelOptions = {
	/** DOM id for the host element and the CSS scoped under it. */
	id?: string;
	/** `KeyboardEvent.code` that toggles the panel. */
	toggleKey?: string;
	/** Exposed as `window[consoleGlobal]` for console use; omit to skip. */
	consoleGlobal?: string;
	/** The quick-save/load textarea; omit to leave that row out entirely. */
	stateBox?: DevStateBox;
	/** Labels + `KeyboardEvent.key` for the state box's buttons — a click just replays the key, so
	 * the game's own handler decides what save/load mean. Default: save/F3, load/F4. */
	stateBoxKeys?: readonly { label: string; key: string }[];
	/** Heading text above the state box. Default: 'state box'. */
	stateBoxLabel?: string;
	/** Extra HTML drawn between the menu and the inspector (e.g. a netplay readout). Re-read every
	 * frame the panel is open; only touches the DOM when the string actually changes. */
	renderExtra?: () => string;
	/** Driver + fps for the inspector's clock line; omit to leave that line out. */
	clockStats?: () => { driver: string; fps: number };
	/** Extra HTML appended at the very end of the inspector (e.g. game-specific key hints). */
	inspectorFooter?: () => string;
};

const DEFAULT_STATE_BOX_KEYS = [
	{ label: '[save F3]', key: 'F3' },
	{ label: '[load F4]', key: 'F4' },
] as const;

const esc = (s: unknown) => String(s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!);

/** Button names whose state is "interesting" — pressed, just-pressed or tapped. */
function activeButtons(rec: Record<string, ButtonState> | undefined): string[] {
	if (!rec) return [];
	return Object.keys(rec).filter((k) => rec[k] && (rec[k].press || rec[k].just || rec[k].tap));
}

function inputRow(label: string, ip: Input | undefined): string {
	if (!ip) return `<tr><td>${esc(label)}</td><td colspan="4" class="dim">—</td></tr>`;
	const dir = (ip as { direction?: { dpad?: unknown; analog?: unknown } }).direction;
	return `<tr>
		<td><b>${esc(label)}</b></td>
		<td>${ip.ui_tap.length ? `<span class="hit">${esc(ip.ui_tap.join(' '))}</span>` : '<span class="dim">·</span>'}</td>
		<td>${ip.ui_pressing.length ? esc(ip.ui_pressing.join(' ')) : '<span class="dim">·</span>'}</td>
		<td>${activeButtons((ip as { button?: Record<string, ButtonState> }).button).join(' ') || '<span class="dim">·</span>'}</td>
		<td class="dim">${dir ? esc(JSON.stringify(dir)).slice(0, 90) : '·'}</td>
	</tr>`;
}

/** Raw Gamepad API view — the ground truth controlwrap reads. */
function rawPads(): string {
	const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
	let h = '';
	for (const p of pads) {
		if (!p) continue;
		const pressed = p.buttons
			.map((b, i) =>
				b.pressed || b.value > 0.2 ? `${i}${b.value > 0.2 && b.value < 1 ? `(${b.value.toFixed(2)})` : ''}` : ''
			)
			.filter(Boolean);
		const axes = p.axes.map((a, i) => `${i}:${a.toFixed(2)}`).join(' ');
		h += `<div class="pad">
			<div><b>#${p.index}</b> ${esc(p.id)}</div>
			<div>mapping=<b class="${p.mapping === 'standard' ? 'ok' : 'bad'}">${esc(p.mapping || '(non-standard)')}</b>
				buttons=${p.buttons.length} axes=${p.axes.length}</div>
			<div>pressed: ${pressed.length ? `<span class="hit">${pressed.join(' ')}</span>` : '<span class="dim">·</span>'}</div>
			<div class="dim">axes: ${esc(axes)}</div>
		</div>`;
	}
	return h || '<div class="dim">no gamepad seen by navigator.getGamepads()</div>';
}

/**
 * domgameui's own cursor state — which screen is active, which child, which component. It used
 * to draw its own table in the top-left corner of every dev build; it is hidden there now and
 * reported here instead, next to the input that is supposed to be driving it. "no selection" is
 * the answer to most of "why does nothing respond to the pad".
 */
function cursorState(): string {
	const values = uiDebug.entries();
	const keys = Object.keys(values);
	if (!keys.length) return '<div class="dim">—</div>';
	return `<table>${keys
		.map(
			(k) =>
				`<tr><td>${esc(k)}</td><td>${values[k] === undefined ? '<span class="bad">undefined</span>' : esc(values[k])}</td></tr>`
		)
		.join('')}</table>`;
}

/** What controlwrap thinks each connected controller is, and the names it can emit. */
function devices(cw: ControlWrap): string {
	let h = '';
	for (const idx of cw.getIndexs()) {
		let device = '?';
		try {
			device = cw.getDeviceInfo(idx).device;
		} catch {
			/* not resolvable yet */
		}
		const mapping = cw.getAllMapping(idx);
		const names = mapping ? Object.keys(mapping).join(' ') : '(none)';
		h += `<div><b>${idx}</b> ${esc(cw.getName(idx))} <span class="dim">[${esc(device)}]</span><br>
			<span class="dim">mapped: ${esc(names)}</span></div>`;
	}
	return h;
}

/** Build one dev panel. Each call owns its own DOM host and state — call it once per game. */
export function createDevPanel(opts: DevPanelOptions = {}) {
	const id = opts.id ?? 'dgu-debug-overlay';
	const toggleKey = opts.toggleKey ?? 'F9';
	const stateBoxKeys = opts.stateBoxKeys ?? DEFAULT_STATE_BOX_KEYS;

	let host: HTMLDivElement | undefined;
	/** menu half — built once, then only its checkmarks change, so clicks are never torn out */
	let menuEl: HTMLDivElement | undefined;
	/** the game's own extra section (e.g. netplay readout) — innerHTML replaced when it differs */
	let extraEl: HTMLDivElement | undefined;
	/** the editable state box — built once and never re-rendered; it holds what is being typed */
	let stateBoxEl: HTMLTextAreaElement | undefined;
	/** inspector half — innerHTML is replaced whenever the frame differs */
	let inspectorEl: HTMLDivElement | undefined;
	let visible = false;
	let inspector = true;
	let lastHtml = '';
	let lastExtraHtml = '';

	let commands: PanelCommand[] = [];
	let runCommand: (id: string) => void = () => {};

	/** Rows that carry a checkbox, so refreshMenu() can update them without rebuilding anything. */
	const checkRows = new Map<string, HTMLElement>();

	function buildMenu(el: HTMLDivElement): void {
		checkRows.clear();
		el.textContent = '';
		if (!commands.length) return;

		let lastGroup: string | undefined;
		for (const cmd of commands) {
			if (cmd.group !== lastGroup) {
				lastGroup = cmd.group;
				const head = document.createElement('div');
				head.className = 'hd';
				head.textContent = cmd.group ?? '';
				el.appendChild(head);
			}
			// A div, not a button: a button takes focus on click, and the game's key handling would
			// then be answering to the panel instead of the player.
			const row = document.createElement('div');
			row.className = 'cmd';
			row.dataset.id = cmd.id;
			const box = document.createElement('span');
			box.className = 'box';
			box.textContent = cmd.checked ? '[ ]' : '·';
			row.append(box, document.createTextNode(` ${cmd.label}`));
			el.appendChild(row);
			if (cmd.checked) checkRows.set(cmd.id, box);
		}
	}

	/** Update the checkmarks in place. Cheap enough to run every frame the panel is open. */
	function refreshMenu(): void {
		for (const cmd of commands) {
			const box = cmd.checked && checkRows.get(cmd.id);
			if (box) box.textContent = cmd.checked!() ? '[x]' : '[ ]';
		}
	}

	/**
	 * The state box: the game writes the live frame into it, and loads back whatever is in it —
	 * including whatever was typed over it in the meantime, which is the whole reason it is a
	 * textarea and not a readout. Edit one number, load, step, and see what that number does to
	 * exactly one frame.
	 *
	 * Two details that are not cosmetic:
	 *
	 *  * **Keystrokes are stopped at the textarea.** Whatever reads keydown on `window` in the
	 *    bubble phase would otherwise also drive the game underneath it — the same problem
	 *    `DguTextField` solves the same way while it is editing.
	 *  * **It is not overwritten while it has focus.** A save replaces it deliberately; a
	 *    watcher-driven redraw must never eat what is being typed.
	 */
	function buildStateBox(box: DevStateBox): HTMLDivElement {
		const wrap = document.createElement('div');
		wrap.className = 'box-wrap';
		const head = document.createElement('div');
		head.className = 'hd';
		head.textContent = opts.stateBoxLabel ?? 'state box';
		const bar = document.createElement('div');
		bar.className = 'bar';
		// `btn`, not `cmd`: a `.cmd` row is a *dev command* and the menu's delegated click handler
		// reads them as exactly that.
		for (const { label, key } of stateBoxKeys) {
			const btn = document.createElement('span');
			btn.className = 'btn';
			btn.textContent = label;
			// Straight back out as the key itself, so the panel has no second route into the game:
			// the game owns what each key means, including who is allowed to press it.
			btn.addEventListener('click', () => window.dispatchEvent(new KeyboardEvent('keydown', { key })));
			bar.appendChild(btn);
		}
		stateBoxEl = document.createElement('textarea');
		stateBoxEl.spellcheck = false;
		stateBoxEl.value = box.read();
		for (const ev of ['keydown', 'keyup', 'keypress'] as const) {
			stateBoxEl.addEventListener(ev, (e) => e.stopPropagation());
		}
		stateBoxEl.addEventListener('input', () => box.write(stateBoxEl!.value));
		box.watch((json) => {
			if (stateBoxEl && document.activeElement !== stateBoxEl) stateBoxEl.value = json;
		});
		wrap.append(head, bar, stateBoxEl);
		return wrap;
	}

	function ensureHost(): HTMLDivElement {
		if (host) return host;
		host = document.createElement('div');
		host.id = id;
		// Inline styles + its own stylesheet: this must render identically whether or not the
		// shell's Tailwind is working, since a broken stylesheet is one of the things it debugs.
		host.setAttribute(
			'style',
			[
				'position:fixed',
				'top:0',
				'right:0',
				'z-index:2147483647',
				'max-height:100vh',
				'width:36rem',
				'overflow:auto',
				'background:rgba(0,0,0,.86)',
				'color:#e6e6e6',
				'font:11px/1.45 ui-monospace,Menlo,Consolas,monospace',
				'padding:6px 8px',
				// The panel as a whole is see-through to the mouse — the game must stay playable
				// under it. Only the command menu takes clicks (.menu below).
				'pointer-events:none',
				'white-space:pre-wrap',
			].join(';')
		);
		const style = document.createElement('style');
		style.textContent = `
			#${id} table{border-collapse:collapse;width:100%;margin:2px 0 6px}
			#${id} td,#${id} th{border:1px solid #333;padding:1px 4px;vertical-align:top;text-align:left}
			#${id} .hd{margin-top:6px;color:#fbbf24;font-weight:700}
			#${id} .dim{color:#777}
			#${id} .hit{color:#4ade80;font-weight:700}
			#${id} .ok{color:#4ade80}
			#${id} .bad{color:#f87171}
			#${id} .pad{margin:3px 0;padding:2px 0;border-top:1px dotted #333}
			#${id} .note{margin-top:6px}
			#${id} .menu{pointer-events:auto;user-select:none}
			#${id} .cmd{padding:1px 4px;cursor:pointer;border:1px solid transparent}
			#${id} .cmd:hover{background:#1f2937;border-color:#374151}
			#${id} .box{color:#4ade80}
			#${id} .box-wrap{pointer-events:auto}
			#${id} .bar{display:flex;gap:.5rem;margin:2px 0;user-select:none}
			#${id} .btn{padding:1px 4px;cursor:pointer;border:1px solid #374151}
			#${id} .btn:hover{background:#1f2937}
			#${id} textarea{width:100%;height:9rem;resize:vertical;background:#0b0d13;color:#e6e6e6;
				border:1px solid #374151;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;padding:3px;white-space:pre}`;
		document.head.appendChild(style);

		menuEl = document.createElement('div');
		menuEl.className = 'menu';
		// Delegated, so rebuilding the rows (setPanelCommands) never loses the handler. mousedown is
		// prevented so the click cannot pull focus out of the game.
		menuEl.addEventListener('mousedown', (e) => e.preventDefault());
		menuEl.addEventListener('click', (e) => {
			const row = (e.target as HTMLElement | null)?.closest('.cmd') as HTMLElement | null;
			if (!row?.dataset.id) return;
			runCommand(row.dataset.id);
			// Straight away, not on the next frame: a command that flips its own checkbox has to
			// show it immediately, and the panel is usable with the game loop stopped in a debugger.
			refreshMenu();
		});
		extraEl = document.createElement('div');
		inspectorEl = document.createElement('div');

		host.append(menuEl, extraEl, ...(opts.stateBox ? [buildStateBox(opts.stateBox)] : []), inspectorEl);
		document.body.appendChild(host);
		buildMenu(menuEl);
		return host;
	}

	/**
	 * Give the panel the dev commands to draw. Call again with the full list whenever a `checked`
	 * flag changes — the panel rebuilds from what it is given.
	 */
	function setPanelCommands(cmds: PanelCommand[], run: (id: string) => void): void {
		commands = cmds;
		runCommand = run;
		if (menuEl) buildMenu(menuEl);
	}

	/**
	 * Render one frame. `ips` must be the SAME object the game loop got from cw.update() —
	 * calling update() again here would consume the button edges and make taps vanish.
	 */
	function debugOverlayFrame(ips: InputGroup): void {
		if (!visible || !host) return;
		refreshMenu(); // checkmarks can change from outside the panel (Alt+Enter, the electron menu)
		if (extraEl && opts.renderExtra) {
			const extra = opts.renderExtra();
			if (extra !== lastExtraHtml) {
				extraEl.innerHTML = extra;
				lastExtraHtml = extra;
			}
		}
		if (!inspector || !inspectorEl) return;
		const cw = ControlWrap.getInstance();

		const players = Object.keys(ips[InputSource.player] ?? {})
			.map((k) => inputRow(`player ${k} (${cw.getName(Number(k))})`, ips[InputSource.player][Number(k)]))
			.join('');

		// The clock and the focus state, together, because the question they answer is always
		// asked as one: "it does not run in the background" is either no frames arriving or frames
		// arriving and being dropped, and those have nothing in common but the symptom.
		const clock = opts.clockStats?.();
		const focused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
		const html = `
			${
				clock
					? `<div class="hd">clock</div>
			<div>driver <b class="${clock.driver === 'timer' ? 'bad' : 'ok'}">${esc(clock.driver)}</b>
				· <b>${clock.fps}</b> fps
				· window <b class="${focused ? 'ok' : 'bad'}">${focused ? 'focused' : 'background'}</b>
				· page ${esc(document.visibilityState)}</div>`
					: ''
			}
			<div class="hd">controlwrap inspector · main controller = <b>${cw.mainControllerIndex}</b>
				· ui mode = <b>${esc(cw.uiInputMode)}</b></div>
			<table>
				<tr><th>source</th><th>ui_tap</th><th>ui_pressing</th><th>buttons</th><th>direction</th></tr>
				${inputRow('system', ips[InputSource.system])}
				${inputRow('ui (mixed)', ips[InputSource.ui])}
				${players}
			</table>
			<div class="hd">domgameui cursor</div>
			${cursorState()}
			<div class="hd">devices controlwrap sees</div>
			${devices(cw)}
			<div class="hd">raw Gamepad API</div>
			${rawPads()}
			${opts.inspectorFooter?.() ?? ''}`;

		if (html !== lastHtml) {
			inspectorEl.innerHTML = html;
			lastHtml = html;
		}
	}

	/** Is the dev panel on screen? */
	function isDebugPanelOpen(): boolean {
		return visible;
	}

	/** Open/close the whole panel. */
	function toggleDebugPanel(force?: boolean): boolean {
		visible = force ?? !visible;
		const el = ensureHost();
		el.style.display = visible ? 'block' : 'none';
		lastHtml = '';
		if (visible) refreshMenu();
		return visible;
	}

	/** Is the input inspector (the per-frame tables) being drawn? */
	function isInspectorOn(): boolean {
		return inspector;
	}

	/**
	 * Show/hide the inspector half. Off means nothing is computed per frame — the panel is then
	 * just the command menu, which is all you want when the inspector's own churn is in the way.
	 */
	function toggleInspector(force?: boolean): boolean {
		inspector = force ?? !inspector;
		lastHtml = '';
		if (inspectorEl && !inspector) inspectorEl.textContent = '';
		return inspector;
	}

	/** Call once, wherever the game mounts. Registers the toggle key and the console hook. */
	function initDebugOverlay(): void {
		// Capture phase: a bubble-phase listener elsewhere may stopPropagation/preventDefault on
		// this same key, so a bubble listener here could be starved.
		window.addEventListener(
			'keydown',
			(e) => {
				if (e.code === toggleKey) {
					e.preventDefault();
					toggleDebugPanel();
				}
			},
			true
		);
		if (opts.consoleGlobal) {
			(window as unknown as Record<string, (f?: boolean) => boolean>)[opts.consoleGlobal] = toggleDebugPanel;
		}
	}

	return {
		setPanelCommands,
		debugOverlayFrame,
		isDebugPanelOpen,
		toggleDebugPanel,
		isInspectorOn,
		toggleInspector,
		initDebugOverlay,
	};
}
