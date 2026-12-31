import { defineConfig } from 'vite';

export default defineConfig({
  // Keep the many small font subsets as files so only the used ones download.
  build: { assetsInlineLimit: 0 },
});
