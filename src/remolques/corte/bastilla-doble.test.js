import { registrosDxf, numero, valor } from '../../domain/corteLona/dxfTestHelpers.js';
import { expect, it } from 'vitest';
import { emptyLona } from '../entradas-vacias.ts';
import { calcLona } from '../calc/lona.ts';
import { DEFAULT_PARAMS } from '../calc/params.ts';
import { piezasLona } from './lonaAlta.js';
import { generarCorteRemolques } from './index.js';

const extremos = [12, 48.5, 78.5, 109.5, 139.5, 176];
const laterales = [16.8, 48.5, 78.5, 108.5, 138.5, 169.5, 199.5, 229.5, 259.5, 291.2];
const doble = { bastillaAbajo: 'doble', ollao: 'grande', ollaoAcabado: ' lp ' };
function elemento(extra) {
  const input = { ...emptyLona(), largo: 307, ancho: 187, altoDelante: 102, tipoPerfil: 'TIPO 02', aguas: 6,
    recogeDelante: 'NO', recogeAtras: 'CORREAS', bastillaEnfundar: true, modoOllaos: 'SEGUN SE INDICA',
    ollaosManuales: { laterales, atras: extremos, delante: extremos }, ...extra };
  return { input, result: calcLona(input, DEFAULT_PARAMS), paramsSnapshot: DEFAULT_PARAMS, tipo: 'LONA_ALTA', cantidad: 1, id: 'e1', of: '0239999' };
}
const archivo = extra => generarCorteRemolques({ header: { numeroPedido: 'AR2606053', cliente: 'TGM', revision: '', version: '1' }, elementos: [elemento(extra)] }).archivo;

it('AR2606053 con las dos bastillas', () => {
  const el = elemento(doble);
  expect(el.result).toMatchObject({ panoDelantero: { ancho: 190, alto: 112 }, panoTrasero: { ancho: 214, alto: 112 },
    panoContorno: { ancho: 320, alto: 398.4 }, contornoIntroducido: 380.4, ajusteContorno: 18 });
  const { d, t, c } = piezasLona(el);
  expect(t.altoOreja).toBe(1000);
  expect(t.p.correas).toEqual([240, 558, 875]);
  for (const p of [d.p, t.p]) expect(p.ollaos.map(o => o[1])).toEqual(extremos.map(() => 100));
  expect(c.ollaos.map(o => o[1])).toEqual(laterales.flatMap(() => [100, 3884]));
  expect(c.hebillas).toEqual([[3200, 240], [3200, 558], [3200, 875]]);
  expect(c.rot).toContainEqual([100, 90, 100, 115]);
  const plano = archivo(doble).plano.dxf;
  const cotas = registrosDxf(plano).filter(r => r.tipo === 'DIMENSION');
  for (const cota of cotas) {
    const texto = valor(cota, 1);
    if (texto != null) expect(texto).toBe(String(Math.round(numero(cota, 42) * 100) / 100).replace('.', ','));
  }
  expect(plano).toContain('B.D. (4,5) + OLLAOS N14 LP');
});

it('corte y plano idénticos al explicitar los valores normales', () => {
  const original = archivo({});
  expect(original).toBeTruthy();
  expect(archivo({ bastillaAbajo: 'normal', ollao: 'normal' })).toEqual(original);
});

it.each(['GOMA', 'GANCHOS CORAZON', 'CREMALLERA', 'PUENTES HIJOS DE PEDRO LOPEZ'])('desplaza el cierre %s con el bajo', recogeAtras => {
  const [a, b] = [{}, doble].map(extra => piezasLona(elemento({ recogeAtras, ...extra })).t);
  expect(b.altoOreja).toBe(a.altoOreja + 55);
  expect(b.p.rot).toEqual(a.p.rot.map(([x, y, u, v]) => [x, expect.closeTo(y + 55, 6), u, expect.closeTo(v + 55, 6)]));
  if (recogeAtras === 'GOMA') expect(b.p.ollaos.slice(-4)).toEqual([[45, 100], [2095, 100], [115, 100], [2025, 100]]);
});

it('desplaza la puerta en el trapecio sin cambiar el sesgo', () => {
  const [a, b] = [{}, doble].map(extra => piezasLona(elemento({ ...extra, anchoAtras: 180,
    puertaLateral: { lado: 'derecho', desde: 'delante', distancia: 4, ancho: 90, alto: 40 } })).c);
  expect(b.puerta.esquina[1]).toBeCloseTo(a.puerta.esquina[1] + 55);
  expect(b.geo.Bt).toBeCloseTo(a.geo.Bt + 110);
});

it('en el soldado crecen los laterales y se conserva el techo', () => {
  const [a, b] = [{}, doble].map(extra => piezasLona(elemento({ ...extra, direccionAguas: 'delante-atras', recogeAtras: 'NO' })).soldado);
  expect(b.techo).toEqual(a.techo);
  expect(b.laterales[0].h).toBeCloseTo(a.laterales[0].h + 55);
  expect(b.laterales[0].ollaos[0][1]).toBe(100);
});

it('con las dos bastillas y correas, «HEBILLAS» no pisa a «B.ENF.»', () => {
  const textos = registrosDxf(archivo(doble).plano.dxf).filter(r => /TEXT/.test(r.tipo));
  const x = t => textos.filter(r => (valor(r, 1) ?? '').includes(t)).map(r => numero(r, 10));
  const [hebillas] = x('HEBILLAS');
  // El plano va en metros: 8 cm entre centros son 0,08.
  expect(x('B.ENF.').every(b => Math.abs(b - hebillas) >= 0.08)).toBe(true);
});
