import { defineConfig } from 'astro/config';

// Every page is static, so no adapter: wrangler.jsonc serves dist/ as Workers static assets.
export default defineConfig({
  site: 'https://pickdaisy.ai',
  compressHTML: true,
  devToolbar: { enabled: false },
});
