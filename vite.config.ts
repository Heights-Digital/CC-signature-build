import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Both builds produce one self-contained index.html (styles and code inlined), so the
// page works on any host AND when opened straight from a downloaded folder.
//   npm run build          → dist/          the live site, with photo hosting
//   npm run build:preview  → dist-preview/  a shareable preview, photo hosting switched off
//   vite build --mode upload → dist-upload/ the same site with the (switched-off) Image upload shown, used by the tests
export default defineConfig(({ mode }) => ({
  plugins: [viteSingleFile()],
  base: './',
  define: { __IMAGE_UPLOAD__: JSON.stringify(mode === 'upload') },
  build: {
    outDir: mode === 'preview' ? 'dist-preview' : mode === 'upload' ? 'dist-upload' : 'dist',
    assetsInlineLimit: 100_000_000,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
}));
