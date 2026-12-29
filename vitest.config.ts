import { defineConfig } from 'vitest/config';

export default defineConfig({
	// Without this, styles are empty in tests
	test: { css: true },
});
