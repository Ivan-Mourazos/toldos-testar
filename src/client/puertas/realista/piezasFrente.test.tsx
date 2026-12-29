import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { araujo5365, araujo5733 } from '../../../puertas/__fixtures__/araujo.ts';
import { pedidoBelts0478, pedidoBelts3480, pedidoBelts4762, pedidoBelts5965, pedidoLuz0326, pedidoLuz2927, pedidoLuz4660 } from '../../../puertas/__fixtures__/beltsLuz.ts';
import { pedidosCompatibilidadClientes } from '../../../puertas/__fixtures__/compatibilidadClientes.ts';
import { puertaPlanoReal } from '../../../puertas/__fixtures__/planosReales.ts';
import { pedidosSantaPau } from '../../../puertas/__fixtures__/santapau.ts';
import { puerta5743 } from '../../../puertas/__fixtures__/tgm5743.ts';
import { calcularPuerta } from '../../../puertas/calcular.ts';
import { tuboDelRotulo } from '../../../puertas/tuboEt.ts';
import { nuevaPuertaDeCliente } from '../../../puertas/nuevaPuertaCliente.ts';
import { puertaParaAlzadoTgm } from '../../../puertas/tgm.ts';
import type { Puerta } from '../../../puertas/tipos.ts';
import { colorBaseMaterial } from '../../../remolques/geometry/color-lona.ts';
import { geometriaPantallaPuerta } from '../alzadoPantalla';
import { CampoTuboEt, comprobacionTubo, dudaDeTubo } from './CampoTuboEt';
import { anchoTexto, huecosDe, separar, tintaSobre, zonaCota, zonaRotulo, type CotaFrente } from './cotasFrente';
import { admiteRealista, dibujoFrente, relieveEntrada } from './piezasFrente';
import { PuertaRealista } from './PuertaRealista';

type Tgm = NonNullable<Puerta['tgm']>;
const puerta = (cliente: string, tipo: string, tgm: Partial<Tgm> = {}): Puerta => {
  const p = nuevaPuertaDeCliente(cliente, tipo), alto = cliente === 'tgm' ? 400 : 427.5;
  return puertaParaAlzadoTgm({ ...p, frente: 400, color: 'VERDE 6026', tgm: { ...p.tgm!, altoHueco: alto, ...tgm } });
};
const ver = (p: Puerta) => {
  const g = geometriaPantallaPuerta(p, calcularPuerta(p), 'A');
  const d = dibujoFrente(p, g, calcularPuerta(p));
  return { g, piezas: { ...d.paneles[0], ...d } };
};
const variantes: Array<[string, Puerta]> = [
  ['TGM con saco', puerta('tgm', 'enrollable', { abajo: 'saco' })],
  ['TGM con tubo', puerta('tgm', 'enrollable', { abajo: 'tubo' })],
  ['TGM de rejilla', puerta('tgm', 'enrollable', { abajo: 'saco', lona: 'rejilla' })],
  ['Alvarellos', puerta('alvarellos', 'enrollable')],
  ['TGM con ventanal', puertaParaAlzadoTgm(puerta5743('tgm'))],
  ['genérica con ventanal', puertaParaAlzadoTgm(puerta5743('general'))],
  ['Portanova enrollable', puertaPlanoReal('AR2604725')],
  ['Portanova apilable', puertaPlanoReal('AR2605036')],
  ['suelo inclinado', pedidosCompatibilidadClientes()[2].elementos[0].input],
  ['Portanova autorreparable', puertaPlanoReal('AR2604526')],
  ...([['Belts enrollable', pedidoBelts4762()], ['Belts con ventanales', pedidoBelts5965()], ['Belts apilable', pedidoBelts3480()], ['Belts con cintas', pedidoBelts0478()],
    ['Luz apilable', pedidoLuz2927()], ['Luz enrollable', pedidoLuz0326()], ['Luz transparente', pedidoLuz4660()], ['Santa Pau', pedidosSantaPau()[0]]] as const)
    .map(([n, q]): [string, Puerta] => [n, q.elementos[0].input]),
];

const horizontal = (c: CotaFrente) => c.linea[1] === c.linea[3];
/** Lo que ocupa un número en el dibujo. */
const cajaDe = (c: CotaFrente) => {
  const w = anchoTexto(c.texto) * c.letra * 0.98, h = c.letra * 0.7;
  if (c.giro) return { x0: c.x - h, x1: c.x, y0: c.y - w / 2, y1: c.y + w / 2 };
  const x0 = c.ancla === 'middle' ? c.x - w / 2 : c.ancla === 'start' ? c.x : c.x - w;
  return { x0, x1: x0 + w, y0: c.y - h, y1: c.y };
};

describe('piezas del dibujo realista', () => {
  it.each(variantes)('%s: todo cae dentro de la puerta, con su frente y su alto', (_, p) => {
    const { piezas } = ver(p);
    expect(admiteRealista(p)).toBe(true);
    expect(piezas.cotas.some(c => horizontal(c) && Math.abs(c.valor - piezas.F) < 0.01), 'frente').toBe(true);
    expect(piezas.cotas.some(c => !horizontal(c) && Math.abs(c.valor - piezas.H) < 0.01), 'alto').toBe(true);
    expect(piezas.entradas.length).toBeGreaterThan(0);
    for (const e of piezas.entradas) {
      // La cabecera de la autorreparable sobresale 3,5 cm por arriba.
      expect(e.y).toBeGreaterThanOrEqual(p.modelo === 'PUERTAUTO' ? -3.51 : -0.01);
      expect(e.y + e.alto).toBeLessThanOrEqual(piezas.H + 0.01);
      expect(e.eje).toBeGreaterThan(e.y); expect(e.eje).toBeLessThan(e.y + e.alto);
      expect(e.bulto).toBeGreaterThan(0);
    }
    const { vista } = piezas;
    expect(vista.yMin + vista.alto).toBeGreaterThan(piezas.fondo);
  });

  it('pone los tubos donde los pone el alzado', () => {
    const { g, piezas } = ver(puerta('tgm', 'enrollable', { abajo: 'saco' }));
    const tubos = g.formas.flatMap(f => f.tipo === 'linea' && f.clase === 'puerta-tubo' ? [f.y1] : []);
    expect(tubos.length).toBeGreaterThan(0);
    expect(piezas.entradas.map(e => e.eje)).toEqual(expect.arrayContaining(tubos));
  });

  it('el saco termina abajo del todo y el ventanal enseña el plástico que se ve, de lado a lado', () => {
    const { piezas } = ver(puertaParaAlzadoTgm(puerta5743('tgm')));
    expect(piezas.saco).not.toBeNull();
    expect(piezas.saco!.y + piezas.saco!.alto).toBeCloseTo(piezas.fondo, 5);
    expect(piezas.cristales).toHaveLength(1);
    // Se cortan 39 cm; 2 cm por borde quedan soldados debajo de la lona.
    expect(piezas.cristales[0].visto.alto).toBeCloseTo(35, 5);
    expect(piezas.cristales[0].visto.ancho).toBeCloseTo(piezas.F, 5);
  });

  it('el bolsillo de la apilable sale cosido, a la mitad de lo que se corta, y sin su cota de corte', () => {
    const p = puertaPlanoReal('AR2605036'), { piezas } = ver(p);
    expect(piezas.entradas).toHaveLength(p.entradas.length + 1);
    expect(piezas.entradas[0]).toMatchObject({ y: 0, alto: 12 });
    expect(piezas.cotas.some(c => c.texto === '240')).toBe(false);
    expect(piezas.huecos).toHaveLength(p.entradas.reduce((s, e) => s + e.huecos.length, 0));
  });

  it('con el suelo inclinado guarda la caída y un saco del mismo alto en los dos lados', () => {
    const { piezas } = ver(pedidosCompatibilidadClientes()[2].elementos[0].input);
    expect(piezas.desnivel).toBe(15);
    expect(piezas.saco).toMatchObject({ y: 388, alto: 12 });
  });

  it('el faldón de Santa Pau se ve hasta la altura del velcro y da para volver por el otro lado', () => {
    const p = pedidosSantaPau()[0].elementos[0].input, { piezas } = ver(p);
    expect(piezas.saco!.alto).toBe(15);
    expect(piezas.saco!.alto * 2).toBeLessThanOrEqual(p.santapau!.altoFaldon);
    expect(piezas.entradas).toHaveLength(p.entradas.length);
  });

  it.each([['5365', araujo5365()], ['5733', araujo5733()]])('Araujo %s: una lona por tramo, sin montarse y con su medida', (_, p) => {
    const { piezas: { paneles, cotas } } = ver(p), tramos = p.araujo!.tramos.filter(t => t.frente > 0 && t.alto > 0);
    expect(paneles.map(q => [q.F, q.H])).toEqual(tramos.map(t => [t.frente, t.alto]));
    paneles.slice(1).forEach((q, i) => expect(q.y0).toBeGreaterThan(paneles[i].y0 + paneles[i].H));
    for (const q of paneles) expect(cotas.some(c => !horizontal(c) && Math.abs(c.valor - q.H) < 0.01), `alto ${q.H}`).toBe(true);
  });

  it('lee el tubo del rótulo de la E.T.', () => {
    expect(tuboDelRotulo('E.T Ø40 mm')).toEqual({ diametro: 40 });
    expect(tuboDelRotulo('E.T 30X10 (5,5 CM) HUECOS')).toEqual({ diametro: 30, grueso: 10 });
    expect(tuboDelRotulo('6 CM (HUECOS)')).toBeNull();
    const belts = ver(pedidoBelts4762().elementos[0].input).piezas, luz = ver(pedidoLuz2927().elementos[0].input).piezas;
    expect(belts.entradas.map(e => e.grueso)).toEqual(belts.entradas.map(() => 10));
    expect(luz.entradas.every(e => e.diametro === 40 && !e.grueso)).toBe(true);
    expect(ver(pedidoLuz4660().elementos[0].input).piezas.entradas.every(e => e.grueso === 10)).toBe(true);
    // La pletina abulta menos que un tubo redondo del mismo ancho.
    expect(relieveEntrada(belts.entradas[0], 0)).toBeLessThan(relieveEntrada({ ...belts.entradas[0], grueso: undefined }, 0) / 2);
  });

  it('el tamaño de la E.T. dice si lleva tubo redondo o pletina', () => {
    expect(ver(pedidoLuz0326().elementos[0].input).piezas.entradas.every(e => e.diametro === 40 && !e.grueso)).toBe(true);
    for (const q of [pedidoBelts5965(), pedidosSantaPau()[0]]) expect(ver(q.elementos[0].input).piezas.entradas.every(e => e.grueso === 10)).toBe(true);
  });

  it('el saco de Belts sale de la soldadura de la E.T. del bajo y cuelga por debajo de ella', () => {
    // AR2505965: 390 de corte, doblado 195; la E.T. baja 130 y el alto de 4800 llega hasta su bajo.
    const { piezas } = ver(pedidoBelts5965().elementos[0].input);
    expect(piezas.saco).toMatchObject({ y: 467, alto: 19.5 });
    expect(piezas.fondo).toBeCloseTo(486.5, 5);
    for (const v of ['4800 mm', '195', '65']) expect(piezas.cotas.map(c => c.texto)).toContain(v);
  });

  it('no lo ofrecen los abrigos, los sacos ni las cortinas', () => {
    expect(admiteRealista(nuevaPuertaDeCliente('portanova', 'abrigo'))).toBe(false);
    expect(admiteRealista(nuevaPuertaDeCliente('portanova', 'saco-confeccionado'))).toBe(false);
    expect(admiteRealista({ ...puertaPlanoReal('AR2604725'), modelo: 'CORTINARIEL' })).toBe(false);
  });
});

describe('relieve de la E.T.', () => {
  const e = { diametro: 50, bulto: 5 };
  it('sobresale el radio del tubo más la lona, baja sin saltos y acaba plana', () => {
    expect(relieveEntrada(e, 0)).toBeCloseTo(2.54, 5);
    expect(relieveEntrada(e, 5)).toBe(0);
    for (let v = 0; v < 5; v += 0.05) {
      const baja = relieveEntrada(e, v) - relieveEntrada(e, v + 0.05);
      expect(baja).toBeGreaterThanOrEqual(0); expect(baja).toBeLessThan(0.1);
      expect(relieveEntrada(e, -v)).toBe(relieveEntrada(e, v));
    }
  });
});

describe('pestaña «Realista»', () => {
  it('sin 3D enseña el alzado de siempre', () => {
    const p = puerta('tgm', 'enrollable', { abajo: 'saco' });
    const html = renderToStaticMarkup(<PuertaRealista puerta={p} resultado={calcularPuerta(p)} letra="A" cambiarTubo={() => {}} />);
    expect(html).toContain('puerta-alzado'); expect(html).not.toContain('Dibujo realista');
  });
});

describe('cotas del dibujo realista', () => {
  it.each([...variantes, ['Araujo con rotulación', araujo5365()] as const, ['Araujo cosida', araujo5733()] as const].flatMap(([n, p]) => [1, 1.2].map((k): [string, number, Puerta] => [n, k, p])))('%s a %s: ningún número pisa a otro ni se sale del dibujo', (_, k, p) => {
    const { cotas, vista } = dibujoFrente(p, geometriaPantallaPuerta(p, calcularPuerta(p), 'A'), calcularPuerta(p), k);
    const montados = cotas.flatMap((c, i) => cotas.slice(i + 1).filter(o => {
      const a = cajaDe(c), b = cajaDe(o);
      return a.x0 < b.x1 - 0.1 && b.x0 < a.x1 - 0.1 && a.y0 < b.y1 - 0.1 && b.y0 < a.y1 - 0.1;
    }).map(o => `${c.texto} con ${o.texto}`));
    expect(montados).toEqual([]);
    for (const b of cotas.map(cajaDe)) {
      expect(b.x0).toBeGreaterThan(vista.xMin); expect(b.x1).toBeLessThan(vista.xMin + vista.ancho);
      expect(b.y0).toBeGreaterThan(vista.yMin); expect(b.y1).toBeLessThan(vista.yMin + vista.alto);
    }
  });

  it.each(variantes)('%s: cada componente lleva su medida', (_, p) => {
    const { piezas: q } = ver(p), hay = (v: number, h: boolean) => q.cotas.some(c => horizontal(c) === h && Math.abs(c.valor - v) < 0.05);
    for (const e of q.entradas) expect(hay(e.alto, false), `E.T. ${e.alto}`).toBe(true);
    for (const { visto: v } of q.cristales) expect([hay(v.ancho, true), hay(v.alto, false)], `ventana ${v.ancho}`).toEqual([true, true]);
    for (const e of q.entradas) for (const h of huecosDe(q, e)) expect(hay(h.ancho, true), `recorte ${h.ancho}`).toBe(true);
    if (q.huecos.length) expect(hay(q.huecos[0].alto, false), 'alto del recorte').toBe(true);
    if (q.saco) expect(q.cotas.some(c => !horizontal(c) && Math.abs(c.valor - q.saco!.alto) < 2.02), 'saco').toBe(true);
  });

  it.each(variantes)('%s: las cadenas de lado a lado suman el frente', (_, p) => {
    const { piezas: { cotas, F } } = ver(p), filas = new Map<string, number>();
    for (const c of cotas.filter(o => horizontal(o) && o.linea[1] > 0 && o.linea[0] >= 0)) filas.set(c.linea[1].toFixed(2), (filas.get(c.linea[1].toFixed(2)) ?? 0) + c.valor);
    for (const suma of filas.values()) if (suma > F / 2) expect(suma).toBeCloseTo(F, 1);
  });

  it.each([...variantes, ['Araujo cosida', araujo5733()] as const].flatMap(([n, p]) => [1, 1.2].map((k): [string, number, Puerta] => [n, k, p])))('%s a %s: cada E.T. lleva escrito su tubo sin pisar nada', (_, k, p) => {
    const { paneles, rotulos, cotas } = dibujoFrente(p, geometriaPantallaPuerta(p, calcularPuerta(p), 'A'), calcularPuerta(p), k);
    expect(rotulos).toHaveLength(paneles.reduce((s, q) => s + q.entradas.filter(e => e.dato && e.dato !== 'falta').length + (q.tuboBajo ? 1 : 0), 0));
    const zonas = [...rotulos.map(zonaRotulo), ...cotas.map(zonaCota)];
    rotulos.forEach((r, i) => zonas.forEach((z, j) => {
      const a = zonas[i];
      if (j !== i) expect(a[0] < z[2] && z[0] < a[2] && a[1] < z[3] && z[1] < a[3], `${r.texto} con el ${j}`).toBe(false);
    }));
  });

  it('escribe el tubo del pedido y avisa cuando está deducido', () => {
    const textos = (p: Puerta) => [...new Set(ver(p).piezas.rotulos.map(r => r.texto))].sort();
    expect(textos(puertaPlanoReal('AR2605036'))).toContain('E.T. Ø30 mm');
    expect(textos(puerta('tgm', 'enrollable', { abajo: 'saco' }))).toEqual(['E.T. Ø42 mm']);
    expect(textos(pedidoLuz2927().elementos[0].input)).toEqual(['E.T. Ø40 mm']);
    expect(textos(pedidoBelts4762().elementos[0].input)).toContain('E.T. 30×10 mm');
    expect(textos(pedidosSantaPau()[0].elementos[0].input)).toEqual(['E.T. 30×10 mm · por confirmar']);
    // La autorreparable no dice el tubo: no se escribe ninguno.
    expect(textos(puertaPlanoReal('AR2604526'))).toEqual([]);
  });

  it('solo pide el tubo donde falta el dato y lo escrito pasa al dibujo', () => {
    const duda = (p: Puerta) => dudaDeTubo(ver(p).piezas.paneles), sp = pedidosSantaPau()[0].elementos[0].input;
    for (const p of [puertaPlanoReal('AR2605036'), puerta('tgm', 'enrollable', { abajo: 'saco' }), pedidoLuz2927().elementos[0].input, pedidoBelts4762().elementos[0].input]) expect(duda(p)).toBeNull();
    expect(duda(sp)).toEqual({ supuesto: { diametro: 30, grueso: 10 }, altos: [9] });
    expect(duda(puertaPlanoReal('AR2604526'))).toEqual({ supuesto: null, altos: [21] });
    for (const p of [sp, puertaPlanoReal('AR2604526'), puertaParaAlzadoTgm(puerta5743('general')), pedidoLuz4660().elementos[0].input, pedidoBelts5965().elementos[0].input]) {
      const { piezas } = ver({ ...p, tuboEt: { diametro: 35 } });
      expect(piezas.rotulos.map(r => r.texto)).toContain('E.T. Ø35 mm');
      expect(piezas.rotulos.some(r => r.texto.includes('por confirmar'))).toBe(false);
      expect(duda({ ...p, tuboEt: { diametro: 35 } }), 'se puede corregir').not.toBeNull();
    }
  });

  it('comprueba al momento si el tubo cabe en la E.T.', () => {
    expect(comprobacionTubo({ diametro: 40 }, [9])).toEqual({ cabe: true, texto: 'Ø40 pide una E.T. de al menos 89 mm: la de 90 mm vale.' });
    expect(comprobacionTubo({ diametro: 50 }, [9])).toEqual({ cabe: false, texto: 'Ø50 pide una E.T. de al menos 105 mm: la de 90 mm se queda corta.' });
    const campo = (tubo?: { diametro: number }) => renderToStaticMarkup(<CampoTuboEt tubo={tubo} duda={{ supuesto: { diametro: 30, grueso: 10 }, altos: [9] }} cambiar={() => {}} />);
    expect(campo()).toContain('Se dibuja con 30×10'); expect(campo({ diametro: 50 })).toContain('se queda corta');
  });

  it('acota el bolsillo cuando lo lleva', () => {
    const p = { ...puertaPlanoReal('AR2604725'), bolsillo: true, medidasBolsillo: { distancia: 40, ancho: 30, lado: 'derecho' as const, altoSuperior: null } };
    const { piezas } = ver(p);
    expect(piezas.bolsillo).toMatchObject({ x: 404, ancho: 30, alto: 17 });
    expect(piezas.cotas.find(c => c.texto === '170')!.sobre).toBe('saco');
    for (const v of ['4040', '300', '400', '170']) expect(piezas.cotas.map(c => c.texto)).toContain(v);
  });

  it('separa los números de alturas muy cortas moviéndolos lo justo', () => {
    expect(separar([0, 50, 100], 10)).toEqual([0, 50, 100]);
    const y = separar([0, 4, 50], 10);
    expect(y[1] - y[0]).toBeCloseTo(10, 2); expect((y[0] + y[1]) / 2).toBeCloseTo(2, 5); expect(y[2]).toBe(50);
  });

  it('escribe en oscuro sobre las lonas claras y en claro sobre las oscuras', () => {
    for (const c of ['BLANCO 9016', 'GRIS 7038', 'AMARILLO 1003']) expect(tintaSobre(colorBaseMaterial(c)), c).toBe('oscura');
    for (const c of ['NEGRO 9005', 'AZUL 5002', 'VERDE 6026', 'ROJO 3002']) expect(tintaSobre(colorBaseMaterial(c)), c).toBe('clara');
  });
});
