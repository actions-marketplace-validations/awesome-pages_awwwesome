export interface Folder {
	id: string;
	title: string;
	parent: string | null;
	depth: number;
}

export interface Bookmark {
	id: string;
	folder: string;
	title: string;
	url: string;
	description: string;
	included: boolean;
}

export interface Collection {
	folders: Folder[];
	links: Bookmark[];
	/** Addresses that only work in the computer or in the browser of its owner */
	skipped: number;
}

/** Local and internal addresses mean nothing to who reads a public list. */
export function isPublic(address: string): boolean {
	try {
		const { protocol, hostname, username } = new URL(address);
		return (
			/^https?:$/.test(protocol) &&
			!username &&
			hostname.includes('.') &&
			!/^(?:127|10|0|192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01]))\./.test(
				hostname,
			) &&
			!/\.(?:local|localhost|internal|lan|test)$/.test(hostname)
		);
	} catch {
		return false;
	}
}

const clean = (text: string | null | undefined) =>
	(text ?? '').replace(/\s+/g, ' ').trim();

/** Reads the file that browsers export. Nothing in it is run or fetched. */
export function readBookmarks(file: string): Collection {
	const root = new DOMParser()
		.parseFromString(file, 'text/html')
		.querySelector('dl');
	if (!root) throw new Error('This is not a bookmarks file.');

	const folders: Folder[] = [];
	const links: Bookmark[] = [];
	const loose: Omit<Bookmark, 'id' | 'folder'>[] = [];
	let skipped = 0;

	const walk = (list: Element, folder: Folder | null) => {
		for (const entry of list.children) {
			if (entry.tagName !== 'DT') continue;
			const nested = entry.querySelector(':scope > dl');
			const heading = entry.querySelector(':scope > h3');
			if (nested) {
				// The bookmarks bar is a place of the browser, not a subject
				if (heading?.hasAttribute('personal_toolbar_folder')) {
					walk(nested, folder);
					continue;
				}
				const child: Folder = {
					id: `f${folders.length}`,
					title: clean(heading?.textContent) || 'Untitled',
					parent: folder?.id ?? null,
					depth: folder ? folder.depth + 1 : 0,
				};
				folders.push(child);
				walk(nested, child);
				continue;
			}

			const anchor = entry.querySelector(':scope > a');
			if (!anchor) continue;
			const url = anchor.getAttribute('href') ?? '';
			if (!isPublic(url)) {
				skipped++;
				continue;
			}
			// Firefox writes the description in the next element
			const next = entry.nextElementSibling;
			const link = {
				title: clean(anchor.textContent) || new URL(url).hostname,
				url,
				description: next?.tagName === 'DD' ? clean(next.textContent) : '',
				included: false,
			};
			if (folder) {
				links.push({ ...link, id: `l${links.length}`, folder: folder.id });
			} else loose.push(link);
		}
	};
	walk(root, null);

	if (loose.length > 0) {
		const id = `f${folders.length}`;
		folders.push({ id, title: 'Others', parent: null, depth: 0 });
		for (const link of loose) {
			links.push({ ...link, id: `l${links.length}`, folder: id });
		}
	}
	return { folders, links, skipped };
}

/** The folder and everything inside it. */
export function within(folders: Folder[], id: string): Set<string> {
	const ids = new Set([id]);
	// Children always come after their parents
	for (const folder of folders) {
		if (folder.parent && ids.has(folder.parent)) ids.add(folder.id);
	}
	return ids;
}

const addressKey = (url: string) =>
	url
		.replace(/^https?:\/\/(?:www\.)?/i, '')
		.replace(/#.*$/, '')
		.replace(/\/$/, '');

/** Included links that repeat the address of another, group after group. */
export function findDuplicates(links: Bookmark[]): Bookmark[][] {
	const groups = new Map<string, Bookmark[]>();
	for (const link of links) {
		if (!link.included) continue;
		const key = addressKey(link.url);
		groups.set(key, [...(groups.get(key) ?? []), link]);
	}
	return [...groups.values()].filter((group) => group.length > 1);
}

const escapeText = (text: string) =>
	clean(text).replace(/[\\`*_[\]<>~|&]/g, '\\$&');

const escapeUrl = (url: string) =>
	url.replace(/[()<>\s\\]/g, (char) =>
		`%${char.charCodeAt(0).toString(16).padStart(2, '0')}`.toUpperCase(),
	);

/** Writes the included links as an awesome list. */
export function toMarkdown(
	title: string,
	{ folders, links }: Pick<Collection, 'folders' | 'links'>,
): string {
	const included = links.filter((link) => link.included);
	const blocks = [`# ${escapeText(title) || 'My awesome list'}`];
	for (const folder of folders) {
		const inside = within(folders, folder.id);
		if (!included.some((link) => inside.has(link.folder))) continue;

		blocks.push(
			`${'#'.repeat(Math.min(folder.depth + 2, 6))} ${escapeText(folder.title)}`,
		);
		const own = included.filter((link) => link.folder === folder.id);
		if (own.length === 0) continue;
		blocks.push(
			own
				.map(({ title, url, description }) => {
					const text = escapeText(description);
					return `- [${escapeText(title)}](${escapeUrl(url)})${text && ` - ${text}`}`;
				})
				.join('\n'),
		);
	}
	return `${blocks.join('\n\n')}\n`;
}
