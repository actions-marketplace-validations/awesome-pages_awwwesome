import { z } from 'zod';
import { FONT_NAMES } from './fonts';

export const hexColor = z
	.string({
		invalid_type_error:
			'must be a color between quotes, such as "#3B82F6". Without quotes, YAML reads it as a comment',
	})
	.regex(
		/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i,
		'must be a hexadecimal color, such as "#3B82F6"',
	);

/** Settings that mean the same in every theme, so that switching keeps them. */
export const commonSettings = {
	color: hexColor,
	font: z.enum(FONT_NAMES),
	mode: z.enum(['light', 'dark', 'auto']),
	groupBy: z.enum(['section', 'marker', 'none']),
	sortBy: z.enum(['original', 'name']),
};

export type Settings = z.infer<z.ZodObject<typeof commonSettings>>;
