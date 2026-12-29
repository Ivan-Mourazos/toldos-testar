import { describe, expect, it } from 'vitest';
import { nuevaPuertaDeCliente } from '../nuevaPuertaCliente.ts';
import { sacoPuerta } from '../saco.ts';
import { derivarPuertaTgm } from '../tgm.ts';
import { admiteEnrolle, enrolleConTubos, tubosSupuestos } from './puertaConTubos.ts';

const puerta = (cliente: string) => ({ ...nuevaPuertaDeCliente(cliente, 'enrollable'), frente: 300, alto: 400,
  entradas: [60, 170, 290].map(altura => ({ altura, diametro: 42 as const, largo: 300, alto: 14.5, huecos: [] })) });

describe('enrolle de las puertas con los tubos en la hoja', () => {
  it('pasa las alturas desde el suelo a marcas desde arriba y no toca la puerta', () => {
    const p = puerta('portanova'), copia = structuredClone(p), e = enrolleConTubos(p)!;
    expect(e.colocacion.marcas).toEqual([1100, 2300, 3400]);
    expect(e.largo).toBeCloseTo((400 - (p.enrollable.sinSaco ? 0 : sacoPuerta(p).rematado)) * 10, 1);
    expect(p).toEqual(copia);
  });

  it('usa el tubo más grueso de la hoja y deja escribir los dos', () => {
    const p = puerta('portanova');
    p.entradas[0].diametro = 30 as never;
    expect(tubosSupuestos(p).diametroTubo).toBe(42);
    expect(enrolleConTubos(p, { diametroEnrolle: 114, diametroTubo: 50 })!.cfg).toMatchObject({ diametroEnrolle: 114, diametroTubo: 50 });
  });

  it('Puertas genéricas sin saco cuenta también el tubo del cierre', () => {
    const p = nuevaPuertaDeCliente('general', 'enrollable');
    const d = derivarPuertaTgm({ ...p, frente: 400, alto: 400, tgm: { ...p.tgm!, abajo: 'tubo', anchoEt: 14.5, cotasHoja: [60, 110, 120] } })!;
    const e = enrolleConTubos(d)!;
    expect(d.entradas).toHaveLength(3);
    expect(e.colocacion.marcas).toHaveLength(4);
    expect(e.colocacion.marcas.at(-1)).toBe(e.largo);
    expect(e.colocacion.marcas.slice(1).map((m, i) => Math.round(m - e.colocacion.marcas[i]))).toEqual([1200, 1100, 600]);
  });

  it('sin medidas o sin tubos no hay nada que enrollar; TGM y Araujo no van por aquí', () => {
    const p = puerta('portanova');
    expect(enrolleConTubos({ ...p, entradas: [] })).toBeNull();
    expect(enrolleConTubos({ ...p, alto: 0 })).toBeNull();
    expect(admiteEnrolle(nuevaPuertaDeCliente('tgm', 'enrollable'))).toBe(false);
    expect(admiteEnrolle({ ...p, modelo: 'PUERTAPLE' })).toBe(false);
  });
});
