import { type Html, html, raw } from './html';
import type { Site } from './site';

/** Search engines cut longer descriptions */
const MAX_DESCRIPTION = 160;

/** The description of the list or, without one, a summary of what is in it. */
export function describe({ title, description, items, sections }: Site) {
	const text =
		description?.replace(/\s+/g, ' ').trim() ||
		[
			`${title}: ${items.length} links`,
			sections.length > 1 &&
				` in ${sections.length} sections, such as ${sections
					.slice(0, 3)
					.map((section) => section.title)
					.join(', ')}`,
		]
			.filter(Boolean)
			.join('');
	if (text.length <= MAX_DESCRIPTION) return text;
	return `${text.slice(0, MAX_DESCRIPTION).replace(/\s+\S*$/, '')}…`;
}

/** Address of the site, always with the final slash. Throws if it is not one. */
export function toAddress(url: string): string {
	const address = new URL(url);
	if (!/^https?:$/.test(address.protocol)) {
		throw new Error(`url: "${url}" must start with https://`);
	}
	address.hash = '';
	address.search = '';
	return address.href.replace(/\/*$/, '/');
}

/** What search engines and social networks read. The same in every theme. */
export function seoTags(site: Site, url?: string): Html {
	const description = describe(site);
	const { title, repository } = site;
	const image =
		repository && `https://opengraph.githubassets.com/1/${repository}`;
	const data = {
		'@context': 'https://schema.org',
		'@type': 'CollectionPage',
		name: title,
		description,
		inLanguage: site.language,
		...(url && { url }),
		...(repository && { isBasedOn: `https://github.com/${repository}` }),
		mainEntity: { '@type': 'ItemList', numberOfItems: site.items.length },
	};
	return html`<title>${title}</title>
<meta name="description" content="${description}">
${url && html`<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
${image && html`<meta property="og:image" content="${image}">`}
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<script type="application/ld+json">${raw(JSON.stringify(data).replaceAll('<', '\\u003c'))}</script>`;
}

/** Files for search engines, which need the address of the site. */
export const seoFiles = (url: string) => ({
	'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
	<url><loc>${html`${url}`}</loc></url>
</urlset>
`,
	'robots.txt': `User-agent: *
Allow: /

Sitemap: ${url}sitemap.xml
`,
});
