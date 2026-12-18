// Functional layout rules the framework needs (layer stacking, pointer-events,
// hit areas) — injected once via an adopted stylesheet. Not visual styling; those
// belong to the app / component templates.

const BASE_CSS = `
dgu-root { display: block; position: absolute; overflow: hidden; user-select: none; }
dgu-root.hideMouse { cursor: none; }
dgu-layer { display: block; position: absolute; width: 100%; height: 100%; top: 0; left: 0; pointer-events: none; }
dgu-layer > * { pointer-events: auto; }
dgu-layer[noninteractive] { pointer-events: none !important; }
dgu-root .nonActive, dgu-root .nonActive * { pointer-events: none !important; }
.dgu-hit { position: absolute; background: transparent; inset: 0; }
/* opt a descendant back in to the mouse inside a pointer-events:none subtree (a hint bar
   sitting in the noninteractive fg layer, or under a .pointer-events-none wrapper) */
.dgu-interactive { pointer-events: auto !important; cursor: pointer; }
dgu-root.hideMouse .dgu-interactive { cursor: none; }
/* mouse-only close button: shown with the cursor, hidden the moment the cursor hides */
dgu-mouse-close { cursor: pointer; }
dgu-root.hideMouse dgu-mouse-close { display: none !important; }
/* an inline controller glyph (%token% in hint/help text): sized off the text around it and
   dropped onto its baseline, since the glyph box is a full em tall */
.dgu-keyglyph { font-size: 1.5em; line-height: 1; vertical-align: -0.3em; }
/* a player using touch alone has no key to press: see hud/touchOnly.ts */
html[data-dgu-touch] .dgu-keyglyph { display: none !important; }
`;

let injected = false;

export function ensureBaseStyles(): void {
	if (injected) return;
	injected = true;
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(BASE_CSS);
	document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
