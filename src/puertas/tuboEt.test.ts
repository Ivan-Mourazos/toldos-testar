import { describe, expect, it } from 'vitest';
import { pedidosSantaPau } from './__fixtures__/santapau.ts';
import { pedidoLuz0326 } from './__fixtures__/beltsLuz.ts';
import { calcularPuerta } from './calcular.ts';
import { tubosSupuestos } from './enrolle/puertaConTubos.ts';
import { leerPedidoPuertas } from './pedido.ts';
import { cabeEnEntrada, entradaMinima, leerTubo, tuboDeEntrada } from './tuboEt.ts';

const pletina = { diametro: 30, grueso: 10 };

describe('tubo de las E.T.', () => {
  it('manda el rótulo si cabe; si no, lo escrito y, a falta de los dos, el tamaño', () => {
    expect(tuboDeEntrada(13.5, 'E.T Ø40 mm')).toEqual({ tubo: { diametro: 40 }, dato: 'sabido' });
    expect(tuboDeEntrada(13.5, 'E.T Ø40 mm', pletina)).toEqual({ tubo: { diametro: 40 }, dato: 'sabido' });
    expect(tuboDeEntrada(10, '6 CM (HUECOS)')).toEqual({ tubo: pletina, dato: 'deducido' });
    expect(tuboDeEntrada(10, '6 CM (HUECOS)', { diametro: 35 })).toEqual({ tubo: { diametro: 35 }, dato: 'escrito' });
    expect(tuboDeEntrada(8, 'E.T Ø40 mm')).toEqual({ tubo: pletina, dato: 'deducido' });
  });

  it('soldando lo mínimo, Ø30 entra en 8 (Portanova), Ø40 en 9 (AR2600326) y Ø42 en 13,5', () => {
    expect(cabeEnEntrada({ diametro: 30 }, 8)).toBe(true);
    expect(cabeEnEntrada({ diametro: 40 }, 9)).toBe(true);
    expect(cabeEnEntrada({ diametro: 40 }, 8)).toBe(false);
    expect(cabeEnEntrada({ diametro: 42 }, 13.5)).toBe(true);
    expect(entradaMinima(pletina)).toBeCloseTo(6.6, 5);
  });

  it('lee lo que se escribe a mano', () => {
    expect(leerTubo('40')).toEqual({ diametro: 40 });
    expect(leerTubo(' Ø33,7 mm')).toEqual({ diametro: 33.7 });
    for (const t of ['30x10', '30 X 10', '30×10 mm']) expect(leerTubo(t)).toEqual(pletina);
    for (const t of ['', '4', '30x', '30x1', '10x30', 'hola', '900']) expect(leerTubo(t), t).toBeNull();
  });

  it('se guarda en el pedido, va al enrolle y no toca el corte', () => {
    const q = pedidosSantaPau()[0], con = structuredClone(q);
    con.elementos[0].input.tuboEt = { diametro: 40 };
    expect(leerPedidoPuertas(JSON.parse(JSON.stringify(con))).elementos[0].input.tuboEt).toEqual({ diametro: 40 });
    expect(tubosSupuestos(q.elementos[0].input).diametroTubo).toBe(30);
    expect(tubosSupuestos(con.elementos[0].input).diametroTubo).toBe(40);
    expect(calcularPuerta(con.elementos[0].input)).toEqual(calcularPuerta(q.elementos[0].input));
    expect(tubosSupuestos(pedidoLuz0326().elementos[0].input).diametroTubo).toBe(40);
    for (const malo of [{ diametro: 0 }, { diametro: '40' }, { diametro: 30, grueso: 50 }, null, 40]) {
      con.elementos[0].input.tuboEt = malo as never;
      expect(() => leerPedidoPuertas(con), JSON.stringify(malo)).toThrow();
    }
  });
});
