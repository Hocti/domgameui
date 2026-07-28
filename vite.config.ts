/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import tailwindcss from '@tailwindcss/vite';
import { vitestBase } from '@mono/configs/vitest.base';
import repo from './package.json' with { type: 'json' };

const compiled = new Date().toUTCString().replace(/GMT/g, 'UTC');
const banner = `/*!
 * ${repo.name} - v${repo.version}
 * By ${repo.author}
 * Compiled ${compiled}
 *
 * ${repo.name} is licensed under the MIT license.
 * http://www.opensource.org/licenses/mit-license
 */`;

export default defineConfig(({ command, mode }) => {
	if (mode === 'test' || process.env.VITEST) {
		return { test: vitestBase };
	}

	if (command === 'build') {
		return {
			build: {
				lib: {
					entry: 'src/index.ts',
					name: 'DomGameUI',
					formats: ['es', 'iife'],
					fileName: (format) => (format === 'es' ? repo.module : repo.unpkg).replace(/^\.\/dist\//, ''),
				},
				rollupOptions: {
					// gamepad_fonts is external for a reason beyond bundle size: it *installs*
					// something. Inlining it put a second copy of the @font-face CSS and a second
					// copy of the glyph tables in every app that also imports gamepad_fonts
					// directly (or through gamepad_standardizer). Both copies inject a
					// `<style id="gamepad-fonts-face">` and the first one wins — so the moment the
					// two copies were built against different glyph tables, the app rendered
					// codepoints from one version against the font faces of the other, i.e. blank
					// boxes. Externalised, there is exactly one copy and no version to skew.
					external: ['controlwrap', 'gamepad_fonts', 'lit-html'],
					output: {
						banner: () => banner,
						globals: {
							controlwrap: 'Controlwrap',
							gamepad_fonts: 'GamepadFonts',
							'lit-html': 'litHtml',
						},
					},
				},
				sourcemap: true,
				emptyOutDir: true,
			},
		};
	}

	return {
		root: 'demo',
		server: { https: {}, port: 5176 },
		plugins: [basicSsl(), tailwindcss()],
		optimizeDeps: { exclude: ['controlwrap', 'domgameui'] },
	};
});
