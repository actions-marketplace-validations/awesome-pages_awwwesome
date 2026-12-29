import { parseMarkdown } from '@awesome-pages/parser/core';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import {
	findDuplicates,
	isPublic,
	readBookmarks,
	toMarkdown,
	within,
} from '../app/src/bookmarks';
import { draftToYaml, startDraft } from '../app/src/draft';
import { addressToAdd } from '../app/src/github';
import {
	describeList,
	readDraft,
	readLegend,
	readRepository,
} from '../app/src/list';
import { readConfig, renderSite } from '../src';

beforeAll(() => {
	globalThis.DOMParser = new JSDOM('').window.DOMParser;
});

const FILE = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1" PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
    <DL><p>
        <DT><H3>Design</H3>
        <DL><p>
            <DT><A HREF="https://a.dev/">A &amp; [B] *x*</A>
            <DD>Some_text_here
            <DT><H3>Color</H3>
            <DL><p>
                <DT><A HREF="https://c.dev/x_(y)?a=1&amp;b=2">C</A>
            </DL><p>
            <DT><A HREF="http://www.a.dev">A again</A>
        </DL><p>
        <DT><A HREF="https://loose.dev">Loose</A>
        <DT><A HREF="http://localhost:3000">Local</A>
        <DT><A HREF="javascript:alert(1)">Bookmarklet</A>
    </DL><p>
</DL><p>`;

const everything = () => {
	const collection = readBookmarks(FILE);
	return {
		...collection,
		links: collection.links.map((link) => ({ ...link, included: true })),
	};
};

describe('bookmarks', () => {
	it('should read folders and links, starting with none included', () => {
		const { folders, links, skipped } = readBookmarks(FILE);

		expect(folders.map(({ title, depth }) => [title, depth])).toEqual([
			['Design', 0],
			['Color', 1],
			['Others', 0],
		]);
		expect(links.map(({ title, folder }) => [title, folder])).toEqual([
			['A & [B] *x*', 'f0'],
			['C', 'f1'],
			['A again', 'f0'],
			['Loose', 'f2'],
		]);
		expect(links[0]?.description).toBe('Some_text_here');
		expect(links.some(({ included }) => included)).toBe(false);
		expect(skipped).toBe(2);
		expect([...within(folders, 'f0')]).toEqual(['f0', 'f1']);
	});

	it.each([
		['https://example.com', true],
		['http://192.168.0.1/admin', false],
		['http://router/', false],
		['https://user:secret@example.com', false],
		['chrome://settings', false],
		['file:///Users/me/a.pdf', false],
	])('should tell whether %s is public', (url, expected) => {
		expect(isPublic(url)).toBe(expected);
	});

	it('should find repeated addresses', () => {
		expect(
			findDuplicates(everything().links).map((group) =>
				group.map(({ title }) => title),
			),
		).toEqual([['A & [B] *x*', 'A again']]);
	});

	it('should write a list that the parser reads back unchanged', async () => {
		const markdown = toMarkdown('My <list>', everything());
		const { meta, sections, items } = await parseMarkdown(markdown, {
			source: 'local:README.md',
		});

		expect(meta.title).toBe('My <list>');
		expect(sections.map(({ title, depth }) => [title, depth])).toEqual([
			['Design', 0],
			['Color', 1],
			['Others', 0],
		]);
		expect(
			items.map(({ title, url, description }) => [title, url, description]),
		).toEqual([
			['A & [B] *x*', 'https://a.dev/', 'Some_text_here'],
			['A again', 'http://www.a.dev', null],
			['C', 'https://c.dev/x_%28y%29?a=1&b=2', null],
			['Loose', 'https://loose.dev', null],
		]);
	});

	it('should read back what the site exports', async () => {
		const collection = everything();
		collection.links = collection.links.slice(0, 2);
		const { html } = await renderSite(
			toMarkdown('L', collection),
			readConfig(''),
			'local:README.md',
		);
		expect(html).toContain('A &amp; [B] *x*');
	});
});

describe('repositories', () => {
	it.each([
		'teles/awesome-seo',
		'github.com/teles/awesome-seo',
		'https://github.com/teles/awesome-seo/',
		'https://github.com/teles/awesome-seo/blob/main/README.md?plain=1#x',
		'git@github.com:teles/awesome-seo.git',
	])('should understand %s', (input) => {
		expect(readRepository(input)).toBe('teles/awesome-seo');
	});

	it.each(['', 'teles', 'https://gitlab.com/a/b', 'https://example.com'])(
		'should refuse "%s"',
		(input) => expect(readRepository(input)).toBeNull(),
	);
});

describe('add to the repository', () => {
	const yaml = 'title: "A & B #1"\ntheme:\n  name: wada\n';

	it('should open a new file already filled in', () => {
		const url = new URL(addressToAdd('o/r', 'main', yaml, false));

		expect(url.origin + url.pathname).toBe('https://github.com/o/r/new/main');
		expect(url.searchParams.get('filename')).toBe('awwwesome.yml');
		expect(url.searchParams.get('value')).toBe(yaml);
	});

	it('should open the editor of a file that exists', () => {
		expect(addressToAdd('o/r', 'feat/a#1', yaml, true)).toBe(
			'https://github.com/o/r/edit/feat/a%231/awwwesome.yml',
		);
	});
});

const LIST = `# My list

A list

**Legend:** 🔓 open source · 💰 paid (plans)

## Tools
- [A](https://a.dev) - Text 🔓
- [B](https://b.dev) - Text 🔓
- [C](https://c.dev) - Text 💰
- [D](https://d.dev) - Text 💰
## License
- [CC0](https://cc.dev)
`;

describe('configuration', () => {
	const load = () => describeList(LIST, 'github:o/r@HEAD:README.md');

	it('should learn from the list what it can', async () => {
		expect(await load()).toMatchObject({
			title: 'My list',
			description: 'A list',
			links: 4,
			markers: { '🔓': 'Open source', '💰': 'Paid' },
			hidden: ['License'],
			sections: [
				{ title: 'Tools', links: 4 },
				{ title: 'License', links: 1 },
			],
		});
	});

	it('should not take an item for a legend', () => {
		expect(readLegend('- [X](https://x.dev) 🔓 💰', ['🔓', '💰']).size).toBe(0);
	});

	it('should write only what differs from the defaults', async () => {
		const list = await load();
		const draft = { ...startDraft(list), markers: [] };

		expect(draftToYaml(draft, list)).toBe('theme:\n  name: classic\n');
		expect(
			draftToYaml(
				{
					...draft,
					title: 'Other',
					theme: 'guide',
					// The green is already the color of the guide, and icon is not its
					settings: { color: '#0F6B4F', mode: 'dark', icon: '🔍' },
				},
				list,
			),
		).toBe('title: Other\ntheme:\n  name: guide\n  mode: dark\n');
	});

	it('should show again a section hidden by default', async () => {
		const list = await load();
		const yaml = draftToYaml({ ...startDraft(list), hide: [] }, list);
		const { links } = await renderSite(LIST, readConfig(yaml), list.source);

		expect(links).toBe(5);
	});

	it('should open the file it wrote', async () => {
		const list = await load();
		const draft = {
			...startDraft(list),
			title: 'Other',
			theme: 'poster',
			settings: { color: '#123456', bands: ['#ff0000', '#00ff00'] },
		};
		const yaml = draftToYaml(draft, list);

		expect(startDraft({ ...list, existing: readDraft(yaml) })).toEqual(draft);
		expect(() => readDraft('theme: { name: neon }')).toThrow('neon');
	});
});
