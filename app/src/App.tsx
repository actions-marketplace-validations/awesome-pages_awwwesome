import { useCallback, useEffect, useState } from 'react';
import { readAddress } from './address';
import { Configurator } from './Configurator';
import { type Draft, startDraft } from './draft';
import { type Bookmarks, Import } from './Import';
import { describeList, type List, loadList } from './list';
import { Brand, Problem } from './parts';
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

/** Routes: "", "import", "configure" and "configure/<address>". */
export function App() {
	const route = useRoute();
	const [bookmarks, setBookmarks] = useSession<Bookmarks | null>(
		'bookmarks',
		null,
	);
	const [work, setWork] = useSession<Work | null>('work', null);
	const [problem, setProblem] = useState<Error>();

	const openAddress = useCallback(
		async (input: string) => {
			const address = readAddress(input);
			const list = await loadList(address);
			setWork({ list, draft: startDraft(list) });
			location.hash = `#/configure/${address.id}`;
		},
		[setWork],
	);

	const wanted = route.match(/^configure\/(.+)$/)?.[1];
	const isMissing = wanted !== undefined && work?.list.address !== wanted;
	useEffect(() => {
		if (!isMissing || !wanted) return;
		setProblem(undefined);
		openAddress(wanted).catch(setProblem);
	}, [isMissing, wanted, openAddress]);

	if (route === 'import' && bookmarks) {
		return (
			<Import
				bookmarks={bookmarks}
				onChange={setBookmarks}
				onContinue={async (markdown) => {
					const list = await describeList(markdown, 'local:README.md');
					// Going back to edit the list keeps what was already configured
					const draft =
						work && !work.list.address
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
						<Problem error={problem} />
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
				key={work.list.address ?? 'bookmarks'}
				list={work.list}
				draft={work.draft}
				onChange={(draft) => setWork({ ...work, draft })}
			/>
		);
	}

	return (
		<Start
			onAddress={openAddress}
			onBookmarks={(collection) => {
				// A list made from the previous file no longer matches
				if (work && !work.list.address) setWork(null);
				setBookmarks({ ...collection, title: 'My awesome list' });
				location.hash = '#/import';
			}}
		/>
	);
}
