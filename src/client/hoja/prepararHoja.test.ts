import { describe, expect, it } from 'vitest';
import casos from '../../remolques/__fixtures__/produccion-2026-09.json';
import { DEFAULT_PARAMS } from '../../remolques/calc/params.ts';
import { muestrasHoja, type CasoFixture } from '../../remolques/hoja/muestras.ts';
import { prepararPedidoHoja } from '../../remolques/hoja/pedido.ts';
import type { Capturador, VistaHoja } from '../remolques/render/captura';
import { aPixeles, NOTA_VISTA_MM, tamanoVista } from './medidas';
import { prepararHoja } from './prepararHoja';

function capturadorFalso() {
  const llamadas: Array<[VistaHoja, number, number]> = [];
  const reservas: number[] = [];
  const capturador: Capturador = {
    capturar: (_escena, vista, ancho, alto, reserva = 0) => {
      llamadas.push([vista, ancho, alto]);
      reservas.push(reserva);
      return { png: `data:image/png;base64,${vista}`, ancho, alto, cotas: null, rotulos: [] };
    },
    liberar: () => {},
  };
  return { capturador, llamadas, reservas };
}

const muestras = muestrasHoja(casos as CasoFixture[]);

describe('prepararHoja', () => {
  it('una hoja por elemento, en orden, con sus cinco vistas al tamaño de la hoja', () => {
    const { capturador, llamadas } = capturadorFalso();
    const hojas = prepararHoja(prepararPedidoHoja(muestras.varios, DEFAULT_PARAMS), capturador);
    expect(hojas.map((h) => h.pagina.titulo)).toEqual(['REMOLQUE · 1 DE 3', 'BAQUETÓN · 2 DE 3', 'REMOLQUE · 3 DE 3']);
    expect(llamadas).toHaveLength(15);
    const { ancho, alto } = tamanoVista('lateral', 0);
    expect(llamadas[4]).toEqual(['lateral', aPixeles(ancho), aPixeles(alto)]);
    expect(Object.keys(hojas[0].vistas!)).toEqual(['tres-cuartos', 'tres-cuartos-detras', 'delante', 'detras', 'lateral']);
  });

  it('con «Según ganchos» captura las vistas al tamaño más pequeño', () => {
    const { capturador, llamadas } = capturadorFalso();
    const [hoja] = prepararHoja(prepararPedidoHoja(muestras['segun-ganchos'], DEFAULT_PARAMS), capturador);
    expect(hoja.pagina.ganchos).not.toBeNull();
    expect(llamadas[0]).toEqual(['tres-cuartos', aPixeles(tamanoVista('tres-cuartos', 1).ancho), aPixeles(tamanoVista('tres-cuartos', 1).alto)]);
  });

  it('la vista de delante y la de detrás de una lona dejan al pie la franja de su recogida; el baquetón no', () => {
    const { capturador, reservas } = capturadorFalso();
    prepararHoja(prepararPedidoHoja(muestras.varios, DEFAULT_PARAMS), capturador);
    const franja = aPixeles(NOTA_VISTA_MM);
    // tres-cuartos, tres-cuartos-detras, delante, detras, lateral de cada elemento: lona, baquetón, lona.
    expect(reservas).toEqual([0, 0, franja, franja, 0, 0, 0, 0, 0, 0, 0, 0, franja, franja, 0]);
  });

  describe('con el dibujo de confección', () => {
    const dibujo = { svg: '<svg width="10" height="10"></svg>', anchoMm: 100, altoMm: 80, origen: 'web' as const };
    const conDibujo = (muestra: keyof typeof muestras) => {
      const datos = prepararPedidoHoja(muestras[muestra], DEFAULT_PARAMS);
      return { ...datos, dibujosCad: Object.fromEntries(datos.elementos.map((e) => [e.version, dibujo])) };
    };

    // Iván, 15/12/2026: la recogida va en el título de su detalle, no al pie de las vistas.
    it('las vistas de delante y de detrás no dejan franja al pie', () => {
      const { capturador, reservas } = capturadorFalso();
      prepararHoja(conDibujo('correas'), capturador);
      expect(reservas.every((r) => r === 0)).toBe(true);
    });

    it('captura de cerca la esquina de cada cara que recoge, y no la de la que no', () => {
      const { capturador, llamadas } = capturadorFalso();
      // Correas detrás y nada delante.
      const [hoja] = prepararHoja(conDibujo('correas'), capturador);
      expect(hoja.pagina.recogidas).toEqual({ delante: null, detras: 'CORREAS' });
      expect(llamadas.filter(([v]) => v.startsWith('detalle'))).toEqual([['detalle-detras', aPixeles(40.5), aPixeles(36)]]);
      expect(Object.keys(hoja.vistas!)).not.toContain('detalle-delante');
      // Las caras, más bajas que sin detalles: hay una fila más.
      expect(llamadas.find(([v]) => v === 'delante')![2]).toBe(aPixeles(37));
    });

    // Las observaciones no cambian el tamaño de las vistas: las tablas van debajo, a todo el ancho o solo bajo las
    // vistas, y en los dos casos quitan el mismo alto a la derecha.
    it.each(['REVISAR LA LONA', 'REVISAR LAS COSTURAS DEL LATERAL DERECHO. '.repeat(3)])('con ganchos, las vistas encogen un nivel (%s)', (texto) => {
      const datos = structuredClone(conDibujo('segun-ganchos'));
      datos.elementos[0].input.observaciones = texto;
      const { capturador, llamadas } = capturadorFalso();
      prepararHoja(datos, capturador);
      expect(llamadas).toContainEqual(['delante', aPixeles(40.5), aPixeles(30)]);
      expect(llamadas).toContainEqual(['lateral', aPixeles(84), aPixeles(26)]);
      expect(llamadas).toContainEqual(['detalle-detras', aPixeles(40.5), aPixeles(26)]);
    });

    // Iván, 15/12/2026: «siempre que se pueda agrandar». Con 21 a 26 columnas, a todo el ancho no hay tramos.
    it.each([
      ['', 26],
      ['UNO\nDOS\nTRES', 22],
    ] as const)('con tablas de más de 20 columnas, las vistas crecen si las observaciones son cortas (%j)', (texto, lateral) => {
      const datos = structuredClone(conDibujo('ollaos-largos'));
      datos.elementos = [datos.elementos[1]];
      datos.elementos[0].input.observaciones = texto;
      const { capturador, llamadas } = capturadorFalso();
      const [hoja] = prepararHoja(datos, capturador);
      expect(hoja.pagina.ganchos!.columnas).toBeGreaterThan(20);
      expect(llamadas).toContainEqual(['lateral', aPixeles(84), aPixeles(lateral)]);
    });

    it('sin recogida en ninguna cara no hay detalles', () => {
      const { capturador, llamadas } = capturadorFalso();
      const datos = conDibujo('correas');
      const sinRecoger = { ...datos, elementos: datos.elementos.map((e) => ({ ...e, input: { ...e.input, recogeDelante: 'NO', recogeAtras: 'NO' } }) as typeof e) };
      prepararHoja(sinRecoger, capturador);
      expect(llamadas.some(([v]) => v.startsWith('detalle'))).toBe(false);
      expect(llamadas.find(([v]) => v === 'delante')![2]).toBe(aPixeles(tamanoVista('delante', 0, true, false).alto));
    });
  });

  it('sin el dibujo de confección no hay detalles de recogida', () => {
    const { capturador, llamadas } = capturadorFalso();
    prepararHoja(prepararPedidoHoja(muestras.correas, DEFAULT_PARAMS), capturador);
    expect(llamadas.some(([v]) => v.startsWith('detalle'))).toBe(false);
  });

  it('pone en cada hoja el revisor que traen los datos, y vacío si no traen', () => {
    const { capturador } = capturadorFalso();
    const datos = { ...prepararPedidoHoja(muestras.varios, DEFAULT_PARAMS), revisadoPor: 'JAIME' };
    expect(prepararHoja(datos, capturador).map((h) => h.pagina.cabecera.revisadoPor)).toEqual(['JAIME', 'JAIME', 'JAIME']);
    expect(prepararHoja(prepararPedidoHoja(muestras.varios, DEFAULT_PARAMS), capturador)[0].pagina.cabecera.revisadoPor).toBe('');
  });
});
