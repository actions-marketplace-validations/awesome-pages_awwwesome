import { useEffect, useState } from 'react';

/** State that survives a reload of the tab, and only in this tab. */
export function useSession<Value>(key: string, initial: Value) {
	const [value, setValue] = useState<Value>(() => {
		try {
			const saved = sessionStorage.getItem(key);
			return saved ? JSON.parse(saved) : initial;
		} catch {
			return initial;
		}
	});
	useEffect(() => {
		const timer = setTimeout(() => {
			try {
				if (value === null) sessionStorage.removeItem(key);
				else sessionStorage.setItem(key, JSON.stringify(value));
			} catch {
				// Too big to keep: a reload starts over
			}
		}, 300);
		return () => clearTimeout(timer);
	}, [key, value]);
	return [value, setValue] as const;
}
