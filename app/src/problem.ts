const TITLES = {
	address: 'This address is not valid',
	missing: 'Nothing was found at this address',
	download: 'The list could not be downloaded',
	content: 'The file was found, but it could not be read as a list',
};

/** Tells a wrong address from a file that is there and cannot be used. */
export class ListProblem extends Error {
	readonly title: string;
	constructor(
		readonly kind: keyof typeof TITLES,
		message: string,
	) {
		super(message);
		this.title = TITLES[kind];
	}
}
