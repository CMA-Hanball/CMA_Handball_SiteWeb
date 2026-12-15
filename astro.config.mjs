// astro.config.mjs
import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

// Set CUSTOM_DOMAIN=true (and keep public/CNAME with "aubervilliershandball.fr")
// for production GitHub Pages deployment.
const useCustomDomain = process.env.CUSTOM_DOMAIN === 'true';

export default defineConfig({
  site: useCustomDomain
    ? 'https://aubervilliershandball.fr'
    : 'https://cma-hanball.github.io',
  base: useCustomDomain ? '/' : '/CMA_Handball_SiteWeb',
  output: 'static',
  build: {
    format: 'directory',
  },
  integrations: [
    tailwind({
      applyBaseStyles: false,
    }),
    sitemap({
      filter: (page) => !/\/404\/?$/.test(page),
    }),
  ],
});
