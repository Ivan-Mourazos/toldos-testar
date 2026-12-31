import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// El PC de Oficina Técnica (6 núcleos) lo comparten varios agentes: sin límite, Vitest abre 11 procesos
// por agente y las pruebas CAD agotan su tiempo. El Mac (10 núcleos) admite el doble.
const enMac = process.platform === 'darwin';
const bateriaCompleta = process.env.npm_lifecycle_event === 'test:completo';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 4400,
    // Las instancias aisladas y las capturas escriben en estas carpetas; vigilarlas rompe Vite con EBUSY en Windows.
    watch: { ignored: ['**/tmp/**', '**/output/**', '**/.claude/**'] }
  },
  build: {
    rollupOptions: {
      // Tres páginas: la aplicación, la hoja de taller de remolques (fase 4) y la página de telas
      // de toldos, que Chromium abre en el servidor para hacer el PDF. `index` mantiene el nombre
      // del bundle principal.
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        hoja: fileURLToPath(new URL('./hoja-remolques.html', import.meta.url)),
        telas: fileURLToPath(new URL('./hoja-telas.html', import.meta.url))
      }
    }
  },
  test: {
    maxWorkers: (bateriaCompleta ? 4 : 2) * (enMac ? 2 : 1),
    // La comprobación de varias maquetas A4 completas puede superar 5 s con seis trabajadores en Windows.
    testTimeout: 30000,
    // Alineado con eslint.config.js: .claude/ y output/releases/ alojan worktrees de otras
    // ramas y tmp/ borradores locales; sus tests no son evidencia de main.
    exclude: ['**/node_modules/**', '**/dist/**', 'dist-a/**', 'dist-b/**', '.claude/**', 'output/**', 'tmp/**']
  }
});
