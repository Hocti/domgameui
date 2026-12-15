# Hints — authoring guide / 提示文字撰寫指南

domgameui has **two different things called a hint**. They look similar on screen and are easy to
confuse, so this document is the single source of truth for both: what each one is, and exactly
how you write the text that goes into it.

English first, 繁體中文在後半 ([跳到中文](#繁體中文)). Both halves say the same thing and are
self-contained — read either one.

---

## 1. The two kinds at a glance

|               | **control hints**                                   | **help hints**                                      |
| ------------- | --------------------------------------------------- | --------------------------------------------------- |
| Base class    | `DguControlHintBar`                                 | `DguHelpHintBar`                                    |
| Template      | `npx domgameui add control-hints`                   | `npx domgameui add help-hints`                      |
| Answers       | “**which input** does what on this screen?”         | “**what does the thing I have selected** do?”       |
| Example       | `Enter — Confirm`, `Esc — Back`                     | “One quick match against the computer.”             |
| Text lives in | a `getHints()` on the control / container / screen  | the control itself (`help=` attribute)              |
| Changes when  | the **cursor** moves, or a container's state does   | the **cursor** moves                                |
| Interactive?  | **yes** — every key token is also a mouse button    | **no** — pure text, never clickable, never selected |
| Content       | key caps / pad glyphs + a short label               | one or two plain sentences (a glyph may be inlined) |

**Deciding which to write:** if the sentence starts with a button (“press A to…”), it is a control
hint. If it describes an option or a menu entry (“volume of the background music”), it is a help
hint. Never put a clickable key token into a help hint, and never put a per-control explanation
into the control hints. A control hint says which *button*; a help hint says what the *thing*
does.

---

## 2. Control hints (the clickable legend)

### 2.1 Where a hint comes from

**You do not push a list.** Anything in the tree can implement `getHints()`, and the bar walks
outward from whatever the cursor is on — the selected control, then each container above it, then
the screen — adding up what it finds. The legend is therefore assembled from the same tree the
input travels through, and cannot drift from it.

```ts
type HintEntry = {
	action: HintActionName | HintActionName[]; // 'confirm' | 'cancel' | 'escape' | 'info'
	//                                            | 'prevTab' | 'nextTab' | 'up' | 'down'
	//                                            | 'left' | 'right' | 'ui_scroll'
	label: string; // the prose — translated at render time
	show?: boolean; // default true; false = handled here, deliberately not advertised
	run?: () => void; // what clicking it does; default = send the action
	player?: boolean | number; // deliver the click as one seat's input (a lobby)
	glyph?: string; // escape hatch: draw this concrete key name instead
};

interface HintSource {
	getHints(): HintEntry[] | null;
}
```

Note there are **no key names in there.** You name the *action*; which key that is depends on who
is holding what, and the bar works it out — see §2.4.

### 2.2 The two merge rules

**Nearest wins.** The first level to claim an action keeps it. A checkbox saying
`{ action: 'confirm', label: 'Toggle' }` shadows the screen's generic `Confirm`, because the
checkbox is what the press will actually reach.

**A silenced entry still shadows.** `show: false` means "I handle this, do not advertise it": it
claims the slot and prints nothing.

```ts
// A slider: left/right adjusts, and confirm does nothing at all on it. Without the second
// entry the screen's "Confirm" would show through and promise a press that has no effect.
getHints(): HintEntry[] {
	return [
		{ action: ['left', 'right'], label: t2('Adjust') },
		{ action: 'confirm', label: t2('Adjust'), show: false },
	];
}

// A main menu: cancel works, but this is the top of the tree and it is not worth pointing at.
getHints() {
	return [{ action: 'cancel' as const, label: t2('Back'), show: false }];
}
```

**`null` is not `[]`.** `[]` means "nothing to add" and the walk carries on. `null` means **no
legend at all while I am here** — collection stops dead. That is what a title screen saying
"press any key" wants, and what a remap row waiting for a keypress wants, since it swallows every
input there is.

### 2.3 Several keys in one entry

An array is one sentence covering several keys. When it forms an axis it collapses into a single
glyph on a pad — `['left','right']` becomes one `dpad_lr`, because "left/right adjusts this" is
one thing to say, not two arrows. A keyboard has no such glyph, so there it stays two key caps,
each separately clickable.

The recognised axes are `left+right`, `up+down`, and all four.

### 2.4 Which key gets named

Exactly one device's, never two. `Enter / A — Confirm` tells half its readers about hardware they
are not holding; the bar asks controlwrap who is driving and names only their key.

- **Who is driving** — `hintPlayerIndex()`: the last controller that pressed anything the UI
  heard, otherwise the claimed `mainControllerIndex`, otherwise keyboard 1. The claim never wins
  over a press: a browser window is often claimed by the click that focused it (keyboard 1) and
  then played on a pad. A mouse-only player lands on keyboard 1, which is the truth: clicking a
  hint sends the same input a key would. Code that needs "the device in hand" calls
  `hintPlayerIndex()`; reading `mainControllerIndex` for it is the bug this replaced.
- **Which of a keyboard's two layers** — `preserveNavKeys`. With it **on**, the arrows and Enter
  are the navigation keys for everyone whatever they mapped, so those are named. With it **off**
  they belong to a seat like any other key, and the seat's own are named (`W A S D`, `F`, `G`).
  The other layer fills gaps it alone covers (only the fixed table binds `nextTab`) — but only
  while it is live, which is controlwrap's own rule (`preserveNavKeys || singleUserUI`).
- **Can this device do it at all?** — if not, the entry is **dropped**. A keyboard produces no
  `ui_scroll`, so "Scroll" simply does not appear there. A legend naming a key that does nothing
  is worse than no legend.

Nothing has to be re-pushed when the player picks up a pad: the bar follows controlwrap's
`changeLastInputIndex` itself.

### 2.5 Hiding the legend entirely

```ts
setHintsSuppressed(true); // an on-screen touch pad is up
```

The controls are already drawn on the glass; naming keys that are not in the room is noise. This
also happens by itself when the main player *is* the virtual pad.

### 2.6 What clicking does (`HintAction`)

| Form | Meaning |
| ---- | ------- |
| the entry's `action` (default) | the UI button name, sent through `UIMaster.sendUITap()` — the selection, then its parents, then the screen: exactly the path a real key press takes. |
| `player: true` / `player: 2` | delivered as **one player's** input, for screens that read `ips.player[i]` themselves. In a lobby the bar does this by itself: one box per seat, each click arriving as that seat's. |
| `run: () => { … }` | any function — open a panel, toggle fullscreen, … |

A token standing for a whole axis is **not** clickable: one click cannot mean two directions, and
dragging the control is the mouse gesture for it anyway.

Actions are ignored while the active screen plays its enter/exit animation, exactly as real
presses are. Clickable tokens are marked `.dgu-hint-key .dgu-interactive`; the latter re-enables
the mouse inside the `pointer-events: none` foreground layer, and both are yours to style.

### 2.7 What the widgets already say

These come free with domgameui — you only write a `getHints()` when a screen or a container has
something of its own to add.

| Class | Says |
| ----- | ---- |
| `DguButton` | `confirm — Confirm` (silent while locked) |
| `DguCheckBox` | `confirm — Toggle` |
| `DguSelector`, `DguRadioGroup` | `left/right — Change`, confirm silenced |
| `DguRangeSlider` | `left/right — Adjust`, confirm silenced |
| `DguHoldButton` | `confirm — Hold` |
| `DguKeyListenButton` | `confirm — Rebind`; `null` while listening |
| `DguScrollContainer` | `ui_scroll — Scroll`, **only while the content overflows** |
| `DguTabContainer` | `prevTab/nextTab — Switch tab` (or left/right in `arrow` mode) |

A container whose answer changes without a cursor move or a screen change must say so:

```ts
import { notifyHintsChanged } from 'domgameui';
notifyHintsChanged(); // e.g. this list just became long enough to scroll
```

### 2.8 The per-app default list

The entries every screen wants, offered last so anything nearer the cursor shadows them:

```ts
const DEFAULTS: HintEntry[] = [
	{ action: 'confirm', label: t2('Confirm') },
	{ action: 'cancel', label: t2('Back') },
];

export class ControlHintBar extends DguControlHintBar {
	static readonly tag = 'app-controlhints';
	protected defaults = DEFAULTS;
}
```

Keep it short. A hint is **optional** — moving the cursor is deliberately absent, because a pad
player knows what the stick is for, and a legend listing everything is one nobody reads.

`controlHints.show([...])` still exists as a manual override, for the few gestures no element owns
("hold Start to leave the room"). Reach for `getHints()` first: a list set that way goes stale the
moment the screen changes and nothing will tell you.

### 2.9 Rules

- **`label` is the only translated part.** Mark it with `t2(...)`; the bar runs it through the
  translator when it renders, so a language switch is one re-render.
- **Never translate a key cap.** They are what is physically printed on the device.
- **Never write a button as text.** No `t('LB/RB or Tab — move between seats')`. Either it is a
  hint entry, or it is `%token%` text (§6) — either way it is drawn as a glyph and it re-dresses
  itself with the controller.
- **Declare a hint next to the code that handles the press**, not at the navigation site.

---

## 3. Help hints (what the selection does)

### 3.1 Writing the text — on the control

Any `DguControl` (button, checkbox, selector, slider, radio group, remap button…) accepts two
attributes:

```ts
// in a screen's render() — the same lit template that draws the control
return html`<app-list>
	<app-btn help=${t2('One quick match against the computer — no lobby, last rules used.')}>
		${t('Single Play (vs CPU)')}
	</app-btn>
	<app-btn
		lock
		help=${t2('Gather 2–4 players in the lobby.')}
		lockhelp=${t2('Connect a second controller to play with a friend.')}
	>
		${t('Start Game')}
	</app-btn>
</app-list>`;
```

| Attribute / property | When it shows                 | Write                                   |
| -------------------- | ----------------------------- | --------------------------------------- |
| `help`               | while the control is selected | what the control **does**               |
| `lockhelp`           | while the control is `lock`ed | **why** it is locked / how to unlock it |

Both are **plain text**, stored **untranslated** (`t2`), and resolved by the bar at render time —
same rule as a control-hint label. No HTML, no markup, no click targets. One or two short
sentences; the bar is one line, not a manual.

A button may be named inline with a `%token%` — `t2('Hold %a% to preview.')` — as long as the bar
renders its text through `renderKeyText` (the multiplayer template's does). See §5.

In code instead of markup: `el.help = '…'`. Reading is `getHelp()`: it returns `lockhelp` while the
control is locked _and_ a `lockhelp` was given, otherwise `help`. Override it in a subclass when
the text has to be computed at runtime.

### 3.2 The bar itself

`DguHelpHintBar` listens to the UIMaster's `activeComponent` event, so it re-reads the text on
every cursor move (and mouse hover — hovering moves the selection), and re-renders when the device
in hand changes. You only subclass it for looks:

```ts
export class HelpHintBar extends DguHelpHintBar {
	static readonly tag = 'app-helphints';
	fallback = ''; // shown when nothing is selected / the selection says nothing
	hideWhenEmpty = true; // hide the element entirely rather than show an empty line

	render() {
		// `this.text` is already translated; `this.glyphCtx()` is the device the control hints name
		return html`<p class="…">${renderKeyText(this.text, this.glyphCtx())}</p>`;
	}
}
```

If you change `help` on the control that is **currently selected**, the bar has no way to notice —
call `refresh()` on it.

---

## 4. Wiring, once per app

**Translator.** Both bars share one hook. Call it once, before the first render:

```ts
import { setHintTranslator } from 'domgameui';
import { t } from './i18n';

setHintTranslator(t);
```

Everything stored as `t2('…')` is then resolved at render time, and an app-wide “re-render
everything” pass is all a language switch needs.

**Mounting.** The foreground layer holds exactly one UI, so a game that wants both bars puts them
in one element (multiplay-template: `games/multiplay-template/src/components/Hud.ts`):

```ts
export class Hud extends DguElement {
	static readonly tag = 'app-hud';
	render() {
		return html`<app-helphints></app-helphints> <app-controlhints></app-controlhints>`;
	}
}

uim.showFG(createHud()); // in boot()
```

Neither bar is part of the cursor tree; neither can ever take the selection.

### Where things live in games/multiplay-template

| File                                          | What                                                     |
| --------------------------------------------- | -------------------------------------------------------- |
| `games/multiplay-template/src/components/ControlHintBar.ts` | control-hint bar — looks only, plus the app defaults |
| `games/multiplay-template/src/components/HelpHintBar.ts`    | help-hint bar (font stack, styling)                      |
| `games/multiplay-template/src/components/Hud.ts`            | both bars in one fg element                              |
| `games/multiplay-template/src/screens/*.ts`                 | `getHints()` per screen, `help=` / `lockhelp=` on controls |
| `libs/domgameui/src/hud/hintSource.ts`                      | the protocol and the collector (the two merge rules)     |
| `libs/domgameui/src/hud/hintDevice.ts`                      | who is driving, and which of their keys to name          |

---

## 5. Checklist

- [ ] The hint is declared in a `getHints()` **next to the code that handles the press** — not at
      the navigation site, and not as a sentence inside a `render()`.
- [ ] Prose (`label`, `help`, `lockhelp`) marked with `t2(...)`, never pre-translated.
- [ ] No button written as a word anywhere: no `t('Press Start to…')`, no "LB/RB". A hint entry or
      a `%token%`, so it is drawn as a glyph and follows the controller.
- [ ] An action the row handles but does not want listed uses `show: false`, so no outer entry
      promises it.
- [ ] A screen that wants no legend at all returns `null`, not `[]`.
- [ ] A container whose answer changes on its own calls `notifyHintsChanged()`.
- [ ] Help text is one or two sentences of plain text — no markup, nothing clickable.
- [ ] `lockhelp` explains _why_ a locked control is locked.
- [ ] `setHintTranslator(t)` called once at startup.
- [ ] `controlHints.hide()` during gameplay.

---

<a id="繁體中文"></a>

# 繁體中文

domgameui 有**兩種東西都叫做 hint（提示）**。它們在畫面上看起來相似、很容易混淆，所以本文是兩者
唯一的權威說明：各自是什麼，以及文字到底要怎樣寫。

## 1. 兩種 hint 對照

|            | **控制提示 control hints**                | **說明提示 help hints**                 |
| ---------- | ----------------------------------------- | --------------------------------------- |
| 基底類別   | `DguControlHintBar`                       | `DguHelpHintBar`                        |
| 樣板       | `npx domgameui add control-hints`         | `npx domgameui add help-hints`          |
| 回答的問題 | 「這個畫面**按哪個鍵**會怎樣？」          | 「我**現在選中的東西**是做什麼的？」    |
| 例子       | `Enter — 確認`、`Esc — 返回`              | 「與電腦快速對戰一場。」                |
| 文字放在   | 畫面推送的提示清單（`set()` / `reset()`） | 控制項本身（`help=` 屬性）              |
| 何時改變   | **換畫面**時                              | **游標移動**時                          |
| 可否互動   | **可以** — 每個按鍵標記同時是滑鼠按鈕     | **不可以** — 純文字，不能點、不會被選中 |
| 內容       | 鍵帽／手掣圖示 + 簡短標籤                 | 一兩句純文字（可內嵌字型圖示）          |

**怎樣分辨要寫哪一種：** 句子由按鍵開頭（「按 A 可以…」）就是控制提示；描述一個選項或選單項目
（「背景音樂的音量」）就是說明提示。說明提示裡**不要**放可點擊的按鍵標記；控制提示裡也**不要**
寫個別控制項的解釋 —— 控制提示屬於整個畫面。

## 2. 控制提示（可點擊的按鍵說明列）

### 2.1 一筆提示從哪裡來

**不需要 push 清單。**樹上任何東西都可以實作 `getHints()`，提示列會由目前游標所在之處往外走
——選中的控制項、它上面的每一層容器、最後是畫面——把找到的加起來。所以說明列跟輸入實際經過的
是同一棵樹，不可能走樣。

```ts
type HintEntry = {
	action: HintActionName | HintActionName[]; // 'confirm' | 'cancel' | 'escape' | 'info'
	//                                            | 'prevTab' | 'nextTab' | 'up' | 'down'
	//                                            | 'left' | 'right' | 'ui_scroll'
	label: string; // 文字——render 時才翻譯
	show?: boolean; // 預設 true；false = 這裡有處理，但刻意不列出
	run?: () => void; // 點下去做什麼；預設就是送出該 action
	player?: boolean | number; // 以某個座位的身分送出（大廳用）
	glyph?: string; // 例外出口：直接畫指定的按鍵名稱
};

interface HintSource {
	getHints(): HintEntry[] | null;
}
```

注意裡面**沒有任何按鍵名稱**。你寫的是 *action*；那對應到哪個鍵，取決於現在是誰拿著什麼，由提
示列自己算出來——見 §2.4。

### 2.2 兩條合併規則

**近的贏。**第一個宣告某個 action 的層級就是它的主人。checkbox 寫
`{ action: 'confirm', label: 'Toggle' }` 會蓋掉畫面層那句通用的 `Confirm`，因為按下去真正到達的
是 checkbox。

**被靜音的那筆一樣會蓋。**`show: false` 的意思是「這個我有處理，但不要宣傳」：它佔住名額而不印
出任何東西。

```ts
// 音量列：左右可調，而 confirm 在它上面根本沒有反應。少了第二筆，畫面層的「Confirm」就會露
// 出來，等於騙人說按下去有事。
getHints(): HintEntry[] {
	return [
		{ action: ['left', 'right'], label: t2('Adjust') },
		{ action: 'confirm', label: t2('Adjust'), show: false },
	];
}

// 主選單：cancel 是有作用的，但這裡是最上層，不值得特別讓人留意。
getHints() {
	return [{ action: 'cancel' as const, label: t2('Back'), show: false }];
}
```

**`null` 不等於 `[]`。**`[]` 是「我沒有要補充」，會繼續往外走。`null` 是**只要我在，就完全不要
說明列**，收集立刻停止。標題畫面寫「press any key」就是這個意思；正在等你按鍵的改鍵列也是——它
會吞掉所有輸入。

### 2.3 一筆涵蓋多個鍵

陣列代表「一句話涵蓋幾個鍵」。當它構成一個軸向時，在手把上會合併成**一個** glyph ——
`['left','right']` 變成一個 `dpad_lr`，因為「左右可以調整」是一件事，不是兩個箭頭。鍵盤沒有這種
合併字，所以在鍵盤上仍然是兩個鍵帽，各自可點。

可辨識的軸向：`left+right`、`up+down`、四方向。

### 2.4 會顯示哪一個鍵

永遠只有一個裝置的，不會兩個並排。`Enter / A — Confirm` 對一半的讀者來說是在講他手上沒有的硬
體；提示列會問 controlwrap 現在是誰在操作，只顯示那個人的鍵。

- **誰在操作** —— `hintPlayerIndex()`：最後按過、而且 UI 收到的那個控制器；沒有就用已認領的
  `mainControllerIndex`；再沒有就是 keyboard 1。認領永遠不會蓋過按鍵：瀏覽器視窗常被「聚焦用的
  那一下點擊」認領成 keyboard 1，之後才拿手把玩。只用滑鼠的人會落到 keyboard 1，而這是實話：點
  提示送出的輸入跟按鍵一樣。需要「手上那個裝置」的程式碼一律呼叫 `hintPlayerIndex()`，不要讀
  `mainControllerIndex`。
- **鍵盤的兩層綁定選哪一層** —— 看 `preserveNavKeys`。**開**的時候，方向鍵與 Enter 對所有人都是
  選單鍵，不論各自設定了什麼，所以顯示那一套。**關**的時候它們跟其他鍵一樣屬於某個座位，就顯示
  該座位自己的（`W A S D`、`F`、`G`）。另一層只補上自己獨有的項目（只有固定表綁了 `nextTab`），
  而且僅在它真的生效時才補——這是 controlwrap 自己的規則（`preserveNavKeys || singleUserUI`）。
- **這個裝置到底做不做得到？** —— 做不到就**整筆丟掉**。鍵盤產生不了 `ui_scroll`，所以「Scroll」
  在鍵盤上根本不會出現。列出一個按了沒反應的鍵，比不列還糟。

玩家改拿手把時不需要有人去 re-push：提示列自己在聽 controlwrap 的 `changeLastInputIndex`。

### 2.5 整條收起來

```ts
setHintsSuppressed(true); // 螢幕上的虛擬手把出來了
```

控制項已經畫在玻璃上了，再去講房間裡不存在的鍵只是雜訊。當主要玩家本來就是虛擬手把時，這件事
會自己發生。

### 2.6 點下去會怎樣（`HintAction`）

| 形式 | 意思 |
| ---- | ---- |
| 該筆的 `action`（預設） | UI 按鍵名稱，經 `UIMaster.sendUITap()` 送出——選取項、其父層、然後畫面：跟真的按下去完全同一條路。 |
| `player: true` / `player: 2` | 以**某位玩家**的身分送出，給那些自己讀 `ips.player[i]` 的畫面。在大廳裡提示列會自己這樣做：一人一格，點哪一格就是那個座位的輸入。 |
| `run: () => { … }` | 任意函式——開面板、切全螢幕…… |

代表整個軸向的那個 token **不可點**：一次點擊沒辦法同時代表兩個方向，而且用滑鼠本來就是直接拖
那個控制項。

畫面播放進場／退場動畫時，這些動作跟真的按鍵一樣會被忽略。可點的 token 帶有
`.dgu-hint-key .dgu-interactive`；後者讓滑鼠能穿過 `pointer-events: none` 的前景層，兩個 class
都可以自己上樣式。

### 2.7 各個 widget 已經自己說了的

以下是 domgameui 內建的——只有當畫面或容器有自己要補充的東西時，才需要寫 `getHints()`。

| 類別 | 會說 |
| ---- | ---- |
| `DguButton` | `confirm — Confirm`（鎖住時靜音） |
| `DguCheckBox` | `confirm — Toggle` |
| `DguSelector`、`DguRadioGroup` | `left/right — Change`，confirm 靜音 |
| `DguRangeSlider` | `left/right — Adjust`，confirm 靜音 |
| `DguHoldButton` | `confirm — Hold` |
| `DguKeyListenButton` | `confirm — Rebind`；等待按鍵時回 `null` |
| `DguScrollContainer` | `ui_scroll — Scroll`，**只在內容真的超出時** |
| `DguTabContainer` | `prevTab/nextTab — Switch tab`（`arrow` 模式則是左右） |

如果一個容器的答案會在「游標沒動、畫面也沒換」的情況下改變，它要自己說一聲：

```ts
import { notifyHintsChanged } from 'domgameui';
notifyHintsChanged(); // 例如這份清單剛剛長到可以捲動了
```

### 2.8 每個 app 的預設清單

每個畫面都想要的那幾筆，排在最後，所以任何靠近游標的東西都能蓋掉它們：

```ts
const DEFAULTS: HintEntry[] = [
	{ action: 'confirm', label: t2('Confirm') },
	{ action: 'cancel', label: t2('Back') },
];

export class ControlHintBar extends DguControlHintBar {
	static readonly tag = 'app-controlhints';
	protected defaults = DEFAULTS;
}
```

保持短。提示是**可選的**——移動游標刻意不在裡面，因為手把玩家知道搖桿是幹嘛的，而什麼都列的說
明列沒有人會看。

`controlHints.show([...])` 仍然存在，作為手動覆寫，給那些不屬於任何元素的手勢（「按住 Start 離
開房間」）。優先用 `getHints()`：這樣設定的清單會在換畫面的瞬間過期，而且沒有人會通知你。

### 2.9 規則

- **只有 `label` 會被翻譯。**用 `t2(...)` 標記；提示列 render 時才過翻譯，所以換語言只是一次
  re-render。
- **絕不翻譯鍵帽。**那是裝置上實際印著的字。
- **絕不把按鍵寫成文字。**不要有 `t('LB/RB or Tab — move between seats')`。要嘛它是一筆 hint
  entry，要嘛它是 `%token%` 文字（§6）——兩者都會畫成 glyph，並且跟著控制器換臉。
- **提示宣告在處理按鍵的程式碼旁邊**，不是在導覽的地方。

---

## 3. 說明提示（目前選中的控制項在做什麼）

### 3.1 文字寫在控制項上

任何 `DguControl`（按鈕、勾選、選擇器、滑桿、單選組、改鍵按鈕…）都接受兩個屬性：

```ts
// in a screen's render() — the same lit template that draws the control
return html`<app-list>
	<app-btn help=${t2('One quick match against the computer — no lobby, last rules used.')}>
		${t('Single Play (vs CPU)')}
	</app-btn>
	<app-btn
		lock
		help=${t2('Gather 2–4 players in the lobby.')}
		lockhelp=${t2('Connect a second controller to play with a friend.')}
	>
		${t('Start Game')}
	</app-btn>
</app-list>`;
```

| 屬性／property | 何時顯示               | 內容要寫                 |
| -------------- | ---------------------- | ------------------------ |
| `help`         | 該控制項被選中時       | 這個控制項**會做什麼**   |
| `lockhelp`     | 該控制項處於 `lock` 時 | **為什麼**被鎖／怎樣解鎖 |

兩者都是**純文字**，以**未翻譯**（`t2`）形式儲存，由提示列在 render 時翻譯 —— 與控制提示的
label 同一套規則。不要放 HTML、不要放標記、不要放可點的東西。寫一兩句短句就夠，那是一行提示，
不是說明書。

如果你的提示列字型堆疊包含手掣字型（multiplay-template 就是），文字可以內嵌圖示，例如
`t2('Hold Ⓐ to preview.')`。

用程式碼設定則是 `el.help = '…'`。讀取用 `getHelp()`：控制項被鎖住*而且*有寫 `lockhelp` 時回傳
`lockhelp`，其餘情況回傳 `help`；需要在執行時動態計算，就在子類別覆寫它。

### 3.2 提示列本身

`DguHelpHintBar` 會監聽 UIMaster 的 `activeComponent` 事件，所以游標每次移動（滑鼠 hover 也會
移動選取）它都會重新讀文字；換了手上的裝置，它也會重畫。你只需要為了外觀去繼承它：

```ts
export class HelpHintBar extends DguHelpHintBar {
	static readonly tag = 'app-helphints';
	fallback = ''; // 沒有選中任何東西、或選中的沒有說明時顯示
	hideWhenEmpty = true; // 沒東西可講時整個元件收起，而不是顯示空白行

	render() {
		// `this.text` 已經翻譯好；`this.glyphCtx()` 是操作提示列正在顯示的那個裝置
		return html`<p class="…">${renderKeyText(this.text, this.glyphCtx())}</p>`;
	}
}
```

如果你改的是**目前正被選中**那個控制項的 `help`，提示列無法自己察覺 —— 請呼叫它的 `refresh()`。

## 4. 每個 app 只需要接一次

**翻譯函式。** 兩種提示共用同一個 hook，在第一次 render 之前呼叫一次：

```ts
import { setHintTranslator } from 'domgameui';
import { t } from './i18n';

setHintTranslator(t);
```

之後所有以 `t2('…')` 儲存的字都會在 render 時翻譯；切換語言只需要「全部重新 render」一次。

**掛載。** 前景層（fg layer）只放得下一個 UI，所以兩種提示都要用的遊戲會把它們包在同一個元件裡
（multiplay-template：`games/multiplay-template/src/components/Hud.ts`）：

```ts
export class Hud extends DguElement {
	static readonly tag = 'app-hud';
	render() {
		return html`<app-helphints></app-helphints> <app-controlhints></app-controlhints>`;
	}
}

uim.showFG(createHud()); // 在 boot() 裡
```

兩個提示列都不屬於游標樹，永遠不會搶走選取。

### multiplay-template 的檔案位置

| 檔案                                          | 內容                                               |
| --------------------------------------------- | -------------------------------------------------- |
| `games/multiplay-template/src/components/ControlHintBar.ts` | 控制提示列 —— 只有外觀，加上這個 app 的預設清單 |
| `games/multiplay-template/src/components/HelpHintBar.ts`    | 說明提示列（字型堆疊、樣式）                       |
| `games/multiplay-template/src/components/Hud.ts`            | 把兩個提示列包成同一個前景元件                     |
| `games/multiplay-template/src/screens/*.ts`                 | 各畫面的 `getHints()`、控制項上的 `help=` / `lockhelp=` |
| `libs/domgameui/src/hud/hintSource.ts`                      | 協定與收集器（兩條合併規則）                       |
| `libs/domgameui/src/hud/hintDevice.ts`                      | 誰在操作，以及要顯示他的哪一個鍵                   |

## 5. 檢查清單

- [ ] 提示宣告在 `getHints()` 裡，而且**就在處理該按鍵的程式碼旁邊** —— 不是在導覽的地方，也
      不是 `render()` 裡的一句話。
- [ ] 說明文字（`label`、`help`、`lockhelp`）都用 `t2(...)` 標記，不要先翻譯好。
- [ ] 任何地方都不要把按鍵寫成文字：不要 `t('Press Start to…')`，不要「LB/RB」。要嘛是一筆 hint
      entry，要嘛是 `%token%`，這樣才會畫成 glyph 並跟著控制器換臉。
- [ ] 有處理但不想列出的 action 用 `show: false`，免得外層有人替它亂承諾。
- [ ] 完全不要說明列的畫面回 `null`，不是 `[]`。
- [ ] 答案會自己改變的容器要呼叫 `notifyHintsChanged()`。
- [ ] 說明提示是一兩句純文字 —— 沒有標記、沒有可點的東西。
- [ ] `lockhelp` 要講清楚**為什麼**被鎖。
- [ ] 啟動時呼叫過一次 `setHintTranslator(t)`。
- [ ] 遊戲進行中 `controlHints.hide()`。


---

## 6. `%token%` — naming a button inside text

Hint labels, help text and any `<dgu-keytext>` share one vocabulary: write a button between
percent signs and it is drawn as a glyph from the right webfont.

```html
<dgu-keytext>請按 %y% + %left% + %L3%</dgu-keytext>
<dgu-keytext type="ps">跑要按 %right_trigger% + %L_double_right%</dgu-keytext>
<dgu-keytext type="xbox">%dpad_2% %dpad_3% %dpad_6%</dgu-keytext>
<dgu-keytext player="0">按 %confirm% 確定</dgu-keytext>
```

`register(DguKeyText)` once in the app, as with every other component. In a `render()` you can
skip the element and call `renderKeyText(text, ctx)` directly — that is what both hint bars do.

### The vocabulary

| Token | Resolves to | Font |
| --- | --- | --- |
| `%a%` `%b%` `%x%` `%y%` `%lb%` `%rt%` `%start%` … | a pad button. Aliases: `%right_trigger%`, `%r2%`, `%cross%`, `%options%` | the vendor sheet, chosen by `type` / the player's device |
| `%left%` `%up%` `%downright%` | a d-pad direction | the common sheet — the **same art on every controller** |
| `%dpad_6%` `%dpad_2%` | the same, in fighting-game numpad notation (`5` = neutral) | ” |
| `%l_up%` `%r_8%` `%lstick_left%` `%left_analog_up%` | an analog stick pushed that way | ” |
| `%L_double_right%` `%dpad_double_6%` | a **double tap** (dash), drawn with `>>` | ” |
| `%L3%` `%R3%` | a stick pressed in | ” |
| `%Enter%` `%KeyW%` `%Esc%` `%F1%` | a keyboard key, by `KeyboardEvent.code` (plus short spellings) | the key-cap sheet |
| `%confirm%` `%cancel%` `%attack%` … | **whatever that player has bound to it** — only with a `player` / mapping context | follows their device |

An unknown token is printed as written (`%wat%`), so a typo shows up rather than vanishing.

### Which font, and whose buttons

`type` picks the family for pad buttons: `xbox` (default), `xbox360`, `ps`, `switch`, or
`keyboard`. Directions ignore it — that art is deliberately controller-agnostic.

`player` is a controlwrap controller index. With it, *action* tokens resolve through that
player's live mapping and the family follows their device, so `按 %confirm% 確定` reads
"press Ⓐ" on a pad and "press F" on a keyboard, and a rebind is picked up for free. ui-template's hint
bar is built entirely this way; multiplay-template's help bar resolves against the main player.
