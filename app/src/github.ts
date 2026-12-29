export const CONFIG_FILE = 'awwwesome.yml';

/** GitHub needs the real name of the branch: "HEAD" is not accepted there. */
export async function findBranch(repository: string): Promise<string> {
	try {
		const answer = await fetch(`https://api.github.com/repos/${repository}`);
		if (answer.ok) return (await answer.json()).default_branch;
	} catch {}
	// The API limits requests by network, and the files do not
	for (const branch of ['main', 'master']) {
		const answer = await fetch(
			`https://raw.githubusercontent.com/${repository}/${branch}/README.md`,
			{ method: 'HEAD' },
		).catch(() => null);
		if (answer?.ok) return branch;
	}
	return 'main';
}

/**
 * Page of GitHub that adds the file, already filled in. An existing file opens
 * as it is, because GitHub only accepts the content of new ones. Those who
 * cannot write to the repository are offered a fork and a pull request.
 */
export function addressToAdd(
	repository: string,
	branch: string,
	yaml: string,
	exists: boolean,
): string {
	const path = branch.split('/').map(encodeURIComponent).join('/');
	const base = `https://github.com/${repository}`;
	if (exists) return `${base}/edit/${path}/${CONFIG_FILE}`;
	const query = new URLSearchParams({ filename: CONFIG_FILE, value: yaml });
	return `${base}/new/${path}?${query}`;
}
