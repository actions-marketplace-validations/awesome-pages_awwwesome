import { stringify } from 'yaml';
import { findTheme } from './themes';

/** What was chosen, whether or not it differs from the defaults. */
export interface ConfigDraft {
	source?: string;
	title?: string;
	description?: string;
	markers?: Record<string, string>;
	hide?: string[];
	theme: string;
	/** Settings of any theme: the ones that do not apply are left out */
	settings: Record<string, unknown>;
}

const COMMON = ['color', 'font', 'mode', 'groupBy', 'sortBy'] as const;

/** Writes awwwesome.yml with only what differs from the defaults. */
export function writeConfig(draft: ConfigDraft): string {
	const theme = findTheme(draft.theme);
	const settings: Record<string, unknown> = {};
	for (const key of [...COMMON, ...Object.keys(theme.extras)]) {
		const value = draft.settings[key];
		const standard = (theme.defaults as Record<string, unknown>)[key];
		if (value === undefined || value === '') continue;
		if (String(value).toLowerCase() === String(standard)) continue;
		settings[key] = value;
	}

	const markers = Object.entries(draft.markers ?? {});
	const read = {
		...(draft.hide && { hide: draft.hide }),
		...(markers.length > 0 && { markers: Object.fromEntries(markers) }),
	};
	return stringify({
		...(draft.source &&
			draft.source !== 'README.md' && { source: draft.source }),
		...(draft.title && { title: draft.title }),
		...(draft.description && { description: draft.description }),
		...(Object.keys(read).length > 0 && { read }),
		theme: { name: theme.name, ...settings },
	});
}
