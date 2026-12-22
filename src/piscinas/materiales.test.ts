import { describe, expect, it } from 'vitest';
import { materialesPiscina } from './materiales.ts';
import type { AmarreMordaza, CalculoPiscina, FichaPiscina, Punto, RejillaPiscina, RepartoPanos } from './tipos.ts';

const amarre: AmarreMordaza = {
  tipo: 'mordaza', rosca: 'M8', inox: false, largoCinta: 60, distancia: 70,
  esquinas: 'carraca', porLado: [], cintasTensado: 1,
  carracas35: { cantidad: 0, largo: 0 }, reutilizaAnclajes: false,
};
const ficha: FichaPiscina = {
  of: 'AR.26.05269', lona: { codigo: 'LONA-EJEMPLO', nombre: 'Lona de ejemplo', rollo: 250 },
  medidasSon: 'hecha', aumento: 25, forma: { tipo: 'rectangulo', largo: 867, ancho: 467 },
  ladoCasa: null, amarre, rejilla: null, refuerzo: 35, reparto: null, notas: '',
};
const reparto: RepartoPanos = {
  id: 'corto', nombre: 'Lado corto', angulo: 90, largoRollo: 1904,
  panos: [250, 250, 250, 132].map((ancho, i) => {
    const x = i * 248 - 4.5;
    const inicio = i * 476;
    return {
      nombre: `A${i + 1}`,
      enLona: [[x, -4.5], [x + ancho, -4.5], [x + ancho, 471.5], [x, 471.5]],
      enRollo: [[inicio, 0], [inicio + 476, 0], [inicio + 476, ancho], [inicio, ancho]],
    };
  }),
};
const esquinas: Punto[] = [[2, 2], [865, 2], [865, 465], [2, 465]];
const calculo: CalculoPiscina = {
  hueco: null, hecha: [[0, 0], [867, 0], [867, 467], [0, 467]],
  corte: [[-4.5, -4.5], [871.5, -4.5], [871.5, 471.5], [-4.5, 471.5]],
  refuerzo: [[35, 35], [832, 35], [832, 432], [35, 432]],
  lados: [867, 467, 867, 467], perimetro: 2668,
  esquinas,
  intermedias: [12, 6, 12, 6].map((cantidad, lado) => {
    const [x, y] = esquinas[lado];
    const [finX, finY] = esquinas[(lado + 1) % esquinas.length];
    return Array.from({ length: cantidad }, (_, i): Punto => [
      x + (finX - x) * (i + 1) / (cantidad + 1), y + (finY - y) * (i + 1) / (cantidad + 1),
    ]);
  }),
  repartos: [reparto], reparto, avisos: [],
};
const cantidades = (entrada: FichaPiscina, resultado = calculo) =>
  Object.fromEntries(materialesPiscina(entrada, resultado).map(linea => [linea.codigo, linea.cantidad]));

describe('materiales de la lona de piscina', () => {
  it('reserva las cantidades de AR.26.05269', () => {
    expect(cantidades(ficha)).toEqual({
      'LONA-EJEMPLO': 19.04, 'PIQUETACIN25MM4,': 40, PASABLSNEGR25MM: 40,
      HEBIPRHC25MM: 37, TENCARAC25MMNM: 4, CINTASNEGR25MM: 32, CONPISACINM8: 40,
      CINPVCNEGR45MM: 26.68,
    });
  });

  it('usa los herrajes inox y desglosa el anclaje M10', () => {
    expect(cantidades({
      ...ficha,
      amarre: { ...amarre, rosca: 'M10', inox: true, carracas35: { cantidad: 3, largo: 142.5 } },
    })).toEqual({
      'LONA-EJEMPLO': 19.04, 'PIQUETACIN25MM4,': 40, PASABLSNEGR25MM: 40,
      HEBIPRAIA425MM: 37, TENCARAIA425MMNM: 4, TENCARACIN35MMNM: 3, CINTANEGR35MM: 4.28,
      CINTASNEGR25MM: 32, TORPISACINM1018: 40, TACHEMLATOM10: 40, CINPVCNEGR45MM: 26.68,
    });
  });

  it.each(['M8', 'M10'] as const)('cuenta las mordazas en diagonal y omite los anclajes reutilizados %s', rosca => {
    expect(cantidades({
      ...ficha, amarre: { ...amarre, rosca, esquinas: 'mordaza', reutilizaAnclajes: true },
    })).toEqual({
      'LONA-EJEMPLO': 19.04, 'PIQUETACIN25MM4,': 40, PASABLSNEGR25MM: 40,
      HEBIPRHC25MM: 41, CINTASNEGR25MM: 32, CINPVCNEGR45MM: 26.68,
    });
  });

  it('reserva goma y ganchos con el código pendiente', () => {
    const entrada: FichaPiscina = {
      ...ficha, amarre: { tipo: 'goma', distancia: 70, diametro: 8, metros: 28.125, ganchos: 6 },
    };
    const resultado = { ...calculo, esquinas: [], intermedias: [] };
    expect(cantidades(entrada, resultado)).toEqual({
      'LONA-EJEMPLO': 19.04, CINPVCNEGR45MM: 26.68, GOMAELBLAN8MM: 28.13, '': 6,
    });
    expect(materialesPiscina(entrada, resultado)).toContainEqual({
      codigo: '', nombre: 'Gancho San Cristóbal (código por confirmar)', cantidad: 6, unidad: 'ud',
    });
  });

  it.each([
    ['PANPISCINA', { PANPISCINA: 6.01 }],
    ['SEDOCRAZ15P300', { SEDOCRAZ15P300: 0.9 }],
    ['cliente', {}],
  ] as const)('calcula el consumo de rejilla %s', (material, esperado) => {
    const rejilla: RejillaPiscina = { material, ancho: 30, largo: 601, lado: 0, distancia: 14 };
    expect(cantidades({ ...ficha, rejilla })).toEqual({ ...cantidades(ficha), ...esperado });
  });

  it('omite la lona si no está elegida o no hay reparto y las líneas a cero', () => {
    expect(cantidades({ ...ficha, lona: { codigo: '', nombre: '', rollo: 0 } })).not.toHaveProperty('LONA-EJEMPLO');
    expect(cantidades(ficha, { ...calculo, reparto: null })).not.toHaveProperty('LONA-EJEMPLO');
    expect(cantidades({ ...ficha, amarre: { ...amarre, cintasTensado: 0 } }, {
      ...calculo, reparto: null, perimetro: 0, esquinas: [], intermedias: [],
    })).toEqual({});
  });
});
