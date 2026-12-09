// astro.config.mjs
import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';

// Set CUSTOM_DOMAIN=true (and restore public/CNAME with "aubervilliershandball.fr")
// once OVHcloud DNS is pointed to GitHub Pages.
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
  ],
});
