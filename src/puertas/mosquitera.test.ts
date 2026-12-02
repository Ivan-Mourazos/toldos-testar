import { describe, expect, it } from 'vitest';
import { apilableVentanal } from './__fixtures__/apilableVentanal.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { alturasTubos, calcularPuerta, huecosEntrada, nuevaPuerta } from './calcular.ts';
import type { Puerta } from './tipos.ts';
const n = (x: number) => Math.round(x * 1000) / 1000;
import { puertaPlanoReal } from './__fixtures__/planosReales.ts';
import { escribirPlanoPuertas } from './plano.ts';
import { generarCortePuertas } from './corte.ts';

// AR2605828 y AR2602026 (Portanova): «lona mosquitera» es PVC con ventanas de rejilla en lugar de
// transparente; se hacen igual que el ventanal cambiando el material (Iván, 01/12/2026).
const TEXTO = 'CON ENTRADAS DE TUBO, FABRICADA EN LONA MOSQUITERA AZUL 5015';

describe('Ventanas de mosquitera', () => {
  it('no bloquea el pedido con mosquitera si el transparente es rejilla', () => {
    const p = { ...apilableVentanal(), observaciones: TEXTO, materialCristal: 'REJ. 3ª AZUL 5015' };
    const r = calcularPuerta(p);
    expect(r.avisos.map(a => a.codigo)).not.toContain('FUERA_FASE');
    expect(r.avisos.map(a => a.codigo)).not.toContain('MOSQUITERA');
    expect(r.piezas.filter(x => x.clase === 'cristal')).toMatchObject([{ ancho: 504, alto: 42.5, material: 'REJ. 3ª AZUL 5015' }]);
  });

  it('tampoco bloquea «mosquitera confeccionada en rejilla 3ª»', () => {
    const p = { ...apilableVentanal(), observaciones: 'Y MOSQUITERA CONFECCIONADA EN REJILLA 3º COLOR AZUL', materialCristal: 'REJ. 3ª AZUL 5015' };
    expect(calcularPuerta(p).avisos.map(a => a.codigo)).not.toContain('FUERA_FASE');
  });

  it('avisa sin bloquear si el transparente sigue siendo cristal', () => {
    const r = calcularPuerta({ ...apilableVentanal(), observaciones: TEXTO });
    expect(r.avisos.find(a => a.codigo === 'MOSQUITERA')).toMatchObject({ nivel: 'aviso' });
    expect(r.avisos.map(a => a.codigo)).not.toContain('FUERA_FASE');
  });

  it('sigue bloqueando la malla antivandálica y los recambios', () => {
    for (const observaciones of ['CON MALLA ANTI VANDALICA', 'RECAMBIO DE LONA']) {
      expect(calcularPuerta({ ...apilableVentanal(), observaciones }).avisos.map(a => a.codigo)).toContain('FUERA_FASE');
    }
  });

  it('rotula «REJILLA» la pieza de rejilla en el corte', () => {
    const p = { ...apilableVentanal(), observaciones: TEXTO, materialCristal: 'REJ. 3ª AZUL 5015' };
    const corte = generarCortePuertas(pedidoDe('MUESTRA', p)).cortes.find(c => c.material === 'REJ. 3ª AZUL 5015');
    expect(corte).toBeDefined();
    const textos = JSON.stringify(corte);
    expect(textos).toContain('REJILLA');
    expect(textos).not.toContain('CRISTAL');
  });

  // Iván, 02/12/2026 (AR2605828): la rejilla va entera de donde empieza hasta donde acaba, sin partirse en las E.T.;
  // los cachos laterales, también de una pieza; las E.T. de en medio, una delante y otra detrás, como ahora.
  function apilable5828(materialCristal: string): Puerta {
    const pasos = [57, 51, 57, 51, 57, 51, 57];
    const p: Puerta = {
      ...nuevaPuerta('PUERTAPLE'), frente: 556, alto: 490, cantidad: 1, color: 'AZUL 5015', of: '0234488', confirmada: true, ventanasConfirmadas: true,
      materialSaco: 'LAC900 NEGRO', materialCristal, rolloCristal: 300, observaciones: TEXTO,
      apilable: { pie: 39, pasos, cabecera: 70, bolsillo: 0, saco: 80, doble: false, empates: null, ventanales: pasos.map((_, i) => ({ tramo: i + 1, margen: 15 })) },
    };
    p.entradas = alturasTubos(p).map(a => ({ altura: a, diametro: 42, largo: 556, alto: 13.5, huecos: huecosEntrada(556, 42, []) }));
    return p;
  }

  it('apilable: rejilla entera como un paño, empatada a los 3 m con 2 cm, con raya y flecha en cada E.T., y cachos enteros', () => {
    const r = calcularPuerta(apilable5828('REJ. 3ª AZUL 5015'));
    expect(r.avisos.map(a => a.codigo)).not.toContain('ROLLO_REJILLA');
    const rejilla = r.piezas.filter(x => x.clase === 'cristal');
    const cachos = r.piezas.filter(x => x.clase === 'cacho');
    const separados = calcularPuerta(apilable5828('TRANSP. 1000MI')).piezas.filter(x => x.clase === 'cristal');
    expect(separados).toHaveLength(7);
    const desde = separados[0].origenAlzado![1], hasta = separados[6].origenAlzado![1] + separados[6].alto;
    // Entera serían 371,5: no cabe en 300. Iván, 02/12/2026: se empata donde se acaban los 3 m, con 2 cm, como los
    // paños: 300 abajo y 73,5 arriba (371,5 + 2 de solape).
    expect(hasta - desde).toBe(371.5);
    expect(rejilla.map(x => [x.nombre, x.ancho, x.alto])).toEqual([
      ['Rejilla de los ventanales 1 a 7 · 1', 530, 300], ['Rejilla de los ventanales 1 a 7 · 2', 530, 73.5]]);
    expect(rejilla[0].origenAlzado).toEqual(separados[0].origenAlzado);
    expect(rejilla[1].origenAlzado![1]).toBe(desde + 298);
    expect(rejilla[1].origenAlzado![1] + rejilla[1].alto).toBe(hasta);
    // El empate como en los paños: raya a 2 cm y flecha en la de arriba; mininúmeros en las dos.
    // Las rayas empiezan pasados los 2 cm de las tiras de los lados y 1,5 más: a 3,5 de cada borde.
    expect(rejilla[1].marcas).toContainEqual([3.5, 2, 526.5, 2]);
    const largas = rejilla.flatMap(x => x.marcas.filter(m => m[1] === m[3] && m[2] - m[0] > x.ancho / 2));
    expect(largas.length).toBeGreaterThanOrEqual(7);
    for (const m of largas) expect([m[0], m[2]]).toEqual([3.5, 526.5]);
    expect(rejilla[0].unionesCorte?.map(u => u.y)).toEqual([299, 299]);
    expect(rejilla[1].unionesCorte?.map(u => u.y)).toEqual([1, 1]);
    // Una raya de rotulador con flecha en el borde de abajo de cada una de las 6 E.T. de en medio.
    const ets = r.piezas.filter(x => x.nombre.startsWith('Entrada entre ventanales') && x.nombre.endsWith('delantera'));
    expect(ets).toHaveLength(6);
    const rayas = rejilla.flatMap(x => x.marcas.filter(m => m[1] === m[3] && m[2] - m[0] > 400).map(m => n(x.origenAlzado![1] + m[1])));
    for (const et of ets) expect(rayas).toContain(n(et.origenAlzado![1]));
    const flechas = rejilla.flatMap(x => x.marcas.filter(m => m[0] === m[2] && m[0] === x.ancho / 2 && m[3] > m[1]));
    expect(flechas.length).toBeGreaterThanOrEqual(6);
    // Los cachos, enteros de arriba abajo.
    expect(cachos.map(x => [x.nombre, x.ancho, x.alto])).toEqual([
      ['Cacho izquierdo · ventanales 1 a 7', 16, 371.5], ['Cacho derecho · ventanales 1 a 7', 16, 371.5]]);
    // Las E.T. de en medio no cambian: delantera y trasera en las 6 uniones.
    const entreVentanales = (q: Puerta) => calcularPuerta(q).piezas.filter(x => x.nombre.startsWith('Entrada entre ventanales')).map(x => x.nombre);
    expect(entreVentanales(apilable5828('REJ. 3ª AZUL 5015'))).toEqual(entreVentanales(apilable5828('TRANSP. 1000MI')));
    expect(entreVentanales(apilable5828('REJ. 3ª AZUL 5015'))).toHaveLength(12);
    // Y el corte coloca todo en el rollo de rejilla.
    const corte = generarCortePuertas(pedidoDe('MUESTRA', apilable5828('REJ. 3ª AZUL 5015')));
    expect(corte.avisos.map(a => a.codigo)).not.toContain('NO_CABE');
  });

  it('avisa si la rejilla sigue con el rollo del transparente', () => {
    const r = calcularPuerta({ ...apilable5828('REJ. 3ª AZUL 5015'), rolloCristal: 140 });
    expect(r.avisos.find(a => a.codigo === 'ROLLO_REJILLA')).toMatchObject({ nivel: 'aviso' });
  });

  it('enrollable con dos ventanales: rejilla y cachos enteros, E.T. del medio igual', () => {
    const cristal = { ...puertaPlanoReal('AR2605065'), observaciones: TEXTO };
    const rejilla = { ...cristal, materialCristal: 'REJ. 3ª AZUL 5015' };
    const a = calcularPuerta(cristal).piezas, b = calcularPuerta(rejilla).piezas;
    const cristales = a.filter(x => x.clase === 'cristal');
    expect(cristales).toHaveLength(2);
    // D 60 + D 71 − media E.T. arriba y abajo (3,75 + 3,75) + 2 de solape por cada borde = 127,5.
    expect(b.filter(x => x.clase === 'cristal')).toMatchObject([{ ancho: cristales[0].ancho, alto: 127.5 }]);
    expect(b.filter(x => x.clase === 'cacho').map(x => x.alto)).toEqual([127.5, 127.5]);
    expect(b.filter(x => x.nombre.startsWith('Entrada entre')).map(x => x.nombre)).toEqual(a.filter(x => x.nombre.startsWith('Entrada entre')).map(x => x.nombre));
    // Raya de rotulador con flecha en el borde de abajo de la E.T. del medio (Iván, 02/12/2026).
    const pieza = b.find(x => x.clase === 'cristal')!, et = b.find(x => x.nombre.startsWith('Entrada entre') && x.nombre.endsWith('delantera'))!;
    const y = n(et.origenAlzado![1] - pieza.origenAlzado![1]);
    expect(pieza.marcas.some(m => n(m[1]) === y && n(m[3]) === y && m[2] - m[0] > pieza.ancho / 2)).toBe(true);
    expect(pieza.marcas.some(m => m[0] === pieza.ancho / 2 && n(m[1]) === y && m[3] > m[1])).toBe(true);
    expect(() => escribirPlanoPuertas({ pedido: pedidoDe('MUESTRA', rejilla), cabecera: { cliente: 'PORTANOVA', tecnico: 'IVÁN', revisor: '', fecha: '02/12/2026' } })).not.toThrow();
  });

  // Iván, 02/12/2026 (AR2605828 B): en el corte la rejilla va tumbada, con su ancho a lo largo del rollo, no de pie.
  it('corta la rejilla tumbada, nunca de pie', () => {
    const enrollable = { ...puertaPlanoReal('AR2605065'), observaciones: TEXTO, materialCristal: 'REJ. 3ª AZUL 5015', rolloCristal: 300 };
    for (const [nombre, q] of [['enrollable', enrollable], ['enrollable de un ventanal', { ...enrollable, enrollable: { ...enrollable.enrollable, ventanales: [] } }], ['apilable', apilable5828('REJ. 3ª AZUL 5015')]] as Array<[string, Puerta]>) {
      const colocadas = generarCortePuertas(pedidoDe('MUESTRA', q)).cortes.flatMap(c => c.colocadas).filter(t => t.pieza.clase === 'cristal');
      expect(colocadas.length, nombre).toBeGreaterThan(0);
      for (const t of colocadas) expect(t.girada, `${nombre}: ${t.pieza.nombre}`).toBe(false);
    }
  });
});

describe('Nombres de rejilla', () => {
  it('reconoce la Sedocrom aunque se escriba «Seedocrom»', async () => {
    const { esRejilla } = await import('./ventanalesEnrollable.ts');
    for (const m of ['REJ. 3ª AZUL 5015', 'SEDOCROM 3ª', 'Seedocrom 3ª calidad', 'REJILLA SEDOCROM 1000 320 (3ª) :AZUL 5015 :300 AN', 'SEDOCRAZ15P300']) expect(esRejilla(m)).toBe(true);
    for (const m of ['TRANSP. 1000MI', 'LAC900 NEGRO', 'CRISTAL 0,8']) expect(esRejilla(m)).toBe(false);
  });
});

describe('Corte y plano con Sedocrom', () => {
  it('rotula «REJILLA» aunque el material sea solo el código de la Sedocrom', () => {
    const p = { ...apilableVentanal(), observaciones: TEXTO, materialCristal: 'SEDOCRAZ15P300', rolloCristal: 300 };
    const corte = generarCortePuertas(pedidoDe('MUESTRA', p)).cortes.find(c => c.material === 'SEDOCRAZ15P300');
    expect(corte).toBeDefined();
    expect(JSON.stringify(corte)).toContain('REJILLA');
    expect(JSON.stringify(corte)).not.toContain('CRISTAL');
  });

  it('la nota de los cachos habla de la rejilla y no del cristal', () => {
    const p = { ...apilableVentanal(), observaciones: TEXTO, materialCristal: 'REJILLA SEDOCROM 1000 320 (3ª) :AZUL 5015 :300 AN', rolloCristal: 300 };
    const plano = JSON.stringify(escribirPlanoPuertas({ pedido: pedidoDe('MUESTRA', p), cabecera: { cliente: 'PORTANOVA', tecnico: 'IVÁN', revisor: '', fecha: '02/12/2026' } }));
    expect(plano).toContain('DE LA REJILLA');
    expect(plano).not.toMatch(/DEL CRISTAL/);
  });
});
