import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { contrast, readable, textOn } from '../src/color';
import { readConfig } from '../src/config';
import { renderSite } from '../src/render';
import { themes } from '../src/themes';

const LIST = `# My list

A list of <b>things</b>

## Tools
### Editors
- [Zed](https://zed.dev) - Fast **editor** & more. 🔓
- [Ace](https://ace.dev) - Uses [Node](https://node.dev). 🔓 💰
## Reading
- [Blog](https://blog.dev) - Café stories.
- Only text
`;
const SOURCE = 'github:owner/list@HEAD:README.md';
const MARKERS = 'read:\n  markers: { "🔓": Open source, "💰": Paid }\n';

const page = async (yaml = '', list = LIST) => {
	const { html } = await renderSite(list, readConfig(yaml), SOURCE);
	return new JSDOM(html, {
		runScripts: 'dangerously',
		url: 'https://owner.github.io/list/',
		pretendToBeVisual: true,
		beforeParse(window) {
			Object.assign(window, {
				matchMedia: () => ({ matches: true, addEventListener() {} }),
				IntersectionObserver: class {
					observe() {}
				},
			});
		},
	}).window.document;
};

const names = (document: Document) =>
	[...document.querySelectorAll<HTMLElement>('[data-item]')]
		.filter((item) => !item.closest('[hidden]'))
		.map((item) => item.dataset.name);

const search = (document: Document, text: string) => {
	const input = document.querySelector<HTMLInputElement>('[data-search]');
	if (!input) throw new Error('no search');
	input.value = text;
	const { Event } = document.defaultView as unknown as {
		Event: typeof globalThis.Event;
	};
	input.dispatchEvent(new Event('input'));
};

describe.each(themes.map(({ name }) => name))('theme %s', (theme) => {
	const yaml = `${MARKERS}theme:\n  name: ${theme}\n`;

	it('should show every link of the list', async () => {
		const document = await page(yaml);

		expect(document.title).toBe('My list');
		expect(document.querySelector('h1')?.textContent).toBe('My list');
		expect(names(document)).toEqual(['Zed', 'Ace', 'Blog']);
		expect(
			document.querySelector('[data-item] a[href="https://zed.dev"]'),
		).toBeTruthy();
		expect(document.querySelector('[data-item] strong')?.textContent).toBe(
			'editor',
		);
		for (const script of document.querySelectorAll('script')) script.remove();
		expect(document.body.textContent).not.toMatch(/undefined|\[object|&amp;/);
	});

	it.each(['section', 'marker', 'none'])(
		'should group by %s',
		async (groupBy) => {
			const document = await page(`${yaml}  groupBy: ${groupBy}\n`);
			const titles = [
				...document.querySelectorAll('main h2, main section h3'),
			].map((title) => title.textContent);

			const has = (text: string) =>
				titles.some((title) => title?.includes(text));
			expect([has('Reading'), has('Others')]).toEqual([
				groupBy === 'section',
				groupBy === 'marker',
			]);
			expect(new Set(names(document))).toEqual(new Set(['Zed', 'Ace', 'Blog']));
		},
	);

	it('should search and filter', async () => {
		const document = await page(yaml);

		search(document, 'cafe');
		expect(names(document)).toEqual(['Blog']);
		expect(document.querySelector('[data-count]')?.textContent).toBe(
			'1 of 3 links',
		);

		search(document, 'nothing like this');
		expect(document.querySelector<HTMLElement>('[data-empty]')?.hidden).toBe(
			false,
		);

		document.querySelector<HTMLElement>('[data-clear]')?.click();
		expect(names(document)).toHaveLength(3);

		document.querySelector<HTMLElement>('[data-marker="1"]')?.click();
		expect(names(document)).toEqual(['Ace']);
	});

	it('should apply every common setting', async () => {
		const document = await page(
			`theme: { name: ${theme}, color: "#abc", font: inter, mode: auto, sortBy: name, groupBy: none }`,
		);

		expect(document.documentElement.dataset.mode).toBeUndefined();
		expect(document.head.innerHTML).toContain('--accent:#abc');
		expect(document.head.innerHTML).toContain('scroll-behavior');
		expect(names(document)).toEqual(['Ace', 'Blog', 'Zed']);
	});

	it('should keep the chosen color readable', async () => {
		const { surfaces } = themes.find(({ name }) => name === theme) ?? {};
		for (const color of ['#ffff00', '#000000', '#3b82f6', '#777777']) {
			for (const surface of Object.values(surfaces ?? {})) {
				expect(
					contrast(readable(color, surface), surface),
				).toBeGreaterThanOrEqual(4.5);
			}
			expect(contrast(textOn(color), color)).toBeGreaterThanOrEqual(4.4);
		}
	});
});

/** Opens the dialog, chooses and returns what would be downloaded. */
const exportFrom = async (document: Document, folders = true) => {
	const window = document.defaultView as unknown as Window & typeof globalThis;
	const dialog = document.querySelector('dialog') as HTMLDialogElement;
	const files: Blob[] = [];
	window.URL.createObjectURL = (file) => {
		files.push(file as Blob);
		return '#';
	};
	window.URL.revokeObjectURL = () => {};
	dialog.showModal ??= () => {};
	document.querySelector<HTMLElement>('[data-export]')?.click();
	const scope = dialog.querySelector('[data-export-scope]') as HTMLElement;
	const box = dialog.querySelector('[name="folders"]') as HTMLInputElement;
	box.checked = folders;
	const isFiltered = !scope.hidden;
	dialog.querySelector('form')?.dispatchEvent(
		Object.assign(new window.Event('submit', { cancelable: true }), {
			submitter: dialog.querySelector('[value="download"]'),
		}),
	);
	const reader = new window.FileReader();
	const text = await new Promise<string>((resolve) => {
		reader.onload = () => resolve(String(reader.result));
		reader.readAsText(files[0] as Blob);
	});
	return { text, isFiltered };
};

const outline = (text: string) =>
	text
		.split('\n')
		.filter((line) => line.includes('<DT>'))
		.map((line) => line.replace(/<[^>]+>/g, ''));

describe('export to bookmarks', () => {
	it.each(themes.map(({ name }) => name))(
		'should export every link once from the theme %s',
		async (theme) => {
			for (const groupBy of ['section', 'marker', 'none']) {
				const { text, isFiltered } = await exportFrom(
					await page(
						`${MARKERS}theme: { name: ${theme}, groupBy: ${groupBy} }`,
					),
				);
				expect(isFiltered).toBe(false);
				expect(outline(text)).toEqual([
					'    My list',
					'        Tools',
					'            Editors',
					'                Zed',
					'                Ace',
					'        Reading',
					'            Blog',
				]);
				expect(text).toContain('<DT><A HREF="https://ace.dev">Ace</A>');
				expect(text.match(/<DL>/g)).toHaveLength(5);
				expect(text.match(/<\/DL>/g)).toHaveLength(5);
			}
		},
	);

	it('should export only the filtered links, without folders', async () => {
		const document = await page();
		search(document, 'cafe');
		const { text, isFiltered } = await exportFrom(document, false);

		expect(isFiltered).toBe(true);
		expect(outline(text)).toEqual(['    My list', '        Blog']);
	});

	it('should escape titles and addresses', async () => {
		const { text } = await exportFrom(
			await page(
				'',
				'# L\n## </script><b>A & B\n- [C &lt; "D"](https://d.dev/?a=1&b=2)',
			),
		);

		expect(text).toContain(
			'<DT><A HREF="https://d.dev/?a=1&amp;b=2">C &lt; &quot;D&quot;</A>',
		);
		expect(text).toContain('<DT><H3>A &amp; B</H3>');
	});
});

it('should sort by name on request in the classic theme', async () => {
	const document = await page();
	const select = document.querySelector<HTMLSelectElement>('[data-sort]');
	if (!select) throw new Error('no sort');
	select.value = 'name';
	const { Event } = document.defaultView as unknown as {
		Event: typeof globalThis.Event;
	};
	select.dispatchEvent(new Event('change'));

	expect(names(document)).toEqual(['Ace', 'Blog', 'Zed']);
});

it('should not run anything written in the list', async () => {
	const { html } = await renderSite(
		`# <script>alert(1)</script> "x"

## A</style><script>alert(2)</script>
- [<img src=x onerror=alert(3)>B"onclick="alert(4)](https://b.dev) - \`<script>alert(5)</script>\` [x](javascript:alert(6))`,
		readConfig('title: "</title><script>alert(7)</script>"'),
		SOURCE,
	);
	const { document } = new JSDOM(html).window;

	expect(document.querySelectorAll('script')).toHaveLength(3);
	expect(
		document.querySelectorAll('[onclick], [onerror], [href^="javascript"]'),
	).toHaveLength(0);
});

describe('configuration', () => {
	it('should work without a file', () => {
		const { theme, settings } = readConfig('');
		expect([theme.name, settings.mode]).toEqual(['classic', 'dark']);
	});

	it.each([
		['theme: { name: neon }', 'Use classic, guide, terminal, poster'],
		['theme:\n  color: #fff', 'between quotes'],
		['theme: { colour: "#fff" }', "'colour'"],
		['theme: { groupBy: color }', 'theme.groupBy'],
		['theme: { name: guide, bands: ["#fff"] }', "'bands'"],
	])('should explain what is wrong in %j', (yaml, message) => {
		expect(() => readConfig(yaml)).toThrow(message);
	});

	it('should keep the common settings when switching themes', () => {
		const yaml = 'theme: { name: classic, icon: "🔍", color: "#123456" }';
		expect(readConfig(yaml, 'poster').settings).toMatchObject({
			name: 'poster',
			color: '#123456',
			font: 'archivo',
		});
	});
});
