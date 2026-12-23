import { expect, it } from 'vitest';
import { escribirPlanoImpreso } from './planoImpreso.js';
import { generarCorteLona } from './index.js';
import { auditarDxf } from './auditoriaPlano.js';
import { leerPlanoTexto, presentacionesDxf } from '../../flujoDwg/planoDxf.js';
import { anchoArial } from './texto.js';

const lienzo = x => ({ lineas: [], cotas: [], arcos: [], circulos: [],
  polilineas: [{ capa: 'DISCO1', puntos: [[x, 100], [x + 2, 100], [x + 2, 102], [x, 102]], cerrada: true }],
  textos: [{ capa: 'texto', valor: 'A1', x: x + 1, y: 101, h: .1, centrado: true }] });
const nuevo = () => ({ ...lienzo(100), corte: lienzo(110), zonas: { toldos: { x0: 99, x1: 103, y0: 99, y1: 103 }, corte: { x0: 109, x1: 113, y0: 99, y1: 103 } } });
it('reutiliza una entrada idéntica sin compartir los cambios del consumidor y distingue el cajetín', () => {
  const cabecera = { pedido: 'PRUEBA', of: '0233311' };
  const p = nuevo(), a = escribirPlanoImpreso(p, cabecera), dxf = a.dxf;
  p.textos[0].valor = 'CAMBIADO'; a.dxf = 'CAMBIADO';
  const q = nuevo(), b = escribirPlanoImpreso(q, cabecera);
  expect(b.dxf).toBe(dxf); expect(q.textos[0].valor).toBe('A1');
  q.textos[0].valor = 'SEGUNDO CAMBIO';
  expect(escribirPlanoImpreso(nuevo(), cabecera).dxf).toBe(dxf);
  expect(escribirPlanoImpreso(nuevo(), { ...cabecera, of: '0233312' }).dxf).not.toBe(dxf);
});

// AR2605858 (Iván, 21/12/2026): «E.TØ40» se estorbaba a sí mismo y la nota de 17 salía en columna dentro de A1.
const cortinaEt = (width, bamba, ventana) => ({
  id: 'a', of: '0239991', model: 'CORTINA', workType: 'FULL_AWNING', units: 1, width, projection: 250,
  hasValance: bamba > 0, valanceHeight: bamba, valanceCurve: 'RECTA', device: 'MAQ. INTERIOR', crankHeight: 170,
  machineSide: 'M.F.IZQ', placement: 'TECHO', rotFabric: 'NO', rotValance: 'NO', remate: 'COMO TELA',
  curtainHasWindow: ventana, curtainFinish: 'NORMAL', curtainBottomFinish: 'ET', curtainWindowReference: 'SUELO',
  curtainWindowHeight: 136, curtainWindowCorner: 55, curtainWindowFloorHeight: 120,
  curtainFabricAdjustment: 'NINGUNO', curtainFabricAdjustmentCm: 0
});
const pareja = [cortinaEt(310, 20, true), { ...cortinaEt(260, 15, true), id: 'b', of: '0239992' }];
const generarCortinas = (awnings) => generarCorteLona({
  orderCode: 'AR26EJEMPLO', customer: 'PRUEBA', technician: 'IVÁN', orderDate: '2026-12-21', structureColor: 'BLANCO',
  fabric: 'PVC580MAR|||250|||LONA PVC 580 MARFIL :250 AN|||PLASTICA (LONA)', awnings
}, { ofStockSacos: '0230811' });
const rotuloEt = nombre => nombre.startsWith('Ø') ? 'E.T' + nombre : 'E.T ' + nombre;
it('sin campo de tubo el plano es idéntico al de Ø40', () => {
  const plano = a => leerPlanoTexto(generarCortinas([a]).plano[0].dxf).modelo;
  expect(plano(pareja[0])).toEqual(plano({ ...pareja[0], curtainEtTube: 'Ø40' }));
});

it.each([[310, 20, true], [260, 15, true], [310, 0, true], [310, 20, false], [450, 20, true], [160, 20, false],
  [310, 20, true, 'Ø30', 14], [260, 15, true, 'Ø50', 20], [310, 20, false, '40×20', 18], [310, 20, true, 'Ø45', '18,5'],
  [310, 20, true, 'Otro', 23]])(
  'cortina de %i con E.T. y bamba de %i (ventana: %s): el tubo y su nota van bajo el cuerpo, seguidos y sin enlaces', (width, bamba, ventana, tube = 'Ø40', raya = 17) => {
    const manual = tube === 'Otro' ? { curtainEtName: '60×40', curtainEtIncreaseCm: 16, curtainEtMarkCm: 27 } : {};
    const nombre = manual.curtainEtName || tube;
    const { plano: [{ dxf }] } = generarCortinas([{ ...cortinaEt(width, bamba, ventana), curtainEtTube: tube, ...manual }]);
    const { modelo } = leerPlanoTexto(dxf);
    const et = modelo.find(p => p.tipo === 'texto' && p.valor === rotuloEt(nombre));
    // Con bamba, los dos pasos en orden: primero la bamba por el derecho y después la E.T. por el revés (Iván, 22/12/2026).
    const pasos = bamba ? ['DERECHO: MARCAR A ' + raya + ' CM DEL CORTE Y SOLDAR LA BAMBA', 'REVÉS: SOLDAR LA E.T. ' + nombre + ' EN LA MARCA DE ROTULADOR']
      : ['MARCAR 17 CM POR EL DERECHO (MEDIDA LONA CORTADA) Y SOLDAR'];
    const notas = pasos.map(v => modelo.find(p => p.tipo === 'texto' && p.valor === v));
    // Bordes horizontales del corte en la vertical de los rótulos: el de abajo del cuerpo y el de arriba de la bamba.
    const bordes = modelo.filter(p => p.tipo === 'raya' && p.capa === 'DISCO1' && Math.abs(p.a[1] - p.b[1]) < 1e-6
      && Math.min(p.a[0], p.b[0]) < et.punto[0] && Math.max(p.a[0], p.b[0]) > et.punto[0]).map(p => p.a[1]);
    const cuerpo = Math.min(...bordes.filter(y => y > et.punto[1]));
    const tira = Math.max(-Infinity, ...bordes.filter(y => y < et.punto[1]));
    expect(bordes.filter(y => y < et.punto[1])).toHaveLength(bamba ? 2 : 0);
    expect(cuerpo - et.punto[1]).toBeLessThan(0.2);
    const alturas = [et, ...notas].map(p => p.punto[1]);
    expect(alturas).toEqual(alturas.toSorted((a, b) => b - a));
    expect(alturas.at(-1)).toBeGreaterThan(tira);
    // La bamba con E.T. no lleva varilla: ni una raya de rotulador por debajo del cuerpo.
    expect(modelo.filter(p => p.tipo === 'raya' && p.capa === 'ROTULADOR' && p.a[1] < cuerpo && p.a[0] < et.punto[0] && p.b[0] > et.punto[0])).toEqual([]);
    // Ninguna línea de enlace sale de ellos: en la vertical de los rótulos no hay rayas de la capa de cotas.
    expect(modelo.filter(p => p.tipo === 'raya' && p.capa === 'cotas' && !p.deCota
      && Math.min(p.a[0], p.b[0]) < et.punto[0] + 0.3 && Math.max(p.a[0], p.b[0]) > et.punto[0] - 0.3
      && Math.min(p.a[1], p.b[1]) < cuerpo)).toEqual([]);
    // Las bastillas de los lados de la bamba, a su altura.
    const lados = modelo.filter(p => p.tipo === 'texto' && p.valor === 'B.N(4)' && p.punto[1] < cuerpo);
    expect(lados).toHaveLength(bamba ? 2 : 0);
    for (const p of lados) expect([p.punto[1] < tira, p.giro ?? 0]).toEqual([true, 0]);
    const { hojas: [hoja] } = auditarDxf(dxf, { capasTextosExcluidas: ['ROTULADOR'] });
    for (const v of pasos) {
      const { caja, alturaMm } = hoja.textos.find(t => t.texto === v);
      expect((caja.y1 - caja.y0) / alturaMm).toBeLessThan(3);
    }
    expect([hoja.solapes, hoja.cruces]).toEqual([[], []]);
    // El título del corte no pasa del de la hoja, por poca lona que haya.
    for (const t of hoja.textos.filter(t => t.ventana && t.capa === 'cotas' && /^(CORTE|CRISTAL)/.test(t.texto))) expect(t.alturaMm).toBeLessThan(2.6);
  });

// Iván, 22/12/2026: en el corte «REVÉS» caía sobre la raya de rotulador, la OF la rozaba y la de arriba iba en dos líneas.
it.each([['Ø40', 17], ['Ø30', 14], ['Ø50', 20], ['40×20', 18]])('con dos cortinas, E.T. %s y los pasos siguen bajo cada cuerpo, y cada globo señala su raya con una flecha', (curtainEtTube, raya) => {
  const { plano: [{ dxf }] } = generarCortinas(pareja.map(a => ({ ...a, curtainEtTube })));
  const { modelo } = leerPlanoTexto(dxf);
  const de = (tipo, capa) => modelo.filter(p => p.tipo === tipo && p.capa === capa);
  const et = de('texto', 'texto').filter(p => p.valor === rotuloEt(curtainEtTube));
  const flechas = de('sombreado', 'cotas');
  const horizontal = p => Math.abs(p.a[1] - p.b[1]) < 1e-6;
  const toca = (capa, y) => de('raya', capa).filter(l => horizontal(l) && Math.abs(l.a[1] - y) < 1e-4
    && flechas.some(f => f.puntos.some(q => [l.a, l.b].some(e => Math.hypot(q[0] - e[0], q[1] - e[1]) < 1e-4)))).length;
  expect([et.length, flechas.length]).toEqual([2, 4]);
  // Cada número, en su globo: dos en las rayas y dos en los pasos, por cortina.
  const globos = modelo.filter(p => p.tipo === 'arco' && p.capa === 'cotas');
  const numeros = de('texto', 'texto').filter(p => /^[12]$/.test(p.valor));
  expect([globos.length, numeros.length]).toEqual([8, 8]);
  for (const n of numeros) expect(Math.min(...globos.map(g => Math.hypot(g.punto[0] - n.punto[0], g.punto[1] - n.punto[1])))).toBeLessThan(1e-4);
  for (const { punto: [x, y] } of et) {
    const corte = Math.min(...de('raya', 'DISCO1').filter(l => horizontal(l) && Math.min(l.a[0], l.b[0]) < x && Math.max(l.a[0], l.b[0]) > x && l.a[1] > y).map(l => l.a[1]));
    expect(corte - y).toBeLessThan(0.2);
    expect([toca('ejes', corte + raya / 100), toca('ROTULADOR', corte + (raya + 4) / 100)]).toEqual([1, 1]);
  }
});
it('la nota de la E.T. también habla de la bamba cuando va en otra tela', () => {
  const { plano } = generarCortinas([{ ...cortinaEt(310, 20, true), valanceFabric: 'PVC580BLA|||250|||LONA PVC 580 BLANCO :250 AN|||PLASTICA (LONA)' }]);
  expect(plano.some(p => p.dxf.includes('SOLDAR LA BAMBA'))).toBe(true);
});
it('en el corte de la cortina los rótulos van en lo libre de cada pieza, separados de sus rayas de rotulador', () => {
  for (const awnings of [pareja, [cortinaEt(310, 20, false)], [cortinaEt(260, 0, true)],
    pareja.map(a => ({ ...a, curtainBottomFinish: 'TUBO DE CARGA' }))]) {
    const { cortes: { conSacos: [lona] } } = generarCortinas(awnings);
    const rayas = lona.dibujo.lineas.filter(l => l.capa === 'ROTULADOR');
    expect(rayas.length).toBeGreaterThan(0);
    const cerca = lona.dibujo.textos.filter(t => t.capa === 'texto').flatMap(t => {
      const [w, h] = [anchoArial(t.valor, t.h) / 2, t.h / 2], [mx, my] = t.giro ? [h, w] : [w, h];
      return rayas.filter(l => Math.min(l.x1, l.x2) < t.x + mx + 15 && Math.max(l.x1, l.x2) > t.x - mx - 15
        && Math.min(l.y1, l.y2) < t.y + my + 15 && Math.max(l.y1, l.y2) > t.y - my - 15).map(() => t.valor);
    });
    expect(cerca).toEqual([]);
  }
});
it('impreso, el corte de la cortina deja aire entre rótulos y rayas y pone la OF en una línea', () => {
  const { plano: [{ dxf }] } = generarCortinas(pareja);
  for (const h of presentacionesDxf(dxf)) {
    const rayas = h.primitivas.filter(p => p.tipo === 'raya' && p.capa === 'ROTULADOR' && Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1]) > 10);
    expect(rayas.length).toBeGreaterThan(3);
    const hoja = auditarDxf(dxf, { capasTextosExcluidas: ['ROTULADOR'] }).hojas.find(q => q.nombre === h.nombre);
    const pegados = hoja.textos.filter(t => t.ventana && rayas.some(l => Math.min(l.a[0], l.b[0]) < t.caja.x1 && Math.max(l.a[0], l.b[0]) > t.caja.x0
      && Math.min(l.a[1], l.b[1]) < t.caja.y1 + 0.1 && Math.max(l.a[1], l.b[1]) > t.caja.y0 - 0.1));
    expect(pegados.map(t => t.texto)).toEqual([]);
    // Las letras de las bambas, derechas.
    const letras = h.primitivas.filter(p => p.tipo === 'texto' && ['A', 'B'].includes(p.valor));
    expect(letras.length).toBeGreaterThan(1);
    expect(letras.map(p => ((p.giro ?? 0) + (p.recorte?.giro ?? 0)) % 180)).toEqual(letras.map(() => 0));
    // «REVÉS», del mismo lado de la raya que la OF de su pieza.
    const [of, reves] = ['0239992', 'REVÉS'].map(v => hoja.textos.find(t => t.ventana && t.texto === v).caja);
    expect(rayas.filter(l => Math.min(l.a[0], l.b[0]) < of.x0 && Math.max(l.a[0], l.b[0]) > of.x1
      && l.a[1] < Math.max(of.y1, reves.y1) && l.a[1] > Math.min(of.y0, reves.y0))).toEqual([]);
    const ofs = hoja.textos.filter(t => t.texto.startsWith('OF 0239991 / 0239992'));
    // Una por rollo: las dos opciones de la lona y el cristal.
    expect(ofs).toHaveLength(3);
    for (const t of ofs) expect((t.caja.y1 - t.caja.y0) / t.alturaMm).toBeLessThan(1.6);
  }
});
