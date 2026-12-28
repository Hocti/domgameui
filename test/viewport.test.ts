import { expect, it } from 'vitest';
import { DguScreen } from '../src/containers/DguScreen';
import { UIMaster } from '../src/core/UIMaster';
import { register } from '../src/core/registry';

class RegularScreen extends DguScreen {
	static readonly tag = 'test-regular-screen';
}

class FullScreen extends DguScreen {
	static readonly tag = 'test-viewport-screen';
	static readonly viewport = true;
}

register(RegularScreen);
register(FullScreen);

it('fills the host for viewport screens and restores the fixed design when leaving', async () => {
	const host = document.createElement('div');
	Object.defineProperties(host, { clientWidth: { value: 600 }, clientHeight: { value: 950 } });
	document.body.append(host);
	const ui = UIMaster.create(host);
	const root = host.querySelector('dgu-root') as HTMLElement;
	try {
		ui.setSize(1280, 720);
		await ui.showMain(document.createElement(RegularScreen.tag) as RegularScreen);
		expect(parseFloat(root.style.top)).toBeGreaterThan(0);
		await ui.showMain(document.createElement(FullScreen.tag) as FullScreen);
		expect(root.style.top).toBe('0px');
		expect(root.style.left).toBe('0px');
		expect(parseFloat(root.style.height) * Number(root.style.scale)).toBeCloseTo(950, 0);
		await ui.showMain(document.createElement(RegularScreen.tag) as RegularScreen);
		expect(parseFloat(root.style.top)).toBeGreaterThan(0);
		expect(ui.height).toBe(720);
	} finally {
		await ui.showMain();
		UIMaster._resetForTest();
		host.remove();
	}
});
