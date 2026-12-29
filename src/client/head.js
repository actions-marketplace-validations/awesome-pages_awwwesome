// Runs before the page is drawn, so that the chosen mode does not flash
const root = document.documentElement;
root.classList.add('js');
try {
	const mode = localStorage.getItem('awwwesome:mode');
	if (mode === 'light' || mode === 'dark') root.dataset.mode = mode;
} catch {}
