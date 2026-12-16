import { describe, expect, it } from 'vitest';
import antes from './__fixtures__/cortesAntesTetris.json';
import revision from './__fixtures__/cortesAntesAnchoTotal.json';
import catalogo from './__fixtures__/cortesSacos130x85.json';
import { pedidosTetris } from './__fixtures__/cortesTetris.ts';
import { corteHistorico } from './__fixtures__/corteHistorico.ts';
import { generarCortePuertas } from './corte.ts';

describe('Tetris contra todos los pedidos configurables de las fixtures', () => {
  for (const p of pedidosTetris()) it(`${p.orderCode}: ningún rollo crece, determinismo y piezas sin solapes`, () => {
    const original = structuredClone(p);
    const r = generarCortePuertas(p, { ofStockSacos: '0230811' });
    const previo = antes.pedidos.find(f => f.pedido === p.orderCode)!;
    const rebasado = revision.pedidos.find(f => f.pedido === p.orderCode)!;
    // Desde el 06/11/2026 las enrollables añaden al final la alternativa del saco en dos (Iván, AR2605429).
    // Desde el 03/12/2026 las E.T. de las puertas plata salen aparte, en gris 7038 (AR2604524).
    const etPlata = (c: typeof r.cortes[number]) => c.material.endsWith('GRIS 7038') && c.colocadas.every(t => t.pieza.clase === 'entrada')
      && p.elementos.some(e => /9006|PLATA/i.test(e.input.color ?? ''));
    const anteriores = corteHistorico(r).cortes;
    const nuevos = anteriores.slice(previo.largos.length).filter(c => !etPlata(c));
    expect(nuevos.every(c => c.opcion === 'saco-partido')).toBe(true);
    expect(anteriores.filter(c => !etPlata(c)).length - nuevos.length).toBe(previo.largos.length);
    // El catálogo mide la opción que aprovechaba restos. En ambas comprobar geometría y cantidades.
    r.cortes.forEach((c, indice) => {
      const siguiente = r.cortes[indice + 1];
      const nuevaPrincipal = c.opcion === 'principal' && siguiente?.opcion === 'con-restos';
      expect(c.colocadas.some(t => t.aparte)).toBe(c.opcion === 'con-restos');
      if (nuevaPrincipal) {
        expect(c.material).toBe(siguiente.material);
        expect(c.largo).toBeGreaterThan(siguiente.largo);
      }
      const i = r.cortes.slice(0, indice).filter((x, j) => r.cortes[j + 1].opcion !== 'con-restos').length;
      if (!nuevaPrincipal && i < previo.largos.length) {
        // Con la casilla «saco en dos piezas» (quitada el 02/12/2026), antes solo salían las mitades: se comparan
        // con la opción del saco en dos, que sigue saliendo.
        const casilla = p.elementos.some(e => e.input.enrollable?.sacoPartido) && c.colocadas.every(t => t.pieza.clase === 'saco');
        const comparable = casilla ? r.cortes.find(x => x.opcion === 'saco-partido' && x.material === c.material) ?? c : c;
        // Desde el 03/12/2026 el cristal de las ventanas va en horizontal, como en la puerta y en el plano a mano de
        // AR2604906 (120 × 39, X6): su rollo crece a propósito.
        if (!c.colocadas.every(t => t.pieza.clase === 'cristal')) {
          expect(comparable.largo / 10).toBeLessThanOrEqual(previo.largos[i]);
          expect(comparable.largo / 10).toBeLessThanOrEqual(rebasado.largos[i]);
        }
      }
      const rects = c.colocadas.map(s => ({ x: s.x, y: s.y, w: 10 * (s.girada ? s.pieza.alto : s.pieza.ancho), h: 10 * (s.girada ? s.pieza.ancho : s.pieza.alto) }));
      rects.forEach((a, j) => {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeGreaterThanOrEqual(0);
        const aparte = c.colocadas[j].aparte;
        if (aparte) {
          // Iván, 26/11/2026: de restos puede salir cualquier pieza que no llegue a medio rollo. Desde el 01/12/2026
          // (AR2605668) también el paño bajo de las enrollables, el que no llega a medio rollo; nunca un paño grande.
          const pieza = c.colocadas[j].pieza;
          if (pieza.clase === 'pano') expect(10 * Math.min(pieza.ancho, pieza.alto)).toBeLessThan(c.anchoRollo / 2);
          expect(a.x).toBeGreaterThanOrEqual(c.largo + 1500);
        }
        expect(a.x + a.w).toBeLessThanOrEqual((aparte ? c.extensionDibujo! : c.largo) + .001);
        expect(a.y + a.h).toBeLessThanOrEqual(c.anchoRollo + .001);
        rects.slice(j + 1).forEach(b => {
          const cruza = a.x < b.x + b.w - .001 && b.x < a.x + a.w - .001 && a.y < b.y + b.h - .001 && b.y < a.y + a.h - .001;
          expect(cruza, `${c.material}: ${j} invade otra pieza o un saco`).toBe(false);
        });
      });
      const piezasPedido = c.colocadas.filter(s => !s.pieza.id.startsWith('stock-'));
      const originales = r.resultados.flatMap(r => (c.opcion === 'principal' || c.opcion === 'con-restos') ? r.piezas : c.opcion === 'saco-entero' ? r.alternativasSaco?.entero ?? [] : r.alternativasSaco?.partido ?? [])
        .filter(p => p.material === c.material && p.rollo * 10 === c.anchoRollo);
      for (const pieza of originales.filter(p => p.clase !== 'cristal' && p.clase !== 'saco')) {
        expect(piezasPedido.filter(s => s.pieza.id === pieza.id)).toHaveLength(pieza.cantidad);
      }
      // El saco, como el cristal: una vez con «X2», «X3»… (Iván, 28/10/2026, AR2605246).
      for (const pieza of originales.filter(p => p.clase === 'saco')) {
        const puestos = piezasPedido.filter(s => s.pieza.id === pieza.id);
        expect(puestos).toHaveLength(1);
        expect(puestos[0].pieza.multiplicador ?? 1).toBe(pieza.cantidad);
      }
      // Iván, 17/11/2026: se compara el stock con el catálogo nuevo; los largos anteriores siguen acotando el gasto.
      if (!nuevaPrincipal && originales.some(p => p.clase === 'pano')) {
        const stock = c.colocadas.filter(s => s.pieza.id.startsWith('stock-'));
        const areaStock = stock.reduce((area, s) => area + s.pieza.ancho * s.pieza.alto, 0);
        const anchoTotal = Math.max(...c.colocadas.filter(s => !s.aparte).map(s => s.y / 10 + (s.girada ? s.pieza.ancho : s.pieza.alto)));
        const tiras = stock.filter(s => Math.max(s.pieza.ancho, s.pieza.alto) >= 250).length;
        const trozos = stock.length - tiras;
        expect(trozos % 2).toBe(0);
        const esperado = catalogo.pedidos.find(f => f.pedido === p.orderCode)!.cortes[i];
        expect({ largo: c.largo, sacos: tiras + trozos / 2, tiras, trozos, area: areaStock, ancho: anchoTotal }).toEqual(esperado);
      }
    });
    expect(generarCortePuertas(p, { ofStockSacos: '0230811' })).toEqual(r);
    expect(p).toEqual(original);
  });

  it('de una a cinco puertas se calcula el mismo corte completo durante la edición', () => {
    const p = pedidosTetris().find(p => p.orderCode === 'AR2605220')!;
    for (let n = 1; n <= 5; n++) {
      const pedido = { ...p, elementos: Array.from({ length: n }, (_, i) => ({ id: `puerta-${i}`, input: structuredClone(p.elementos[0].input) })) };
      const r = generarCortePuertas(pedido);
      expect(r.cortes.filter(c => c.opcion === 'principal').flatMap(c => c.colocadas).filter(s => s.pieza.clase === 'pano')).toHaveLength(n * 2);
      expect(r.archivo).not.toBeNull();
      expect(generarCortePuertas(pedido).cortes).toEqual(r.cortes);
    }
  });
});
