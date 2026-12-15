import { describe, expect, it } from 'vitest';
import { VISTAS_DETALLE, VISTAS_HOJA } from '../remolques/render/captura';
import { ANCHO_DIBUJO_MM, aPixeles, HUECO_MM, LETRA_COTA_MM, tamanoVista } from './medidas';

describe('medidas de las vistas en la hoja', () => {
  it.each([0, 1, 2] as const)('caben a lo ancho del dibujo (nivel de vistas: %s)', (nivel) => {
    const t = (v: (typeof VISTAS_HOJA)[number]) => tamanoVista(v, nivel);
    expect(t('tres-cuartos').ancho + HUECO_MM + t('tres-cuartos-detras').ancho).toBe(ANCHO_DIBUJO_MM);
    expect(t('delante').ancho + t('detras').ancho + t('lateral').ancho + 2 * HUECO_MM).toBe(ANCHO_DIBUJO_MM);
  });

  it('con la tabla de ganchos las vistas encogen, más las rectas que las 3/4', () => {
    const alto = (nivel: 0 | 1 | 2) => tamanoVista('tres-cuartos', nivel).alto + HUECO_MM + tamanoVista('delante', nivel).alto;
    expect(alto(0)).toBe(106);
    expect(alto(1)).toBe(82);
    expect(alto(2)).toBe(74);
  });

  it.each(VISTAS_HOJA)('%s se captura a 200 ppp o más en su tamaño impreso', (vista) => {
    for (const nivel of [0, 1, 2] as const) {
      const { ancho, alto } = tamanoVista(vista, nivel);
      expect(aPixeles(ancho) / (ancho / 25.4)).toBeGreaterThanOrEqual(200);
      expect(aPixeles(alto) / (alto / 25.4)).toBeGreaterThanOrEqual(200);
    }
  });

  // Con el dibujo de confección, la columna de vistas: dos caras arriba, la lateral y, si alguna cara recoge,
  // los dos detalles de la recogida (Iván, 15/12/2026). Con los detalles, las tres filas ocupan lo mismo
  // que las dos de antes más la tercera, y sin franja de la recogida al pie.
  it.each([0, 1, 2] as const)('con el dibujo, la fila de los detalles cabe a lo ancho de la columna (nivel %s)', (nivel) => {
    const t = (v: Parameters<typeof tamanoVista>[0]) => tamanoVista(v, nivel, true, true);
    expect(t('detalle-delante').ancho + 3 + t('detalle-detras').ancho).toBe(t('lateral').ancho);
    expect(t('delante').alto).toBeLessThan(tamanoVista('delante', nivel, true, false).alto);
    expect(t('detalle-delante').alto).toBeGreaterThan(0);
  });

  it.each(VISTAS_DETALLE)('%s se captura a 200 ppp o más en su tamaño impreso', (vista) => {
    for (const nivel of [0, 1, 2] as const) {
      const { ancho, alto } = tamanoVista(vista, nivel, true, true);
      expect(aPixeles(ancho) / (ancho / 25.4)).toBeGreaterThanOrEqual(200);
      expect(aPixeles(alto) / (alto / 25.4)).toBeGreaterThanOrEqual(200);
    }
  });

  it('la letra de las cotas no baja de 7 pt', () => {
    expect(LETRA_COTA_MM / 0.3528).toBeGreaterThanOrEqual(7);
  });
});
