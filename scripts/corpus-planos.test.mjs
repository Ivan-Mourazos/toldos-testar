import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { sinEstiloImpresion } from '../src/domain/corteLona/dxfTestHelpers.js';
import { auditarDxf } from '../src/domain/corteLona/auditoriaPlano.js';
import { crucesRotulosLineas } from '../src/domain/corteLona/auditoriaRotulos.ts';
import referencia from '../src/domain/corteLona/fixtures/pt-main-e74ba8f.json' with { type: 'json' };
import { corteDelPlano, entidadesCorte } from '../src/flujoDwg/corteDwg.js';
import { segmentos } from '../src/domain/corteLona/rotulosImpresion.js';
import { cajaPrimitiva, leerPlanoTexto, presentacionesDxf } from '../src/flujoDwg/planoDxf.js';
import { corteHistorico } from '../src/puertas/__fixtures__/corteHistorico.ts';
import cotasMain from '../src/puertas/fixtures-cotas-impresion.json' with { type: 'json' };
import crucesMain from '../src/puertas/fixtures-cruces-portanova.json' with { type: 'json' };
import referenciaPortanova from '../src/puertas/fixtures-portanova-minima.json' with { type: 'json' };
import referenciaGanado from '../src/remolques/corte/__fixtures__/ganado-presentacion-main.json' with { type: 'json' };
import { generarMuestras } from './lib/muestras-planos.mjs';

const hash = x => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex');
const sinHandle = p => Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'handle'));

// Las huellas anteriores a la doble opción corresponden al corte con restos.
const anterioresPuertas = new Map();
const paraHuella = dxf => sinEstiloImpresion(anterioresPuertas.get(dxf) ?? dxf);
let corpus;
beforeAll(async () => {
  corpus = await generarMuestras({ referenciaPuertas(calculado, dxf, plano) {
    const anterior = corteHistorico(calculado);
    anterioresPuertas.set(dxf, plano(anterior));
    return anterior;
  } });
  expect(corpus.excluidas.filter(e => e.ejemplo), 'Todas las muestras deben generarse').toEqual([]);
}, 120000);

describe('Auditoría general', () => {
  it('genera los modelos con corte y las demás familias desde fuentes locales existentes', () => {
    expect(corpus.excluidas.filter(e => e.ejemplo)).toEqual([]);
    for (const modelo of corpus.modelosConCorte) expect(corpus.muestras.some(p => p.familia === `Toldos / ${modelo}`), modelo).toBe(true);
    for (const familia of ['BAMBALINAS', 'Portanova Enrollable', 'Portanova Plegable', 'Portanova Apilable', 'Portanova Autorreparable', 'Araujo', 'Santa Pau', 'System Dock', 'REMOLCAR_ECONOMICO', 'REMOLCAR_ESTANDAR', 'CAL_MEDIDAS', 'ASSA'])
      expect(corpus.muestras.some(p => p.familia.includes(familia)), familia).toBe(true);
    expect(corpus.muestras.every(p => p.fuente && p.dxf.includes('AC1032'))).toBe(true);
    expect(corpus.excluidas.map(e => e.familia)).not.toContain('FALDONES');
  });
  // Para que un producto no se quede con la forma antigua cuando se mejora otro (Iván, 12/2026): aquí pasan todos.
  it('las mismas reglas de capas en todos los productos: el cristal en DISCO1 y nada en el CORTE que la máquina no conozca', () => {
    for (const m of corpus.muestras) {
      const nombre = `${m.familia} ${m.ejemplo}`;
      expect(leerPlanoTexto(m.dxf).modelo.filter(p => p.capa === 'corte (vent)'), nombre).toEqual([]);
      expect(corteDelPlano(m.dxf).avisos, nombre).toEqual([]);
    }
  });
});


describe('Impresión de puertas', () => {
  it.each(referencia.planos.filter(p => p.familia.startsWith('Puertas') && !p.familia.includes('Portanova')))('$familia $ejemplo: conserva las piezas y cotas, sin colisiones nuevas', p => {
    const m = corpus.muestras.find(m => m.familia === p.familia && m.ejemplo === p.ejemplo);
    const a = auditarDxf(m.dxf, { capasTextosExcluidas: ['ROTULADOR'] });
    for (const h of a.hojas) {
      expect(h.ventanas.length).toBeGreaterThanOrEqual(2);
      expect(h.solapes, h.nombre).toEqual([]);
      expect(h.cruces, h.nombre).toEqual([]);
      expect(h.recortes, h.nombre).toEqual([]);
      expect(h.encimaCajetin, h.nombre).toEqual([]);
    }
    const anterior = paraHuella(m.dxf);
    const ps = leerPlanoTexto(anterior).modelo.map(sinHandle);
    const ts = leerPlanoTexto(anterior).modelo.filter(p => p.tipo === 'texto' && !p.deCota);
    expect(hash(ts.map(({ capa, valor }) => ({ capa, valor })))).toBe(p.ordenTextos);
    const referenciaVisible = anterior === m.dxf ? a : auditarDxf(anterior, { capasTextosExcluidas: ['ROTULADOR'] });
    const visibles = new Set(referenciaVisible.hojas.flatMap(h => h.textos.filter(t => t.ventana).map(t => t.handle)));
    for (const i of p.textosEnHoja) expect(visibles.has(ts[i].handle), ts[i].valor).toBe(true);
    expect(hash(ps.filter(p => !p.deCota && !['texto', 'cota'].includes(p.tipo) && p.capa !== 'cotas'))).toBe(p.geometria);
    expect(hash(ps.filter(p => p.tipo === 'texto' && !p.deCota && p.capa !== 'texto'))).toBe(p.textosFijos);
    expect(hash(ps.filter(p => p.tipo === 'texto' && !p.deCota && p.capa === 'texto').map(p => p.valor).sort())).toBe(p.textos);
    const cotas = ps.filter(p => p.tipo === 'cota'), f = cotasMain.find(q => q.familia === p.familia && q.ejemplo === p.ejemplo);
    const bloques = [];
    for (const q of ps) {
      if (q.tipo === 'cota') bloques.push([q]);
      else if (q.deCota) bloques.at(-1)?.push(q);
    }
    expect(hash(cotas.map(({ a, b, capa, valor, estilo, medida }) => ({ a, b, capa, valor, estilo, medida })))).toBe(p.cotas);
    expect(cotas).toHaveLength(f.cotas.length);
    cotas.forEach((c, i) => { if (!f.marcadas.includes(i)) {
      expect(hash(c), `cota ${i}: ${c.valor ?? c.medida}`).toBe(f.cotas[i]);
      expect(hash(bloques[i]), `líneas y número de cota ${i}`).toBe(f.bloques[i]);
    } });
    if (/Santa Pau/.test(p.familia) || /Araujo/.test(p.familia) && p.ejemplo !== 'AR2506255') expect(hash(anterior)).toBe(p.dxf);
  }, 30000);
  it('System Dock: una presentación por cada una de sus dos lonas, con el corte compartido completo', () => {
    const m = corpus.muestras.find(m => m.familia === 'Puertas / System Dock');
    const a = auditarDxf(m.dxf, { capasTextosExcluidas: ['ROTULADOR'] });
    expect(a.hojas).toHaveLength(2);
  });
  it('en cada hoja de puertas con restos se leen las dos opciones del mismo corte', () => {
    expect(anterioresPuertas.size).toBeGreaterThan(0);
    for (const dxf of anterioresPuertas.keys()) {
      for (const hoja of presentacionesDxf(dxf)) {
        const titulos = hoja.primitivas.filter(p => p.tipo === 'texto' && p.color === 23).map(p => p.valor);
        expect(titulos).toEqual(expect.arrayContaining(['OPCIÓN 1 · TODO EN EL ROLLO', 'OPCIÓN 2 · CON RESTOS', 'CORTAR SOLO UNA DE LAS DOS OPCIONES']));
      }
    }
  });
  it('conserva todos los cortes y archivos del bot', () => {
    for (const k of ['integridadToldos', 'integridadPuertas', 'integridadRemolques']) expect(corpus[k], k).toEqual(referencia[k]);
  });
});


describe('Portanova en la hoja A4', () => {
  it.each(referenciaPortanova.portanova)('$ejemplo: conserva la extracción DWG y muestra todo el corte en cada hoja', r => {
    const dxf = corpus.muestras.find(m => m.familia === r.familia && m.ejemplo === r.ejemplo).dxf;
    const corte = corteDelPlano(dxf);
    expect(corte.error).toBeNull();
    const anterior = corteDelPlano(paraHuella(dxf));
    expect(anterior.huella).toBe(r.extraccion.huella);
    expect(hash(entidadesCorte(anterior.entidades))).toBe(r.extraccion.bot);

    const plano = leerPlanoTexto(dxf), presentaciones = presentacionesDxf(dxf, plano);
    const auditadas = auditarDxf(dxf, { plano, presentaciones, capasTextosExcluidas: ['ROTULADOR'] }).hojas;
    expect(presentaciones.map(h => h.nombre)).toEqual(crucesMain.find(q => q.ejemplo === r.ejemplo).hojas.map(h => h.nombre));
    const dentro = (b, z) => b.x0 >= z.x0 - 1e-5 && b.x1 <= z.x1 + 1e-5 && b.y0 >= z.y0 - 1e-5 && b.y1 <= z.y1 + 1e-5;
    const maquina = plano.modelo.filter(p => ['DISCO1', 'DISCO2', 'CUTTER', 'taladro'].includes(p.capa)
      && dentro(cajaPrimitiva(p), corte.recuadro));
    expect(maquina.length).toBeGreaterThan(0);

    for (const [i, h] of presentaciones.entries()) {
      const ventanas = [...new Map(h.primitivas.filter(p => p.recorte).map(p => [p.recorte.id, p.recorte])).values()];
      const vistasCorte = ventanas.filter(v => v.modelo[0] > corte.recuadro.x0);
      expect(vistasCorte.length).toBeGreaterThan(0);
      expect(vistasCorte.every(v => Math.abs(v.escala - vistasCorte[0].escala) < 1e-5)).toBe(true);
      for (const p of maquina) {
        const cajas = p.curva ? segmentos(p, .00001).map(cajaPrimitiva) : [cajaPrimitiva(p)];
        expect(vistasCorte.some(v => cajas.every(b => dentro(b, v.zona))), p.handle).toBe(true);
      }
      const papel = h.primitivas.filter(p => p.tipo === 'texto' && !p.recorte);
      const esDelCorte = p => vistasCorte.some(v => Math.abs(p.punto[0] - v.centro[0]) < v.ancho / 2 && Math.abs(p.punto[1] - v.centro[1]) < v.alto / 2);
      const textosCorte = new Set(h.primitivas.filter(p => p.tipo === 'texto' &&
        (vistasCorte.includes(p.recorte) || !p.recorte && esDelCorte(p))).map(p => p.handle));
      const textoRestos = papel.filter(p => p.valor === 'CORTAR DE RESTOS');
      for (const t of textoRestos) expect(esDelCorte(t)).toBe(true);
      for (const titulo of ['MATERIALES:', 'IMPORTANTE', 'NOTAS DE CONFECCIÓN'])
        expect(papel.some(p => p.valor.startsWith(titulo)), titulo).toBe(true);
      const a = auditadas[i];
      expect(a.solapes, h.nombre).toEqual([]);
      expect(a.cruces.filter(c => textosCorte.has(c.handle)), h.nombre).toEqual([]);
      expect(a.cruces.length).toBeLessThanOrEqual(crucesMain.find(q => q.ejemplo === r.ejemplo).hojas[i].cantidad);
      expect(a.recortes, h.nombre).toEqual([]);
      expect(a.encimaCajetin, h.nombre).toEqual([]);
    }
  });
  it('conserva los 42 DXF de las familias aprobadas', () => {
    for (const p of referenciaPortanova.protegidos) {
      const m = corpus.muestras.find(m => m.familia === p.familia && m.ejemplo === p.ejemplo);
      expect(createHash('sha256').update(paraHuella(m.dxf)).digest('hex'), `${p.familia} ${p.ejemplo}`).toBe(p.sha);
    }
  });
  it('ningún rótulo ni número pisa una raya del alzado (Iván, 22/12/2026)', () => {
    for (const r of referenciaPortanova.portanova) {
      const m = corpus.muestras.find(m => m.familia.includes('Portanova') && m.ejemplo === r.ejemplo);
      const cruces = auditarDxf(m.dxf, { capasTextosExcluidas: ['ROTULADOR'] }).hojas.flatMap(h => h.cruces.map(q => `${h.nombre}: ${q.texto}`));
      expect(cruces, r.ejemplo).toEqual([]);
    }
  });
  it('AR2605220: separa la nota del saco de su cota sin reducir la letra', () => {
    const m = corpus.muestras.find(m => m.ejemplo === 'AR2605220');
    const a = auditarDxf(m.dxf, { capasTextosExcluidas: ['ROTULADOR'] });
    expect(a.hojas.flatMap(h => h.solapes)).toEqual([]);
  });
});


describe('Impresión de toldos', () => {
  it.each(referencia.planos.filter(p => p.familia.startsWith('Toldos')))('$familia $ejemplo: A4 legible y geometría intacta', p => {
    const m = corpus.muestras.find(m => m.familia === p.familia && m.ejemplo === p.ejemplo);
    const a = auditarDxf(m.dxf, { capasTextosExcluidas: ['ROTULADOR'] });
    for (const h of a.hojas) {
      expect(h.nombre).not.toContain(' + ');
      expect(h.ventanas.length).toBeGreaterThanOrEqual(2);
      expect(h.solapes, h.nombre).toEqual([]);
      expect(h.cruces, h.nombre).toEqual([]);
      expect(h.recortes, h.nombre).toEqual([]);
      expect(h.encimaCajetin, h.nombre).toEqual([]);
    }
    const ps = leerPlanoTexto(paraHuella(m.dxf)).modelo.map(sinHandle);
    const ts = leerPlanoTexto(m.dxf).modelo.filter(p => p.tipo === 'texto' && !p.deCota);
    expect(hash(ts.map(({ capa, valor }) => ({ capa, valor })))).toBe(p.ordenTextos);
    const visibles = new Set(a.hojas.flatMap(h => h.textos.filter(t => t.ventana).map(t => t.handle)));
    for (const i of p.textosEnHoja) expect(visibles.has(ts[i].handle), ts[i].valor).toBe(true);
    expect(hash(ps.filter(p => !p.deCota && !['texto', 'cota'].includes(p.tipo) && p.capa !== 'cotas'))).toBe(p.geometria);
    expect(hash(ps.filter(p => p.tipo === 'texto' && !p.deCota && p.capa !== 'texto'))).toBe(p.textosFijos);
    expect(hash(ps.filter(p => p.tipo === 'texto' && !p.deCota && p.capa === 'texto').map(p => p.valor).sort())).toBe(p.textos);
    expect(hash(ps.filter(p => p.tipo === 'cota').map(({ a, b, capa, valor, estilo, medida }) => ({ a, b, capa, valor, estilo, medida })))).toBe(p.cotas);
  }, 30000);
  it.each(referencia.planos.filter(p => /^(Remolques|ASSA)/.test(p.familia)))('$familia $ejemplo: conserva su DXF completo de main', p => {
    expect(hash(paraHuella(corpus.muestras.find(m => m.familia === p.familia && m.ejemplo === p.ejemplo).dxf))).toBe(p.dxf);
  });
  it('conserva todos los cortes, colocaciones y DXF del bot', () => {
    for (const k of ['integridadToldos', 'integridadPuertas', 'integridadRemolques']) expect(corpus[k], k).toEqual(referencia[k]);
  });
});


describe('Presentación de ganado', () => {
  it.each(referenciaGanado.ganado)('$ejemplo: una A4 con dibujo y corte, sin colisiones y con el modelo conservado', p => {
    const m = corpus.muestras.find(m => m.ejemplo === p.ejemplo);
    const r = auditarDxf(m.dxf, { capasTextosExcluidas: ['ROTULADOR'] });
    expect(r.hojas).toHaveLength(1);
    const h = r.hojas[0];
    expect(h.ventanas).toHaveLength(2);
    expect(h.solapes).toEqual([]);
    expect(h.cruces).toEqual([]);
    expect(h.recortes).toEqual([]);
    expect(h.encimaCajetin).toEqual([]);
    expect(h.textos.some(t => /^N\d+$/.test(t.texto))).toBe(false);
    const primitivas = presentacionesDxf(m.dxf)[0].primitivas.filter(p => !(p.tipo === 'texto' && p.capa === 'ROTULADOR'))
      .map(p => p.tipo === 'raya' && p.capa === 'cotas' ? { ...p, deCota: true } : p);
    expect(crucesRotulosLineas(primitivas), 'Incluidas las referencias nuevas de las notas').toEqual([]);
    const ps = leerPlanoTexto(paraHuella(m.dxf)).modelo;
    expect(hash(ps.filter(p => !p.deCota && !['texto', 'cota'].includes(p.tipo) && p.capa !== 'cotas').map(sinHandle))).toBe(p.geometria);
    expect(hash(ps.filter(p => p.tipo === 'texto' && !p.deCota && p.capa !== 'texto').map(sinHandle))).toBe(p.textosFijos);
    expect(hash(ps.filter(p => p.tipo === 'texto' && !p.deCota && p.capa === 'texto').map(p => p.valor).sort())).toBe(p.textos);
    expect(hash(ps.filter(p => p.tipo === 'cota').map(({ a, b, medida, valor, capa, estilo }) => ({ a, b, medida, valor, capa, estilo })))).toBe(p.cotas);
  });

  it.each(referenciaGanado.otras.filter(p => p.familia.startsWith('Remolques') || p.familia.startsWith('ASSA')))('$familia $ejemplo: DXF idéntico a main eba659e', p => {
    expect(hash(paraHuella(corpus.muestras.find(m => m.familia === p.familia && m.ejemplo === p.ejemplo).dxf))).toBe(p.dxf);
  });

  it('conserva los 21 DXF del bot y su colocación, incluido el ganado', () => {
    expect(corpus.integridadRemolques).toEqual(referenciaGanado.integridadRemolques);
  });
});
