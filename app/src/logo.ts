/** The logo, drawn pixel by pixel. "#" is the body, "e" the eye, "p" the pupil */
const INVADER = [
	'##........##',
	'##...##...##',
	'##..####..##',
	'###.####.###',
	'##ee####ee##',
	'##ep####ep##',
	'############',
	'############',
	'.####..####.',
	'..##....##..',
];
const LETTERS: Record<string, string[]> = {
	w: [
		'##........##',
		'##...##...##',
		'##...##...##',
		'##..####..##',
		'##..####..##',
		'##.##..##.##',
		'#####..#####',
		'####....####',
		'.##......##.',
		'.##......##.',
	],
	'!': ['##', '##', '##', '##', '##', '##', '##', '..', '##', '##'],
	a: ['.####.', '....##', '.#####', '##..##', '##..##', '.#####'],
	e: ['.####.', '##..##', '######', '##....', '##..##', '.####.'],
	s: ['.#####', '##....', '.####.', '....##', '....##', '#####.'],
	o: ['.####.', '##..##', '##..##', '##..##', '##..##', '.####.'],
	m: [
		'#########.',
		'##..##..##',
		'##..##..##',
		'##..##..##',
		'##..##..##',
		'##..##..##',
	],
};

export interface Shape {
	color: string;
	path: string;
}

function draw(
	rows: string[],
	left: number,
	top: number,
	colors: Record<string, string>,
): Shape[] {
	return Object.entries(colors).map(([symbol, color]) => ({
		color,
		path: rows
			.flatMap((row, y) =>
				[...row.matchAll(new RegExp(`${symbol}+`, 'g'))].map(
					({ 0: { length }, index }) =>
						`M${left + index} ${top + y}h${length}v1h-${length}z`,
				),
			)
			.join(''),
	}));
}

/** An invader in the shape of a "w". */
export const ICON = {
	width: 16,
	height: 16,
	shapes: [
		{
			color: '#312e81',
			path: 'M1 0h14v1h1v14h-1v1h-14v-1h-1v-14h1z',
		},
		...draw(INVADER, 2, 3, { '#': '#facc15', e: '#fff', p: '#0b1020' }),
	],
};

const HEIGHT = 10;

/** The whole name, with a color for each "w". */
export function wordmark(ink: string, colors: string[]) {
	const shapes: Shape[] = [];
	let width = 0;
	const write = (letter: string, color = ink) => {
		const rows = LETTERS[letter] ?? [];
		shapes.push(...draw(rows, width, HEIGHT - rows.length, { '#': color }));
		width += (rows[0]?.length ?? 0) + 1;
	};
	write('a');
	for (const color of colors) write('w', color);
	for (const letter of 'esome!') write(letter);
	return { width: width - 1, height: HEIGHT, shapes };
}
