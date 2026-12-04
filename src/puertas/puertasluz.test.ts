import { describe, expect, it } from 'vitest';
import { alzadoPuertasLuz } from './alzadoBeltsLuz.ts';
import { calcularPuerta } from './calcular.ts';
import { fichaPorCodigo, fichaPorId } from './clientes.ts';
import { generarCortePuertas } from './corte.ts';
import { nuevaPuertaDeCliente } from './nuevaPuertaCliente.ts';
import { leerPedidoPuertas } from './pedido.ts';
import { escribirPlanoPuertas } from './plano.ts';
import { puertasDesdeRps } from './rps.ts';
import { pedidoLuz2927, pedidoLuz0374, pedidoLuz0326, pedidoLuz4660, pedidoLuz3463 } from './__fixtures__/beltsLuz.ts';

describe('Puertas Luz (052082)', () => {
  it('descubre la ficha de Puertas Luz por id y código RPS con sus tres tipos', () => {
    expect(fichaPorId('puertasluz')).toMatchObject({
      id: 'puertasluz',
      nombre: 'Puertas Luz',
      codigoRps: '052082',
      unidadHoja: 'mm',
      habilitado: true,
      calculo: 'puertasluz',
      rollos: { rollo: 300, rolloCristal: 140, rolloSaco: 300 },
    });
    expect(fichaPorCodigo('052082').id).toBe('puertasluz');
    expect(nuevaPuertaDeCliente('puertasluz', 'apilable').puertasluz).toMatchObject({
      variante: 'apilable', altoFaldon: 15, extraAnchoFaldon: 0, anchoEt: 12, cintaAncho: 8, cintaAlto: 7.5, sacoArena: true, descuentoSacoArena: 0, soldaduraSacoArena: 3,
    });
    expect(nuevaPuertaDeCliente('puertasluz', 'enrollable').puertasluz).toMatchObject({
      variante: 'enrollable', altoFaldon: 15, anchoEt: 9, sacoArena: true,
    });
    expect(nuevaPuertaDeCliente('puertasluz', 'enrollable-transparente').puertasluz).toMatchObject({
      variante: 'transparente', altoFaldon: 35, extraAnchoFaldon: 3, sacoArena: true, descuentoSacoArena: 6, soldaduraSacoArena: 5, margenLateral: 6,
    });
  });

  it('AR2602927 (apilable 359×458): faldón 359×36, saco arena 359×22 marcas 19/3, 7 E.T. de 12 (1 en empate), cintas 8×7,5 y 6 cristales 109×33 R4', () => {
    const p = pedidoLuz2927().elementos[0].input;
    const r = calcularPuerta(p);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    const panos = r.piezas.filter(x => x.clase === 'pano');
    expect(panos).toHaveLength(2);
    expect(panos.some(x => x.ancho === 362)).toBe(true); // paño inferior con pestaña 3 cm
    const ets = r.piezas.filter(x => x.clase === 'entrada');
    expect(ets).toHaveLength(7); // 8 tubos menos 1 incorporado en empate
    expect(ets[0]).toMatchObject({ ancho: 359, alto: 12 });
    expect(ets.some(e => e.huecos.length === 3 && e.huecos.every(h => !h.abierto && h.ancho === 8 && h.alto === 7.5))).toBe(true);
    const cristales = r.piezas.filter(x => x.clase === 'cristal');
    expect(cristales).toHaveLength(6);
    expect(cristales[0]).toMatchObject({ ancho: 109, alto: 33, radio: 4 });
    const faldon = r.piezas.find(x => x.nombre === 'Faldón exterior')!;
    expect(faldon).toMatchObject({ ancho: 359, alto: 36, sacoDiagonalesAmarillas: true });
    const arena = r.piezas.find(x => x.nombre === 'Saco para arena')!;
    expect(arena).toMatchObject({ ancho: 359, alto: 22 });
    // Marcas del saco de arena: horizontal a 19 cm (22-3) y vertical a 3 cm
    expect(arena.marcas.some(m => Math.abs(m[1] - 19) < 0.01 && Math.abs(m[3] - 19) < 0.01)).toBe(true);
    expect(arena.marcas.some(m => Math.abs(m[0] - 3) < 0.01 && Math.abs(m[2] - 3) < 0.01)).toBe(true);
    // Iván, 04/12/2026: las rayas de rotulador del saco de arena acaban a 1,5 cm del borde.
    expect(arena.marcas.some(m => m[1] === m[3] && Math.abs(m[0] - 1.5) < 0.01 && Math.abs(m[2] - (arena.ancho - 1.5)) < 0.01)).toBe(true);
    expect(arena.marcas.some(m => m[0] === m[2] && Math.abs(m[1] - 1.5) < 0.01 && Math.abs(m[3] - (arena.alto - 1.5)) < 0.01)).toBe(true);
  });

  it('AR2600374 (apilable 276×409): paño único 279×429, faldón 276×30, saco arena 276×22 y 2 cristales 134×34,8 R4', () => {
    const p = pedidoLuz0374().elementos[0].input;
    const r = calcularPuerta(p);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    const pano = r.piezas.find(x => x.clase === 'pano')!;
    expect(pano).toMatchObject({ ancho: 279, alto: 429 });
    expect(r.piezas.find(x => x.nombre === 'Faldón exterior')).toMatchObject({ ancho: 276, alto: 30 });
    expect(r.piezas.find(x => x.nombre === 'Saco para arena')).toMatchObject({ ancho: 276, alto: 22 });
    expect(r.piezas.filter(x => x.clase === 'cristal')[0]).toMatchObject({ ancho: 134, alto: 34.8, radio: 4 });
  });

  it('AR2600326 (enrollable de lona 342×450 ×4, BD 4,5): paño sup 342×259, 1 E.T. suelta de 9, cristal 316×60 R4, faldón 342×30 y saco arena 342×22', () => {
    const p = pedidoLuz0326().elementos[0].input;
    const r = calcularPuerta(p);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    const panos = r.piezas.filter(x => x.clase === 'pano');
    expect(panos).toHaveLength(2);
    expect(panos[0]).toMatchObject({ ancho: 342, alto: 189.5, cantidad: 4 });
    expect(panos[1]).toMatchObject({ ancho: 342, alto: 259, cantidad: 4 });
    expect(r.piezas.filter(x => x.clase === 'entrada')).toHaveLength(1);
    expect(r.piezas.filter(x => x.clase === 'entrada')[0]).toMatchObject({ ancho: 342, alto: 9, cantidad: 4 });
    expect(r.piezas.find(x => x.clase === 'cristal')).toMatchObject({ ancho: 316, alto: 60, radio: 4, cantidad: 4 });
    expect(r.piezas.find(x => x.nombre === 'Faldón exterior')).toMatchObject({ ancho: 342, alto: 30, cantidad: 4 });
    expect(r.piezas.find(x => x.nombre === 'Saco para arena')).toMatchObject({ ancho: 342, alto: 22, cantidad: 4 });
  });

  it('AR2604660 (enrollable transparente 207×320): 3 cristales de 199, tiras laterales de 7, saco 350 de 210×70 y saco arena de 201×22', () => {
    const p = pedidoLuz4660().elementos[0].input;
    const r = calcularPuerta(p);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    const cristales = r.piezas.filter(x => x.clase === 'cristal');
    expect(cristales.map(c => [c.ancho, c.alto])).toEqual([[199, 92], [199, 88], [199, 59.5]]);
    const laterales = r.piezas.filter(x => x.clase === 'cacho');
    expect(laterales.map(c => [c.ancho, c.alto, c.cantidad])).toEqual([[7, 92, 2], [7, 88, 2], [7, 59.5, 2]]);
    const faldon = r.piezas.find(x => x.nombre === 'Faldón exterior')!;
    expect(faldon).toMatchObject({ ancho: 210, alto: 70, sacoDiagonalesAmarillas: true });
    const arena = r.piezas.find(x => x.nombre === 'Saco para arena')!;
    expect(arena).toMatchObject({ ancho: 201, alto: 22 });
    expect(arena.marcas.some(m => Math.abs(m[1] - 17) < 0.01 && Math.abs(m[3] - 17) < 0.01)).toBe(true);
  });

  it('AR2603463 (enrollable transparente 373×460, margen 15 cm): cristales de 347, tiras laterales de 16, saco 376×70 y saco arena 367×22', () => {
    const p = pedidoLuz3463().elementos[0].input;
    const r = calcularPuerta(p);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    const cristales = r.piezas.filter(x => x.clase === 'cristal');
    expect(cristales).toHaveLength(5);
    expect(cristales.every(c => c.ancho === 347)).toBe(true);
    expect(r.piezas.filter(x => x.clase === 'cacho')[0].ancho).toBe(16);
    expect(r.piezas.find(x => x.nombre === 'Faldón exterior')).toMatchObject({ ancho: 376, alto: 70 });
    expect(r.piezas.find(x => x.nombre === 'Saco para arena')).toMatchObject({ ancho: 367, alto: 22 });
  });

  it('RPS propone ficha Puertas Luz para 052082 y distingue enrollable de lona vs enrollable transparente', () => {
    const res = puertasDesdeRps([
      { articulo: 'PUERTAPLE', cantidad: 1, of: '0229489', descripcion: 'LONA PARA PUERTA PLEGABLE', comentario: 'DE MEDIDAS 359 X 458 CM, COLOR AZUL 5010.' },
      { articulo: 'PUERTAENR', cantidad: 1, of: '0230402', descripcion: 'LONA PARA PUERTA ENROLLABLE', comentario: 'DE MEDIDAS 373 CM DE FRENTE X 460 CM DE CAIDA, FABRICADA EN PVC TRANSPARENTE 1000 MICRAS Y LONA POLIESTER, COLOR BLANCO.' },
      { articulo: 'PUERTAENR', cantidad: 4, of: '0224623', descripcion: 'LONA PARA PUERTA ENROLLABLE', comentario: 'DE MEDIDAS 342 CM X 450 CM + BOLSA INFERIOR DE 15 CM, CON VENTANA DE PVC TRANSPARENTE, COLOR BLANCO.' },
    ], { clienteCodigo: '052082' });
    expect(res.puertas).toHaveLength(3);
    expect(res.puertas[0]).toMatchObject({ clientePuertas: 'puertasluz', tipoPuerta: 'apilable', frente: 359, alto: 458 });
    expect(res.puertas[1]).toMatchObject({ clientePuertas: 'puertasluz', tipoPuerta: 'enrollable-transparente', frente: 373, alto: 460 });
    expect(res.puertas[2]).toMatchObject({ clientePuertas: 'puertasluz', tipoPuerta: 'enrollable', frente: 342, alto: 450, cantidad: 4 });
  });

  it('AR2604660 con cabecera editable de 22,5 cm (Q-PL04) corta la tira superior de 22,5 cm y pasa leerPedidoPuertas', () => {
    const ped0 = pedidoLuz4660();
    ped0.elementos[0].input.puertasluz!.altoCabecera = 22.5;
    const ped = leerPedidoPuertas(ped0);
    const r = calcularPuerta(ped.elementos[0].input);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    expect(r.piezas.find(x => x.nombre === 'Cabecera varilla')).toMatchObject({ ancho: 207, alto: 22.5 });
  });

  it('valida el documento guardado y genera DXF de máquina y plano con cajetín en cm', () => {
    for (const ped0 of [pedidoLuz2927(), pedidoLuz4660()]) {
      const ped = leerPedidoPuertas(ped0);
      const corte = generarCortePuertas(ped);
      expect(corte.archivo).not.toBeNull();
      expect(corte.archivo!.dxf).toContain('DISCO1');
      const plano = escribirPlanoPuertas({ pedido: ped, cabecera: { cliente: 'PUERTAS LUZ', tecnico: 'IVÁN', revisor: '', fecha: '24/11/2026' } });
      expect(plano).toContain('CAJETIN TGM');
      expect(plano).toContain('SACO PARA CLIENTE RELLENE DE ARENA');
      expect(plano).toContain('PUERTAS LUZ');
    }
  });

  // Iván, 03/12/2026 (AR2605862): cuando el croquis pone el tubo en el faldón, el plano de la oficina (AR2602927,
  // AR2600508, AR2600374) dibuja la E.T. Ø40 dentro de la franja del faldón y el paño baja `bajoEt` por debajo:
  // franja de 29 = 11 + 18 con «SOLDAR SACO 2CM» arriba y la pestaña de 3 cm en toda la franja.
  it('AR2602927: con tubo en el faldón dibuja la E.T. Ø40 en la franja y el paño baja 11 bajo el faldón', () => {
    const p = pedidoLuz2927().elementos[0].input;
    const g = alzadoPuertasLuz(p, calcularPuerta(p));
    const textos = g.formas.flatMap(f => (f.tipo === 'texto' ? f.lineas : []));
    expect(textos).toContain('E.T. Ø40');
    expect(textos).toContain('SOLDAR SACO 2CM');
    const bajo = g.formas.filter(f => f.tipo === 'linea' && f.clase === 'puerta-referencia' && Math.abs(f.y1 - 469) < 0.01 && Math.abs(f.y2 - 469) < 0.01);
    expect(bajo).toHaveLength(1);
    expect(g.formas.some(f => f.tipo === 'polilinea' && f.puntos.some(([x, y]) => x === -3 && Math.abs(y - 440) < 0.01))).toBe(true);
    expect(g.formas.some(f => f.tipo === 'cota' && Math.abs(f.valor - 29) < 0.01)).toBe(true);
    const faldon = g.formas.find(f => f.tipo === 'texto' && f.lineas.some(l => l.startsWith('SACO 900')))!;
    expect(faldon.tipo === 'texto' && faldon.y).toBeGreaterThan(469);
  });

  it('sin tubo en el faldón (AR2501810, AR2503726): la franja lleva «SACO DE 180» y no hay E.T. Ø40', () => {
    const p0 = pedidoLuz2927().elementos[0].input;
    const p = { ...p0, puertasluz: { ...p0.puertasluz!, bajoEt: 0 } };
    const g = alzadoPuertasLuz(p, calcularPuerta(p));
    const textos = g.formas.flatMap(f => (f.tipo === 'texto' ? f.lineas : []));
    expect(textos).not.toContain('E.T. Ø40');
    expect(textos).toContain('SACO DE 180');
  });

  // Iván, 04/12/2026 (AR2605862): «se solda 2 cm, entonces el paño baja 2 cm de la marca de soldar»; la marca a la
  // altura del faldón, como en AR2503726 y en Portanova.
  it('apilable sin tubo en el faldón: el paño acaba 2 cm bajo la marca de soldar el saco, que va a la altura del faldón', () => {
    const p0 = pedidoLuz2927().elementos[0].input;
    const p = { ...p0, puertasluz: { ...p0.puertasluz!, bajoEt: 0 } };
    const faldon = p.puertasluz.altoFaldon;
    const r = calcularPuerta(p);
    const bajo = r.piezas.filter(x => x.clase === 'pano').sort((a, b) => a.origenAlzado![1] - b.origenAlzado![1])[0];
    expect(bajo.origenAlzado![1]).toBeCloseTo(faldon - 2);
    expect(bajo.marcas.some(([, y1, , y2]) => Math.abs(y1 - 2) < 0.001 && Math.abs(y2 - 2) < 0.001)).toBe(true);
    const g = alzadoPuertasLuz(p, r);
    const lona = g.formas.find(f => f.tipo === 'rect' && f.clase === 'puerta-lona')!;
    expect(lona.tipo === 'rect' && lona.y + lona.alto).toBeCloseTo(p.alto - faldon + 2);
    expect(g.formas.some(f => f.tipo === 'linea' && f.clase === 'puerta-marca' && Math.abs(f.y1 - (p.alto - faldon)) < 0.01 && f.x1 === -3)).toBe(true);
    // La raya de soldar cruza la pestaña hasta su borde, en el dibujo y en la pieza del corte (Iván, 04/12/2026).
    expect(bajo.marcas.some(([x1, y1, , y2]) => x1 === p.margenMarcas && Math.abs(y1 - 2) < 0.001 && y1 === y2)).toBe(true);
    // Sin tubo la pestaña de 3 cm la lleva el saco, que ocupa todo su alto: saco = frente + 3 y el paño sin pestaña.
    expect(bajo.ancho).toBeCloseTo(p.frente);
    const faldonExt = r.piezas.find(x => x.nombre === 'Faldón exterior')!;
    expect(faldonExt.ancho).toBeCloseTo(p.frente + p.puertasluz.extraAnchoFaldon + 3);
    expect(g.formas.some(f => f.tipo === 'cota' && Math.abs(f.valor - faldonExt.ancho) < 0.01)).toBe(true);
    const saco = g.formas.find(f => f.tipo === 'rect' && f.clase === 'puerta-referencia' && f.x === -3 && Math.abs(f.y - (p.alto - faldon)) < 0.01);
    expect(saco && saco.tipo === 'rect' && saco.alto).toBeCloseTo(faldon);
    expect(g.formas.some(f => f.tipo === 'texto' && f.lineas.includes('SOLDAR SACO 2CM'))).toBe(true);
    expect(g.formas.some(f => f.tipo === 'cota' && Math.abs(f.valor - 2) < 0.01)).toBe(true);
  });

  // Iván, 04/12/2026 (AR2605862): faltaban las cotas de los recortes y de las ventanas, como en Portanova.
  it('AR2602927: acota la posición de las ventanas de cada fila y los recortes de una E.T.', () => {
    const p = pedidoLuz2927().elementos[0].input;
    const g = alzadoPuertasLuz(p, calcularPuerta(p));
    const horizontales = g.formas.filter(f => f.tipo === 'cota' && f.y1 === f.y2);
    for (const y of new Set(p.ventanas.map(v => v.y))) {
      const fila = p.ventanas.filter(v => v.y === y).sort((a, b) => a.x - b.x);
      const ym = p.alto - y - fila[0].alto / 2;
      const enFila = horizontales.filter(f => f.tipo === 'cota' && Math.abs(f.y1 - ym) < 0.01);
      // Del borde izquierdo a la primera ventana y de la última al borde derecho.
      expect(enFila.some(f => f.tipo === 'cota' && f.x1 === 0 && Math.abs(f.x2 - fila[0].x) < 0.01)).toBe(true);
      expect(enFila.some(f => f.tipo === 'cota' && f.x2 === p.frente && Math.abs(f.x1 - fila.at(-1)!.x - fila.at(-1)!.ancho) < 0.01)).toBe(true);
    }
    // Iván, 04/12/2026: del borde al PRINCIPIO del primer recorte y luego el ancho del recorte.
    const conRecortes = p.entradas.find(e => e.huecos.length > 2)!;
    const hs = [...conRecortes.huecos].sort((a, b) => a.x - b.x);
    const primero = hs[0], ultimo = hs.at(-1)!;
    const hay = (x1: number, x2: number) => horizontales.some(f => f.tipo === 'cota' && Math.abs(f.x1 - x1) < 0.01 && Math.abs(f.x2 - x2) < 0.01);
    expect(hay(0, primero.x)).toBe(true);
    expect(hay(primero.x, primero.x + primero.ancho)).toBe(true);
    expect(hay(primero.x + primero.ancho, hs[1].x)).toBe(true);
    expect(hay(ultimo.x + ultimo.ancho, p.frente)).toBe(true);
    // Cada recorte con su cota, no solo el primero (Iván, 04/12/2026).
    for (const h of hs) expect(hay(h.x, h.x + h.ancho)).toBe(true);
    expect(horizontales.some(f => f.tipo === 'cota' && f.x1 === 0 && Math.abs(f.x2 - primero.x - primero.ancho) < 0.01)).toBe(false);
  });

  it('pedido 0374: con solo dos recortes también los acota', () => {
    const p = pedidoLuz0374().elementos[0].input;
    const g = alzadoPuertasLuz(p, calcularPuerta(p));
    const hs = [...p.entradas.find(e => e.huecos.length > 0)!.huecos].sort((a, b) => a.x - b.x);
    const hay = (x1: number, x2: number) => g.formas.some(f => f.tipo === 'cota' && f.y1 === f.y2 && Math.abs(f.x1 - x1) < 0.01 && Math.abs(f.x2 - x2) < 0.01);
    expect(hay(0, hs[0].x)).toBe(true);
    expect(hay(hs[0].x + hs[0].ancho, hs[1].x)).toBe(true);
    expect(hay(hs[1].x + hs[1].ancho, p.frente)).toBe(true);
  });

  // Iván, 04/12/2026 (AR2605862): faltaba la confección de los lados, que van al corte.
  it('apilable y enrollable de lona: los dos lados llevan «AL CORTE»', () => {
    const p0 = pedidoLuz2927().elementos[0].input;
    for (const variante of ['apilable', 'enrollable'] as const) {
      const p = { ...p0, puertasluz: { ...p0.puertasluz!, variante } };
      const g = alzadoPuertasLuz(p, calcularPuerta(p));
      const lados = g.formas.filter(f => f.tipo === 'texto' && f.lineas.includes('AL CORTE'));
      expect(lados.map(f => (f.tipo === 'texto' ? Math.sign(f.x - p.frente / 2) : 0)).sort(), variante).toEqual([-1, 1]);
      // Los dos en la misma línea y del mismo tamaño (Iván, 04/12/2026).
      const [i, d] = lados.map(f => (f.tipo === 'texto' ? [f.y, f.tamano] : []));
      expect(d, variante).toEqual(i);
    }
  });

  // Iván, 04/12/2026 (AR2605862, plantilla PUERTAS LUZ): el borde blanco de arriba está medio bolsillo por encima de
  // la raya rosa del alto y el primer tramo y el alto se acotan desde la rosa, no desde arriba del todo.
  it('apilable: el borde de arriba sube medio bolsillo sobre la raya rosa y las cotas salen de la rosa', () => {
    const p = pedidoLuz2927().elementos[0].input;
    const b = p.apilable.bolsillo;
    const g = alzadoPuertasLuz(p, calcularPuerta(p));
    const lona = g.formas.find(f => f.tipo === 'rect' && f.clase === 'puerta-lona')!;
    expect(lona.tipo === 'rect' && lona.y).toBeCloseTo(-b / 2);
    expect(g.formas.some(f => f.tipo === 'linea' && f.clase === 'puerta-referencia' && f.y1 === 0 && f.y2 === 0)).toBe(true);
    expect(g.formas.some(f => f.tipo === 'linea' && f.clase === 'puerta-marca' && Math.abs(f.y1 - b / 2) < 0.01)).toBe(true);
    expect(g.formas.some(f => f.tipo === 'linea' && f.clase === 'puerta-borrar' && Math.abs(f.y1 - b) < 0.01)).toBe(false);
    const verticales = g.formas.filter(f => f.tipo === 'cota' && f.x1 === p.frente && f.x2 === p.frente);
    expect(Math.min(...verticales.map(f => (f.tipo === 'cota' ? Math.min(f.y1, f.y2) : 0)))).toBeCloseTo(0);
    expect(verticales.some(f => f.tipo === 'cota' && Math.abs(f.valor - p.alto) < 0.01)).toBe(true);
  });
});
