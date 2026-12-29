import { useMemo, useState } from 'react';
import {
	type Bookmark,
	type Collection,
	findDuplicates,
	toMarkdown,
	within,
} from './bookmarks';
import { download } from './files';
import { Brand, CopyButton, Field, Footer, ModeToggle } from './parts';

export interface Bookmarks extends Collection {
	title: string;
}

const PAGE = 60;
const REPEATED = 'repeated';

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export function Import({
	bookmarks,
	onChange,
	onContinue,
}: {
	bookmarks: Bookmarks;
	onChange(bookmarks: Bookmarks): void;
	onContinue(markdown: string): void;
}) {
	const { folders, links, skipped, title } = bookmarks;
	const [selected, setSelected] = useState(folders[0]?.id ?? '');
	const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
	const [limit, setLimit] = useState(PAGE);

	const inside = useMemo(
		() => new Map(folders.map(({ id }) => [id, within(folders, id)])),
		[folders],
	);
	const markdown = useMemo(
		() => toMarkdown(title, { folders, links }),
		[title, folders, links],
	);
	const duplicates = useMemo(() => findDuplicates(links), [links]);
	const included = links.filter((link) => link.included).length;
	const repeated = duplicates.reduce((sum, group) => sum + group.length - 1, 0);

	const update = (
		applies: (link: Bookmark) => boolean,
		change: Partial<Bookmark>,
	) =>
		onChange({
			...bookmarks,
			links: links.map((link) =>
				applies(link) ? { ...link, ...change } : link,
			),
		});

	const show = (id: string) => {
		setSelected(id);
		setLimit(PAGE);
	};

	const isVisible = (parent: string | null): boolean => {
		if (!parent) return true;
		const folder = folders.find(({ id }) => id === parent);
		return open.has(parent) && isVisible(folder?.parent ?? null);
	};

	const isRepeated = selected === REPEATED && duplicates.length > 0;
	const shown = isRepeated
		? duplicates.flat()
		: links.filter((link) => link.folder === selected);
	const heading = isRepeated
		? 'Duplicate links'
		: folders.find(({ id }) => id === selected)?.title;

	return (
		<>
			<header className="hero small">
				<div className="wide">
					<div className="bar">
						<Brand />
						<ModeToggle />
					</div>
					<h1>Turn your bookmarks into an awesome list</h1>
					<p>The file is read in your browser and never uploaded.</p>
				</div>
			</header>
			<main className="wide import">
				<div className="stack">
					<section className="panel">
						<div className="bar">
							<h2>Folders</h2>
							<button
								type="button"
								className="text-button"
								onClick={() =>
									update(() => true, { included: included < links.length })
								}
							>
								{included < links.length ? 'Include all' : 'Include none'}
							</button>
						</div>
						<ul className="tree">
							{folders.map(({ id, title, depth, parent }) => {
								if (!isVisible(parent)) return null;
								const own = inside.get(id) ?? new Set();
								const all = links.filter((link) => own.has(link.folder));
								const chosen = all.filter((link) => link.included).length;
								const isOpen = open.has(id);
								return (
									<li
										key={id}
										style={{ paddingLeft: `${depth * 1.25}rem` }}
										data-selected={selected === id || undefined}
									>
										{own.size > 1 ? (
											<button
												type="button"
												className="arrow"
												aria-expanded={isOpen}
												aria-label={`Folders inside ${title}`}
												onClick={() => {
													const next = new Set(open);
													if (!next.delete(id)) next.add(id);
													setOpen(next);
												}}
											>
												›
											</button>
										) : (
											<span className="arrow" />
										)}
										<input
											type="checkbox"
											aria-label={`Include ${title}`}
											checked={chosen > 0 && chosen === all.length}
											disabled={all.length === 0}
											ref={(box) => {
												if (box)
													box.indeterminate = chosen > 0 && chosen < all.length;
											}}
											onChange={(event) =>
												update((link) => own.has(link.folder), {
													included: event.target.checked,
												})
											}
										/>
										<button
											type="button"
											className="folder"
											aria-pressed={selected === id}
											onClick={() => show(id)}
										>
											<span>{title}</span>
											<span className="soft">{all.length}</span>
										</button>
									</li>
								);
							})}
						</ul>
					</section>

					{repeated > 0 && (
						<div className="panel notice">
							<span>
								{repeated} duplicate {repeated === 1 ? 'link' : 'links'}
							</span>
							<button
								type="button"
								className="text-button"
								onClick={() => show(REPEATED)}
							>
								Review
							</button>
						</div>
					)}

					<section className="panel">
						<div className="bar">
							<h2>{heading}</h2>
							{isRepeated ? (
								<button
									type="button"
									className="text-button"
									onClick={() => {
										const extra = new Set(
											duplicates.flatMap((group) =>
												group.slice(1).map(({ id }) => id),
											),
										);
										update(({ id }) => extra.has(id), { included: false });
									}}
								>
									Keep the first of each
								</button>
							) : (
								<span className="soft">{shown.length} links</span>
							)}
						</div>
						{shown.length === 0 && (
							<p className="soft">Its links are in the folders inside it.</p>
						)}
						<ul className="links">
							{shown.slice(0, limit).map((link) => (
								<li key={link.id}>
									<input
										type="checkbox"
										checked={link.included}
										aria-label={`Include ${link.title}`}
										onChange={(event) =>
											update(({ id }) => id === link.id, {
												included: event.target.checked,
											})
										}
									/>
									<div>
										<div className="bar">
											<input
												className="input"
												value={link.title}
												aria-label="Title"
												onChange={(event) =>
													update(({ id }) => id === link.id, {
														title: event.target.value,
													})
												}
											/>
											<a
												className="mono soft"
												href={link.url}
												target="_blank"
												rel="noreferrer"
											>
												{hostOf(link.url)}
											</a>
										</div>
										<input
											className="input"
											value={link.description}
											placeholder="Add description"
											aria-label={`Description of ${link.title}`}
											onChange={(event) =>
												update(({ id }) => id === link.id, {
													description: event.target.value,
												})
											}
										/>
									</div>
								</li>
							))}
						</ul>
						{shown.length > limit && (
							<button
								type="button"
								className="button"
								onClick={() => setLimit(limit + PAGE)}
							>
								Show more ({shown.length - limit})
							</button>
						)}
					</section>
					{skipped > 0 && (
						<p className="soft">
							{skipped === 1
								? '1 bookmark was left out because it only works'
								: `${skipped} bookmarks were left out because they only work`}{' '}
							in your browser or network.
						</p>
					)}
				</div>

				<div className="stack result">
					<section className="panel">
						<Field label="List title">
							{(id) => (
								<input
									id={id}
									className="input"
									value={title}
									onChange={(event) =>
										onChange({ ...bookmarks, title: event.target.value })
									}
								/>
							)}
						</Field>
					</section>
					<section className="panel code">
						<div className="bar">
							<h2 className="mono">README.md</h2>
							<span className="soft" aria-live="polite">
								{included} links
							</span>
						</div>
						{included > 0 ? (
							<pre>{markdown}</pre>
						) : (
							<p className="soft blank">
								Choose the folders or links that anyone may see. Your list
								appears here.
							</p>
						)}
					</section>
					<div className="actions">
						<button
							type="button"
							className="button primary"
							disabled={included === 0}
							onClick={() => onContinue(markdown)}
						>
							Continue to site settings
						</button>
						<button
							type="button"
							className="button"
							disabled={included === 0}
							onClick={() => download('README.md', markdown, 'text/markdown')}
						>
							Download README.md
						</button>
						{included > 0 && <CopyButton text={markdown} />}
					</div>
				</div>
			</main>
			<Footer />
		</>
	);
}
