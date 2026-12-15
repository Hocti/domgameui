# domgameui v3 — 深入指南

## 架構一覽

```
DguElement (extends HTMLElement, lit-html render)
 ├─ DguParent            cursor/focus 演算法（UIParent，冇 getParent）
 │   ├─ DguScreen        root 螢幕（suspendOnExit）
 │   │   └─ DguPanel     modal panel（close()）
 │   │       └─ DguAlertPanel
 │   └─ DguContainer     container（UIParent + UIChild）
 │       ├─ DguListContainer / DguHoriContainer
 │       │   └─ DguMenuList  由 array 生成 rows（+ 可選 highlight element）
 │       ├─ DguScrollContainer → DguGridContainer
 │       └─ DguTabContainer
 └─ DguControl           selectable（active/lock/unselectable）
     ├─ DguButton
     ├─ DguHoldButton   (fires only after a completed hold)
     ├─ DguCheckBox / DguSelector / DguRadioGroup / DguRangeSlider
     └─ DguKeyListenButton
```

## DguElement 生命週期

- `connectedCallback` → capture 原有 children 入 `this.content`（一次）→ `requestUpdate()`
- `requestUpdate()` → microtask 內批次；同一 tick 多次 call 只 render 一次
- render 用 lit-html standalone `render(this.render(), this)`：**DOM node 跨 render 保留**，所以 ani-lib 直接改 `style` 嘅動畫唔會被打斷（呢個係唔用 React 嘅原因）
- `firstUpdated()`（render 一次後）、`updated()`（每次 render 後）做 subclass hook
- `show/hide/enterAni/exitAni/suspend/resume/destroy`：display + 動畫入口。`static suspendOnExit=true` 嘅（screen/panel）exitAni 唔會 destroy，只 suspend

**Attribute → property 反射**：subclass 用 `static observedAttributes` + `static attributeTypes`
（`{ name: 'boolean' | 'string' | 'number' }`）；generic `attributeChangedCallback` 自動寫入同名
property 並 `requestUpdate`。boolean attribute「存在 = true」。

## cursor / focus 演算法（DguParent）

- `getChildren(renew)`：透明 wrapper 之下搵 UIChild（`getUIChildren` 遞歸，跳過非-UIChild 容器）
- `setCursor(child)`：child 係 selectable → `active=true`；係 parent → 遞歸 `autoFindCursor`
- `autoFindCursor(selectFirst)`：無 cursor / cursor 失效時揀第一個
- `getNewCursor(delta)`：跳過 `unselectable`；`loopCursor` 開就環繞，否則到邊界 return `[false, ±1]`
- `moveCursor(x,y)`：先睇 `next-<dir>` attribute（手動指定跳去邊），再行 `getNewCursor`
- `captureInput(ip)`：方向鍵行 cursor（受 `static ignoreX/ignoreY` 限制）；否則行 `bindButton` 綁定
- `List` = `ignoreX`（上下），`Hori` = `ignoreY` + `loopCursor`（左右環繞）

## Pad reachability audit (`auditReachability`)

Every selectable control has to be reachable with navigation alone — a control only a mouse can
get to is a bug, and the person testing usually has a mouse. `auditReachability(root, opts?)`
(`src/util/reachability.ts`) finds the islands by machine:

```ts
import { auditReachability, describeElement, formatReachability } from 'domgameui';

const r = await auditReachability(UIMaster.instance.activeRoot!); // PRIMARY's cursor
expect(r.unreachable.map(describeElement), formatReachability(r)).toEqual([]);

await auditReachability(screen, { participant: 'seat-1' }); // one couch cursor
```

How it works — and why it is not a DOM walk: it starts at the participant's selection, puts the
cursor on each control it has found (`active = true`, what a hover does), presses `up`, `down`,
`left`, `right`, `prevTab` and `nextTab` through **`UIMaster.frameUpdate`** — the entry point a
real pad press arrives at — and records where the cursor lands. So the control, every container
above it, the screen's own `captureInput` / `captureAllInput` (a `moveBetweenGroups` router, an
LB/RB column walk), `next-*`, grids, partitions and tab strips all behave exactly as in play.
Anything never landed on is reported in `unreachable`; `edges` records every press
(`move` / `stay` / `value` / `lost`).

"Selectable" is the library's own rule: a `UISelectable` under `root`, not `unselectable` (a
`lock`ed control still counts — it is a cursor stop), owned by `root` rather than a nested
screen, not inside a `DguPartition` that refuses the participant, and not inside a
`hidden`/`inert` element other than a tab container's stash.

It leaves the UI as it found it: every participant's cursor slot in every parent, each control's
`active` flags, UIMaster's cursor state, `cursorSelectable`, the showing tab and scroll positions
are snapshotted and restored. A press that changes a value (a selector eating left/right) has the
value put back with `setVal`, and `callback` / `advisorycursor` are swallowed while it runs, so
the app never hears either value.

Limits: only navigation is pressed — never confirm/cancel — so a control that opens only after
*doing* something is audited per state (commit, then audit again; the union must cover
everything). Side effects a press has beyond a control's value (an advisory cursor, a sound) are
not undone. A press that opens or closes a screen aborts the audit with an error.

Two things the audit makes obvious about `next-*`: it is read from **the parent's own cursor
child**, by the parent that handles the press, and only on an axis that parent does not ignore —
so `next-down` inside a `Hori` (`ignoreY`) is dead, and a leaf's `next-*` can only name a sibling
inside the same container. It bridges two containers only when it sits on the container element
and their common parent walks that axis.

## UIMaster orchestration

5 個 layer：`bg / game / main / panel / fg`（`dgu-root > dgu-layer`）。

- `frameUpdate(inputs)`：每 frame 餵 input。由 `activeComponent` 開始逐層向 parent 冒泡
  `captureInput`，最後落 `activeUI.captureAllInput`（game screen 就係喺呢度行自己個 loop）
- `ignoreInputWhenWindowInactive`（default `true`）：window 冇 focus 嗰陣唔餵 UI input。
  主要係為咗 gamepad — 冇 focus 嘅 window 收唔到 key/mouse event，但 gamepad 係 poll 出嚟，隻手掣壓
  住粒掣就會喺背景不停行 menu。controlwrap 喺源頭都有同一個掣
- `runGameWhenWindowInactive`（default `true`）：**唔餵 input ≠ 唔行 game**。上面嗰個掣以前係
  「直接 return」，連 simulation 都一齊停咗——單機 alt-tab 就凍住，連線 match 更加係一台停就拖死
  全場。而家背景 window 照樣行 `activeUI.captureAllInput`，只係唔行 cursor routing。邊個 screen 算
  「game」由 `wantGameInput()`（即 screen 自己實作嘅 `wantsGameInput()`）答，menu 唔實作就照停
  （`ControlWrap.ignoreGamepadWhenWindowInactive`），兩邊各自獨立，開一邊已經夠。滑鼠唔受影響
  （click 本身就會令 window 攞返 focus）
- `DguPanel.overGame`（static，default `false`）：此面板打開時，背後的比賽照樣運行，只是沒有人操作。
  連線比賽不能為一位玩家停下，所以房間面板一類要設為 `true`；由它打開的確認框亦算在內
- panel stack：`showPanel` / `closedPanel` / `closeLastPanel` / `closeAllPanel`
- breadcrumb：`next(screen)` push 現 UI + suspend；`back()` exit 現 UI + resume 上一個
- `setActiveComponent` / `removeIfActive`：管住邊個 component active；component destroy 時清走
- **一定要有 selection**：冇 `activeComponent` = keyboard/gamepad 完全冇反應，得返滑鼠。除咗
  screen 一出場時 seat（`ensureActiveComponent`，retry 幾個 frame），每次 parent re-render 之後
  亦會 `seatSelectionIfEmpty` — 一個出場時本身冇嘢揀（等緊駁機嘅 device list、換 view 嘅 panel）
  嘅 screen，長出第一個 control 嗰刻就會攞到 cursor
- responsive：`onResize` 按 `minRatio/maxRatio/minWidth/minHeight` 算 letterbox + scale，寫入
  `--rootWidth/--rootHeight/--rootW/--rootH/--rootS/--rootL/--rootFontsize` CSS 變數
- **UI 入面唔可以用 `vw/vh/vmin/vmax`**：UI 區域唔係 browser viewport（有 letterbox、可能大過個
  window 再 scale 落去、fixSize 模式仲要係固定 design 解像度），所以 `90vh` 好容易大過成個 UI 區域，
  溢出嗰截係 scroll 唔到嘅。改用 `--rootW/--rootH/--rootS/--rootL`（各自 = 1% 闊 / 高 / 短邊 / 長邊）：
  `calc(92 * var(--rootH))` 等於原本想要嘅 `92vh`；TS 入面可以用 package export 嘅 `size.s/l/w/h`
  （`util/size.ts`）。`%`/`rem`/`em` 冇問題。只有 root 之外（shell 個 `#app`、`position:fixed` 嘅
  debug overlay）先可以用 viewport unit

**DguControl ↔ UIMaster 解耦**：`core/activeComponent.ts` 係一個 bridge，UIMaster 喺 constructor
`setActiveComponentHost(this)`。冇 host（例如 unit test）時 control 照可以 `active`，只係唔通知。

## captureChildren（點解要 DocumentFragment）

`connectedCallback` 用 `captureChildren` 把原 children 搬入一個 **live DocumentFragment**（唔係
snapshot array）。原因：(1) node `parentNode` 保持非-null，pending 嘅 lit-html ChildPart（例如
lit-i18n async directive）先可以 commit；(2) render 時 `${this.content}` 行 `_commitNode` 而唔係
`_commitIterable`，唔會插入額外 marker 打斷內層 ChildPart。`DguTabContainer` 用同樣機制把非-active
tab 泊喺一個隱藏 stash sibling，令佢哋保持 `isConnected` 唔被 destroy，同時 cursor 唔會行到。

## AlertPanel（element-scoped events）

`AlertPanel.alert(content)` / `confirm(content, withCancel?)` 回 Promise。`Response` event **喺
panel element 本身** dispatch（唔係 window），所以兩個疊開嘅 panel 各自 resolve，唔會互搶（B12）。
`AlertPanel.use(MyAlertPanel)` 換自己 styled 版。

## 同 pixi.js（或任何 canvas）併用

DOM UI 同 canvas 分兩層：canvas 放 `game` layer（或自己一個 div），DOM UI 由 UIMaster 管其餘
layer。兩者共用同一個 `ControlWrap.getInstance().update()` 嘅 input——game loop 攞 input 郁 canvas，
`uim.frameUpdate(inputs)` 郁 UI。UI 唔 active 嗰陣（`nonActive` class）`pointer-events:none`，唔會截
到 game 嘅滑鼠。

## Debug overlay

`setDebug(true)` 開內部 log；Vite dev mode 預設開、prod build 收起（`isDebug()` 讀
`import.meta.env.DEV`）。

`util/debugOverlay` 記住 cursor 狀態（`setActiveUI` / `activeChild` / `activeComponent`），但
**預設唔會畫出嚟** — dev build 唔等於玩家想要一個表壓喺畫面角落。用 `debugOverlay.entries()`
攞返嗰堆 key/value，放入你自己嗰個 dev overlay（通常一個掣 toggle 一版），或者
`debugOverlay.toggle(undefined, rootDiv)` 直接用內置嗰個表。
