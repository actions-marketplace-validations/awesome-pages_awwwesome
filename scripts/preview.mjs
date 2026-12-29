// Builds the example in every theme and serves them side by side
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { themes } from '../dist/index.js';

const PORT = 5300;
const folder = process.argv[2] ?? 'examples/awesome-list-tools';
const repository = process.argv[3] ?? 'awesome-pages/awesome-list-tools';
const names = themes.map(({ name }) => name);
const out = path.resolve('preview');

for (const theme of names) {
	execFileSync(
		process.execPath,
		[
			'dist/cli.js',
			'build',
			folder,
			'-t',
			theme,
			'-r',
			repository,
			'-o',
			path.join(out, theme),
			'-u',
			`http://127.0.0.1:${PORT}/${theme}/`,
		],
		{ stdio: 'inherit' },
	);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2' };
createServer(async (request, response) => {
	const { pathname } = new URL(request.url, 'http://localhost');
	if (pathname === '/') {
		response.writeHead(302, { location: `/${names[0]}/` }).end();
		return;
	}
	const file = path.join(
		out,
		pathname.endsWith('/') ? `${pathname}index.html` : pathname,
	);
	try {
		if (!file.startsWith(out)) throw new Error('outside');
		const content = await readFile(file);
		response
			.writeHead(200, {
				'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
			})
			.end(content);
	} catch {
		response.writeHead(404).end('Not found');
	}
}).listen(PORT, '127.0.0.1', () => {
	for (const theme of names) console.log(`http://127.0.0.1:${PORT}/${theme}/`);
});
