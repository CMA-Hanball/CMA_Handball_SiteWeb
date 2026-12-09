// tailwind.config.mjs
/** @type {import('tailwindcss').Config} */
import typography from '@tailwindcss/typography';

export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'auber-blue': 'var(--color-auber-blue, #1D2B64)',
        'auber-navy': '#1E2B7B',
        'auber-navy-dark': '#141D54',
        'auber-red': 'var(--color-auber-red, #E11D48)',
        'auber-red-hover': '#D9232E',
        'court-white': '#FFFFFF',
        'court-surface': '#F4F6FA',
        'ink-dark': '#0F172A',
        'ink-muted': '#475569',
        'hairline': '#E2E8F0',
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'editorial': '0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.06)',
        'card-hover': '0 12px 28px -8px rgba(20, 29, 84, 0.14)',
      },
    },
  },
  plugins: [typography],
};
