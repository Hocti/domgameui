# AGENTS.md — domgameui (v3)

A light-DOM game-UI framework: custom elements navigable by gamepad/keyboard (via controlwrap),
rendered with **standalone lit-html** (no shadow DOM, no LitElement, no vdom).

## v3 mental model (read first)

- Every UI element extends **`DguElement extends HTMLElement`** and renders with lit-html's
  `render(this.render(), this)` into its own light DOM. **DOM nodes persist across renders**, so
  animations that touch `style` directly (ani-lib) are never interrupted — this is the whole reason
  it isn't React.
- Components are **subclasses**, not factory config. The v2 `createButton`/`createTabContainer`/…
  factory API is **removed**. Distribution is shadcn-style: `templates/components/*.ts` are complete
  styled components copied into the app via `npx domgameui add <name>` — the copy is the user's to edit.
- `lit` is **not** a dependency; only `lit-html`.

## Package info

- npm: `domgameui`, version **3.0.1** (breaking rewrite)
- entry: `dist/domgameui.mjs`; types: `dist/types/index.d.ts` (emitted by `tsc -p tsconfig.build.json`)
- build: Vite lib mode (js) + tsc (d.ts). `pnpm build` runs both.

## Class tree

```
DguElement
 ├─ DguParent            cursor/focus algorithm (UIParent only — NO getParent)
 │   ├─ DguScreen        root screen (suspendOnExit) → DguPanel → DguAlertPanel
 │   └─ DguContainer     UIParent + UIChild → List/Hori, Scroll → Grid, Tab
 └─ DguControl           active/lock/unselectable → Button, CheckBox, Selector,
                         RadioGroup, RangeSlider, TextField, Dropdown, KeyListenButton
```

`DguParent` deliberately has no `getParent`, so `isUIParentRoot` (= isUIParent && !isUIChild) is true
for screens/panels; `DguContainer` adds the UIChild methods to become a container. Do not merge them.

## Source map

| Path | Purpose |
|------|---------|
| `src/core/DguElement.ts` | base element: render plumbing, content capture, lifecycle, attr reflection |
| `src/core/registry.ts` | `register` / `getSingletonUI` / `captureChildren` |
| `src/core/UIMaster.ts` | singleton orchestration: layers, frameUpdate, panel stack, breadcrumb, resize |
| `src/core/activeComponent.ts` | bridge decoupling DguControl/Panel from UIMaster (avoids import cycle) |
| `src/core/debug.ts` | `setDebug` / `isDebug` / `debugLog` — the only console path |
| `src/core/baseStyles.ts` | functional layer/pointer-events CSS (adopted stylesheet) |
| `src/controls/*` | DguControl + the eight controls |
| `src/containers/*` | DguParent/DguContainer/DguScreen/DguPanel + list/hori/grid/scroll/tab |
| `src/panels/AlertPanel.ts` | `AlertPanel.alert/confirm/use` + `DguAlertPanel` |
| `src/hud/hints.ts` | shared hint vocabulary: `HintAction`, `playerAction`, the `setHintTranslator` i18n hook |
| `src/hud/DguControlHintBar.ts` | control hints: which button does what — collects from the cursor's tree, clickable key tokens (→ `UIMaster.sendUITap`) |
| `src/hud/hintSource.ts` | the `getHints()` protocol + the collector: nearest wins, `show:false` shadows, `null` silences |
| `src/hud/hintDevice.ts` | who is driving and which of *their* keys to name (`preserveNavKeys`, virtual-pad suppression) |
| `src/hud/touchOnly.ts` | touch-only mode, on by default: a player tapping the glass is shown no key glyph (`html[data-dgu-touch] .dgu-keyglyph` is hidden) and no hint bar; a key, mouse or pad press ends it |
| `src/hud/DguHelpHintBar.ts` | help hints: what the *selected* control does — pure text, follows `activeComponent` |
| `src/interface/UIInterface.ts` | UI/UIParent/UIChild/UISelectable interfaces + type guards |
| `src/util/*` | misc / input / parent / size / debugOverlay |
| `src/util/reachability.ts` | `auditReachability` — finds controls a pad cannot reach by pressing real navigation through `UIMaster.frameUpdate` (see `docs/guide.md`) |
| `templates/components/*.ts` | 14 copy-to-own components (Tailwind-styled; templates may use tailwind — they become app files) |
| `bin/add.mjs` | the `domgameui add` / `list` CLI |
| `demo/` | canonical manual-test app (subclass API) |
| `docs/hints.md` | **read before writing hint text** — control hints vs help hints, i18n rules, checklist (EN + 繁中) |

## Rules (must hold)

1. **No `console.*` outside `core/debug.ts`.** Everything logs through `debugLog` (dev-gated).
2. **No IntersectionObserver/MutationObserver** in `src/` unless disconnected symmetrically. v3 has no
   visibility observer on purpose.
3. **No Tailwind / CSS framework in `src/`.** Only functional CSS (baseStyles). Visual styling lives in
   the app / `templates/` (templates may use Tailwind — they get copied into the app).
4. **Never `vw` / `vh` / `vmin` / `vmax` inside the UI** (`src/`, `templates/`, `demo/`, and every app
   screen). The UI area is not the browser viewport: `UIMaster.onResize` letterboxes it
   (`minRatio`/`maxRatio`), may render it *larger* than the window and scale it down, and in `fixSize`
   mode gives it a fixed design resolution centred in the container. `90vh` therefore routinely
   resolves taller than the whole UI box — the element overflows the area with no way to scroll to it.
   Use the DGU units UIMaster writes on the root instead:

   | instead of | use | = |
   |---|---|---|
   | `100vw` / `100vh` | `var(--rootWidth)` / `var(--rootHeight)` | full UI size |
   | `92vw` | `calc(92 * var(--rootW))` — or `size.w(92)` | 1% of UI width |
   | `92vh` | `calc(92 * var(--rootH))` — or `size.h(92)` | 1% of UI height |
   | `50vmin` / `50vmax` | `calc(50 * var(--rootS))` / `calc(50 * var(--rootL))` — or `size.s/l` | 1% of short / long side |

   `size` (`src/util/size.ts`) is exported from the package for building the string in TS;
   in Tailwind write the `calc()` as an arbitrary value (`max-h-[calc(92*var(--rootH))]`).
   `%`, `rem` and `em` stay fine — they resolve inside the scaled root. Viewport units are only
   correct *outside* the root: the shell's `#app` container, and `position:fixed` dev overlays.

5. **Every dynamic list of controls uses `repeat()` with a stable key.** A list whose rows are
   generated from data that re-fetches (a room list, a device list, a roster) must be rendered with
   the `repeat` directive re-exported from the package, keyed by something that comes *from the
   data* — an id, never the array index:

   ```ts
   repeat(rooms, (r) => r.id, (r) => html`<app-row data-key=${r.id} .room=${r}></app-row>`)
   ```

   Without it lit-html reuses elements positionally, so any change to the array hands `DguParent`
   a different `uiChildren` and its cursor is dropped — the visible symptom is a list that snaps
   back to the top every time it refreshes, out from under whoever was on row 12. With it,
   unchanged rows keep their exact elements and the cursor stays where it was. The same stable
   `data-key` is what a UIPath will address once multi-cursor lands, so index-keyed rows are a
   problem twice over.

6. **A control that reads left/right belongs in a top-to-bottom list only.** `DguSelector` and
   `DguRangeSlider` cycle/adjust their value on left/right — put one in an `app-hori` (or any
   row) next to another control and the row's own left/right cursor movement is eaten by the
   selector changing its own value instead, so the cursor can never reach the sibling. Use
   `DguDropdown` for a value picker that must sit *beside* other controls (a filter row, a
   toolbar): closed, it makes no claim on left/right at all — confirm opens it, and only then do
   up/down (choose) and confirm/cancel (commit/discard) belong to it.

7. **A control never edits a value it was *given*.** lit-html skips an attribute whose value equals
   the one it last committed, so a control that quietly moves on from its binding can never be told
   to move back — the binding "changes" to something lit already believes it wrote, nothing is
   written, and the control keeps its own version for the rest of its life. Two consequences, both
   of which shipped as bugs:

   - `DguKeyListenButton` **applies** the key it resolved (`onRebound`) and **announces** it
     (`callback`), but goes on drawing whatever `key-name` says. So **the owner must re-render on
     `callback`**, and a remap panel that forgets it is broken twice: the rows never show the new
     key, *and* "Reset to default" then appears dead, because the mapping really is restored and
     lit declines to rewrite an attribute it thinks is already right.
   - Anything a control derives from an attribute has to be re-derived when that attribute changes,
     not parsed once on connect. `DguSelector` / `DguDropdown` therefore observe **`options`** as
     well as `value`: what may be chosen is usually discovered (the monitors attached, the profiles
     saved so far), and a row whose list is stale does not offer the thing the player came for. A
     value that survives the new list is kept; one that does not falls back to the first option and
     *does* fire `callback`, because the app asked for something that no longer exists.

8. **`ui_scroll` = scroll the view.** `DguScrollContainer` implements `UIScrollable`, and `UIMaster`
   drives it every frame from `ips.ui.ui_scroll` (per seat, from each participant's own controller,
   once more than one participant exists). controlwrap fills that field from a pad's **right
   stick**, but it is named for the intent, so a wheel or a touch drag can feed the same path
   later. It moves the **view**, never the cursor, so no control ever sees it and nothing can
   consume it.

   Exactly one container moves: the innermost `UIScrollable` ancestor of that cursor **whose
   content does not fit**. That keeps two lists side by side independent, and leaves the screen
   under an open modal alone. Note what it is *not*: the container does not give the input up when
   it reaches its end — the view stops at the bottom and stays there, because a list that jumps
   somewhere else the instant it runs out is neither what a scrollbar does nor what "only the
   container the cursor is in" says. The "content does not fit" test is there for one case only: a
   `dgu-grid` is a scroll container by inheritance and normally sits inside a real `dgu-scroll`
   with its own overflow off, and it must not swallow the input from the container that does
   scroll.

   With no cursor at all (a screen of plain content) it falls back to the active screen's cursor
   chain, so a credits roll is still readable on a pad. Speed is `UIMaster.analogScrollSpeed`
   px/frame at full deflection.

   **Cursor-follow follows the selected element, however deep.** A `dgu-list` (or a row, a grid)
   inside a `dgu-scroll` is fine: every `DguParent.setCursor` calls `revealCursorAround`, which
   asks each enclosing `UICursorRevealer` to bring the cursor's *leaf* into view. Both halves are
   needed: a move inside a nested list does not call `setCursor` on the scroll around it, and the
   scroll's own cursor child is the whole list, whose box says nothing about the selected row.

   **The reader outranks cursor-follow** (`DguScrollContainer.readerScrolled`). The two are rival
   answers to "where should the view be", and cursor-follow speaks constantly: `setCursor` is
   called on *every* re-render (`DguParent.updated` → `autoFindCursor` → `setCursor(cursorChild)`).
   The view belongs to the reader from the moment they scroll it themselves — right stick, wheel,
   touch, scrollbar, or moving the mouse over the list — until the next **press** (pad, key, or
   hint click; `core/presses.ts`). A pointer selecting a row does not scroll either, or a touch
   that starts on a half-visible row would jerk the list under the finger. A container that
   scrolls by some other means claims the same priority by setting that protected field.

   Every press first reveals the cursor, even one that moves nothing (`UIMaster.bubbleInput`).
   Because following the cursor slides rows under a resting mouse, and browsers fire `mouseover`
   for that, a hover selects only when the mouse itself moved (`core/pointer.ts`).

   An app that scrolls something of its own can join in by implementing `canAnalogScroll()` /
   `analogScroll(dx, dy)` — `isUIScrollable` is duck-typed, like `isPartitioned`.

## Writing a component

```ts
import { DguButton, register, html } from 'domgameui';
class Btn extends DguButton {
	static readonly tag = 'app-btn';          // hyphenated, unique
	render() { return html`<button>${this.content}</button>`; }
	onPress() { /* … */ return true; }
}
register(Btn);
```

- Reactive attributes: list them in `static observedAttributes` + `static attributeTypes`
  (`{ name: 'boolean'|'string'|'number' }`); the generic `attributeChangedCallback` reflects them.
- `this.content` = the element's original children (a DocumentFragment), placed via `${this.content}`.

## Bugs fixed in v3

B8 (debug overlay dev-gated), B9/B10 (debug branch + hot-path logs removed), B11 (no leaking observer),
B12 (AlertPanel `Response` is element-scoped), B14 (real `.d.ts` shipped), B15 (`destory`→`destroy`).

## Verify

```sh
pnpm test        # vitest (unit)
pnpm typecheck   # tsc over src + demo + templates (tsconfig.demo.json)
pnpm build       # dist/*.mjs + dist/types/*.d.ts
pnpm dev         # demo at https://localhost:5176 — manual gamepad/keyboard walkthrough
```
