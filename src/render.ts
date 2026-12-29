import { parseMarkdown } from '@awesome-pages/parser/core';
import client from './client/client.js?raw';
import head from './client/head.js?raw';
import { readable, textOn } from './color';
import type { Config } from './config';
import { FONTS, type FontFile, fontFaces, fontFiles } from './fonts';
import { html, raw } from './html';
import { toSite } from './site';
import baseCss from './themes/base.css?raw';
import { exportDialog } from './themes/parts';

export interface RenderedSite {
	/** The whole page, with its styles and scripts */
	html: string;
	/** Files that the page expects to find beside it */
	fonts: FontFile[];
	links: number;
}

/** Turns the text of a list into a page. Runs in Node.js and in the browser. */
export async function renderSite(
	markdown: string,
	{ theme, settings, title, description, read }: Config,
	/** Such as "github:owner/repository@HEAD:README.md" */
	source: string,
	/** Address of the folder with the fonts, when it is not beside the page */
	fontsBase = '',
): Promise<RenderedSite> {
	const domain = await parseMarkdown(markdown, { source, read });
	const site = toSite(domain, settings, { title, description });

	const { color } = settings;
	const variables = [
		`--font:${FONTS[settings.font].stack}`,
		`--accent:${color}`,
		`--on-accent:${textOn(color)}`,
		`--accent-ink:light-dark(${readable(color, theme.surfaces.light)},${readable(color, theme.surfaces.dark)})`,
	].join(';');
	const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${color}"/><path d="M9 11h14M9 16h14M9 21h9" stroke="${textOn(color)}" stroke-width="2.5" stroke-linecap="round"/></svg>`;

	const page = html`<!doctype html>
<html lang="${site.language}" ${settings.mode !== 'auto' && html`data-mode="${settings.mode}"`}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${site.title}</title>
${
	site.description &&
	html`<meta name="description" content="${site.description}">
<meta property="og:description" content="${site.description}">`
}
<meta property="og:title" content="${site.title}">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<script>${raw(head)}</script>
<style>${raw(fontFaces(settings.font, fontsBase) + baseCss)}:root{${raw(variables)}}${raw(theme.css)}</style>
</head>
<body>
${theme.render(site, settings)}
${exportDialog(site)}
<script>${raw(client)}</script>
</body>
</html>
`;

	return {
		html: page.value,
		fonts: fontFiles(settings.font),
		links: site.items.length,
	};
}
