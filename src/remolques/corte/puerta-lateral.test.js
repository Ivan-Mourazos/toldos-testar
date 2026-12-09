import { describe, expect, it } from 'vitest';
import { leerPlanoTexto } from '../../flujoDwg/planoDxf.js';
import { calcLona } from '../calc/lona.ts';
import { DEFAULT_PARAMS } from '../calc/params.ts';
import { emptyLona } from '../entradas-vacias.ts';
import { generarCorteRemolques } from './index.js';
import { contornoConEmpate, contornoConTiraEntera, piezasLona } from './lonaAlta.js';

const entrada = {
  ...emptyLona(),
  largo: 300, ancho: 162, altoDelante: 82, altoAtras: 82, aguas: 14,
  tipoPerfil: 'TIPO 02', recogeDelante: 'NO', recogeAtras: 'GOMA',
  ventana: true, ventanaAncho: 50, ventanaAlto: 35, bastillaEnfundar: false,
  modoOllaos: 'REPARTIDOS', material: 'PVC 580 AZUL 5015',
};
const puerta = { lado: 'derecho', desde: 'delante', distancia: 4, ancho: 90, alto: 40 };
const elemento = (puertaLateral, extras) => {
  const input = {
    ...entrada, ...extras, puertaLateral,
    cabecera: { ...entrada.cabecera, numeroPedido: 'AR2605916', version: '13', ordenFabricacion: '9999999' },
  };
  return { tipo: 'lona', version: '13', of: '9999999', input, result: calcLona(input, DEFAULT_PARAMS), paramsSnapshot: DEFAULT_PARAMS };
};
const corte = (el) => generarCorteRemolques({ orderCode: 'AR2605916', params: DEFAULT_PARAMS, elementos: [el] });
const ejes = (p) => p.puerta.hueco.flat();

describe('puerta lateral en el corte y plano de lona alta', () => {
  it('marca el 5916 en ROTULADOR, conserva DISCO1 y los ollaos y avisa del cierre pendiente', () => {
    const el = elemento(puerta);
    const { c } = piezasLona(el);
    const u = c.geo.uDelante + 40;
    expect(ejes(c)).toEqual([u, 35, u, 435, u + 900, 435, u + 900, 35]);
    expect(c.puerta.marcas).toEqual([
      [u, 35, u, 55], [u, 435, u, 415], [u - 10, 435, u + 10, 435],
      [u + 900, 35, u + 900, 55], [u + 900, 435, u + 900, 415], [u + 890, 435, u + 910, 435],
    ]);
    expect(piezasLona(elemento({ ...puerta, cierre: 'recogida' })).c.puerta.marcas).toEqual(c.puerta.marcas);

    const con = corte(el);
    const sin = corte(elemento(undefined));
    const lineas = (r, capa) => r.cortes[0].entidades.lineas.filter(l => l.capa === capa);
    expect(lineas(con, 'DISCO1')).toEqual(lineas(sin, 'DISCO1'));
    expect(con.cortes[0].entidades.circulos).toEqual(sin.cortes[0].entidades.circulos);
    expect(lineas(con, 'ROTULADOR')).toHaveLength(lineas(sin, 'ROTULADOR').length + 6);
    expect(con.cortes[0].avisos.join('\n')).toContain('Puerta lateral: falta el cierre, revisar.');
    const bot = leerPlanoTexto(con.archivo.dxf).modelo;
    expect(bot.some(p => p.capa === 'texto' && p.valor?.includes('FALTA EL CIERRE, REVISAR'))).toBe(true);

    const plano = leerPlanoTexto(con.archivo.plano.dxf).modelo;
    expect(plano.filter(p => p.tipo === 'texto').map(p => p.valor)).toEqual(expect.arrayContaining(['PUERTA LATERAL', 'CIERRE PENDIENTE']));
    expect(plano.filter(p => p.tipo === 'cota' && p.capa === 'cotas').map(p => Math.round(p.medida * 10) / 10))
      .toEqual(expect.arrayContaining([4, 40, 90]));
  });

  it.each(['cremallera6', 'cremallera9'])('marca dos cremalleras completas en el lateral izquierdo desde detrás (%s)', (cierre) => {
    const { c } = piezasLona(elemento({ ...puerta, lado: 'izquierdo', desde: 'detras', distancia: 207, cierre }));
    const u = c.geo.uDelante + 40;
    const base = c.h - 35, cima = base - 400;
    expect(ejes(c)).toEqual([u, base, u, cima, u + 900, cima, u + 900, base]);
    expect(c.puerta.esquina).toEqual([c.geo.uAtras, base]);
    expect(c.puerta.marcas).toEqual([
      [u, base, u, cima], [u - 10, cima, u + 10, cima],
      [u + 900, base, u + 900, cima], [u + 890, cima, u + 910, cima],
    ]);
  });

  it('5916 con velcro: jambas en rotulador y dos solapas de 450 × 125 sin alargar el corte', () => {
    const pendiente = elemento(puerta);
    const conVelcro = elemento({ ...puerta, cierre: 'velcro', anchoVelcro: 5, colorVelcro: 'Blanco' });
    const { c } = piezasLona(conVelcro);
    const u = c.geo.uDelante + 40;
    expect(c.puerta.marcas).toEqual([
      [u, 35, u, 435], [u - 10, 435, u + 10, 435],
      [u + 900, 35, u + 900, 435], [u + 890, 435, u + 910, 435],
    ]);
    expect(c.lineas).toEqual(piezasLona(pendiente).c.lineas);
    const con = corte(conVelcro);
    const sin = corte(pendiente);
    const [primero] = con.cortes;
    expect(primero.largo).toBeLessThanOrEqual(sin.cortes[0].largo + 0.01);
    expect(primero.entidades.circulos).toHaveLength(sin.cortes[0].entidades.circulos.length);
    expect(primero.entidades.lineas.filter(l => l.capa === 'ROTULADOR'))
      .toHaveLength(sin.cortes[0].entidades.lineas.filter(l => l.capa === 'ROTULADOR').length - 2);
    expect(primero.avisos.join('\n')).toContain('dos solapas de 45 × 12,5 cm de corte');
    expect(primero.avisos.join('\n')).not.toMatch(/falta el cierre|TAPA DE PUERTA|Indica el ancho/);
    const { lineas, textos } = primero.entidades;
    expect(textos.map(t => t.valor)).toEqual(expect.arrayContaining([
      'SOLAPA PUERTA 1 · Detrás · coser a la puerta',
      'SOLAPA PUERTA 2 · Delante · coser a la lona',
      'Bravo al derecho en la lona · doblar 0,5 cm alrededor',
      'Bravo al derecho en la puerta · doblar 0,5 cm alrededor',
    ]));
    const suaves = textos.filter(t => t.valor === 'Velcro blanco de 5 cm · suave al revés en la solapa');
    expect(suaves).toHaveLength(2);
    for (const { x, y, giro } of suaves) {
      const [w, h] = giro ? [125, 450] : [450, 125];
      for (const signo of [-1, 1]) {
        expect(lineas.some(l => l.capa === 'DISCO1' && Math.abs(l.x1 - x - signo * w / 2) < 0.01
          && Math.abs(l.x2 - l.x1) < 0.01 && Math.min(l.y1, l.y2) <= y - h / 2 + 0.01
          && Math.max(l.y1, l.y2) >= y + h / 2 - 0.01)).toBe(true);
        expect(lineas.some(l => l.capa === 'DISCO1' && Math.abs(l.y1 - y - signo * h / 2) < 0.01
          && Math.abs(l.y2 - l.y1) < 0.01 && Math.min(l.x1, l.x2) <= x - w / 2 + 0.01
          && Math.max(l.x1, l.x2) >= x + w / 2 - 0.01)).toBe(true);
      }
    }
    const plano = leerPlanoTexto(con.archivo.plano.dxf).modelo.filter(p => p.tipo === 'texto').map(p => p.valor);
    expect(plano).toEqual(expect.arrayContaining([
      'PUERTA LATERAL CON VELCRO',
      'DOS SOLAPAS TERMINADAS DE 44 × 11,5 CM · DOBLAR 0,5 CM ALREDEDOR',
      expect.stringContaining('COSER A LA PUERTA Y PEGAR EN LA LONA'),
      expect.stringContaining('COSER A LA LONA Y PEGAR EN LA PUERTA'),
    ]));
  });

  it('respeta las solapas editadas y avisa si faltan los datos del velcro', () => {
    const medidaDesdeDetras = { ...puerta, desde: 'detras', distancia: 207, cierre: 'velcro', solapas: { largo: 45, ancho: 13 } };
    const { cortes } = corte(elemento(medidaDesdeDetras));
    expect(cortes[0].avisos.join('\n')).toContain('dos solapas de 46 × 14 cm de corte');
    expect(cortes[0].avisos.join('\n')).toContain('Indica el ancho y el color del velcro de la puerta.');
    expect(cortes[0].entidades.textos.map(t => t.valor)).toEqual(expect.arrayContaining([
      'SOLAPA PUERTA 1 · Detrás · coser a la puerta',
      'SOLAPA PUERTA 2 · Delante · coser a la lona',
    ]));
  });

  it.each([false, true])('conserva un travesaño al cruzar el empate rectangular o sesgado (sesgado: %s)', (sesgada) => {
    const extras = sesgada ? { anchoAtras: 169, contorno: 310, contornoAtras: 320 } : {};
    for (const lado of ['derecho', 'izquierdo']) {
      const { c } = piezasLona(elemento({ ...puerta, lado, cierre: 'cremallera6', desde: 'detras', distancia: 48, ancho: 4 }, extras));
      const sin = piezasLona(elemento(undefined, extras)).c;
      const desde = 2480;
      for (const [partir, entera] of [[contornoConTiraEntera, true], [contornoConEmpate, false]]) {
        const partes = partir(c);
        const originales = partir(sin);
        const mitad = (c.h - 20) / 2;
        const offsets = entera ? [0] : [0, mitad];
        const tiras = entera ? [partes.tira] : partes.tiras;
        const tirasSin = entera ? [originales.tira] : originales.tiras;
        const nuevas = (p, s, u0, v0) =>
          p.rot.slice(s.rot.length).map(([v1, u1, v2, u2]) => [u1 + u0, v1 + v0, u2 + u0, v2 + v0]);
        const marcas = [
          ...nuevas(partes.grande, originales.grande, 0, 0),
          ...tiras.flatMap((p, k) => nuevas(p, tirasSin[k], desde, offsets[k])),
        ];
        expect(marcas).toHaveLength(5);
        const longitud = (rayas) => rayas.reduce((total, [a, b, d, e]) => total + Math.hypot(d - a, e - b), 0);
        expect(longitud(marcas)).toBeCloseTo(longitud(c.puerta.marcas), 5);
      }
    }
  });
});
