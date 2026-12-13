import { defineConfig } from 'vite';

// Para que dist/index.html se pueda abrir con doble clic (file://), el JS se genera como script clásico
// (sin type="module" ni crossorigin), que es lo que los navegadores bloquean al abrir archivos locales.
const abrirConDobleClic = () => ({
  name: 'abrir-con-doble-clic',
  enforce: 'post',
  transformIndexHtml(html) {
    return html
      .replace(/<script type="module" crossorigin src=/g, '<script defer src=')
      .replace(/ crossorigin/g, '');
  },
});

export default defineConfig({
  base: './',
  plugins: [abrirConDobleClic()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { target: 'es2019', rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } } },
});
