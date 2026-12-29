# domgameui

[![npm version](https://img.shields.io/npm/v/domgameui.svg?logo=npm)](https://www.npmjs.com/package/domgameui)

Build game UIs from **standard light-DOM custom elements**, navigable by **gamepad or keyboard**
(via [controlwrap](https://github.com/Hocti/controlwrap)). No shadow DOM, no virtual DOM — rendering
uses standalone [lit-html](https://lit.dev/docs/libraries/standalone-templates/) so DOM nodes are
preserved across renders and CSS/JS animations that touch `style` directly are never interrupted.

> **v3 is a rewrite.** The old factory API (`createButton`, …) is gone. Components are now plain
> **subclasses** of the `Dgu*` base classes. You normally don't write them from scratch — you
> **copy a ready-made, styled component into your project and own it** (shadcn-style, see below).

## Install

```bash
npm install domgameui controlwrap
```

## Getting components (start here)

Copy a full set of styled, ready-to-use components into your project — they become **yours** to edit:

```bash
npx domgameui add --all          # → ./src/components/*.ts
npx domgameui add button tabs    # just some
npx domgameui list               # see what's available
```

Each copied file is a small subclass you edit directly:

```ts
// src/components/Button.ts — yours after `domgameui add button`
import { DguButton, register, html } from 'domgameui';

export class Btn extends DguButton {
	static readonly tag = 'app-btn';
	render() {
		return html`<div class="px-6 py-2 rounded ${this.active ? 'bg-white text-black' : 'text-white'}">
			${this.active ? '▶ ' : ''}${this.content}
		</div>`;
	}
}
register(Btn);
```

Available: `button`, `hold-button`, `checkbox`, `selector`, `radio-group`, `range-slider`,
`keylisten-button`, `list`, `menu-list`, `hori`, `grid`, `scroll`, `tabs`, `alert-panel`,
`control-hints`, `help-hints`.

## Writing a component from scratch (advanced)

If you'd rather not copy, extend a base class directly. Override `render()` (and behaviour hooks like
`onPress`); call `register()` with a hyphenated `static tag`:

```ts
import { DguButton, register, html } from 'domgameui';

class MyButton extends DguButton {
	static readonly tag = 'my-button';
	render() {
		return html`<button>${this.content}</button>`;
	}
	onPress() {
		return true; // handled
	}
}
register(MyButton);
```

## Bootstrap

```ts
import { UIMaster } from 'domgameui';
import { ControlWrap } from 'controlwrap';

const uim = UIMaster.create(document.getElementById('app') as HTMLDivElement);
const cw = ControlWrap.getInstance();
cw.wrappedInit({/* requirement, default mappings … */});

function loop() {
	requestAnimationFrame(loop);
	uim.frameUpdate(cw.update()); // feed input every frame
}
loop();

uim.showMain(new MyMainScreen());
```

## Component catalogue

| Base class           | What it is                                                                | Template           |
| -------------------- | ------------------------------------------------------------------------- | ------------------ |
| `DguButton`          | pressable button                                                          | `button`           |
| `DguHoldButton`      | press-and-hold button (`progress` 0..1 while filling; a tap does nothing) | `hold-button`      |
| `DguCheckBox`        | boolean toggle                                                            | `checkbox`         |
| `DguSelector`        | cycle through options (L/R)                                               | `selector`         |
| `DguRadioGroup`      | pick one of options                                                       | `radio-group`      |
| `DguRangeSlider`     | numeric slider (L/R, clamped)                                             | `range-slider`     |
| `DguKeyListenButton` | remap button (a click or `confirm` starts the listen)                     | `keylisten-button` |
| `DguListContainer`   | vertical list (up/down)                                                   | `list`             |
| `DguMenuList`        | vertical list generated from data                                         | `menu-list`        |
| `DguHoriContainer`   | horizontal row (left/right, wraps)                                        | `hori`             |
| `DguGridContainer`   | grid (`eachRow` columns)                                                  | `grid`             |
| `DguScrollContainer` | scrollable list (cursor-follow + right-stick)                             | `scroll`           |
| `DguTabContainer`    | tabs (shoulder / arrow switch)                                            | `tabs`             |
| `DguScreen`          | a root screen (not a child)                                               | —                  |
| `DguPanel`           | a modal panel (`close()`)                                                 | —                  |
| `AlertPanel`         | `alert()` / `confirm()` helpers                                           | `alert-panel`      |
| `DguControlHintBar`  | clickable control legend                                                  | `control-hints`    |
| `DguHelpHintBar`     | what the selected control does                                            | `help-hints`       |

### Touch and mouse presses

`DguButton`, `DguCheckBox` and `DguKeyListenButton` act on primary pointer down. The
browser's later click cannot press a second button after a screen change. Keyboard,
gamepad and programmatic activation still work.

Mouse right-click cancels by default. A touch long press never cancels. To open a menu
from a browser touch `contextmenu`, set both `.contextByTouch=${true}` and
`.onContext=${openMenu}` on the element. Only a function can opt in. A short touch
on that button commits on release.

Use `DguHoldButton` for a hold-only action. For a button with both a short tap and
a long action, assign `pointerHold(target, signal, consume)`. Start the timer on entry,
clear it on signal abort, and call `consume()` when the long action wins. Releasing
early inside the button presses it normally. Sliding off abandons both actions.

## UIMaster API

| Method                                  | Purpose                                                               |
| --------------------------------------- | --------------------------------------------------------------------- |
| `UIMaster.create(div)`                  | create the singleton, mount into `div`                                |
| `frameUpdate(inputGroup)`               | feed one frame of input (call every frame)                            |
| `showMain(screen)` / `showBG/showFG`    | swap the main / background / foreground view                          |
| `showPanel(panel)` / `closeLastPanel()` | push / pop a modal panel                                              |
| `next(screen)` / `back()`               | breadcrumb navigation (suspend/resume)                                |
| `setSize(w,h,scale)`                    | fix a logical size (otherwise auto-fits the div)                      |
| `sendUITap(button)`                     | send one synthetic UI press (`'confirm'`, `'up'`…)                    |
| `sendUIInput(input)`                    | send a whole synthetic `Input` the same way                           |
| `sendPlayerTap(button, index?)`         | send it as _a player's_ input (defaults to the main controller)       |
| `activeComponent`                       | the control the cursor is on (+ an `activeComponent` event on change) |
| `ignoreInputWhenWindowInactive`         | drop `frameUpdate` input while the window has no focus (default true) |
| `analogScrollSpeed`                     | `ui_scroll` speed, px/frame at full deflection (default 18)           |

### Scrolling the view

The left stick and the d-pad move the **cursor**; `ui_scroll` moves the **view**. It is the wheel a
gamepad never had, and without it a long panel is only readable by walking a cursor through every
row — and a page with nothing selectable on it is not readable at all.

Nothing has to be wired up: `frameUpdate` reads `ips.ui.ui_scroll` and drives one
`DguScrollContainer` with it. controlwrap fills that field from a pad's right stick, and keeps it
alive through a `update(true)` UI-only flush (it lives on `systemInput`, not `gameInput`) — the
name is the intent rather than the device, so a wheel or a touch drag can feed the same path.

Which container moves is decided entirely by where the cursor is: the innermost scrollable ancestor
of the selection whose content does not fit. So two lists side by side scroll independently, and
the menu under an open modal is never reachable. Reaching the end is a **hard stop** — the view
stays at the bottom, and the input is not passed outward to some other container. With several
participants, each seat scrolls its own container with its own controller. The selection never
moves, so no control ever sees the input.

A scroll container keeps the **selected element** in view, however deep it sits — wrap the rows in
a `dgu-list`, a row of buttons or a grid and the viewport still follows the control the cursor is
on.

The reader **outranks cursor-follow**: a container re-asserts the selection on every re-render,
which would drag the view back the moment anything redrew. Once the reader scrolls — right stick,
wheel, touch, scrollbar, or the mouse moving over the list — the view is theirs until the next
press of a pad, a key or a hint. Set `readerScrolled` from a subclass to claim the same priority
for a scrolling gesture of your own.

Scroll something that is not a `DguScrollContainer` by implementing `UIScrollable`
(`canAnalogScroll()` / `analogScroll(dx, dy)`) — the check is duck-typed.

### Input while the window is not focused

`ignoreInputWhenWindowInactive` (default `true`) makes `frameUpdate` a no-op whenever the window
does not have focus. In practice this is about gamepads: a blurred window is sent no key or mouse
events, but a pad is _polled_, so one resting on a button would keep walking the menus of a window
nobody is looking at. controlwrap has the same switch at the source
(`ControlWrap.ignoreGamepadWhenWindowInactive`) — either one alone is enough; both default on.
Turn this off for a UI that is meant to be driven unfocused (an overlay, a second display).
Mouse clicks are unaffected: they arrive as DOM events, and clicking a window focuses it.

## Hints: two different things

A game says two different things it calls a "hint", and domgameui keeps them apart:

|              | **control hints** — `DguControlHintBar`     | **help hints** — `DguHelpHintBar`           |
| ------------ | ------------------------------------------- | ------------------------------------------- |
| answers      | _which button does what_                    | _what does the selected control do_         |
| example      | `Enter — Confirm`, `Esc — Back`             | "Play a quick match against the CPU."       |
| changes when | the screen changes (you `set()` it)         | the **cursor moves** (it follows by itself) |
| comes from   | a list you push per screen                  | `help=` on the selected control             |
| interactive  | **yes** — every key token is a mouse button | **no** — pure text, no click targets        |

They are separate elements, usually stacked: help hints just above the control legend. The
foreground layer holds one UI, so put both inside a small HUD element and `showFG` that.

> **Writing the text?** [docs/hints.md](docs/hints.md) is the full authoring guide for both kinds
> — what goes in each, the i18n rules, and a checklist — in English and 繁體中文.

## Control hints (the clickable legend)

`DguControlHintBar` is the "**Enter — Confirm / Esc — Back**" strip along the bottom of the
screen. It is not only a caption: **every key token is a mouse button**. Clicking the `Enter`
token sends `confirm` through `UIMaster.sendUITap` — the same routing a real key press takes
(current selection → its parents → the screen) — so the whole UI stays playable with the mouse.

Start from the template (`npx domgameui add control-hints`) or subclass directly:

```ts
import { DguControlHintBar, register, html, setHintTranslator, type ControlHint, type HintAction } from 'domgameui';
import { t, t2 } from './i18n';

setHintTranslator(t); // ← see "Hint text and i18n" below

/** Your own token shape. domgameui only ever reads `action` off it. */
type Key = { text: string; action?: HintAction };
const key = (text: string, action?: HintAction): Key => ({ text, action });

const DEFAULTS: ControlHint<Key>[] = [
	{ label: t2('Move'), keys: [key('↑', 'up'), key('↓', 'down')] }, // per-token actions
	{ label: t2('Confirm'), keys: [key('Enter'), key('A')], action: 'confirm' }, // one for the entry
	{ label: t2('Back'), keys: key('Esc'), action: 'cancel' },
];

export class ControlHints extends DguControlHintBar<Key> {
	static readonly tag = 'app-controlhints';
	protected defaults = DEFAULTS;
	protected items = DEFAULTS;

	/** How one token looks — plain text here, a webfont glyph in a real game. */
	protected renderKey(k: Key) {
		return html`<span>${k.text}</span>`;
	}
}
register(ControlHints);
```

Mount it in the foreground layer and drive it per screen. It is outside the cursor tree, so it
never takes the selection:

```ts
const bar = document.createElement(ControlHints.tag) as ControlHints;
uim.showFG(bar);
bar.set([...]); // this screen's hints    bar.reset(); // back to `defaults`
bar.hide();     // gameplay              bar.show();
```

### Hint text and i18n

A control hint's **text is two separate things**, and only one of them is translated:

- `label` — the **prose**, and the only translated part: `'Move'`, `'Join / Ready'`. Store it
  **untranslated** and let the bar resolve it at render time (below).
- the **key tokens** — what is physically printed on the key or the pad (`Enter`, `↑`, `F`, an
  `A` glyph). These are device names, not language: leave them alone.

Help-hint text (`help=` on a control) is prose too, and goes through the same hook.

`label` is rendered through a translator hook, which defaults to the identity function. Point it
at your app's `t()` once, anywhere before the bars first render:

```ts
import { setHintTranslator } from 'domgameui';
import { t } from './i18n';

setHintTranslator(t);
```

Because the lookup happens **at render time**, hint tables can hold the untranslated string —
mark it with `t2` (the extractor marker that returns the string unchanged) so your i18n scanner
still finds it:

```ts
{ label: t2('Join / Ready'), keys: [key('F')], action: 'confirm' }
```

A language switch is then just a re-render: call `bar.requestUpdate()` (or your app-wide
"re-render everything" pass) and the labels come back in the new language — the hint list never
has to be rebuilt or re-pushed. If you'd rather translate eagerly, nothing stops you passing
`t('Move')` as the label; you then have to re-push the list yourself on a language change.

Writing your own `render()`? Take the label through `hintText(item.label)` (or your own `t`),
and the tokens through `this.renderKeyToken(k, item)` — that wrapper is what makes them
clickable:

```ts
import { hintText } from 'domgameui';

render() {
	return html`<div class="…">
		${this.items.map(
			(item) => html`<span class="…">
				<kbd>${this.keysOf(item).map((k) => this.renderKeyToken(k, item))}</kbd>
				<span>${hintText(item.label)}</span>
			</span>`
		)}
	</div>`;
}
```

### What a click does (`HintAction`)

| Form                                                | Meaning                                                                                                                                                                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'confirm'`, `'cancel'`, `'up'`…                    | a UI button name; routed through the cursor like a real press                                                                                                                             |
| `{ button, player }` (or `playerAction('confirm')`) | delivered as **a player's** input, for screens that read `ips.player[i]` themselves (a lobby where each pad acts on its own seat). `player: true` = the main controller, or pass an index |
| `() => { … }`                                       | any function — open a panel, toggle fullscreen, …                                                                                                                                         |

A token with **no** action (and whose entry has none either) is plain decoration and stays
unclickable — the right choice for a separator, or for a stick glyph that names no single button.
Actions are ignored while the active screen is playing an enter/exit animation, exactly as real
presses are.

Clickable tokens get the `dgu-interactive` class, which re-enables the mouse inside a
`pointer-events: none` subtree — so the bar can sit in the (non-interactive) foreground layer and
still be clicked. `dgu-hint-key` is on the same element for styling.

## Help hints (what the selected control does)

`DguHelpHintBar` is the line that explains the **current selection** — "Play a quick match
against the CPU", "Complete the tutorial to unlock this". It follows the cursor on its own and
is **pure text**: no click targets, no cursor of its own, nothing to press.

The text lives on the controls, not in a list:

```html
<app-btn help="One quick match against the computer.">Single Play</app-btn>
<app-btn lock help="Change the match rules." lockhelp="Finish a match to unlock.">Rules</app-btn>
```

| on `DguControl` | meaning                                                                  |
| --------------- | ------------------------------------------------------------------------ |
| `help`          | what this control does — shown while it is selected                      |
| `lockhelp`      | shown instead while the control is `lock`ed — usually _why_ it is locked |
| `getHelp()`     | what the bar actually reads; override for text computed at runtime       |

Subclass for looks; `this.text` is the current text, already translated, and `this.glyphCtx()`
names the keys of the device the control hints name (a `%confirm%` in it re-dresses itself when
the player picks up a pad):

```ts
import { DguHelpHintBar, register, html, renderKeyText } from 'domgameui';

export class HelpHints extends DguHelpHintBar {
	static readonly tag = 'app-helphints';
	fallback = ''; // shown when nothing is selected / the selection says nothing
	hideWhenEmpty = true; // hide the element entirely rather than leave a gap

	render() {
		return html`<p class="…">${renderKeyText(this.text, this.glyphCtx())}</p>`;
	}
}
register(HelpHints);
```

Mount it in the foreground layer (`uim.showFG(...)`, next to the control legend) and it needs no
further driving: it listens to the UIMaster's `activeComponent` event and re-reads the selection
on every cursor move or mouse hover. Call `refresh()` yourself only if you change a control's
`help` while that control is the selected one.

Text is stored untranslated and resolved at render time by the same translator as control hints,
so mark it with `t2` (`help=${t2('…')}`) and a language switch is one re-render. Because it is
plain text it can carry a controller glyph inline — put the pad webfont in the element's font
stack and the glyph character in the string.

## Data-driven menus (`DguMenuList`)

A list whose rows come from an array instead of markup. You give it one button element and the
data; it generates the rest, and it re-renders whenever the array changes — including in-place
edits, because it holds the array behind a write-notifying proxy.

```ts
// screen
html`<app-menu .items=${this.menu} .callback=${(key: string) => this.pick(key)}></app-menu>`;

private menu: MenuItem[] = [
	{ key: 'play', label: t2('Play'), help: t2('Start a match.'), callback: () => nav.play() },
	{ key: 'settings', label: t2('Settings') },                            // → the list's callback
	{ key: 'dlc', label: t2('DLC'), disabled: true, lockhelp: t2('Not installed.') },
];

this.menu[2].disabled = false;   // re-renders — no re-push, no requestUpdate
this.menu.push({ key: 'exit', label: t2('Exit') });
```

| Field                         | Meaning                                                                                              |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| `key`                         | unique per list; identifies the row in callbacks and in `next-*` nav                                 |
| `label` / `help` / `lockhelp` | untranslated text (mark with `t2`), resolved at render time                                          |
| `disabled`                    | visible but not pressable — the cursor still lands on it, so `lockhelp` can explain                  |
| `callback`                    | optional; without it a press goes to the list's `callback(key, item)` (and fires a `callback` event) |

The subclass supplies the looks: `itemTag` (which button element to generate — or write one
button as a child in markup and its tag is adopted), `renderContainer()` for the layout, and
`renderItem()` if a row needs more than the standard wiring.

**Highlight.** Set `highlight` to an element and it is rendered inside the list, positioned
absolutely behind the rows, and kept on the selected one. The base does the measuring; the
_motion_ is yours — `moveHighlight(ctx)` is called with the target box in the highlight's own
coordinate space, so an animation library can tween straight to `ctx.pos`. `ctx.first` marks the
initial placement (nothing to move from — jump). Without a `moveHighlight` the highlight snaps.

```ts
moveHighlight = ({ highlight, pos, first }: MenuHighlightCtx): void => {
	ani.stop(highlight);
	const box = { x: pos.x, y: pos.y, width: pos.width, height: pos.height };
	if (first) ani.css(highlight, box);
	else ani(highlight, box, { duration: 180, easing: ani.time.easeOutCubic });
};
```

## Light-DOM rules

- **Everything renders into the light DOM** — no shadow roots. Style with normal CSS / your
  framework of choice (the templates use Tailwind classes).
- **A container decides cursor order** by DOM order and its type (`DguListContainer` = up/down,
  `DguHoriContainer` = left/right). The cursor finds children through transparent wrapper elements.
- Mark a control `lock` (disabled) or `unselectable` (skipped by the cursor) via attribute or property.
- Put a `.dgu-hit` element in a control's template to define its clickable area (optional).

## Debugging

`setDebug(true)` enables internal logging. Under Vite it is on automatically in dev mode and off
in production builds.

The cursor state — which screen, child and component are active — is tracked separately and is
**not drawn on screen** unless you ask (a dev build is not a request to have a table parked over
the game). Fold it into your own dev overlay, or show the built-in one:

```ts
import { debugOverlay } from 'domgameui';

debugOverlay.entries(); // { setActiveUI, activeChild, activeComponent, … } — render it yourself
debugOverlay.toggle(undefined, rootDiv); // or take the built-in table as it comes
```

See [docs/guide.md](docs/guide.md) for the cursor algorithm, panel stack, lifecycle, animation and
pixi.js integration, and [docs/hints.md](docs/hints.md) for how to write both kinds of hint text
(EN + 繁體中文).

## License

MIT.
