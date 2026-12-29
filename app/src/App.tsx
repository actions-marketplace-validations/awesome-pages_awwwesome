import { useCallback, useEffect, useState } from 'react';
import { Configurator } from './Configurator';
import { type Draft, startDraft } from './draft';
import { type Bookmarks, Import } from './Import';
import {
	describeList,
	type List,
	loadRepository,
	readRepository,
} from './list';
import { Brand } from './parts';
import { Start } from './Start';
import { useSession } from './useSession';

const readRoute = () => location.hash.replace(/^#\/?/, '');

function useRoute() {
	const [route, setRoute] = useState(readRoute);
	useEffect(() => {
		const update = () => {
			setRoute(readRoute());
			window.scrollTo(0, 0);
		};
		window.addEventListener('hashchange', update);
		return () => window.removeEventListener('hashchange', update);
	}, []);
	return route;
}

interface Work {
	list: List;
	draft: Draft;
}

/** Routes: "", "import", "configure" and "configure/owner/repository". */
export function App() {
	const route = useRoute();
	const [bookmarks, setBookmarks] = useSession<Bookmarks | null>(
		'bookmarks',
		null,
	);
	const [work, setWork] = useSession<Work | null>('work', null);
	const [problem, setProblem] = useState('');

	const openRepository = useCallback(
		async (input: string) => {
			const repository = readRepository(input);
			if (!repository) {
				throw new Error(
					'Use the address of a repository, such as github.com/teles/awesome-seo.',
				);
			}
			const list = await loadRepository(repository);
			setWork({ list, draft: startDraft(list) });
			location.hash = `#/configure/${repository}`;
		},
		[setWork],
	);

	const wanted = route.match(/^configure\/(.+)$/)?.[1];
	const isMissing = wanted !== undefined && work?.list.repository !== wanted;
	useEffect(() => {
		if (!isMissing || !wanted) return;
		setProblem('');
		openRepository(wanted).catch((error: Error) => setProblem(error.message));
	}, [isMissing, wanted, openRepository]);

	if (route === 'import' && bookmarks) {
		return (
			<Import
				bookmarks={bookmarks}
				onChange={setBookmarks}
				onContinue={async (markdown) => {
					const list = await describeList(markdown, 'local:README.md');
					// Going back to edit the list keeps what was already configured
					const draft =
						work && !work.list.repository
							? {
									...work.draft,
									title:
										work.draft.title === work.list.title
											? list.title
											: work.draft.title,
								}
							: startDraft(list);
					setWork({ list, draft });
					location.hash = '#/configure';
				}}
			/>
		);
	}

	if (isMissing) {
		return (
			<main className="wide waiting">
				<Brand />
				{problem ? (
					<>
						<p className="problem" role="alert">
							{problem}
						</p>
						<a href="#/">Choose another list</a>
					</>
				) : (
					<p>Loading {wanted}…</p>
				)}
			</main>
		);
	}

	if (route.startsWith('configure') && work) {
		return (
			<Configurator
				key={work.list.repository ?? 'bookmarks'}
				list={work.list}
				draft={work.draft}
				onChange={(draft) => setWork({ ...work, draft })}
			/>
		);
	}

	return (
		<Start
			onRepository={openRepository}
			onBookmarks={(collection) => {
				// A list made from the previous file no longer matches
				if (work && !work.list.repository) setWork(null);
				setBookmarks({ ...collection, title: 'My awesome list' });
				location.hash = '#/import';
			}}
		/>
	);
}
