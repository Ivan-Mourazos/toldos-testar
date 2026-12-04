import { expect, it } from 'vitest';
import { cortinasDesdeRps } from './cortinaRps.ts';
import { puertasDesdeRps } from './rps.ts';

const l5863 = { articulo: 'CORTINARS', cantidad: 2, descripcion: 'LONA CORTINA CON RIEL SUPERIOR', of: '0234551',
  comentario: 'POR CONFECCION DE LONA CON RIEL SUPERIOR Y RUEDAS, DE MEDIDAS  363 X 315 CM +10 CM , REFORZADA EN PARTE SUPERIOR Y LATERAL , FABRICADA EN LONA POLIESTER RECUBIERTA DE PVC 650 G/M², COLOR AZUL EUROPA.' };
const l5591 = { articulo: 'CORTINARS', cantidad: 1, descripcion: 'LONA CORTINA CON RIEL SUPERIOR', of: '0234059',
  comentario: 'SU PEDIDO Nº0098945\r\nPOR CONFECCION DE CORTINA CON RIEL SUPERIOR Y RUEDAS, DE MEDIDAS 270 CM X 300 CM (EN DOS TRAMOS DE 135 CM X 300 CM), EN PVC 580 GR/M² IGNIFUGO M2 COLOR NARANJA, CON OLLAOS Y CINTAS MORDAZA.' };

it('05863: dos lonas de 363 × 325 (315 + 10), medida de lona, PVC 650 azul Europa', () => {
  const r = cortinasDesdeRps(l5863)!;
  expect(r.puertas).toHaveLength(2);
  expect(r.puertas.map(p => [p.modelo, p.frente, p.alto, p.cantidad, p.of, p.material, p.color])).toEqual([
    ['CORTINARIEL', 363, 325, 1, '0234551', 'PVC 650', 'AZUL EUROPA'], ['CORTINARIEL', 363, 325, 1, '0234551', 'PVC 650', 'AZUL EUROPA']]);
  expect(r.puertas[0].cortina!.medidaDe).toBe('lona');
  expect(r.avisos.join(' ')).toMatch(/bordes, ruedas y ollaos/);
});

it('05591: hueco 270 en dos tramos → dos lonas con la unión en el centro', () => {
  const r = cortinasDesdeRps(l5591)!;
  expect(r.puertas.map(p => [p.frente, p.alto, p.cortina!.medidaDe, p.cortina!.lonasEnHueco])).toEqual([[270, 300, 'hueco', 2], [270, 300, 'hueco', 2]]);
  expect(r.puertas[0].cortina!.bordes.derecha.lleva).toEqual(['union']);
  expect(r.puertas[1].cortina!.bordes.izquierda.lleva).toEqual(['union']);
  expect(r.puertas[0]).toMatchObject({ material: 'PVC 580 IGNÍFUGO M2', color: 'NARANJA', confirmada: false });
});

it('ruedas dobles proponen el montaje de 7; sin riel, cortina sin riel', () => {
  const doble = cortinasDesdeRps({ ...l5591, comentario: 'CORTINA CON RIEL SUPERIOR Y RUEDAS DOBLES, DE MEDIDAS 400 CM X 300 CM' })!;
  expect([doble.puertas[0].cortina!.montaje, doble.puertas[0].cortina!.descuento, doble.puertas[0].cortina!.ruedas.doble]).toEqual(['sahecoTubo', 7, true]);
  expect(cortinasDesdeRps({ ...l5591, articulo: 'LONACORTINASRIEL', comentario: 'DE MEDIDAS 200 X 150 CM' })!.puertas[0].modelo).toBe('CORTINASINRIEL');
  expect(cortinasDesdeRps({ ...l5591, articulo: 'PUERTAENR' })).toBeNull();
});

it('puertasDesdeRps abre las cortinas de cualquier cliente', () => {
  expect(puertasDesdeRps([l5863], { clienteCodigo: '001336' }).puertas.map(p => p.modelo)).toEqual(['CORTINARIEL', 'CORTINARIEL']);
  expect(puertasDesdeRps([l5591], { clienteCodigo: '050753' }).puertas).toHaveLength(2);
});

it('reconoce el artículo de escenarios y conserva las medidas con coma', () => {
  const { puertas } = puertasDesdeRps([{ ...l5591, articulo: ' lcrsescenarios ', comentario: 'DE MEDIDAS 200,5 X 150,25 CM, COLOR GRIS RAL 7038' }]);
  expect(puertas[0]).toMatchObject({ modelo: 'CORTINARIEL', frente: 200.5, alto: 150.25, color: 'GRIS RAL 7038' });
});

it('pide introducir la medida si hay dos caídas o falta un par válido', () => {
  for (const comentario of ['DE MEDIDAS 300 X 270/232 CM', 'REVISAR MEDIDAS']) {
    const r = cortinasDesdeRps({ ...l5591, comentario })!;
    expect(r.puertas[0]).toMatchObject({ frente: 0, alto: 0, confirmada: false });
    expect(r.avisos.join(' ')).toContain('ancho × caída');
  }
});

it('señala el número de conjuntos por confirmar cuando coinciden tramos y cantidad', () => {
  const r = cortinasDesdeRps({ ...l5591, cantidad: 2 })!;
  expect(r.puertas).toHaveLength(2);
  expect(r.avisos.join(' ')).toContain('conjuntos');
});

it('mantiene el montaje sin descuento si el artículo sin riel menciona ruedas dobles', () => {
  const r = cortinasDesdeRps({ ...l5863, articulo: 'LONACORTINASRIEL', comentario: 'DE MEDIDAS 200 X 150 CM, CON RUEDAS DOBLES' })!;
  expect(r.puertas[0].cortina).toMatchObject({ montaje: 'ninguno', descuento: 0, ruedas: { doble: true } });
});
