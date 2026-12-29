import type { ZodRawShape } from 'zod';
import type { Html } from '../html';
import type { Settings } from '../settings';
import type { Site } from '../site';

export interface Theme<Extras = unknown> {
	name: string;
	description: string;
	/** Values of the common settings when the owner chooses nothing */
	defaults: Settings;
	/** Settings that only exist in this theme */
	extras: ZodRawShape;
	/** Main background in each mode, to keep the chosen color readable */
	surfaces: { light: string; dark: string };
	css: string;
	render(site: Site, settings: Settings & Extras): Html;
}
