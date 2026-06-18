// @ts-check
import { defineConfig } from 'astro/config';

// Static output. The public/marketing/methodology routes are real HTML in the
// response (CLAUDE.md section 5). The live console hydrates as one island later.
// `site` is the production origin; it feeds canonical URLs, the sitemap, and
// Open Graph absolute URLs. Domain registered 2026-06-15 (ADR-011, ADR-010).
export default defineConfig({
  site: 'https://fairwayleo.com',
  output: 'static',
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  vite: {
    // the propagator worker imports satellite.js, whose WASM core uses top-level
    // await. Emit workers as ES modules so that is allowed.
    worker: { format: 'es' },
    // dev-only proxy so the browser can pull CelesTrak GP data without a CORS
    // hiccup during local development. Production fetches CelesTrak directly
    // (it serves permissive CORS) or via a host-level proxy once ADR-010 lands.
    server: {
      // The repo lives in an iCloud-synced folder; macOS fsevents miss edits
      // there, so Vite serves stale modules and HMR silently no-ops. Poll instead.
      watch: { usePolling: true, interval: 300 },
      proxy: {
        '/celestrak': {
          target: 'https://celestrak.org',
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/celestrak/, '/NORAD/elements'),
        },
      },
    },
  },
});
