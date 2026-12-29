import { type DragEvent, type FormEvent, useState } from 'react';
import { themes } from '../../src';
import { type Collection, readBookmarks } from './bookmarks';
import { Brand, ModeToggle } from './parts';

export const titleOf = (name: string) => name[0]?.toUpperCase() + name.slice(1);

export function Start({
	onRepository,
	onBookmarks,
}: {
	onRepository(input: string): Promise<void>;
	onBookmarks(collection: Collection): void;
}) {
	const [address, setAddress] = useState('');
	const [isLoading, setIsLoading] = useState(false);
	const [isOver, setIsOver] = useState(false);
	const [problem, setProblem] = useState<{ of: string; text: string }>();

	const load = async (event: FormEvent) => {
		event.preventDefault();
		setIsLoading(true);
		setProblem(undefined);
		try {
			await onRepository(address);
		} catch (error) {
			setProblem({ of: 'repository', text: (error as Error).message });
		}
		setIsLoading(false);
	};

	const open = async (file: File | undefined) => {
		if (!file) return;
		setProblem(undefined);
		try {
			const collection = readBookmarks(await file.text());
			if (collection.links.length === 0) {
				throw new Error('There are no links in this file.');
			}
			onBookmarks(collection);
		} catch (error) {
			setProblem({
				of: 'bookmarks',
				text: `${(error as Error).message} Export it from your browser as HTML and try again.`,
			});
		}
	};

	const drop = (event: DragEvent) => {
		event.preventDefault();
		setIsOver(false);
		open(event.dataTransfer.files[0]);
	};

	const message = (of: string) =>
		problem?.of === of && (
			<p className="problem" role="alert">
				{problem.text}
			</p>
		);

	return (
		<>
			<header className="hero">
				<div className="wide">
					<div className="bar">
						<Brand />
						<ModeToggle />
					</div>
					<h1>Turn an awesome list into a website</h1>
					<p>
						Pick a theme, adjust it and download one file for your repository.
					</p>
				</div>
			</header>
			<main className="wide start">
				<div className="ways">
					<form className="panel" onSubmit={load}>
						<h2>
							<label htmlFor="repository">From a GitHub repository</label>
						</h2>
						<input
							id="repository"
							className="input mono"
							value={address}
							onChange={(event) => setAddress(event.target.value)}
							placeholder="github.com/teles/awesome-seo"
							autoCapitalize="off"
							autoComplete="off"
							spellCheck={false}
							required
						/>
						{message('repository')}
						<div className="bar end">
							<span className="soft">Reads the public README</span>
							<button
								type="submit"
								className="button primary"
								disabled={isLoading}
							>
								{isLoading ? 'Loading…' : 'Load README'}
							</button>
						</div>
					</form>
					<section className="panel">
						<h2>From your bookmarks</h2>
						<label
							className="drop"
							data-over={isOver || undefined}
							onDragOver={(event) => {
								event.preventDefault();
								setIsOver(true);
							}}
							onDragLeave={() => setIsOver(false)}
							onDrop={drop}
						>
							<input
								type="file"
								accept=".html,.htm,text/html"
								onChange={(event) => {
									open(event.target.files?.[0]);
									event.target.value = '';
								}}
							/>
							<span>
								Drop bookmarks.html here or <b>choose a file</b>
							</span>
						</label>
						{message('bookmarks')}
						<p className="soft">
							The file is read in your browser and never uploaded.
						</p>
					</section>
				</div>
				<section>
					<h2>Four themes, any list</h2>
					<ul className="gallery">
						{themes.map(({ name, description }) => (
							<li key={name}>
								<img
									src={`./themes/${name}.jpg`}
									alt=""
									width="640"
									height="400"
								/>
								<h3>{titleOf(name)}</h3>
								<p className="soft">{description}</p>
							</li>
						))}
					</ul>
				</section>
			</main>
		</>
	);
}
