import { describe, expect, it } from 'vitest';
import { AZUL_VENTANA } from '../domain/corteLona/estiloImpresion.js';
import { apilableVentanal } from './__fixtures__/apilableVentanal.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { alturasTubos, calcularPuerta, desfaseCintas, huecosEntrada, yEnTramo } from './calcular.ts';
import { geometriaAlzado } from './alzado.ts';
import { generarCortePuertas } from './corte.ts';
import { leerPedidoPuertas } from './pedido.ts';
import { dibujarAlzadoTaller } from './planoTaller.ts';

describe('Ventanal de apilable y saco amarillo', () => {
  it('despieza la puerta de 530 × 575 y conserva los recortes de sus entradas', () => {
    const p = apilableVentanal();
    const r = calcularPuerta(p);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    expect(r.empates).toEqual([9]);
    expect(r.piezas.filter(x => x.clase === 'pano').map(x => [x.origenAlzado?.[1], x.alto]))
      .toEqual([[9, 138.75], [186.25, 273.5], [446.25, 140.75]]);
    expect(r.piezas.filter(x => x.clase === 'cristal')).toMatchObject([
      { ancho: 504, alto: 42.5, cantidad: 3, material: p.materialCristal, rollo: p.rolloCristal },
    ]);
    const cachos = r.piezas.filter(x => x.clase === 'cacho');
    expect(cachos.map(x => [x.ancho, x.alto, x.cantidad])).toEqual([[16, 42.5, 3], [16, 42.5, 3]]);
    expect(cachos.flatMap(x => x.unionesCorte ?? [])).toHaveLength(4);
    for (const x of cachos) for (const u of x.unionesCorte ?? []) {
      expect(r.piezas.flatMap(y => y.unionesCorte ?? []).filter(y => y.numero === u.numero)).toHaveLength(2);
    }
    expect(r.piezas.find(x => x.nombre === 'Entrada de tubo 3')?.huecos).toHaveLength(6);
    expect(r.piezas.find(x => x.nombre === 'Entrada de tubo 4')?.huecos).toHaveLength(2);
    expect(r.alternativasSaco?.entero).toMatchObject([{ ancho: 540, alto: 26, material: 'LAC900 AMARILLO', rollo: 300 }]);
    expect(r.alternativasSaco?.partido).toMatchObject([
      { ancho: 276, material: 'LAC900 AMARILLO', rollo: 300 },
      { ancho: 266, material: 'LAC900 AMARILLO', rollo: 300 },
    ]);
    const pedido = pedidoDe('MUESTRA', p);
    expect(leerPedidoPuertas(JSON.parse(JSON.stringify(pedido)))).toEqual(pedido);
    const corte = generarCortePuertas(pedido).cortes;
    expect(corte.some(c => c.material === p.materialCristal && c.colocadas.some(x => x.pieza.ancho === 504))).toBe(true);
    expect(corte.some(c => c.material === 'LAC900 AMARILLO')).toBe(true);
    const plano = dibujarAlzadoTaller(p, 'A').lienzo;
    expect(plano.lineas.some(x => x.capa === 'DISCO1' && x.color === AZUL_VENTANA)).toBe(true);
    expect(plano.textos.some(x => x.valor === 'SACO 900 GR AMARILLO')).toBe(true);
  });

  it('corta el saco negro entero en el rollo negro de la puerta', () => {
    const p = { ...apilableVentanal(), materialSaco: 'LAC900 NEGRO' };
    const r = calcularPuerta(p);
    expect(r.alternativasSaco).toBeNull();
    expect(r.piezas.filter(x => x.clase === 'saco')).toMatchObject([
      { ancho: 540, alto: 26, material: 'LAC900 NEGRO 9005', rollo: p.rollo },
    ]);
  });

  it('prefiere las dos mitades horizontales si usan el mismo largo de rollo', () => {
    const p = apilableVentanal();
    p.frente = 30;
    p.apilable.ventanales = [];
    p.entradas = p.entradas.map(e => ({ ...e, largo: 30, huecos: huecosEntrada(30, 42) }));
    const c = generarCortePuertas(pedidoDe('MUESTRA', p)).cortes.find(x => x.opcion === 'saco-partido')!;
    expect(c.largo).toBe(260);
    expect(c.colocadas.map(t => t.girada)).toEqual([false, false]);
  });

  it('avisa si un tramo falta, invade una E.T. o coincide con un empate manual', () => {
    const p = apilableVentanal();
    p.apilable.ventanales = [{ tramo: 3, margen: 15 }, { tramo: 10, margen: 12 }, { tramo: 5, margen: 15 }];
    p.apilable.empates = [3, 9];
    p.entradas[4].alto = 100;
    expect(calcularPuerta(p).avisos.map(x => x.codigo)).toEqual(expect.arrayContaining([
      'VENTANAL_TRAMO', 'VENTANAL_ET', 'EMPATE_VENTANAL',
    ]));
  });

  it('duplica solo las E.T. 4 y 5 cuando los tramos 3, 4 y 5 llevan ventanal corrido', () => {
    const p = apilableVentanal();
    p.apilable.ventanales = [3, 4, 5].map(tramo => ({ tramo, margen: 15 }));
    const r = calcularPuerta(p);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    expect(r.piezas.filter(x => x.clase === 'cristal')).toHaveLength(3);
    expect(r.empates).toEqual([]);
    const entradas = r.piezas.filter(x => x.clase === 'entrada');
    expect(entradas).toHaveLength(12);
    for (const [i, e] of p.entradas.entries()) {
      const tubo = i + 1;
      const caras = entradas.filter(x => x.origenAlzado?.[1] === e.altura - e.alto / 2);
      if (tubo !== 4 && tubo !== 5) {
        expect(caras.map(x => x.nombre)).toEqual([`Entrada de tubo ${tubo}`]);
        continue;
      }
      expect(caras.map(x => x.nombre)).toEqual([
        `Entrada entre ventanales ${tubo} · delantera`, `Entrada entre ventanales ${tubo} · trasera`,
      ]);
      for (const cara of caras) expect(cara).toMatchObject({ alto: 13.5, ancho: 530, cantidad: 3 });
      // Iván, 26/11/2026 (AR2605742): solo la delantera lleva recortes.
      expect(caras.map(x => x.huecos.length)).toEqual([e.huecos.length, 0]);
      expect(caras[0].unionesCorte).toHaveLength(4);
      expect(caras[1].unionesCorte ?? []).toEqual([]);
      for (const u of caras[0].unionesCorte!) {
        const cachos = r.piezas.filter(x => x.clase === 'cacho' && x.unionesCorte?.some(m => m.numero === u.numero));
        expect(cachos).toHaveLength(1);
      }
    }
    // Iván, 26/11/2026 (AR2605742): la trasera no lleva ningún recorte en el corte, tampoco los de las cabezas.
    for (const c of generarCortePuertas(pedidoDe('MUESTRA', p)).cortes) {
      for (const t of c.colocadas.filter(t => / · trasera$/.test(t.pieza.nombre))) {
        const w = (t.girada ? t.pieza.alto : t.pieza.ancho) * 10, h = (t.girada ? t.pieza.ancho : t.pieza.alto) * 10;
        const dentro = (x: number, y: number) => x > t.x && x < t.x + w && y > t.y && y < t.y + h;
        expect(c.entidades.lineas.filter(l => l.capa === 'CUTTER' && (dentro(l.x1, l.y1) || dentro(l.x2, l.y2)))).toEqual([]);
        expect(c.entidades.arcos.filter(a => a.capa === 'CUTTER' && dentro(a.x, a.y))).toEqual([]);
      }
    }
    const alzado = geometriaAlzado(p, r).formas;
    expect(alzado.filter(f => f.tipo === 'texto' && f.lineas.join(' ').includes('DELANTERA Y TRASERA'))).toHaveLength(2);
    const plano = dibujarAlzadoTaller(p, 'A').lienzo;
    expect(plano.textos.filter(t => t.valor.includes('DELANTERA Y TRASERA'))).toHaveLength(2);
  });

  // Iván, 10/12/2026 (AR2605940): con ventanal no hay contorno de la puerta que cierre las E.T.; cada una se cierra
  // en sus dos cabezas con una raya del ancho de la E.T.
  it('cierra cada E.T. en sus dos cabezas', () => {
    const p = apilableVentanal(), F = p.frente, H = p.alto, tubos = alturasTubos(p);
    const plano = dibujarAlzadoTaller(p, 'A').lienzo;
    const cerca = (a: number, b: number) => Math.abs(a - b) < 1e-6;
    for (const [i, e] of p.entradas.entries()) {
      const y = -H + (tubos[i] ?? e.altura), d = desfaseCintas(e, F);
      for (const x of [-d, F + d]) {
        expect(plano.lineas.some(l => l.capa === 'DISCO1' && cerca(l.x1, x) && cerca(l.x2, x)
          && cerca(Math.min(l.y1, l.y2), y - e.alto / 2) && cerca(Math.max(l.y1, l.y2), y + e.alto / 2)), `E.T. ${i + 1} en ${x}`).toBe(true);
      }
    }
  });

  // Iván, 10/12/2026 (AR2605940): en sacos y cristales, los textos en fila a lo largo (nombre a un lado y OF al otro),
  // no uno encima del otro, para que salgan más grandes y no se pisen en el saco en dos.
  it('rotula sacos y cristal en fila a lo largo', () => {
    const p = apilableVentanal();
    for (const c of generarCortePuertas(pedidoDe('MUESTRA', p)).cortes) {
      for (const t of c.colocadas.filter(t => ['saco', 'cristal'].includes(t.pieza.clase))) {
        const w = (t.girada ? t.pieza.alto : t.pieza.ancho) * 10, h = (t.girada ? t.pieza.ancho : t.pieza.alto) * 10;
        const textos = c.entidades.textos.filter(x => x.capa === 'texto' && x.x > t.x && x.x < t.x + w && x.y > t.y && x.y < t.y + h);
        const nombre = textos.find(x => / · (SACO|CRISTAL)/.test(x.valor))!, of = textos.find(x => x.valor === p.of)!;
        expect(nombre, t.pieza.nombre).toBeTruthy();
        expect(of, t.pieza.nombre).toBeTruthy();
        // En fila: mismo eje a lo ancho de la pieza, el nombre antes que la OF a lo largo.
        if (t.girada) { expect(nombre.x).toBeCloseTo(of.x, 6); expect(nombre.y).toBeLessThan(of.y); }
        else { expect(nombre.y).toBeCloseTo(of.y, 6); expect(nombre.x).toBeLessThan(of.x); }
      }
    }
  });

  it('mantiene una sola E.T. entre dos tramos con ventanas individuales', () => {
    const p = apilableVentanal();
    p.apilable.ventanales = [];
    p.ventanas = [3, 4].map(tramo => ({
      x: 15, y: yEnTramo(p, tramo, 30)!, ancho: 60, alto: 30, tramo, radio: 2, radioCristal: 4,
    }));
    const r = calcularPuerta(p);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    expect(r.piezas.filter(x => x.clase === 'cristal')).toHaveLength(2);
    expect(r.piezas.filter(x => x.clase === 'entrada' && x.origenAlzado?.[1] === 193 - 6.75)
      .map(x => x.nombre)).toEqual(['Entrada de tubo 4']);
    expect(r.piezas.some(x => x.nombre.startsWith('Entrada entre ventanales'))).toBe(false);
  });
});
