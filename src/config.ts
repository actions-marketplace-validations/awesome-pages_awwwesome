import { SiteConfigV1Schema } from '@awesome-pages/parser/core';
import { parse } from 'yaml';
import type { z } from 'zod';
import type { Settings } from './settings';
import { findTheme, settingsSchema } from './themes';
import type { Theme } from './themes/theme';

type FileConfig = z.output<typeof SiteConfigV1Schema>;

export interface Config extends Omit<FileConfig, 'theme'> {
	theme: Theme;
	settings: Settings;
}

function check<Output>(
	schema: {
		safeParse(
			input: unknown,
		): { success: true; data: Output } | { success: false; error: z.ZodError };
	},
	input: unknown,
	prefix: string[] = [],
): Output {
	const result = schema.safeParse(input);
	if (result.success) return result.data;
	const problems = result.error.issues.map(({ path, message }) => {
		const place = [...prefix, ...path].join('.');
		return place ? `${place}: ${message}` : message;
	});
	throw new Error(problems.join('\n'));
}

/** Reads the text of awwwesome.yml. An empty file is a valid one. */
export function readConfig(yaml: string, themeName?: string): Config {
	const { theme: chosen, ...config } = check(
		SiteConfigV1Schema,
		parse(yaml) ?? {},
	);
	const theme = findTheme(themeName ?? chosen.name);
	// Settings of another theme, such as "bands", do not apply to this one
	const known = Object.fromEntries(
		Object.entries(chosen).filter(
			([key]) => theme.name === chosen.name || !isExtraOf(chosen.name, key),
		),
	);
	const settings = check(
		settingsSchema(theme),
		{ ...known, name: theme.name },
		['theme'],
	);
	return { ...config, theme, settings };
}

const isExtraOf = (themeName: string, key: string) =>
	key in findTheme(themeName).extras;
