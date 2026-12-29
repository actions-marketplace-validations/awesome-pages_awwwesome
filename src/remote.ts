/** Whether the list is somewhere else, instead of beside the configuration. */
export const isRemote = (source: string) => /^https?:\/\//i.test(source);

/** The page of a file on GitHub is not the file: this is where it is. */
export const toRaw = (url: string) =>
	url.replace(
		/^https?:\/\/(?:www\.)?github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\/([^?#]+).*$/i,
		'https://raw.githubusercontent.com/$1/$2',
	);

/** An address that answers with a web page is a common mistake. */
export const isWebPage = (text: string) =>
	/^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)?<(?:!doctype html|html[\s>])/i.test(
		text,
	);
