import { z } from 'zod';
import { commonSettings, type Settings } from '../settings';
import { classic } from './classic';
import { guide } from './guide';
import { poster } from './poster';
import { terminal } from './terminal';
import type { Theme } from './theme';

/** In the order they are offered. The first one is the default. */
export const themes = [classic, guide, terminal, poster] as Theme[];

export function findTheme(name: string): Theme {
	const theme = themes.find((candidate) => candidate.name === name);
	if (!theme) {
		const names = themes.map((candidate) => candidate.name).join(', ');
		throw new Error(`theme.name: "${name}" does not exist. Use ${names}`);
	}
	return theme;
}

/** Settings accepted by a theme: the common ones and its own. */
export const settingsSchema = ({ defaults, extras }: Theme) =>
	z
		.object({
			name: z.string(),
			color: commonSettings.color.default(defaults.color),
			font: commonSettings.font.default(defaults.font),
			mode: commonSettings.mode.default(defaults.mode),
			groupBy: commonSettings.groupBy.default(defaults.groupBy),
			sortBy: commonSettings.sortBy.default(defaults.sortBy),
			...extras,
		})
		.strict() as unknown as z.ZodType<Settings, z.ZodTypeDef, unknown>;
