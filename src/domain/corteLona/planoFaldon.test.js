import { describe, expect, it } from 'vitest';
import { calculateOrder } from '../rules.js';
import { generarCorteLona } from './index.js';
import { archivoCorte } from './opcionesArchivo.js';
import { piezasFaldon } from './faldon.js';
import { pedido5652 } from './fixtures/pedido5652.js';
import { auditarDxf } from './auditoriaPlano.js';
import { pedidoFaldon } from './fixtures/pedidoFaldon.js';
import { corteDelPlano, entidadesCorte } from '../../flujoDwg/corteDwg.js';
import { leerPlanoTexto } from '../../flujoDwg/planoDxf.js';
import { renderizarPaginasDxf } from '../../cadPaginas/renderDxfSvg.ts';
import { cortesDelDxf } from '../../cadPaginas/cortesDxf.ts';

function comprobarCrucesDeCotas(plano) {
  const obra = plano.modelo.filter(p => p.tipo === 'raya' && p.capa === 'vent-pre-noimpr' && !p.deCota);
  const cotas = [];
  let actual;
  for (const p of plano.modelo) {
    if (p.tipo === 'cota' && p.capa === 'cotas') {
      const alineada = obra.some(o => o.a[1] !== o.b[1] &&
        ((o.a.every((v, i) => v === p.a[i]) && o.b.every((v, i) => v === p.b[i])) ||
         (o.b.every((v, i) => v === p.a[i]) && o.a.every((v, i) => v === p.b[i]))));
      actual = { alineada, trazos: [] };
      cotas.push(actual);
    } else if (p.tipo === 'raya' && p.capa === 'cotas' && p.deCota) actual.trazos.push(p);
  }
  const trazos = cotas.flatMap(c => c.trazos);
  const lado = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const cruza = (r, s) => lado(r.a, r.b, s.a) * lado(r.a, r.b, s.b) < -1e-12
    && lado(s.a, s.b, r.a) * lado(s.a, s.b, r.b) < -1e-12;
  expect(cotas.filter(c => c.alineada)).toHaveLength(5);
  expect(obra).toHaveLength(7);
  expect(trazos.flatMap(c => obra.filter(o => cruza(c, o)).map(o => [c.a, c.b, o.a, o.b]))).toEqual([]);
  for (const c of cotas.filter(c => c.alineada)) {
    const otras = cotas.filter(o => o !== c).flatMap(o => o.trazos);
    expect(c.trazos.some(r => otras.some(o => cruza(r, o)))).toBe(false);
  }
}

describe('plano de faldones', () => {
  it('AR2605652 dibuja el terminado con escalón y acota la ventana en las dos hojas legibles', () => {
    const { plano: [{ dxf, geometria }] } = generarCorteLona(pedido5652(), { ofStockSacos: '0230811' });
    expect(geometria.hojas.map(h => [h.nombre, h.cajetin.OF])).toEqual([['FALDÓN A', '0234183'], ['FALDÓN B', '0234183']]);
    const cuerpos = geometria.polilineas.filter(p => p.capa === 'referencias' && p.puntos.length > 4);
    expect(cuerpos).toHaveLength(2);
    const cotasDiagonales = geometria.cotas.filter(c => c.alineada);
    expect(cotasDiagonales).toHaveLength(5);
    expect(cotasDiagonales.every(c => c.capa === 'cotas' && c.estilo === 'XERAL' && c.rotulo == null)).toBe(true);
    expect(cotasDiagonales.every(c => !c.enlaceTexto)).toBe(true);
    expect(cuerpos.every(p => !p.tipoLinea)).toBe(true);
    expect(geometria.polilineas.filter(p => p.capa === 'corte')).toHaveLength(0);
    expect(geometria.textos.map(t => t.valor)).toEqual(expect.arrayContaining(['A', 'B']));
    expect(geometria.textos.some(t => t.valor.startsWith('FALDÓN '))).toBe(false);
    const rematesArriba = geometria.textos.filter(t => t.valor === 'E.T.FALDÓN');
    expect(rematesArriba).toHaveLength(2);
    expect(rematesArriba.every(t => Math.abs(t.giro) > 5)).toBe(true);
    expect(geometria.textos.filter(t => t.valor === 'T.O')).toHaveLength(2);
    const etiquetasOreja = geometria.textos.filter(t => t.valor === 'T.ORELLA (3 OLLADOS)');
    expect(etiquetasOreja).toHaveLength(2);
    expect(etiquetasOreja.every(t => t.h > 0.035)).toBe(true);
    const rematesBajo = geometria.textos.filter(t => t.valor === 'B.N.(4)' && t.giro === 0);
    for (const [i, rotulo] of etiquetasOreja.entries()) {
      // La oreja queda encima de su raya y el rótulo de la bastilla debajo.
      const raya = geometria.lineas.find(l => l.capa === 'referencia-1' && l.x2 - l.x1 > 0.9 && l.x1 < rotulo.x && rotulo.x < l.x2
        && Math.abs(l.y1 - l.y2) < 1e-8 && l.y1 > rematesBajo[i].y && l.y1 < rotulo.y);
      expect(raya).toBeDefined();
    }
    expect(geometria.textos.filter(t => t.valor === 'B.N.(4)' && Math.abs(t.giro) === 90)).toHaveLength(2);
    expect(geometria.textos.filter(t => t.valor === 'B.N.(4)' && Math.abs(t.giro) > 60 && Math.abs(t.giro) < 80)).toHaveLength(2);
    expect(geometria.polilineas.filter(p => p.capa === 'marca')).toHaveLength(2);
    expect(geometria.polilineas.filter(p => p.capa === 'ejes')).toHaveLength(2);
    expect(geometria.lineas.filter(l => l.capa === 'cotas')).toEqual([]);
    const referencias = geometria.lineas.filter(l => l.capa === 'referencia-1');
    expect(referencias).toHaveLength(12); // una oreja por mano, línea y cinco segmentos de flecha
    const obra = geometria.lineas.filter(l => l.capa === 'vent-pre-noimpr');
    const diagonales = obra.filter(l => l.y1 < l.y2);
    const tangentes = obra.filter(l => l.y1 > l.y2);
    expect(tangentes).toHaveLength(2);
    const horizontales = obra.filter(l => l.y1 === l.y2);
    expect(diagonales).toHaveLength(3);
    const [primera, segunda, unica] = diagonales;
    expect(segunda.x1 - primera.x1).toBeCloseTo(0.28);
    expect(segunda.y1 - primera.y1).toBeCloseTo(-0.1);
    expect(segunda).toMatchObject({ x2: primera.x2, y2: primera.y2 });
    for (const [i, d] of [...diagonales, ...tangentes].entries()) {
      const c = cotasDiagonales.find(c => c.x1 === d.x1 && c.y1 === d.y1 || c.x2 === d.x1 && c.y2 === d.y1);
      expect(c.valor).toBeCloseTo([287.9, 275.73, 281.37, 203.14, 179.69][i]);
      expect(c.valor).toBeCloseTo(Math.hypot(d.x2 - d.x1, d.y2 - d.y1) * 100, 6);
      expect([[c.x1, c.y1], [c.x2, c.y2]]).toEqual(expect.arrayContaining([[d.x1, d.y1], [d.x2, d.y2]]));
    }
    expect(horizontales).toHaveLength(2);
    for (const [i, h] of horizontales.entries()) {
      const d = i ? unica : primera, signo = i ? -1 : 1;
      const tubo = geometria.circulos[i];
      const t = tangentes[i];
      expect(t).toMatchObject({ x2: h.x2, y2: h.y2 });
      expect(t.y1).toBeGreaterThan(tubo.y);
      expect(Math.hypot(t.x1 - tubo.x, t.y1 - tubo.y)).toBeCloseTo(0.04, 6);
      expect((t.x1 - tubo.x) * (t.x2 - t.x1) + (t.y1 - tubo.y) * (t.y2 - t.y1)).toBeCloseTo(0, 6);
      expect(h.x1).toBeCloseTo(tubo.x - signo * 0.1);
      expect(h.y1).toBeCloseTo(tubo.y - 0.41);
      const ancho = i ? 185 : 209;
      expect(h.x2 - h.x1).toBeCloseTo(signo * ancho / 100);
      const puntos = cuerpos[i].puntos;
      const j = puntos.findIndex(([x, y]) => Math.hypot(x - h.x2, y - h.y2) < 1e-6);
      expect(j).toBeGreaterThan(-1);
      const [x, y] = puntos[j - signo], [u, v] = puntos[j - 2 * signo];
      expect(x).toBeCloseTo(h.x2, 6);
      expect(y).toBeCloseTo(h.y2 + 0.03, 6);
      const distancia = Math.abs((u - x) * (tubo.y - y) - (v - y) * (tubo.x - x)) / Math.hypot(u - x, v - y);
      expect(distancia).toBeCloseTo(0.04, 6);
      expect(geometria.cotas.some(c => c.valor === 3 && c.giro === 90 && c.y1 === h.y2 && c.x1 === h.x2)).toBe(true);
      expect(geometria.cotas.some(c => c.x1 === h.x1 && c.y1 === h.y1 && c.x2 === h.x2 && c.y2 === h.y2)).toBe(false);
      expect(d).toMatchObject({ x1: h.x1, x2: h.x2, y2: h.y2 });
      expect(d.y2 - d.y1).toBeCloseTo(i ? 2.12 : 1.98);
      expect(Math.hypot(d.x2 - d.x1, d.y2 - d.y1) * 100).toBeCloseTo(i ? 281.37 : 287.9);
      const base = d.y1 - (i ? 0 : 0.1);
      expect(referencias.some(l => Math.abs(l.y1 - base - 0.235) < 1e-6 && l.y1 === l.y2)).toBe(true);
      expect(geometria.lineas.filter(l => l.capa === 'marca' && l.x1 === l.x2
        && Math.abs(l.x1 - h.x1) < 0.15 && Math.abs(l.y1 - l.y2) > 1)).toHaveLength(1);
      expect(rematesBajo[i].y).toBeLessThan(base);
      const margenes = geometria.cotas.filter(c => c.valor === 20 && c.giro === 0 && Math.abs(c.x1 - h.x1) < 2.2);
      expect(margenes).toHaveLength(2);
      expect(margenes.every(c => Math.abs(c.d - h.y1) > 0.035)).toBe(true);
    }
    const delanteA = geometria.cotas.find(c => c.valor === 126);
    const cadenaA = geometria.cotas.filter(c => c.giro === 90 && Math.abs(c.d - delanteA.d) < 1e-8);
    expect(cadenaA.map(c => c.valor)).toEqual(expect.arrayContaining([126, 70]));
    expect(geometria.cotas.map(c => c.valor.toFixed(1))).toEqual(expect.arrayContaining([
      '28.0', '18.0', '10.0', '20.0', '221.0', '239.0', '253.0', '128.0', '100.0', '135.2', '16.0', '3.0', '13.0'
    ]));
    expect(geometria.corte.textos.filter(t => t.valor === 'ACR NEGRO')).toHaveLength(1);
    expect(geometria.corte.textos.map(t => t.valor)).toContain('CRISTAL · ROLLO 137');
    expect(geometria.corte.cotas.map(c => c.valor.toFixed(1))).toEqual(expect.arrayContaining([
      '217.0', '259.4', '193.0', '265.6', '119.3', '139.2', '130.0', '92.1'
    ]));
    const capturas = renderizarPaginasDxf(dxf, { trazosModelo: true, mostrarCapasNoImprimibles: ['vent-pre-noimpr'] });
    expect(capturas.map(p => p.svg.includes('stroke-dasharray='))).toEqual([true, true]);
    const plano = leerPlanoTexto(dxf);
    comprobarCrucesDeCotas(plano);
    const imprime = plano.imprime;
    plano.imprime = p => imprime(p) || (p.capa === 'vent-pre-noimpr' && p.tipo === 'raya' && !p.deCota);
    for (const [i, hoja] of auditarDxf(dxf, { plano, capasTextosExcluidas: ['ROTULADOR'] }).hojas.entries()) {
      const d = i ? unica : primera;
      expect(Object.values(geometria.hojas[i].ventanas).some(({ z }) =>
        [d.x1, d.x2].every(v => v >= z.x0 && v <= z.x1) && [d.y1, d.y2].every(v => v >= z.y0 && v <= z.y1))).toBe(true);
      expect([...hoja.solapes, ...hoja.cruces, ...hoja.recortes, ...hoja.encimaCajetin]).toEqual([]);
    }
  });

  it('cambiar el orden de los apuntes no cruza las cotas ni mueve las letras a las diagonales', () => {
    const pedido = pedido5652();
    Object.assign(pedido.awnings[0].faldon, { diagonal: 271, origenDiagonal: 'RECORTE', diagonal2: 288, origenDiagonal2: 'PARED' });
    const { plano: [{ dxf, geometria }] } = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    const plano = leerPlanoTexto(dxf);
    comprobarCrucesDeCotas(plano);
    const imprime = plano.imprime;
    plano.imprime = p => imprime(p) || (p.capa === 'vent-pre-noimpr' && p.tipo === 'raya' && !p.deCota);
    for (const hoja of auditarDxf(dxf, { plano, capasTextosExcluidas: ['ROTULADOR'] }).hojas) {
      expect([...hoja.solapes, ...hoja.cruces, ...hoja.recortes, ...hoja.encimaCajetin]).toEqual([]);
    }
    const cotas = geometria.cotas.filter(c => c.alineada);
    expect(cotas.find(c => Math.round(c.valor) === 288).desvio).toBeGreaterThan(0);
    expect(cotas.find(c => Math.round(c.valor) === 276).desvio).toBeLessThan(0);
    const ventanas = geometria.polilineas.filter(p => p.capa === 'marca');
    for (const [i, letra] of ['A', 'B'].entries()) {
      const [[x1, y1], , [x2, y2]] = ventanas[i].puntos;
      const t = geometria.textos.find(t => t.valor === letra);
      expect(t.x).toBeCloseTo((x1 + x2) / 2);
      expect(t.y).toBeCloseTo((y1 + y2) / 2);
    }
  });

  it.each([
    ['AR2603365', 'MFD', 377, 4, 373, 214, 0, 430],
    ['AR2602384', 'MFI', 245.6, 0, 309, 207.5, 6.29, 317.5]
  ])('%s conserva la horizontal de pared y el origen propio de la diagonal', (_, mano, medidaDesdePared, saliente,
    alturaAtras, alturaDelante, desnivelBajo, diagonal) => {
    const pedido = pedidoFaldon();
    pedido.awnings = [{ ...pedido.awnings[0], model: 'FALDON LATERAL',
      faldon: { tipo: 'LATERAL', mano, medidaDesdePared, saliente, alturaAtras, alturaDelante, desnivelBajo,
        diagonal, separacion: saliente ? 8 : 12 } }];
    const [{ geometria }] = generarCorteLona(pedido, { ofStockSacos: '0230811' }).plano;
    const obra = geometria.lineas.filter(l => l.capa === 'vent-pre-noimpr');
    const h = obra.find(l => l.y1 === l.y2), d = obra.find(l => l.y1 !== l.y2);
    expect(Math.abs(h.x2 - h.x1) * 100).toBeCloseTo(medidaDesdePared);
    expect(d).toMatchObject({ x2: h.x2, y2: h.y2 });
    expect(Math.abs(h.x1 - d.x1) * 100).toBeCloseTo(saliente);
    expect(Math.hypot(d.x2 - d.x1, d.y2 - d.y1) * 100).toBeCloseTo(diagonal, 1);
    expect(geometria.cotas.some(c => c.giro === 0 && c.valor === medidaDesdePared - saliente)).toBe(true);
    expect(geometria.cotas.filter(c => c.giro === 90).map(c => Math.round(c.valor * 10) / 10))
      .toEqual(expect.arrayContaining([alturaAtras, alturaDelante, 3, 13]));
  });

  it('lleva al DXF de máquina el escalón inferior A con su aumento y su raya BN', () => {
    const { faldon } = pedido5652().awnings[0];
    const [cuerpo] = piezasFaldon({ faldon });
    expect(cuerpo.geometria.lineas).toEqual(expect.arrayContaining([
      { capa: 'ROTULADOR', x1: 0, y1: 100, x2: 280, y2: 100 },
      { capa: 'ROTULADOR', x1: 280, y1: 100, x2: 280, y2: 0 },
      { capa: 'ROTULADOR', x1: 360, y1: 180, x2: 360, y2: 80 }
    ]));
    expect(cuerpo.geometria.arcos[0].r).toBe(100);
    expect(cuerpo.geometria.circulos[0].r).toBe(40);
  });

  it('indica las tiras solo en los remates del plano', () => {
    const pedido = pedidoFaldon();
    pedido.awnings[0].faldon.remates.abajo = { tipo: 'BN_TIRA', tiraConOreja: true };
    pedido.awnings[0].faldon.remates.izquierda = { tipo: 'BN_TIRA' };
    const r = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    expect(r.plano[0].dxf).toContain('B.N.(4) + TIRA DE LLAOS');
    expect(r.plano[0].dxf).toContain('B.N.(4) + TIRA CON OREJA');
    expect(r.cortes.conSacos[0].piezas[0].piezas.map(p => p.nombre)).toEqual(['B']);
  });

  it('reserva y corta el cristal de 137 cuando lo indica la ficha', () => {
    const pedido = pedidoFaldon();
    pedido.awnings[0].faldon.ventana = { alto: 134, abajo: 60, rolloCristal: 137 };
    const r = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    const cristal = r.cortes.conSacos.find(c => c.codigoTela === 'CRISTATP137650');
    expect(cristal.anchoRollo).toBe(1370);
    expect(cristal.piezas[0].piezas.map(p => [p.largo, p.alto])).toEqual([[1380, 1370], [1380, 1370], [1380, 310]]);
    expect(r.plano[0].cristales).toEqual(['CRISTATP137650']);
    expect(calculateOrder(pedido).ofs[0].materials).toContainEqual(
      expect.objectContaining({ code: 'CRISTATP137650', quantity: 4.5 }));
  });

  it('lleva el fleje y las curvas del tubo al plano y al DXF del pedido de PVC', () => {
    const pedido = pedidoFaldon();
    pedido.fabric = 'STPLUSMA13P300';
    pedido.awnings = [{ ...pedido.awnings[0], model: 'FALDON LATERAL',
      faldon: { tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 260, separacion: 0, alturaAtras: 385,
        alturaDelante: 257, remates: { pared: { tipo: 'ET_FLEJE' } } } }];
    const resultado = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    const [{ dxf, geometria }] = resultado.plano;
    expect(dxf.includes('E.T.FALDÓN + FLEJE')).toBe(true);
    const obra = geometria.lineas.filter(l => l.capa === 'vent-pre-noimpr');
    expect(obra).toHaveLength(1);
    expect(geometria.cotas.filter(c => c.alineada)).toHaveLength(0);
    expect(obra[0].y1).toBe(obra[0].y2);
    expect(obra[0].x2 - obra[0].x1).toBeCloseTo(2.6);
    expect(geometria.cotas.map(c => c.valor)).toEqual(expect.arrayContaining([19, 372]));
    const archivo = archivoCorte(resultado.cortes, 'AR2603626');
    expect(archivo.dibujo.circulos).toEqual([expect.objectContaining({ capa: 'ROTULADOR', r: 40 })]);
    expect(archivo.dibujo.arcos).toEqual([expect.objectContaining({ capa: 'DISCO1', r: 100 })]);
    expect(archivo.dibujo.textos.map(t => t.valor)).toContain('B FLEJE PARED');
  });
  it('un encuentro a mano tiene plano y queda fuera del DXF de máquina', () => {
    const pedido = pedidoFaldon();
    pedido.awnings = [{ ...pedido.awnings[0], model: 'FALDON LATERAL',
      faldon: { tipo: 'LATERAL', mano: 'MFD', medidaDesdePared: 272, alturaAtras: 295, alturaDelante: 206,
        encuentroTubo: 'MANUAL', ventana: { alto: 109 } } }];
    const resultado = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    expect(resultado.cortes.conSacos).toHaveLength(0);
    expect(resultado.avisos.join(' ')).toMatch(/encuentro con el tubo.*a mano/i);
    expect(resultado.plano[0].geometria.hojas.map(h => h.nombre)).toEqual(['FALDÓN B']);
    expect(resultado.plano[0].dxf).toContain('ENCUENTRO CON EL TUBO A MANO');
    // Sin vista de corte de máquina, el cristal se acota junto al alzado.
    expect(resultado.plano[0].geometria.textos.map(t => t.valor)).toContain('TRANSPARENTE 650 MI');
  });
  it('rótulos y cotas del frontal AR2602384 B', () => {
    const r = generarCorteLona(pedidoFaldon(), { ofStockSacos: '0230811' });
    const [{ dxf, geometria }] = r.plano;
    for (const rotulo of ['E.T. FALDÓN', 'B.N.(4)', 'B.N.(1) + VELCRO SUAVE REVÉS', 'E.T. FALDÓN + B.N.(4)', 'FALDÓN B · FRONTAL']) {
      expect(dxf.includes(rotulo), rotulo).toBe(true);
    }
    expect(geometria.cotas.map(c => c.valor)).toEqual(expect.arrayContaining([337, 204, 342, 214, 20, 70, 109]));
    expect(geometria.hojas.map(h => h.nombre)).toEqual(['FALDÓN B']);
    expect(geometria.polilineas).toContainEqual(expect.objectContaining({ capa: 'referencias', tipoLinea: 'JIS_02_1.0' }));
    expect(dxf.includes('TRANSPARENTE 650 MI')).toBe(true);
    const corte = corteDelPlano(dxf);
    expect(corte.error).toBeNull();
    expect(entidadesCorte(corte.entidades).lineas.filter(l => l.capa === 'ROTULADOR')).toHaveLength(12);
    const vista = cortesDelDxf(dxf).flatMap(c => c.vista).filter(e => e.tipo === 'linea');
    expect(vista.filter(e => e.capa === 'ROTULADOR')).toHaveLength(12);
    // El cristal, con la raya de abajo suelta, que va en el orillo (Iván, 29/12/2026).
    expect(vista.filter(e => e.capa === 'DISCO1')).toHaveLength(4);
    for (const medida of ['337', '204', '342', '214']) expect(dxf.includes(medida), medida).toBe(true);
  });
  // Iván, 22/12/2026: «VELCRO SUAVE REVÉS» se partía en dos y el segundo renglón pisaba el 204.
  it('en el frontal, cada remate va en un renglón entre su borde y la cota, sin guías', () => {
    const [{ dxf, geometria: g }] = generarCorteLona(pedidoFaldon(), { ofStockSacos: '0230811' }).plano;
    const [h] = auditarDxf(dxf, { capasTextosExcluidas: ['ROTULADOR'] }).hojas;
    expect([h.cruces, h.solapes, h.recortes]).toEqual([[], [], []]);
    const corte = g.polilineas.find(p => p.capa === 'corte').puntos;
    const [x0, x1] = [Math.min(...corte.map(p => p[0])), Math.max(...corte.map(p => p[0]))], y0 = Math.min(...corte.map(p => p[1]));
    const texto = v => g.textos.find(t => t.valor === v);
    const velcro = texto('B.N.(1) + VELCRO SUAVE REVÉS'), bajo = texto('E.T. FALDÓN + B.N.(4)');
    const cajas = v => h.textos.find(t => t.texto === v).caja;
    // En papel: un solo renglón de 2,2 mm (girado, su grueso es el ancho de la caja).
    expect(cajas(velcro.valor).x1 - cajas(velcro.valor).x0).toBeLessThan(3.5);
    const lateral = g.cotas.find(c => c.giro === 90 && c.valor === 204 && c.d < x0), frente = g.cotas.find(c => c.valor === 337);
    expect(velcro.x + velcro.h * .7).toBeLessThan(x0);
    expect(velcro.x - velcro.h * .7).toBeGreaterThan(lateral.d + lateral.alturaTexto * .7);
    expect(bajo.y + bajo.h * .7).toBeLessThan(y0);
    expect(bajo.y - bajo.h * .7).toBeGreaterThan(frente.d + frente.alturaTexto * .7);
    expect(frente.posicionTexto[1]).toBeCloseTo(frente.d, 6);
    expect(frente.posicionTexto[0]).toBeCloseTo((frente.x1 + frente.x2) / 2, 6);
    expect(texto('E.T. FALDÓN').x).toBeLessThan(x1);
  });
});

// Iván, 29/12/2026: el cristal puede salir de un resto, así que la raya del orillo va, a medio centímetro de cada lado.
describe('el cristal de toldos lleva suelta la raya del orillo', () => {
  it.each([['faldón', pedidoFaldon], ['5652', pedido5652]])('%s', (_, crear) => {
    const { cortes } = generarCorteLona(crear(), { ofStockSacos: '0230811' });
    const cristales = cortes.conSacos.filter(c => c.material === 'TRANSPARENTE 650 MI');
    expect(cristales.length).toBeGreaterThan(0);
    for (const c of cristales) {
      const corte = c.dibujo.lineas.filter(l => ['DISCO1', 'DISCO2', 'CUTTER'].includes(l.capa));
      const enOrillo = corte.filter(l => Math.abs(l.y1 - l.y2) < .01 && (Math.abs(l.y1) < .01 || Math.abs(l.y1 - c.anchoRollo) < .01));
      expect(enOrillo.length).toBeGreaterThan(0);
      const lados = corte.filter(l => Math.abs(l.x1 - l.x2) < .01);
      for (const l of enOrillo) for (const x of [l.x1, l.x2])
        expect(Math.min(...lados.filter(v => Math.min(v.y1, v.y2) <= l.y1 && Math.max(v.y1, v.y2) >= l.y1).map(v => Math.abs(v.x1 - x)))).toBeCloseTo(5, 3);
    }
  });
});
