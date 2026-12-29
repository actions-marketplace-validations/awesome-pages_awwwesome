/** Color math for a color chosen by the owner to stay readable in any theme. */

const toRgb = (hex: string): [number, number, number] => {
	const digits = hex.slice(1);
	const full =
		digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits;
	const value = Number.parseInt(full, 16);
	return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const toHex = (rgb: number[]) =>
	`#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

function luminance(hex: string): number {
	const [r, g, b] = toRgb(hex).map((channel) => {
		const c = channel / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast ratio of WCAG, from 1 to 21. */
export function contrast(a: string, b: string): number {
	const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
		number,
		number,
	];
	return (light + 0.05) / (dark + 0.05);
}

/** Black or white, whichever reads better over the color. */
export const textOn = (background: string) =>
	contrast('#ffffff', background) >= contrast('#111111', background)
		? '#ffffff'
		: '#111111';

/** The color itself, or the closest shade of it that is readable as text. */
export function readable(color: string, background: string, ratio = 4.5) {
	const target = textOn(background) === '#ffffff' ? 255 : 0;
	const rgb = toRgb(color);
	for (let step = 0; step < 20; step++) {
		const shade = toHex(rgb.map((c) => c + ((target - c) * step) / 20));
		if (contrast(shade, background) >= ratio) return shade;
	}
	return textOn(background);
}
