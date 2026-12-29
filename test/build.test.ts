import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { build } from '../src/build';

const LIST = '# L\n## S\n- [A](https://a.dev) - One\n- [B](b.md) - Two\n';
const URL_OF_LIST = 'https://github.com/o/r/blob/main/docs/list.md';

let directory: string;
beforeEach(async () => {
	directory = await mkdtemp(path.join(tmpdir(), 'awwwesome-'));
});
afterEach(async () => {
	vi.unstubAllGlobals();
	await rm(directory, { recursive: true });
});

const write = (name: string, text: string) =>
	writeFile(path.join(directory, name), text);
const run = async (options = {}) => {
	const out = path.join(directory, 'out');
	await build({ directory, out, ...options });
	return readFile(path.join(out, 'index.html'), 'utf8');
};

describe('the source of the list', () => {
	it('should resolve links from the folder of the list', async () => {
		await write('README.md', LIST);

		expect(await run({ repository: 'o/r', folder: 'lists/a/' })).toContain(
			'https://github.com/o/r/blob/HEAD/lists/a/b.md',
		);
	});

	it('should download a list that is somewhere else', async () => {
		await write('awwwesome.yml', `source: ${URL_OF_LIST}`);
		const download = vi.fn(async () => new Response(LIST));
		vi.stubGlobal('fetch', download);

		expect(await run()).toContain('https://github.com/o/r/blob/main/docs/b.md');
		expect(download).toHaveBeenCalledWith(
			'https://raw.githubusercontent.com/o/r/main/docs/list.md',
		);
	});

	it.each([
		[new Response('', { status: 404 }), 'answered with error 404'],
		[new Response('<!doctype html><p>'), 'is a web page'],
	])('should explain why the download failed', async (answer, message) => {
		await write('awwwesome.yml', 'source: https://example.com/list.md');
		vi.stubGlobal('fetch', async () => answer);

		await expect(run()).rejects.toThrow(message);
	});
});
