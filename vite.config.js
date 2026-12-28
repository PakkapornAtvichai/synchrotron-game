import { defineConfig } from 'vitest/config';

// base './' lets the built game run under any folder, e.g. user.github.io/project_name/
export default defineConfig({
  base: './',
  test: { include: ['test/*.test.js'] },
});
