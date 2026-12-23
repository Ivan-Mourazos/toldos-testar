import { describe, expect, it } from 'vitest';
import base from './fixtures/AR2606087-pedido.json' with { type: 'json' };
import pedidoCortina from './fixtures/AR2605193-pedido.json' with { type: 'json' };
import { generarCorteLona } from './index.js';
import { archivoCorte } from './opcionesArchivo.js';
import { auditarDxf } from './auditoriaPlano.js';
import { ONDAS_BAMBALINA } from './bambalinasDatos.js';
import { HOLGURA_ONDA_MM } from './bambalina.js';
import { opcionesCorte } from './colocacion.js';
import { dibujo } from './dibujoCorte.js';

// AR2606087 (Iván, 22/12/2026): cambio de tela 430 × 250, bamba de 25 con onda SUAVE, PVC en rollo de 250.
const pedido = (cambios = {}) => ({ ...structuredClone(base), awnings: [{ ...structuredClone(base.awnings[0]), ...cambios }] });
const generar = (cambios) => generarCorteLona(pedido(cambios), { ofStockSacos: '0230811' });
const ondaDe = (d) => d.lineas.filter(l => l.capa === 'CUTTER').flatMap(l => [l.y1, l.y2]);

describe('Toldo con paño pequeño: las dos opciones del mismo corte', () => {
  const r = generar(), [uno] = r.cortes.conSacos, [dos] = r.cortes.trozoSeparado;
  it('opción 1 todo en el rollo y opción 2 con restos', () => {
    expect(uno.colocadas.some(p => p.aparte)).toBe(false);
    expect(uno.largo).toBe(8780);
    // Iván, 22/12/2026: si queda medio rollo libre, se llena con sacos o tiras de stock; con restos, no.
    expect(uno.sacos.length).toBeGreaterThan(0);
    expect(dos.sacos).toEqual([]);
    expect(dos.colocadas.filter(p => p.aparte).map(p => p.nombre).sort()).toEqual(['A BAMBA', 'A2']);
    expect(dos.largo).toBe(4390);
  });
  it('el DXF de la máquina y el plano llevan las dos, rotuladas igual', () => {
    const valores = archivoCorte(r.cortes, 'AR2606087').dibujo.textos.map(t => t.valor);
    const rotulos = ['OPCIÓN 1 · TODO EN EL ROLLO · CON SACOS · 8,78 M', 'OPCIÓN 2 · CON RESTOS · 4,39 M'];
    expect(valores.filter(v => v.startsWith('OPCIÓN'))).toEqual(rotulos);
    expect(r.plano[0].geometria.corte.textos.map(t => t.valor).filter(v => v.startsWith('OPCIÓN'))).toEqual(rotulos);
    expect(valores.filter(v => v === 'CORTAR SOLO UNA DE LAS DOS OPCIONES')).toHaveLength(2);
    expect(valores).not.toContain('SI NO HAY RESTO, CORTAR DEL ROLLO');
  });
  it('los sacos no alargan el rollo ni pisan otra pieza', () => {
    for (const p of uno.colocadas) {
      expect(p.x + p.ancho).toBeLessThanOrEqual(uno.largo);
      expect(p.y + p.hueco).toBeLessThanOrEqual(2500);
      for (const q of uno.colocadas) if (q !== p)
        expect(p.x < q.x + q.ancho && q.x < p.x + p.ancho && p.y < q.y + q.hueco && q.y < p.y + p.hueco, `${p.nombre} y ${q.nombre}`).toBe(false);
    }
  });
  it('sin ahorro de rollo no hay opciones', () => {
    const t = { letra: 'A', of: '1', modelo: 'CAMBIO TELA', frenteTela: 430, caidaTela: 100, bamba: 0, anchoRollo: 250, unidades: 1 };
    expect(opcionesCorte([t], '0230811').trozoSeparado).toBeNull();
  });
});

// Iván, 23/12/2026: debajo de la bamba ponía «REMATE APARTE»; tiene que decir el del formulario.
describe('Bamba con onda: el plano dice el remate del formulario', () => {
  const rotulo = (cambios) => generar(cambios).plano[0].geometria.textos.map(t => t.valor).filter(v => v.includes('REMATE'));
  it.each([
    ['otro color', { remate: 'OTRO', remateColor: 'Beige' }, 'ONDA SUAVE · REMATE BEIGE'],
    ['como la tela', { remate: 'COMO TELA' }, 'ONDA SUAVE · REMATE COMO TELA'],
    ['bamba en otra tela', { remate: 'OTRO', remateColor: 'BEIGE', valanceFabric: base.awnings[0].fabric || base.fabric }, 'ONDA SUAVE · REMATE BEIGE']
  ])('%s', (_n, cambios, esperado) => {
    const rotulos = rotulo(cambios);
    expect(rotulos.length).toBeGreaterThan(0);
    expect(new Set(rotulos)).toEqual(new Set([esperado]));
  });
  it('la recta sigue diciendo su bastilla, sin remate', () => {
    expect(rotulo({ valanceCurve: 'RECTA', remate: 'OTRO', remateColor: 'BEIGE' })).toEqual([]);
  });
});

describe('Bamba con onda: el remate hacia arriba, sin otra pieza encima', () => {
  it('en las dos opciones va la última de su columna y con la onda arriba', () => {
    const r = generar();
    for (const c of [...r.cortes.conSacos, ...r.cortes.trozoSeparado]) {
      const b = c.colocadas.find(p => p.onda);
      expect(c.colocadas.filter(q => q !== b && q.x < b.x + b.ancho && q.x + q.ancho > b.x && q.y >= b.y)).toEqual([]);
      const alto = Math.max(...ondaDe(c.dibujo));
      expect(alto).toBeCloseTo(b.y + b.hueco - HOLGURA_ONDA_MM, 1);
      expect(Math.min(...ondaDe(c.dibujo))).toBeGreaterThan(b.y + b.hueco / 2);
      // Contra el paño de abajo queda el borde recto, y la raya de la varilla junto a él.
      expect(c.dibujo.lineas.some(l => l.capa === 'ROTULADOR' && Math.abs(l.y1 - (b.y + 65)) < 0.1 && l.x1 >= b.x)).toBe(true);
    }
  });
  it('girar la pieza es darle media vuelta, no un espejo', () => {
    const forma = Object.keys(ONDAS_BAMBALINA)[0];
    const pieza = { nombre: 'A BAMBA', letra: 'A', of: '', onda: forma, margenOnda: [20, 60], marcas: ['tira'], largo: 1500, alto: 290, x: 0, y: 500, ancho: 1500, hueco: 290 };
    const puntos = (p) => dibujo([p], 2500, { of: '', tela: '' }).lineas.filter(l => l.capa === 'CUTTER').flatMap(l => [[l.x1, l.y1], [l.x2, l.y2]]);
    const clave = ([x, y]) => `${x.toFixed(1)}|${y.toFixed(1)}`;
    const vuelta = puntos({ ...pieza, volteada: true }).map(([x, y]) => [1500 - x, 1290 - y]);
    expect(vuelta.map(clave).sort()).toEqual(puntos(pieza).map(clave).sort());
  });
});

describe('Cortina: las mismas dos opciones', () => {
  const cortina = (cambios) => {
    const order = structuredClone(pedidoCortina.order ?? pedidoCortina);
    Object.assign(order.awnings[0], cambios);
    return generarCorteLona(order, { ofStockSacos: '0230811' });
  };
  const lona = (cortes) => cortes?.find(c => !c.codigoTela.startsWith('CRISTAT'));
  const sinMontar = (r) => {
    for (const h of auditarDxf(r.plano[0].dxf, { capasTextosExcluidas: ['ROTULADOR'] }).hojas) { expect(h.solapes).toEqual([]); expect(h.cruces).toEqual([]); expect(h.recortes).toEqual([]); }
  };
  it('sin ventana, el paño pequeño y la bamba, en el rollo con sacos o de restos', () => {
    const r = cortina({ curtainHasWindow: false, units: 1 }), uno = lona(r.cortes.conSacos), dos = lona(r.cortes.trozoSeparado);
    expect([uno.largo, dos.largo]).toEqual([6160, 3080]);
    expect(uno.colocadas.some(p => p.aparte)).toBe(false);
    expect(uno.sacos.length).toBeGreaterThan(0);
    expect(dos.colocadas.filter(p => p.aparte).map(p => p.nombre).sort()).toEqual(['A BAMBA', 'A2']);
    sinMontar(r);
  });
  it('con ventana, de restos solo los laterales y la bamba, y el cristal cabe en la misma hoja', () => {
    const r = cortina({ units: 3 }), dos = lona(r.cortes.trozoSeparado);
    expect(new Set(dos.colocadas.filter(p => p.aparte).map(p => p.nombre))).toEqual(new Set(['A3', 'A4', 'A BAMBA']));
    expect(r.cortes.trozoSeparado).toHaveLength(1);
    sinMontar(r);
  });
  it('si los restos no ahorran rollo, un solo corte', () => {
    expect(cortina({}).cortes.trozoSeparado).toBeNull();
  });
});

describe('Plano de toldo de PVC sin textos montados', () => {
  it.each([['AR2606087', {}], ['bamba recta', { valanceCurve: 'RECTA' }], ['sin bamba', { hasValance: false }], ['grande', { width: 690, projection: 400 }]])('%s', (_, cambios) => {
    const a = auditarDxf(generar(cambios).plano[0].dxf, { capasTextosExcluidas: ['ROTULADOR'] });
    for (const h of a.hojas) { expect(h.solapes).toEqual([]); expect(h.cruces).toEqual([]); expect(h.recortes).toEqual([]); }
  });
});
