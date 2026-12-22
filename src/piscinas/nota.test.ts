import { describe, expect, it } from 'vitest';
import { notaFabricacion } from './nota.ts';
import type { AmarreMordaza, CalculoPiscina, FichaPiscina } from './tipos.ts';

const amarre: AmarreMordaza = {
  tipo: 'mordaza', rosca: 'M8', inox: false, largoCinta: 60, distancia: 70,
  esquinas: 'carraca', porLado: [], cintasTensado: 1,
  carracas35: { cantidad: 0, largo: 0 }, reutilizaAnclajes: false,
};
const ficha: FichaPiscina = {
  of: '', lona: { codigo: '', nombre: '', rollo: 0 }, medidasSon: 'hecha', aumento: 25,
  forma: { tipo: 'rectangulo', largo: 200, ancho: 100 }, ladoCasa: null, amarre,
  rejilla: null, refuerzo: 35, reparto: null, notas: '',
};
const calculo: CalculoPiscina = {
  hueco: null, hecha: [[0, 0], [200, 0], [200, 100], [0, 100]],
  corte: [[-4.5, -4.5], [204.5, -4.5], [204.5, 104.5], [-4.5, 104.5]],
  refuerzo: [[35, 35], [165, 35], [165, 65], [35, 65]], lados: [200, 100, 200, 100],
  perimetro: 600, esquinas: [[2, 2], [198, 2], [198, 98], [2, 98]],
  intermedias: [[[67, 2], [133, 2]], [[198, 50]], [[133, 98], [67, 98]], [[2, 50]]],
  repartos: [], reparto: null, avisos: [],
};

describe('nota de fabricación', () => {
  it('reproduce el texto de taller en renglones', () => {
    expect(notaFabricacion(ficha, calculo)).toEqual([
      'BASTILLA NORMAL + TIRA TODO ALREDEDOR',
      '- 4 CARRACAS (2,5) COSIDAS (EN ESQUINAS)',
      '- 6 MORDAZAS (2,5) COSIDAS',
      '- CINTAS NEGRAS CON PIQUETE DE 60 CM DE LARGO',
      '- TACOS PISCINA (M8)',
      '- CINTA (2,5) CON MORDAZA PARA TENSADO LONA 200 CM',
      '+ REFUERZO DE 35 CM A CONTINUACIÓN',
    ]);
  });

  it('recoge las opciones de amarre y las notas del plano', () => {
    const nota = notaFabricacion({
      ...ficha, refuerzo: 0, notas: '  Confirmar el derecho.\r\n\r\nMarcar el lado de la casa.  ',
      amarre: {
        ...amarre, esquinas: 'mordaza', inox: true, reutilizaAnclajes: true,
        largoCinta: 60.5, cintasTensado: 2, carracas35: { cantidad: 2, largo: 150.5 },
      },
    }, calculo);
    expect(nota).toContain('- 10 MORDAZAS (2,5) INOX COSIDAS');
    expect(nota).toContain('- 2 CARRACAS (3,5) INOX CON CINTA DE 150,5 CM');
    expect(nota).toContain('- CINTAS NEGRAS CON PIQUETE DE 60,5 CM DE LARGO');
    expect(nota).toContain('- REUTILIZAR ANCLAJES');
    expect(nota).toContain('- 2 CINTAS (2,5) CON MORDAZA PARA TENSADO LONA 200 CM');
    expect(nota.some(linea => /ESQUINAS|TACOS|REFUERZO/.test(linea))).toBe(false);
    expect(nota.slice(-2)).toEqual(['Confirmar el derecho.', 'Marcar el lado de la casa.']);
  });

  it('indica ollaos, goma y ganchos en el amarre con goma', () => {
    expect(notaFabricacion({
      ...ficha, refuerzo: 0,
      amarre: { tipo: 'goma', distancia: 35.5, diametro: 8, metros: 6.5, ganchos: 4 },
    }, { ...calculo, esquinas: [], intermedias: [] })).toEqual([
      'BASTILLA NORMAL + TIRA TODO ALREDEDOR',
      '- OLLAOS CADA 35,5 CM',
      '- 6,5 M DE GOMA DE 8 MM',
      '- 4 GANCHOS SAN CRISTÓBAL',
    ]);
  });
});
