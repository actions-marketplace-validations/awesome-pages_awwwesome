import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { transform } from 'esbuild';
import { defineConfig } from 'tsup';

export default defineConfig({
	entry: ['src/index.ts', 'src/cli.ts'],
	format: ['esm'],
	dts: { entry: 'src/index.ts' },
	clean: true,
	esbuildPlugins: [
		{
			// Same meaning as in Vite: the content of the file, as text
			name: 'raw',
			setup(build) {
				build.onResolve({ filter: /\?raw$/ }, (args) => ({
					// Keeps "?raw", or tsup would take the .css files for itself
					path: path.resolve(args.resolveDir, args.path),
					namespace: 'raw',
				}));
				build.onLoad({ filter: /./, namespace: 'raw' }, async (args) => {
					const file = args.path.replace(/\?raw$/, '');
					const { code } = await transform(await readFile(file, 'utf8'), {
						loader: file.endsWith('.css') ? 'css' : 'js',
						target: 'es2022',
						minify: true,
					});
					return { contents: code.trim(), loader: 'text' };
				});
			},
		},
	],
});
