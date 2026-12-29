// Takes the pictures of the themes that the configurator shows. Needs Chrome
// and, to resize them, macOS: node scripts/thumbnails.mjs [theme...]
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { themes } from '../dist/index.js';

const CHROME =
	process.env.CHROME ??
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const run = (command, ...args) =>
	execFileSync(command, args, { stdio: 'ignore' });

const wanted = process.argv.slice(2);
const folder = await mkdtemp(path.join(tmpdir(), 'awwwesome-'));
for (const { name } of themes) {
	if (wanted.length > 0 && !wanted.includes(name)) continue;
	const out = path.join(folder, name);
	run(
		process.execPath,
		...['dist/cli.js', 'build', 'examples/awesome-list-tools'],
		...['-r', 'awesome-pages/awesome-list-tools', '-t', name, '-o', out],
	);
	const picture = path.join(out, 'picture.png');
	run(
		CHROME,
		'--headless=new',
		`--user-data-dir=${path.join(folder, 'chrome')}`,
		'--hide-scrollbars',
		'--allow-file-access-from-files',
		'--virtual-time-budget=4000',
		'--window-size=1280,800',
		`--screenshot=${picture}`,
		`file://${path.join(out, 'index.html')}`,
	);
	run(
		'sips',
		...['-z', '400', '640', '-s', 'format', 'jpeg'],
		...['-s', 'formatOptions', '80', picture],
		...['--out', `app/public/themes/${name}.jpg`],
	);
	console.log(name);
}
await rm(folder, { recursive: true, force: true });
