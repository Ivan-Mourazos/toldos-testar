import { describe, expect, it } from 'vitest';
import { pruebasAfectadas } from './pruebas-afectadas.mjs';

const REPO = {
  'docs/guia.md': '', 'docs/datos.json': '{}', 'package.json': '{}', 'src/estilo.css': '',
  'src/corte.ts': "import type { Medida } from './tipos.ts';\nexport const corte = 1;",
  'src/tipos.ts': 'export interface Medida { mm: number }',
  'src/plano.js': "import { corte } from './corte.js';\n/** @type {import('./suelto.ts').Cosa} */\nexport const plano = corte;",
  'src/pedido.ts': "export async function abrir() { return import('./plano.js'); }",
  'src/hilo.ts': "import './corte.ts';",
  'src/arranca.ts': "new Worker(new URL('./hilo.ts', import.meta.url));",
  'src/suelto.ts': 'export interface Cosa { a: 1 }',
  'src/server.js': "import './pedido.ts';",
  'src/clientes/uno.json': '{}', 'src/tarifa.json': '{}',
  'src/corte.test.ts': "import { corte } from './corte.ts';",
  'src/pedido.test.ts': "import { abrir } from './pedido.ts';",
  'src/arranca.test.ts': "import './arranca.ts';",
  'src/tarifa.test.ts': "import tarifa from './tarifa.json' with { type: 'json' };",
  'src/otra.test.ts': '', 'src/otra2.test.ts': '', 'src/otra3.test.ts': '', 'src/otra4.test.ts': '',
  'scripts/docs.test.mjs': "readFileSync(new URL('../docs/datos.json', import.meta.url))",
};
const elegir = (...cambiados) => pruebasAfectadas(cambiados, Object.keys(REPO), (f) => REPO[f]);
const SIEMPRE = 'scripts/docs.test.mjs';

describe('pruebas que tocan a un cambio', () => {
  it('la documentación no pide ninguna', () => {
    expect(elegir('docs/guia.md')).toEqual({ todo: false, pruebas: [] });
  });
  it('sigue los imports, los que se cargan al usarse y los hilos', () => {
    expect(elegir('src/corte.ts').pruebas).toEqual(['src/corte.test.ts', 'src/pedido.test.ts', 'src/arranca.test.ts', SIEMPRE]);
    expect(elegir('src/plano.js').pruebas).toEqual(['src/pedido.test.ts', SIEMPRE]);
    expect(elegir('src/tarifa.json').pruebas).toEqual(['src/tarifa.test.ts', SIEMPRE]);
  });
  it('de los tipos se ocupa tsc', () => {
    expect(elegir('src/tipos.ts').pruebas).toEqual([SIEMPRE]);
    expect(elegir('src/suelto.ts').pruebas).toEqual([SIEMPRE]);
  });
  it('las que leen ficheros del repositorio van siempre', () => {
    expect(elegir('docs/datos.json').pruebas).toEqual([SIEMPRE]);
    expect(elegir('src/estilo.css').pruebas).toEqual([SIEMPRE]);
  });
  it('una prueba nueva se pasa a sí misma', () => {
    expect(elegir('src/otra.test.ts').pruebas).toEqual(['src/otra.test.ts', SIEMPRE]);
  });
  it.each(['package.json', 'src/server.js', 'src/clientes/uno.json', 'src/borrado.ts'])('ante la duda, todo: %s', (f) => {
    expect(elegir('src/plano.js', f)).toMatchObject({ todo: true, porque: expect.stringContaining(f) });
  });
  it('si toca más de la mitad, todo', () => {
    expect(elegir('src/corte.ts', 'src/tarifa.json', 'src/otra.test.ts')).toEqual({ todo: true, porque: 'el cambio toca piezas comunes' });
  });
});
