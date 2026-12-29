import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig } from './config';
import { renderSite } from './render';

export const CONFIG_FILES = ['awwwesome.yml', 'awwwesome.yaml'];

async function readFirst(directory: string, names: string[]) {
	for (const name of names) {
		try {
			return await readFile(path.join(directory, name), 'utf8');
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
		}
	}
	return '';
}

export interface BuildOptions {
	/** Folder with the list and, if there is one, its configuration */
	directory: string;
	out: string;
	/** "owner/repository", for the links to GitHub */
	repository?: string;
	/** Used instead of the one in the configuration */
	theme?: string;
}

export async function build({
	directory,
	out,
	repository,
	theme,
}: BuildOptions) {
	const config = readConfig(await readFirst(directory, CONFIG_FILES), theme);
	const list = path.join(directory, config.source);
	const markdown = await readFile(list, 'utf8').catch(() => {
		throw new Error(`source: the list ${list} could not be read`);
	});

	const site = await renderSite(
		markdown,
		config,
		repository
			? `github:${repository}@HEAD:${config.source}`
			: `local:${config.source}`,
	);

	await mkdir(out, { recursive: true });
	await writeFile(path.join(out, 'index.html'), site.html);
	for (const font of site.fonts) {
		const target = path.join(out, font.path);
		await mkdir(path.dirname(target), { recursive: true });
		await copyFile(fileURLToPath(import.meta.resolve(font.module)), target);
	}
	return { links: site.links, theme: config.theme.name };
}
