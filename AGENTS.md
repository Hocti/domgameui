# domgameui Agent Guide

## What this package is

A Lit-based UI framework for game interfaces driven by `controlwrap` input (gamepad + keyboard + mouse). Consumers author their own HTML/CSS — even tailwind — and plug it into framework-provided factories that keep focus, cursor, and input-capture logic.

Depends on `controlwrap` (workspace sibling) and `lit@^3`.

## Architecture (after 2026-04-22 redesign)

```
src/
├── core/         # <dgu-root>, <dgu-layer>, UIMaster — always-on plumbing
├── base/         # UIBase → UIInteractive → UIChild → UISelectable hierarchy
│                 # plus UIParent / UIParentRoot / UIPanel / UIBG (user-extended)
├── factory/      # createButton, createList, createAlertPanel… (user entry points)
│   ├── component/
│   ├── container/
│   └── panel/
├── interface/    # UI, UIChild, UIParent, UISelectable, UIPanel types + guards
├── util/         # parent traversal, input helpers, misc utilities
├── prebuilt/     # AlertPanel (default), shortCutButton
├── types.ts      # FactoryBaseConfig<S>, component state types
└── index.ts      # public barrel
```

Key rules:

- **Every Lit element renders into light DOM** (`createRenderRoot(){ return this }`). No shadow roots anywhere.
- **User child nodes are captured once in `connectedCallback`** (before Lit renders) and re-injected as the factory render function's `content` parameter. Node references survive so listeners stay wired.
- **At most one `UISelectable` is `active` across the whole `UIMaster`**; setting a second's `active=true` flips the first off automatically.
- **`UIMaster.create(div)`** is the entry point — exactly once. `UIMaster.instance` is the static getter used everywhere internally.
- **Library internals use the `dgu-` tag prefix** (`dgu-root`, `dgu-layer`, `dgu-alert-panel`). Factories require the user to pass an explicit `tag` — no auto-generation.

## Parent traversal (light DOM)

```ts
// src/util/parent.ts
getParent(el)   // walks parentElement until an element satisfies isUIParent
getRoot(el)     // walks up through UIParents until finding a UIParentRoot
getUIChildren(el)  // DOM tree search; recurses into wrappers that aren't UIChild
```

Non-UIChild wrappers are transparent: `<my-list><div><my-btn/></div></my-list>` still treats `<my-btn>` as a child of `<my-list>`.

## Build & dev

```bash
pnpm --filter domgameui dev       # https://localhost:5176 (Vite, tailwind, HMR)
pnpm --filter domgameui build     # dist/domgameui.mjs + .iife.js
```

All dev servers use self-signed HTTPS (controlwrap needs it for Gamepad API).

### Two tsconfigs

- `tsconfig.json` — lib only (`src/` + `vite.config.ts`). Used by `vite build`. `declaration: false` because factory functions return anonymous Lit classes whose private base-class fields trigger TS4094 in declaration emit.
- `tsconfig.demo.json` — dev type-check (`src/` + `demo/src/`). `noEmit: true`, `declaration: false`.

### `.d.ts` is not emitted

`vite-plugin-dts` / `@microsoft/api-extractor` has two workspace-wide bugs that block declaration emit: (1) TS4094 on anonymous factory-returned classes, (2) `getResolvedModule()` fails on barrel re-exports. Until that's fixed upstream, consumers get types from source via the `development` export condition in `package.json`, which points at `./src/index.ts`. `customConditions: ["development"]` in `tsconfig.base.json` activates this resolution for TypeScript. This matches how `controlwrap` is consumed today.

## Demo (in `demo/`)

Uses everything the library exposes: video intro, i18n, main-menu list, settings panel with tabs, alert confirm panels. It is the canonical integration test — if the demo breaks, the refactor broke something.

Tailwind v4 (CSS-first, no `tailwind.config.js`) is wired via `@tailwindcss/vite`. The library itself has zero tailwind dependency; it's demo-only.

**Demo video:** the opening intro `<video>` references a Creative Commons Big Buck Bunny sample on GitHub (raw URL in `demo/src/ui/mainScreen.ts`). Video files are not checked in — `*.mp4` is in `.gitignore`. If you want to use a local file during dev, drop it in `demo/` and change the `src` attribute; git will ignore it.

## Nested git repo

This folder is **its own `.git/`** with remote `https://github.com/Hocti/domgameui`. Root monorepo records a gitlink (mode 160000) at `packages/domgameui`. When committing:

```bash
cd packages/domgameui
git add -A && git commit -m "…"
cd ../..
git add packages/domgameui
git commit -m "chore: bump domgameui ref"
```

## Extension points for users

**Use factories whenever possible** — they give the richest affordance:

```ts
import { createButton, html } from 'domgameui';
const Btn = createButton({
  tag: 'my-btn',
  render: ({content, hitArea}) => html`
    <div class="btn data-[active=true]:bg-yellow-400">
      ${content}
      ${hitArea({class: 'inset-2'})}
    </div>`,
  onPress: (el) => { console.log('click'); return true; },
});
document.createElement('my-btn');
```

**Class-extend base classes only for Root views / Panels / BGs**:

```ts
import { UIParentRootBase, register } from 'domgameui';
class MainScreen extends UIParentRootBase {
  static readonly tag = 'main-screen';
  render(){ … }
}
register(MainScreen);  // customElements.define — idempotent
```

`static styles` does **not** work in light DOM. Emit CSS via `<link>` / `<style>` / tailwind classes.
