import { describe, expect, it } from 'vitest';
import { piscinasDesdeRps } from './rps.ts';

const linea = (comentario: string, cambios = {}) =>
  ({ articulo: 'PISCINARECOVER', cantidad: 1, descripcion: 'LONA CUBRE PISCINAS BICOLOR', comentario, of: '0234001', ...cambios });
const forma = (comentario: string) => {
  const { lonas: [l] } = piscinasDesdeRps([linea(comentario)]);
  return l.forma.tipo === 'rectangulo' ? [l.forma.largo, l.forma.ancho] : null;
};

describe('piscinas desde RPS', () => {
  // Textos reales de 2026.
  it.each([
    ['POR CONFECCION DE LONA PARA PISCINA, DE MEDIDAS 867 CM X 467 CM, CON GANCHOS', [867, 467]],
    ['DE MEDIDAS 640 CMX 403 CM,CON CINTAS, EN LONA DE 620 G/M² COLOR AZUL/NEGRO.', [640, 403]],
    ['DE MEDIDAS 957 X 457 CM , CON CINTAS', [957, 457]],
    ['LONA RECOVER DE MEDIDAS 905X440 CM', [905, 440]],
    ['DE MEDIDAS 697,5 CM X 408,5 CM,CON GANCHOS', [697.5, 408.5]],
    ['DE MEDIDAS 1080 CM x 540 CM, EN LONA', [1080, 540]],
    ['DE MEDIDAS 456 CM X 850 CM, EN PVC', [850, 456]],
    ['EN RECOVER DE MEDIDAS 14.35 X 5.40 METROS. CON OLLAOS', [1435, 540]],
  ])('lee las medidas de «%s»', (texto, esperado) => {
    expect(forma(texto)).toEqual(esperado);
  });

  it.each([
    'DE MEDIDAS 1003/1006,5 CM X 392/390 CM, CON CINTAS CON MORDAZA',
    'DE MEDIDAS 866,5/620,5 CM X 1041/850 CM, CON CINTAS',
    'DE MEDIDA 489 CM DE DIAMETRO, EN LONA CALIDAD PVC',
    'LONA EN PVC 630 GR/M² COLOR AZUL NEGRO SEGUN MUESTRA DE CLIENTE',
    'UNA DE 800 X 400 CM Y OTRA DE 600 X 300 CM',
  ])('no inventa medidas con «%s»', texto => {
    expect(forma(texto)).toEqual([0, 0]);
    expect(piscinasDesdeRps([linea(texto)]).avisos[0]).toMatch(/escribe las medidas de la hoja/);
  });

  it('propone lona hecha, OF e inox, guarda el texto y pide comprobarlo', () => {
    const { lonas: [l], textos, avisos } = piscinasDesdeRps([linea('MEDIDAS 644 CM X 343 CM, CON HERRAJES EN ACERO INOXIDABLE')]);
    expect(l).toMatchObject({ of: '0234001', medidasSon: 'hecha', amarre: { tipo: 'mordaza', inox: true }, notas: '' });
    expect(textos).toEqual(['MEDIDAS 644 CM X 343 CM, CON HERRAJES EN ACERO INOXIDABLE']);
    expect(avisos).toEqual(['OF 0234001: comprueba con la hoja que 644 × 343 cm es la lona hecha y que es un rectángulo.']);
  });

  it('una ficha por unidad y nada de los demás artículos', () => {
    const { lonas, textos } = piscinasDesdeRps([linea('800 X 400 CM', { cantidad: 2 }), linea('800 X 400 CM', { articulo: 'PORTES' })]);
    expect(lonas).toHaveLength(2);
    expect(textos).toHaveLength(2);
    expect(lonas[0]).not.toBe(lonas[1]);
  });

  it('avisa si lleva rejilla', () => {
    expect(piscinasDesdeRps([linea('735 CM X 384 CM, CON TRAMO CENTRAL EN REJILLA')]).avisos).toContain('OF 0234001: el pedido lleva rejilla. Ponla en la ficha con las medidas de la hoja.');
  });

  it('avisa si habla de goma', () => {
    expect(piscinasDesdeRps([linea('14.35 X 5.40 METROS. CON OLLAOS Y GOMA TODO EL PERÍMETRO')]).avisos).toContain('OF 0234001: el pedido habla de goma. Si va así, cámbialo en «Amarre».');
  });
});
