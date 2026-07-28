// Cursor-follow scrolling. The container has to bring the *whole* selected row into view,
// and leave the wrapper's padding clear around it — `overflow` clips at the padding box, so a
// row parked flush against the edge loses whatever it paints outside its own box (accent
// border, focus ring, the scale-up of a selected button).
//
// happy-dom has no layout engine, so the geometry is stubbed: a 100px viewport with 8px
// padding over ten 40px rows separated by a 12px gap.
import { describe, it, expect, beforeEach } from 'vitest';
import { html } from 'lit-html';
import { DguScrollContainer } from '../src/containers/DguScrollContainer';
import { DguButton } from '../src/controls/DguButton';
import { register } from '../src/core/registry';

class S extends DguScrollContainer {
	static readonly tag = 's-scroll';
	render() {
		return html`<div class="dgu-scroll-wrapper">${this.content}</div>`;
	}
}
class R extends DguButton {
	static readonly tag = 's-row';
	render() {
		return html`${this.content}`;
	}
}
register(S as any);
register(R as any);

const tick = () => new Promise((r) => queueMicrotask(() => r(null)));

const ROWS = 10;
const ROW_H = 40;
const GAP = 12;
const PAD = 8;
const VIEW_H = 100;
const PITCH = ROW_H + GAP;
const CONTENT_H = PAD * 2 + ROWS * ROW_H + (ROWS - 1) * GAP;

/** Row `i`'s top in scroll coordinates (distance from the top of the padding box). */
const rowTop = (i: number) => PAD + i * PITCH;

/**
 * `scale` is a `transform: scale()` on an ancestor — UIMaster contain-scales the whole UI root
 * to fit the window, so in the real app there is essentially always one. Rects are in screen
 * px and so carry it (about the page origin, as the root scales from its top-left corner);
 * scrollTop / clientHeight / offsetHeight are layout px and do not. Every assertion below is
 * in layout px, so the same expectations must hold at any scale.
 */
async function makeScroll(scale = 1) {
	const s = document.createElement('s-scroll') as S;
	for (let i = 0; i < ROWS; i++) {
		const r = document.createElement('s-row');
		r.textContent = `r${i}`;
		s.appendChild(r);
	}
	document.body.appendChild(s);
	await tick();
	await tick();

	const rows = s.getChildren(true) as unknown as HTMLElement[];
	const wrapper = s.querySelector('.dgu-scroll-wrapper') as HTMLElement;
	let scrollTop = 0;

	// the wrapper: a fixed 100px window at viewport y=0, scrolled by a plain number
	Object.defineProperties(wrapper, {
		clientHeight: { get: () => VIEW_H },
		clientTop: { get: () => 0 },
		offsetHeight: { get: () => VIEW_H }, // layout px — what the scale is recovered against
		scrollHeight: { get: () => CONTENT_H },
		scrollTop: {
			get: () => scrollTop,
			set: (v: number) => {
				scrollTop = v;
			},
		},
	});
	wrapper.getBoundingClientRect = () =>
		({ top: 0, bottom: VIEW_H * scale, height: VIEW_H * scale }) as DOMRect;
	wrapper.style.padding = `${PAD}px`;
	// rows sit in the content flow and move with the scroll
	rows.forEach((row, i) => {
		row.getBoundingClientRect = () =>
			({
				top: (rowTop(i) - scrollTop) * scale,
				bottom: (rowTop(i) + ROW_H - scrollTop) * scale,
				height: ROW_H * scale,
			}) as DOMRect;
	});

	return { s, rows, wrapper, at: () => scrollTop };
}

/** Where row `i` sits inside the viewport at the current scroll position. */
const seen = (i: number, scrollTop: number) => ({ top: rowTop(i) - scrollTop, bottom: rowTop(i) + ROW_H - scrollTop });

// Sub-pixel slack: recovering the scale is a division, so a scaled run lands within a
// rounding error of the exact layout-px answer. Anything the eye could see is far above this.
const EPS = 0.01;

// 1 = no scale at all; 0.6 = window smaller than the render resolution (the scroll used to
// stop short of the row); 1.75 = window larger (it used to overshoot past it).
describe.each([1, 0.6, 1.75])('scroll container cursor-follow (root scale %s)', (scale) => {
	beforeEach(() => {
		document.body.innerHTML = '';
	});

	it('does not move for a row that already sits clear of both edges', async () => {
		const { s, rows, at } = await makeScroll(scale);
		s.setCursor(rows[0] as never, false);
		expect(at()).toBe(0);
	});

	it('moves for a row that only *just* fits, to open the gutter under it', async () => {
		const { s, rows, at } = await makeScroll(scale);
		s.setCursor(rows[1] as never, false); // 60..100: whole row visible, but flush at the clip
		expect(at()).toBeCloseTo(PAD, 2);
		expect(seen(1, at()).bottom).toBeCloseTo(VIEW_H - PAD, 2);
	});

	it('scrolls far enough to show the whole row plus the padding gutter', async () => {
		const { s, rows, at } = await makeScroll(scale);

		for (let i = 0; i < ROWS; i++) {
			s.setCursor(rows[i] as never, false);
			const box = seen(i, at());
			expect(box.top, `row ${i} cut at the top`).toBeGreaterThanOrEqual(-EPS);
			expect(box.bottom, `row ${i} cut at the bottom`).toBeLessThanOrEqual(VIEW_H + EPS);
			// …and not flush against the clip: the gutter that keeps borders/glow visible
			expect(Math.min(box.top, VIEW_H - box.bottom), `row ${i} has no gutter`).toBeGreaterThanOrEqual(PAD - EPS);
		}
	});

	it('follows the cursor back up the list', async () => {
		const { s, rows, at } = await makeScroll(scale);
		s.setCursor(rows[ROWS - 1] as never, false);
		expect(at()).toBeCloseTo(CONTENT_H - VIEW_H, 2); // pinned at the end, bottom padding intact

		for (let i = ROWS - 2; i >= 0; i--) {
			s.setCursor(rows[i] as never, false);
			const box = seen(i, at());
			expect(box.top, `row ${i} cut at the top`).toBeGreaterThanOrEqual(-EPS);
			expect(box.bottom, `row ${i} cut at the bottom`).toBeLessThanOrEqual(VIEW_H + EPS);
		}
		expect(at()).toBe(0);
	});

	it('never scrolls past either end', async () => {
		const { s, rows, at } = await makeScroll(scale);
		s.setCursor(rows[0] as never, false);
		expect(at()).toBe(0);
		s.setCursor(rows[ROWS - 1] as never, false);
		expect(at()).toBeLessThanOrEqual(CONTENT_H - VIEW_H + EPS);
	});
});
