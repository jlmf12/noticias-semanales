import { defineConfig } from 'astro/config';

// En local se sirve en la raíz; el despliegue define ASTRO_BASE y ASTRO_SITE.
const base = process.env.ASTRO_BASE ?? '/';
const site = process.env.ASTRO_SITE ?? 'http://localhost:4321';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
});
