import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://joshua-budgen.netlify.app',
  devToolbar: { enabled: false },
  i18n: { locales: ['fr', 'en'], defaultLocale: 'fr' },
});
