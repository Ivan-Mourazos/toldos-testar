import { describe, expect, it } from 'vitest';
import embudos from '../__fixtures__/embudos-oficina.json' with { type: 'json' };
import { cajaPrimitiva, presentacionesDxf } from '../../flujoDwg/planoDxf.js';
import { corteDelPlano, entidadesCorte } from '../../flujoDwg/corteDwg.js';
import { auditarDxf } from './auditoriaPlano.js';
import { generarCorteLona } from './index.js';

const conico = embudos.conico.entrada, recto = embudos.recto.entrada;
const generar = (embudo, units = 2) => generarCorteLona({ orderCode: 'AR2605215', customer: 'BARCALA', technician: 'IVÁN', orderDate: '2026-12-22',
  notes: '', sameFabric: true, fabric: 'PVC900BL|||250|||LONA PVC 900 BLANCO :250 AN|||PLASTICA (LONA)',
  awnings: [{ id: 'a', model: 'EMBUDO', of: '0233311', units, fabricNotes: 'DOBLE COSTURA EN SOLDADURA', embudo }] }, { ofStockSacos: '0230811' });
const alzado = r => presentacionesDxf(r.plano[0].dxf)[0].primitivas.filter(p => p.recorte?.id === 2 && !p.deCota);
const textos = ps => ps.filter(p => p.tipo === 'texto').map(p => p.valor.replace(/\s+/g, ' '));

describe('plano del embudo como el de la oficina', () => {
  it.each([['cónico', conico], ['recto', recto], ['boca mayor abajo', { ...conico, contornoArriba: 76, contornoAbajo: 88 }],
    ['bajo', { ...conico, alto: 40 }], ['largo', { ...recto, alto: 200 }], ['bastilla', { ...conico, remateArriba: 'BASTILLA', remateAbajo: 'NADA' }],
    ['ojales', { ...conico, sujecion: 'OJALES Y GOMA' }], ['sin sujeción', { ...recto, remateArriba: 'BASTILLA', sujecion: 'NINGUNA' }]])(
    '%s: sin textos pisados ni cortados, y el corte se puede sacar', (_n, embudo) => {
      const r = generar(embudo);
      expect(r.avisos).toEqual([]);
      const [hoja] = auditarDxf(r.plano[0].dxf).hojas;
      for (const fallo of ['solapes', 'cruces', 'recortes', 'encimaCajetin']) expect(hoja[fallo], fallo).toEqual([]);
      expect(corteDelPlano(r.plano[0].dxf).error).toBeNull();
    });

  it('cónico: la pieza lleva las curvas del corte y cada remate en su banda', () => {
    const ps = alzado(generar(conico));
    expect(ps.filter(p => p.tipo === 'arco').map(p => p.capa).sort()).toEqual(['DISCO1', 'DISCO1', 'ROTULADOR', 'ROTULADOR']);
    expect(textos(ps)).toEqual(expect.arrayContaining(['REF.(10)', 'CERRAR 3 CM', 'CONTORNO 88 CM', 'CONTORNO 76 CM',
      'CINTA (25) BLANCA DE 100 CM', 'MORDAZA(25) CON CINTA DE 12 CM', 'REFUERZOS POR EL DERECHO', 'A · X2', 'DOBLE COSTURA EN SOLDADURA']));
    const arcos = capa => ps.filter(p => p.tipo === 'arco' && p.capa === capa).map(p => cajaPrimitiva(p).y1).sort((a, b) => b - a);
    const [borde, raya] = [arcos('DISCO1')[0], arcos('ROTULADOR')[0]];
    const [arriba] = ps.filter(p => p.valor === 'REF.(10)').map(p => p.punto[1]).sort((a, b) => b - a);
    expect(arriba).toBeLessThan(borde);
    expect(arriba).toBeGreaterThan(raya);
  });

  it('boca mayor abajo: la pieza se dibuja como queda, con la curva grande abajo', () => {
    const ps = alzado(generar({ ...conico, contornoArriba: 76, contornoAbajo: 88 }));
    const [grande, pequena] = ps.filter(p => p.tipo === 'arco' && p.capa === 'DISCO1').sort((a, b) => b.r - a.r);
    expect(cajaPrimitiva(grande).y0).toBeLessThan(cajaPrimitiva(pequena).y0);
    expect(textos(ps)).toContain('BOCA MAYOR ABAJO');
  });

  it('las flechas y el dibujo no cambian lo que va a la máquina', () => {
    const r = generar(conico), corte = entidadesCorte(corteDelPlano(r.plano[0].dxf).entidades);
    const radios = arcos => arcos.map(a => `${a.capa} ${a.r.toFixed(1)}`).sort();
    expect(corte.noConvertibles).toEqual([]);
    expect(corte.arcos.length).toBeGreaterThan(0);
    expect(radios(corte.arcos)).toEqual(radios(r.cortes.conSacos[0].dibujo.arcos));
  });

  it('las notas de confección salen una sola vez, en el dibujo; en el corte, solo qué pieza es y su cara (Iván, 22/12/2026)', () => {
    for (const embudo of [conico, recto, { ...conico, contornoArriba: 76, contornoAbajo: 88 }]) {
      const r = generar(embudo), textos = r.cortes.conSacos[0].dibujo.textos.map(t => t.valor);
      expect(textos.filter(v => !/^(DERECHO|PVC 900 BLANCO|OF 0233311|A (EMBUDO|REF\. (ARRIBA|ABAJO)) · 0233311( · X\d+)?)$/.test(v))).toEqual([]);
      const hoja = presentacionesDxf(r.plano[0].dxf)[0].primitivas.filter(p => p.tipo === 'texto').map(p => p.valor.replace(/\s+/g, ' '));
      for (const nota of ['CERRAR ', 'MORDAZA', 'BOCA MAYOR']) expect(hoja.filter(v => v.startsWith(nota) && v !== 'CERRAR').length, nota).toBeLessThanOrEqual(1);
    }
  });

  it('con la vista del corte girada, sus arcos giran con ella y quedan dentro de la ventana', () => {
    const arcos = presentacionesDxf(generar({ ...conico, alto: 40 }).plano[0].dxf)[0].primitivas.filter(p => p.tipo === 'arco' && p.recorte?.giro);
    expect(arcos.length).toBeGreaterThan(0);
    for (const p of arcos) {
      const b = cajaPrimitiva(p), v = p.recorte;
      expect(b.x0).toBeGreaterThan(v.centro[0] - v.ancho / 2);
      expect(b.x1).toBeLessThan(v.centro[0] + v.ancho / 2);
      expect(b.y0).toBeGreaterThan(v.centro[1] - v.alto / 2);
      expect(b.y1).toBeLessThan(v.centro[1] + v.alto / 2);
    }
  });
});
