import { ListProblem } from './problem';

/** A place in a repository. An empty path is the root. */
export interface Place {
	ref: string;
	path: string;
}

export type Address = {
	/** The address in its shortest form, which is also the route of the page */
	id: string;
} & (
	| {
			repository: string;
			isFile: boolean;
			/** The name of a branch may have slashes, so there can be a few */
			places: Place[];
	  }
	| { url: string }
);

const MARKDOWN = /\.(?:md|markdown|mdown|mkdn?)$/i;
const MAX_PLACES = 4;

const invalid = (message: string) => new ListProblem('address', message);

/** Accepts repositories, folders and files of GitHub, and any other file. */
export function readAddress(input: string): Address {
	const text = input.trim().replace(/^git@github\.com:/i, 'github.com/');
	if (/\s/.test(text) && !/^https?:\/\//i.test(text)) {
		throw invalid('An address has no spaces. Check what was pasted.');
	}
	const isShort = /^[\w-]+\/[\w.-]+(?:\/|$)/.test(text);
	let url: URL;
	let parts: string[];
	try {
		url = new URL(
			isShort
				? `https://github.com/${text}`
				: /^[a-z][a-z\d+.-]*:/i.test(text)
					? text
					: `https://${text}`,
		);
		parts = url.pathname.split('/').filter(Boolean);
		parts.forEach(decodeURIComponent);
	} catch {
		throw invalid(
			'Use a repository, such as github.com/awesome-pages/awesome-list-tools, or the full address of a .md file.',
		);
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') {
		throw invalid('The address must start with https://.');
	}

	const host = url.hostname.replace(/^www\./, '');
	if (host === 'github.com') return readGitHub(parts, isShort);
	if (host === 'raw.githubusercontent.com') {
		const [owner, name, ...rest] = parts;
		return readGitHub([owner ?? '', name ?? '', 'blob', ...rest], false);
	}
	if (!host.includes('.')) {
		throw invalid(
			`“${text}” is not a complete address. Use owner/repository or the full address of a .md file.`,
		);
	}
	if (parts.length === 0) {
		throw invalid(
			`This is the address of a whole website. Use the one of a .md file in ${host}.`,
		);
	}
	// A page served by HTTPS cannot download from HTTP
	url.protocol = 'https:';
	url.hash = '';
	return { id: url.href, url: url.href };
}

function readGitHub(parts: string[], isShort: boolean): Address {
	const [owner, fullName = '', view = '', ...rest] = parts;
	const name = fullName.replace(/\.git$/, '');
	if (!owner || !name) {
		throw invalid(
			'The name of the repository is missing. Use github.com/owner/repository.',
		);
	}
	const repository = `${owner}/${name}`;

	if (isShort && view && !['blob', 'tree', 'raw'].includes(view)) {
		const path = [view, ...rest].join('/');
		return {
			id: `${repository}/${path}`,
			repository,
			isFile: MARKDOWN.test(path),
			places: [{ ref: 'HEAD', path: decodeURIComponent(path) }],
		};
	}

	const isFile = view === 'blob' || view === 'raw';
	if (!isFile && view !== 'tree') {
		// The other pages of a repository, such as its issues, lead to its list
		return {
			id: repository,
			repository,
			isFile: false,
			places: [{ ref: 'HEAD', path: '' }],
		};
	}

	const isFullRef =
		rest[0] === 'refs' && (rest[1] === 'heads' || rest[1] === 'tags');
	const where = isFullRef ? rest.slice(2) : rest;
	const last = isFile ? where.length - 1 : where.length;
	const places = Array.from(
		{ length: Math.min(last, MAX_PLACES) },
		(_, index) => ({
			ref: decodeURIComponent(where.slice(0, index + 1).join('/')),
			path: decodeURIComponent(where.slice(index + 1).join('/')),
		}),
	);
	if (places.length === 0) {
		throw invalid(
			'The address is incomplete: the branch or the file is missing.',
		);
	}
	return {
		id: `${repository}/${isFile ? 'blob' : 'tree'}/${where.join('/')}`,
		repository,
		isFile,
		places,
	};
}
