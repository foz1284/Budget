import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function pagesBase() {
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
  if (!repo || repo.endsWith('.github.io')) return '/';
  return `/${repo}/`;
}

export default defineConfig({
  base: pagesBase(),
  plugins: [react()],
});
