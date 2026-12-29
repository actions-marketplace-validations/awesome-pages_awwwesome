// Writes the files of the logo from app/src/logo.ts. Needs Chrome and Node 22.18
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICON, wordmark } from '../app/src/logo.ts';

const CHROME =
	process.env.CHROME ??
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PUBLIC = 'app/public';

const toSvg = ({ width, height, shapes }, scale = 1) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * scale}" height="${height * scale}" shape-rendering="crispEdges">${shapes
		.map(({ color, path }) => `<path fill="${color}" d="${path}"/>`)
		.join('')}</svg>\n`;

const dark = wordmark('#f8fafc', ['#22d3ee', '#f472b6', '#facc15']);
const light = wordmark('#0f172a', ['#0891b2', '#db2777', '#d97706']);
await writeFile(`${PUBLIC}/icon.svg`, toSvg(ICON, 2));
await writeFile(`${PUBLIC}/logo-dark.svg`, toSvg(dark, 4));
await writeFile(`${PUBLIC}/logo-light.svg`, toSvg(light, 4));

const folder = await mkdtemp(path.join(tmpdir(), 'awwwesome-'));
async function picture(name, width, height, body) {
	const page = path.join(folder, 'page.html');
	await writeFile(
		page,
		`<!doctype html><meta charset="utf-8"><style>body{margin:0}svg{display:block}</style>${body}`,
	);
	execFileSync(
		CHROME,
		[
			'--headless=new',
			`--user-data-dir=${path.join(folder, 'chrome')}`,
			'--hide-scrollbars',
			'--force-device-scale-factor=1',
			'--virtual-time-budget=2000',
			`--window-size=${width},${height}`,
			`--screenshot=${path.resolve(name)}`,
			`file://${page}`,
		],
		{ stdio: 'ignore' },
	);
}

// iOS rounds the corners itself, so the background has to be a full square
const square = {
	...ICON,
	shapes: [{ color: '#312e81', path: 'M0 0h16v16h-16z' }, ...ICON.shapes],
};
await picture(`${PUBLIC}/apple-touch-icon.png`, 192, 192, toSvg(square, 12));
await picture(`${PUBLIC}/avatar.png`, 512, 512, toSvg(square, 32));

const font = await readFile(
	fileURLToPath(
		import.meta.resolve(
			'@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
		),
	),
	'base64',
);
await picture(
	`${PUBLIC}/og.png`,
	1200,
	630,
	`<style>@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${font})}
body{box-sizing:border-box;height:630px;padding:104px 84px;background:radial-gradient(ellipse at 10% 0,#1e1b4b,transparent 65%),#020617;color:#f8fafc}
h1{margin:104px 0 0;font:700 92px/1.05 Inter;letter-spacing:-.04em}</style>
<div style="display:flex;align-items:center;gap:36px">${toSvg(ICON, 9)}${toSvg(dark, 9)}</div><h1>Turn an awesome<br>list into a website</h1>`,
);
await rm(folder, { recursive: true, force: true });
