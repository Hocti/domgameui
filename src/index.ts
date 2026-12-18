export { UIMaster } from './core/UIMaster';
export { UICommandCenter } from './core/UICommandCenter';
export type {
	UICommand,
	OrderedUICommand,
	UISnapshot,
	UICommandHandler,
	UISnapshotHandler,
	UIApplyResult,
} from './core/UICommandCenter';
export { DguElement } from './core/DguElement';
export type { ContextAction, ContextInfo } from './core/DguElement';
export { DguMouseClose } from './core/DguMouseClose';
export { register, getSingletonUI, captureChildren } from './core/registry';
export { setDebug, isDebug } from './core/debug';
// Cursor-state tracking (active screen / child / component). Hidden by default — read
// `debugOverlay.entries()` into your own dev overlay, or `show()` the built-in table.
export * as debugOverlay from './util/debugOverlay';
// A generic dev panel (command menu + state box + controlwrap inspector) — see util/devPanel.ts.
export { createDevPanel } from './util/devPanel';
export type { DevPanelOptions, PanelCommand, DevStateBox } from './util/devPanel';
// UI-area size units — `size.h(92)` etc. instead of vh/vw (see util/size.ts).
export * as size from './util/size';
// Shared enter/exit transition bases for DguScreen/DguPanel subclasses (see util/transitions.ts).
export { makeAnimScreen, makeAnimPanel, floatIn } from './util/transitions';
export type { TransitionCurve, FloatInOptions } from './util/transitions';

export {
	DguControl,
	DguButton,
	DguHoldButton,
	DguCheckBox,
	DguTextField,
	DguSelector,
	DguDropdown,
	DguRadioGroup,
	DguRangeSlider,
	DguKeyListenButton,
} from './controls';

export {
	DguParent,
	DguContainer,
	DguPartition,
	DguListContainer,
	DguMenuList,
	DguHoriContainer,
	DguGridContainer,
	DguScrollContainer,
	DguTabContainer,
	DguScreen,
	DguPanel,
} from './containers';
export type { PartitionOwner } from './containers';

// Multi-cursor identity — participant registry and the
// ambient "who is doing this right now" context every cursor-slot getter/setter reads.
export { PRIMARY, currentParticipant, withParticipant, ParticipantRegistry } from './core/participants';
export type { ParticipantId, Participant } from './core/participants';
export type {
	TabSwitchType,
	TabRenderCtx,
	PrevRenderCtx,
	NextRenderCtx,
	TabContainerRenderCtx,
	MenuItem,
	MenuHighlightCtx,
	MenuListRenderCtx,
} from './containers';

export { AlertPanel, DguAlertPanel } from './panels/AlertPanel';
export type { AlertType } from './panels/AlertPanel';

export { setHintTranslator, hintText, playerAction } from './hud/hints';
export type { HintAction } from './hud/hints';
export { DguControlHintBar } from './hud/DguControlHintBar';
export type { ControlHintGroup, ControlHintToken } from './hud/DguControlHintBar';
export { collectHints, isHintSource, actionsOf, notifyHintsChanged, onHintsChanged } from './hud/hintSource';
export type { HintEntry, HintActionName, HintSource } from './hud/hintSource';
export {
	hintPlayerIndex,
	hintGlyphCtx,
	hintIsKeyboard,
	hintsSuppressed,
	setHintsSuppressed,
	resolveHintKeys,
	watchHintDevice,
} from './hud/hintDevice';
export type { HintKeyPiece } from './hud/hintDevice';
export { isTouchOnly, setTouchOnly, watchTouchOnly, TOUCH_ATTRIBUTE } from './hud/touchOnly';
export { DguHelpHintBar } from './hud/DguHelpHintBar';
export { DguKeyText } from './hud/DguKeyText';
export { renderKeyText, parseKeyText, resolveGlyphToken, renderKeyName, resolveKeyName } from './hud/keyGlyph';
export type { GlyphCtx, GlyphPiece, KeyGlyph } from './hud/keyGlyph';
export { glyphCtxForPlayer, glyphCtxForType } from './hud/keyGlyphPlayer';

export * from './interface/UIInterface';

export { clamp, delay, nextTick, deepEqual, getRect, removeElementWithIndex } from './util/misc';
export { reactive } from './util/reactive';
export { anyPress, anyPlayerPress } from './util/input';
export { getParent, getRoot, getUIChildren, setParentsCursorToMe, revealCursorAround } from './util/parent';
// Rule 13 by machine: which controls a pad can never reach (see util/reachability.ts, docs/guide.md).
export { auditReachability, describeElement, formatReachability } from './util/reachability';
export type {
	ReachabilityReport,
	ReachabilityOptions,
	ReachabilityEdge,
	ReachabilityOutcome,
} from './util/reachability';

export { html } from 'lit-html';
export type { TemplateResult } from 'lit-html';
/**
 * lit-html's keyed-list directive, re-exported so apps get it without depending on lit-html
 * themselves. **Every dynamic list of controls must use it with a stable key.** Without one,
 * lit-html reuses elements positionally, so a list that re-fetches (a room list, a device list)
 * hands DguParent a changed `uiChildren` array and the cursor is reset out from under whoever
 * was on row 12. With one, unchanged rows keep their exact elements and the cursor stays put.
 */
export { repeat } from 'lit-html/directives/repeat.js';
