import { describe, expect, it } from 'vitest';
import { descripcionConocida, lineasManuales, referenciasConocidas, SIN_RPS } from './lineasManuales.js';
import { prepararLote } from './lote.js';

const manual = { id: 'm1', referencia: '420150-0002', descripcion: 'ABDECKPLANE MIT REGENRINNE NT=600 NB=3450 NH=3600', cantidad: 4 };

describe('líneas del lote metidas a mano (Iván, 10/12/2026: por si RPS falla)', () => {
  it('propone la última descripción de RPS conocida de la referencia', () => {
    expect(descripcionConocida('H0K420150-0002')).toBe('ABDECKPLANE MIT REGENRINNE NT=600 NB=3450 NH=3600');
    expect(descripcionConocida('410122-0007')).toMatch(/^TOP PVC/);
    expect(descripcionConocida('999999-0001')).toBeNull();
    const conocidas = referenciasConocidas();
    expect(conocidas.find(r => r.codigo === '420150-0002')?.descripcion).toMatch(/NB=3450/);
    expect(new Set(conocidas.map(r => r.codigo)).size).toBe(conocidas.length);
  });

  it('convierte cada línea en una línea como las de RPS, de la fecha del lote y sin pedido', () => {
    const [l] = lineasManuales([{ ...manual, of: ' 0232434 ' }], '2026-12-11');
    expect(l).toEqual({ IDOrderLine: 'manual-m1', CodOrder: SIN_RPS, NumLine: 'M1', CodArticle: '420150-0002',
      descripcion: manual.descripcion, comentarioLinea: null, cantidad: 4, of_: '0232434',
      entregaSolicitada: '2026-12-11', manual: true });
    expect(lineasManuales(undefined, '2026-12-11')).toEqual([]);
  });

  it('rechaza datos que no son una línea válida', () => {
    for (const mal of [{ ...manual, referencia: '' }, { ...manual, referencia: 'TOLDO' }, { ...manual, cantidad: 0 },
      { ...manual, cantidad: 1.5 }, { ...manual, cantidad: '4' }, { ...manual, descripcion: 'x'.repeat(301) },
      { ...manual, of: 12 }, { ...manual, id: '../a' }]) {
      expect(() => lineasManuales([mal], '2026-12-11')).toThrow();
    }
    expect(() => lineasManuales([manual, manual], '2026-12-11')).toThrow(/repetida/);
    expect(() => lineasManuales({}, '2026-12-11')).toThrow();
  });

  it('entra en el corte aunque no tenga OF, con su palet, y sin OF sigue a mano si viene de RPS', () => {
    const lote = prepararLote('2026-12-11', lineasManuales([manual], '2026-12-11'), {}, undefined, { palets: { 'manual-m1': 2 } });
    expect(lote.lineas[0]).toMatchObject({ estado: 'validado', palet: 2, manual: true });
    expect(lote.programas.length).toBeGreaterThan(0);
    // En el listado del palet: «M1   420150-0002   4 UDS   SIN RPS   OF —».
    expect(lote.entidades.textos.some(t => /^M1 +420150-0002 +4 UDS +SIN RPS +OF —$/.test(t.valor))).toBe(true);
    const deRps = { IDOrderLine: 'a', CodOrder: 'AR.26.05047', NumLine: 1, CodArticle: 'H0K420150-0002',
      descripcion: manual.descripcion, cantidad: 4, of_: '', entregaSolicitada: '2026-12-11' };
    expect(prepararLote('2026-12-11', [deRps]).lineas[0].motivos).toContain('Falta la OF de RPS.');
  });
});
