import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import tailwindcss from '@tailwindcss/vite';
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

export default defineConfig(({ command }) => {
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
					external: ['controlwrap', 'lit'],
					output: {
						banner: () => banner,
						globals: { controlwrap: 'Controlwrap', lit: 'lit' },
					},
				},
				sourcemap: true,
				emptyOutDir: true,
			},
		};
	}

	return {
		root: 'demo',
		server: { https: true, port: 5176 },
		plugins: [basicSsl(), tailwindcss()],
		optimizeDeps: { exclude: ['controlwrap', 'domgameui'] },
	};
});
