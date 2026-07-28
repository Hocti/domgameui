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
| Text lives in | a hint list the screen pushes (`set()` / `reset()`) | the control itself (`help=` attribute)              |
| Changes when  | the **screen** changes                              | the **cursor** moves                                |
| Interactive?  | **yes** — every key token is also a mouse button    | **no** — pure text, never clickable, never selected |
| Content       | key caps / pad glyphs + a short label               | one or two plain sentences (a glyph may be inlined) |

**Deciding which to write:** if the sentence starts with a button (“press A to…”), it is a control
hint. If it describes an option or a menu entry (“volume of the background music”), it is a help
hint. Never put a clickable key token into a help hint, and never put a per-control explanation
into the control hints — the control hints belong to the whole screen.

---

## 2. Control hints (the clickable legend)

### 2.1 Shape of one entry

```ts
type ControlHint<K> = {
	label: string; // the prose — translated at render time
	keys: K | K[]; // your own token type; domgameui only reads `action` off it
	action?: HintAction; // fallback action for tokens that don't carry one
};
```

The **token type is yours** — that is how a game draws key caps with a keyboard webfont and pad
buttons with a controller webfont. In the multiplayer template (`games/multiplay-template/src/components/ControlHintBar.ts`) it is:

```ts
type TextKey = { text: string; action?: HintAction }; // key(...)
type HintKey = string | TextKey; // a bare string = decoration
```

The text is written with **`%token%` placeholders** and rendered through `renderKeyText`, so one
token type covers key caps, pad buttons and directions alike — see §5.

### 2.2 Writing a hint list

```ts
import { t2 } from '../i18n';
import { key, controlHints } from './components/ControlHintBar';

controlHints.show([
	// one action per token — ↑ and ↓ are different buttons, '/' and the stick are decoration
	{ keys: [key('%up%', 'up'), key('%down%', 'down'), '/', key('%l%')], label: t2('Move') },
	{ keys: [key('%Esc%', 'cancel'), '/', key('%b%', 'cancel')], label: t2('Back') },
	// one action for the whole entry — every token in it means the same thing
	{ keys: [key('%Enter%'), key('%a%')], label: t2('Confirm'), action: 'confirm' },
]);

controlHints.show(); // no argument = back to the screen-default list (DEFAULT_HINTS)
controlHints.hide(); // gameplay: get the legend off the field
```

Rules:

- **`label` is the only translated part.** Mark it with `t2(...)` (the marker that returns the
  string unchanged so the extractor sees it); the bar runs it through the translator when it
  renders. A language switch is then a re-render — you never re-push the list.
- **Never translate a key cap.** `Enter`, `Esc`, `F`, `↑` are what is physically printed on the
  device. Only the label is language.
- **Give an action only to a token that names exactly one button.** A separator (`'/'`) and a
  stick glyph (`key('%l%')`) name no single button: leave them action-less and they stay
  decoration — visible, not clickable.
- **An entry-level `action` applies to _every_ token in that entry**, bare strings included. So
  use it only when the whole entry means one thing (`Enter / A — Confirm`); if the entry contains
  a separator or any other decoration, give the tokens their own actions instead — otherwise the
  separator becomes clickable too.
- A **bare string token** (`'/'`) cannot carry its own action; use `key(text, action)` when you
  want it clickable.

### 2.3 What an action does (`HintAction`)

| Form                                             | Meaning                                                                                                                                                                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `'confirm'`, `'cancel'`, `'up'`, `'down'`, …     | a UI button name. Sent through `UIMaster.sendUITap()` — the selection, then its parents, then the screen: exactly the path a real key press takes.                                                     |
| `playerAction('confirm')` / `{ button, player }` | delivered as **one player's** input, for screens that read `ips.player[i]` themselves (a lobby where each pad acts on its own seat). `player: true` = the main controller; or pass a controller index. |
| `() => { … }`                                    | any function — open a panel, toggle fullscreen, …                                                                                                                                                      |

Actions are ignored while the active screen plays its enter/exit animation, exactly as real
presses are. Clickable tokens are marked `.dgu-hint-key .dgu-interactive`; the latter re-enables
the mouse inside the `pointer-events: none` foreground layer, and both are yours to style.

### 2.4 The per-screen default list

Keep the “every menu screen” list in the component itself and let screens override it:

```ts
const DEFAULT_HINTS: Hint[] = [/* Move / Confirm / Back */];

export class ControlHintBar extends DguControlHintBar<HintKey> {
	static readonly tag = 'pong-controlhints';
	protected defaults = DEFAULT_HINTS; // what reset() restores
	protected items = DEFAULT_HINTS; // what is shown before the first set()
}
```

---

## 3. Help hints (what the selection does)

### 3.1 Writing the text — on the control

Any `DguControl` (button, checkbox, selector, slider, radio group, remap button…) accepts two
attributes:

```ts
// in a screen's render() — the same lit template that draws the control
return html`<pong-list>
	<pong-btn help=${t2('One quick match against the computer — no lobby, last rules used.')}>
		${t('Single Play (vs CPU)')}
	</pong-btn>
	<pong-btn
		lock
		help=${t2('Gather 2–4 players in the lobby.')}
		lockhelp=${t2('Connect a second controller to play with a friend.')}
	>
		${t('Start Game')}
	</pong-btn>
</pong-list>`;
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
every cursor move (and mouse hover — hovering moves the selection). You only subclass it for looks:

```ts
export class HelpHintBar extends DguHelpHintBar {
	static readonly tag = 'pong-helphints';
	fallback = ''; // shown when nothing is selected / the selection says nothing
	hideWhenEmpty = true; // hide the element entirely rather than show an empty line

	render() {
		return html`<p class="…">${this.text}</p>`; // `this.text` is already translated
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
	static readonly tag = 'pong-hud';
	render() {
		return html`<pong-helphints></pong-helphints> <pong-controlhints></pong-controlhints>`;
	}
}

uim.showFG(createHud()); // in boot()
```

Neither bar is part of the cursor tree; neither can ever take the selection.

### Where things live in games/multiplay-template

| File                                          | What                                                     |
| --------------------------------------------- | -------------------------------------------------------- |
| `games/multiplay-template/src/components/ControlHintBar.ts` | control-hint bar + `key()` + `controlHints` |
| `games/multiplay-template/src/components/HelpHintBar.ts`    | help-hint bar (font stack, styling)                      |
| `games/multiplay-template/src/components/Hud.ts`            | both bars in one fg element                              |
| `games/multiplay-template/src/app.ts`                       | per-screen `controlHints.show(...)` calls                |
| `games/multiplay-template/src/screens/*.ts`                 | `help=` / `lockhelp=` on the controls                    |

---

## 5. Checklist

- [ ] Prose (`label`, `help`, `lockhelp`) marked with `t2(...)`, never pre-translated.
- [ ] Key caps (`Enter`, `↑`, `F`) left untranslated.
- [ ] Actions only on tokens that name exactly one button; separators and stick glyphs left inert.
- [ ] Screens that read `ips.player[i]` (lobbies) use `playerAction(...)`, not a bare button name.
- [ ] Help text is one or two sentences of plain text — no markup, nothing clickable.
- [ ] `lockhelp` explains _why_ a locked control is locked.
- [ ] `setHintTranslator(t)` called once at startup.
- [ ] `controlHints.hide()` during gameplay; `controlHints.show()` back in menus.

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

### 2.1 一筆資料的結構

```ts
type ControlHint<K> = {
	label: string; // 文字說明 —— 在 render 時才翻譯
	keys: K | K[]; // 你自己的 token 型別；domgameui 只會讀其中的 `action`
	action?: HintAction; // 沒有自帶 action 的 token 用這個做後備
};
```

**token 型別由你決定**，遊戲才可以用鍵盤字型畫鍵帽、用手掣字型畫按鈕。multiplay-template
（`games/multiplay-template/src/components/ControlHintBar.ts`）的定義是：

```ts
type TextKey = { text: string; action?: HintAction }; // key(...)
type HintKey = string | TextKey; // 純字串 = 純裝飾
```

文字用 **`%token%`** 寫，經 `renderKeyText` 轉成圖案，所以一種 token 就同時涵蓋鍵帽、手掣按鍵同方向 —— 見 §5。

### 2.2 怎樣寫一份提示清單

```ts
import { t2 } from '../i18n';
import { key, controlHints } from './components/ControlHintBar';

controlHints.show([
	// 每個 token 各自一個 action —— ↑ 和 ↓ 是不同的按鍵，'/' 和搖桿只是裝飾
	{ keys: [key('%up%', 'up'), key('%down%', 'down'), '/', key('%l%')], label: t2('Move') },
	{ keys: [key('%Esc%', 'cancel'), '/', key('%b%', 'cancel')], label: t2('Back') },
	// 整筆共用一個 action —— 這一筆裡每個 token 意思都相同
	{ keys: [key('%Enter%'), key('%a%')], label: t2('Confirm'), action: 'confirm' },
]);

controlHints.show(); // 不帶參數 = 回到預設清單（DEFAULT_HINTS）
controlHints.hide(); // 遊戲進行中：把說明列收起
```

規則：

- **只有 `label` 會被翻譯。** 用 `t2(...)` 標記（原樣回傳、只為讓抽字工具看到），提示列在 render
  時才查表。所以切語言只需要重新 render，永遠不用重新推送清單。
- **鍵帽文字絕不翻譯。** `Enter`、`Esc`、`F`、`↑` 是裝置上實際印著的字，不屬於語言。
- **只有「剛好對應一個按鍵」的 token 才給 action。** 分隔符（`'/'`）和搖桿圖示（`key('%l%')`）
  不對應單一按鍵：不要給 action，它們就會維持純裝飾 —— 看得見、按不到。
- **整筆的 `action` 會套用到該筆的_每一個_ token**，包括純字串。所以只在「整筆意思一致」時才用
  （例如 `Enter / A — 確認`）；如果那一筆裡有分隔符或其他裝飾，就改為逐個 token 給 action，
  否則連分隔符都會變成可點。
- **純字串 token**（`'/'`）不能自帶 action；想它可點就用 `key(text, action)`。

### 2.3 action 會做什麼（`HintAction`）

| 寫法                                             | 意思                                                                                                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'confirm'`、`'cancel'`、`'up'`、`'down'`…       | UI 按鍵名稱。經 `UIMaster.sendUITap()` 送出 —— 先給目前選中的控制項、再往上層、最後給畫面：與真實按鍵完全相同的路徑。                                    |
| `playerAction('confirm')` / `{ button, player }` | 當作**某一位玩家**的輸入送出，給那些自己讀 `ips.player[i]` 的畫面（例如每支手掣各佔一個座位的大廳）。`player: true` = 主控制器，也可以直接傳控制器編號。 |
| `() => { … }`                                    | 任何函式 —— 開面板、切換全螢幕…                                                                                                                          |

畫面正在播放進場／退場動畫時，這些 action 會被忽略，與真實按鍵一致。可點擊的 token 會帶上
`.dgu-hint-key .dgu-interactive`；後者用來在 `pointer-events: none` 的前景層重新開啟滑鼠，兩個
class 的外觀都由你自己定。

### 2.4 每個畫面的預設清單

把「所有選單畫面都通用」的那份清單放在元件內，個別畫面再覆寫：

```ts
const DEFAULT_HINTS: Hint[] = [/* Move / Confirm / Back */];

export class ControlHintBar extends DguControlHintBar<HintKey> {
	static readonly tag = 'pong-controlhints';
	protected defaults = DEFAULT_HINTS; // reset() 會回到這份
	protected items = DEFAULT_HINTS; // 第一次 set() 之前顯示這份
}
```

## 3. 說明提示（目前選中的控制項在做什麼）

### 3.1 文字寫在控制項上

任何 `DguControl`（按鈕、勾選、選擇器、滑桿、單選組、改鍵按鈕…）都接受兩個屬性：

```ts
// in a screen's render() — the same lit template that draws the control
return html`<pong-list>
	<pong-btn help=${t2('One quick match against the computer — no lobby, last rules used.')}>
		${t('Single Play (vs CPU)')}
	</pong-btn>
	<pong-btn
		lock
		help=${t2('Gather 2–4 players in the lobby.')}
		lockhelp=${t2('Connect a second controller to play with a friend.')}
	>
		${t('Start Game')}
	</pong-btn>
</pong-list>`;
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
移動選取）它都會重新讀文字。你只需要為了外觀去繼承它：

```ts
export class HelpHintBar extends DguHelpHintBar {
	static readonly tag = 'pong-helphints';
	fallback = ''; // 沒有選中任何東西、或選中的沒有說明時顯示
	hideWhenEmpty = true; // 沒東西可講時整個元件收起，而不是顯示空白行

	render() {
		return html`<p class="…">${this.text}</p>`; // `this.text` 已經翻譯好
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
	static readonly tag = 'pong-hud';
	render() {
		return html`<pong-helphints></pong-helphints> <pong-controlhints></pong-controlhints>`;
	}
}

uim.showFG(createHud()); // 在 boot() 裡
```

兩個提示列都不屬於游標樹，永遠不會搶走選取。

### multiplay-template 的檔案位置

| 檔案                                          | 內容                                               |
| --------------------------------------------- | -------------------------------------------------- |
| `games/multiplay-template/src/components/ControlHintBar.ts` | 控制提示列 + `key()` + `controlHints` |
| `games/multiplay-template/src/components/HelpHintBar.ts`    | 說明提示列（字型堆疊、樣式）                       |
| `games/multiplay-template/src/components/Hud.ts`            | 把兩個提示列包成同一個前景元件                     |
| `games/multiplay-template/src/app.ts`                       | 各畫面的 `controlHints.show(...)`                  |
| `games/multiplay-template/src/screens/*.ts`                 | 控制項上的 `help=` / `lockhelp=`                   |

## 5. 檢查清單

- [ ] 說明文字（`label`、`help`、`lockhelp`）都用 `t2(...)` 標記，不要先翻譯好。
- [ ] 鍵帽文字（`Enter`、`↑`、`F`）維持原樣不翻譯。
- [ ] 只有對應單一按鍵的 token 才給 action；分隔符與搖桿圖示保持不可點。
- [ ] 自己讀 `ips.player[i]` 的畫面（大廳）要用 `playerAction(...)`，不能只寫按鍵名稱。
- [ ] 說明提示是一兩句純文字 —— 沒有標記、沒有可點的東西。
- [ ] `lockhelp` 要講清楚**為什麼**被鎖。
- [ ] 啟動時呼叫過一次 `setHintTranslator(t)`。
- [ ] 遊戲進行中 `controlHints.hide()`，回到選單 `controlHints.show()`。


---

## 5. `%token%` — naming a button inside text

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
