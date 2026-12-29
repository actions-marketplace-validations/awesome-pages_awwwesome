// Puts the fonts of every theme beside the script of the GitHub Action
import { copyFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_NAMES, fontFiles } from '../dist/index.js';

await rm('action/fonts', { recursive: true, force: true });
await mkdir('action/fonts', { recursive: true });
for (const { path: name, module } of FONT_NAMES.flatMap(fontFiles)) {
	await copyFile(
		fileURLToPath(import.meta.resolve(module)),
		path.join('action', name),
	);
}
