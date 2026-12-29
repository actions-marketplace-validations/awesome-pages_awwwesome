import {
	type DomainV1,
	parseMarkdown,
	SiteConfigV1Schema,
} from '@awesome-pages/parser/core';
import { parse } from 'yaml';
import { type ConfigDraft, readConfig } from '../../src';
import { CONFIG_FILE, findBranch } from './github';

/** A list ready to be configured, wherever it came from. */
export interface List {
	markdown: string;
	/** For the parser, such as "github:owner/repository@HEAD:README.md" */
	source: string;
	/** Name of the file with the list */
	path: string;
	/** "owner/repository", or null for bookmarks */
	repository: string | null;
	/** Where the file goes, when there is a repository */
	branch?: string;
	/** The repository already has the file, even if it is not valid */
	hasFile?: boolean;
	links: number;
	sections: { title: string; links: number }[];
	/** What the site shows when nothing is configured */
	title: string;
	description: string;
	markers: Record<string, string>;
	hidden: string[];
	/** The configuration that the repository already has */
	existing?: ConfigDraft;
	notice?: string;
}

/** Accepts an address of GitHub or just "owner/repository". */
export function readRepository(input: string): string | null {
	const match = input
		.trim()
		.match(
			/^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:)?([\w-]+\/[\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i,
		);
	return match?.[1] ?? null;
}

async function fetchText(url: string, accept?: string) {
	const response = await fetch(url, accept ? { headers: { accept } } : {});
	return response.ok ? response.text() : null;
}

export async function loadRepository(repository: string): Promise<List> {
	const raw = `https://raw.githubusercontent.com/${repository}/HEAD/`;
	let path = 'README.md';
	let markdown = await fetchText(raw + path);
	if (markdown === null) {
		// Another name or folder: only the API knows which
		const answer = await fetch(
			`https://api.github.com/repos/${repository}/readme`,
		);
		if (answer.status === 403 || answer.status === 429) {
			throw new Error(
				'GitHub is limiting requests from your network. Try again in a few minutes.',
			);
		}
		if (!answer.ok) {
			throw new Error(
				`No README was found in ${repository}. Is the repository public?`,
			);
		}
		path = (await answer.json()).path;
		markdown = await fetchText(raw + path);
	}
	if (markdown === null) throw new Error('The README could not be downloaded.');

	const [described, yaml, branch] = await Promise.all([
		describeList(
			markdown,
			`github:${repository}@HEAD:${path}`,
			path,
			repository,
		),
		fetchText(raw + CONFIG_FILE).catch(() => null),
		findBranch(repository),
	]);
	const list = { ...described, branch, hasFile: yaml !== null };
	if (!yaml) return list;
	try {
		return { ...list, existing: readDraft(yaml) };
	} catch (error) {
		return {
			...list,
			notice: `The awwwesome.yml of this repository has a problem and was ignored. ${(error as Error).message}`,
		};
	}
}

/** The opposite of writeConfig. Throws when the file is not valid. */
export function readDraft(yaml: string): ConfigDraft {
	readConfig(yaml);
	const { read, theme, ...rest } = parse(yaml) ?? {};
	const { name = 'classic', ...settings } = theme ?? {};
	return { ...rest, ...read, theme: name, settings };
}

/** Links of a section, including the ones in its subsections. */
function countLinks(domain: DomainV1) {
	const counts = new Map<string, number>();
	const parents = new Map(domain.sections.map((s) => [s.id, s.parentId]));
	for (const item of domain.items) {
		if (!item.url) continue;
		let id: string | null | undefined = item.sectionId;
		while (id) {
			counts.set(id, (counts.get(id) ?? 0) + 1);
			id = parents.get(id);
		}
	}
	return counts;
}

export async function describeList(
	markdown: string,
	source: string,
	path = 'README.md',
	repository: string | null = null,
): Promise<List> {
	const standard = SiteConfigV1Schema.parse({}).read;
	const [everything, shown] = await Promise.all([
		parseMarkdown(markdown, { source, read: { hide: [] } }),
		parseMarkdown(markdown, { source, read: standard }),
	]);
	const links = shown.items.filter(({ url }) => url).length;
	if (links === 0) {
		throw new Error(
			'No links were found in this list. Lists written in HTML are not supported yet.',
		);
	}

	const counts = countLinks(everything);
	const titles = new Set(shown.sections.map(({ title }) => title));
	const isHidden = (id: string | null | undefined): boolean => {
		const section = everything.sections.find((s) => s.id === id);
		return section !== undefined && !titles.has(section.title);
	};
	const sections = everything.sections.flatMap(({ id, title }) => {
		const count = counts.get(id) ?? 0;
		return count > 0 ? [{ title, links: count }] : [];
	});

	return {
		markdown,
		source,
		path,
		repository,
		links,
		sections,
		title: shown.meta.title ?? '',
		description: shown.meta.description ?? '',
		markers: findMarkers(markdown, shown),
		hidden: everything.sections
			.filter(
				({ id, parentId }) =>
					isHidden(id) && !isHidden(parentId) && (counts.get(id) ?? 0) > 0,
			)
			.map(({ title }) => title),
	};
}

const MAX_MARKERS = 12;

/** The symbols of the list and, if it has a legend, what they mean. */
function findMarkers(markdown: string, domain: DomainV1) {
	const uses = new Map<string, number>();
	for (const { markers = [] } of domain.items) {
		for (const symbol of markers) uses.set(symbol, (uses.get(symbol) ?? 0) + 1);
	}
	const symbols = [...uses]
		.filter(([, count]) => count > 1)
		.sort((a, b) => b[1] - a[1])
		.slice(0, MAX_MARKERS)
		.map(([symbol]) => symbol);
	const legend = readLegend(markdown, symbols);
	// With a legend, any other symbol is just part of the text
	return legend.size > 0
		? Object.fromEntries(legend)
		: Object.fromEntries(symbols.map((symbol) => [symbol, '']));
}

/** A legend is a line without links that names two or more of the symbols. */
export function readLegend(markdown: string, symbols: string[]) {
	const labels = new Map<string, string>();
	for (const line of markdown.split('\n')) {
		if (/\]\(|https?:/.test(line)) continue;
		const found = symbols
			.map((symbol) => ({ symbol, at: line.indexOf(symbol) }))
			.filter(({ at }) => at >= 0)
			.sort((a, b) => a.at - b.at);
		if (found.length < 2) continue;

		for (const [index, { symbol, at }] of found.entries()) {
			const text = line
				.slice(at + symbol.length, found[index + 1]?.at)
				.replace(/\([^)]*\)?/g, '')
				.replace(/[*_`|]/g, '')
				.replace(/\uFE0F/g, '')
				.replace(/^[\s:=\-–—]+|[\s:;,.·•/\-–—]+$/g, '');
			if (text && text.length <= 40) {
				labels.set(symbol, text[0]?.toUpperCase() + text.slice(1));
			}
		}
		if (labels.size > 0) break;
	}
	return labels;
}
