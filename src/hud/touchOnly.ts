// Whether the person in front of the screen is playing with their fingers alone.
//
// A phone player who taps the glass has no keyboard and no gamepad in the room, so every key cap
// and button glyph on screen names something they cannot press. While this is on, the root
// element carries `data-dgu-touch`: the base styles hide every `.dgu-keyglyph` (all of
// `renderKeyText` and `<dgu-keytext>`), and the hint bars hide themselves. It goes off the moment a
// key, a mouse button or a pad button is pressed, and back on at the next touch.
import { ControllerId, type InputGroup } from 'controlwrap';
import { notifyHintsChanged } from './hintSource';

export const TOUCH_ATTRIBUTE = 'data-dgu-touch';

let on = false;
let watching = false;

export function isTouchOnly(): boolean {
	return on;
}

export function setTouchOnly(value: boolean): void {
	if (value === on) return;
	on = value;
	document.documentElement.toggleAttribute(TOUCH_ATTRIBUTE, value);
	notifyHintsChanged();
}

/** Typing into a text box on a phone's own keyboard is still a touch player. */
function typing(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
	);
}

/**
 * Start following the player's hands. Idempotent. A device with a coarse pointer and no fine one
 * (a phone, a tablet) starts in touch mode, everything else out of it.
 */
export function watchTouchOnly(): void {
	if (watching || typeof window === 'undefined') return;
	watching = true;
	setTouchOnly(matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);
	addEventListener('pointerdown', (e) => setTouchOnly(e.pointerType === 'touch'), true);
	addEventListener('keydown', (e) => !typing(e.target) && setTouchOnly(false), true);
}

/** A press on a real controller (not the on-screen pad) ends touch mode. Called every UI frame. */
export function noteControllerInput(inputs: InputGroup): void {
	if (!on) return;
	for (const [key, ip] of Object.entries(inputs.player)) {
		if (ControllerId.isVirtual(Number(key))) continue;
		if (ip.ui_tap.length > 0 || Object.values(ip.button ?? {}).some((b) => b.press)) {
			setTouchOnly(false);
			return;
		}
	}
}
