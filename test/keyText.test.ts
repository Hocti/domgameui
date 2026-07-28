import { describe, it, expect, beforeEach } from 'vitest';
import { commonGlyphChar, fontFamily, glyphChar, kbGlyphChar } from 'gamepad_fonts';
import { DguKeyText } from '../src/hud/DguKeyText';
import { register } from '../src/core/registry';

register(DguKeyText);

/** Mount a `<dgu-keytext>` and let its microtask-batched render run. */
async function mount(markup: string): Promise<HTMLElement> {
	document.body.innerHTML = markup;
	const el = document.body.firstElementChild as HTMLElement;
	await Promise.resolve();
	await Promise.resolve();
	return el;
}

const glyphs = (el: HTMLElement) => [...el.querySelectorAll('.dgu-keyglyph')] as HTMLElement[];

describe('<dgu-keytext>', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
	});

	it('turns %tokens% in its text into glyphs, keeping the words around them', async () => {
		const el = await mount('<dgu-keytext>請按 %y% 攻擊</dgu-keytext>');
		expect(el.textContent).toContain('請按');
		expect(el.textContent).toContain('攻擊');
		const [g] = glyphs(el);
		expect(g.textContent).toBe(glyphChar('y'));
		expect(g.style.fontFamily).toContain(fontFamily('xbox-one'));
	});

	it('draws pad buttons in the family `type` names', async () => {
		const el = await mount('<dgu-keytext type="ps">%a%</dgu-keytext>');
		expect(glyphs(el)[0].style.fontFamily).toContain(fontFamily('playstation'));
	});

	it('leaves directions alone whatever `type` says — they are controller-agnostic', async () => {
		const ps = await mount('<dgu-keytext type="ps">%left%</dgu-keytext>');
		const left = glyphs(ps)[0].textContent;
		document.body.innerHTML = '';
		const sw = await mount('<dgu-keytext type="switch">%left%</dgu-keytext>');
		expect(glyphs(sw)[0].textContent).toBe(left);
		expect(left).toBe(commonGlyphChar('dpad_left'));
	});

	it('renders several tokens of different kinds in one line', async () => {
		const el = await mount('<dgu-keytext>%y% + %left% + %L3%</dgu-keytext>');
		expect(glyphs(el).map((g) => g.textContent)).toEqual([
			glyphChar('y'),
			commonGlyphChar('dpad_left'),
			commonGlyphChar('lstick_press'),
		]);
	});

	it('takes its text from a `text` attribute when given one', async () => {
		const el = await mount('<dgu-keytext text="%Enter%"></dgu-keytext>');
		expect(glyphs(el)[0].textContent).toBe(kbGlyphChar('Enter'));
	});

	it('prints an unknown token as written', async () => {
		const el = await mount('<dgu-keytext>%wat%</dgu-keytext>');
		expect(glyphs(el)).toHaveLength(0);
		expect(el.textContent).toContain('%wat%');
	});
});
