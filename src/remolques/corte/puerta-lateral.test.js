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

  it('5916 confirmado con velcro: seis marcas, mismo corte y aviso de confección', () => {
    const pendiente = elemento(puerta);
    const conVelcro = elemento({ ...puerta, cierre: 'velcro' });
    expect(piezasLona(conVelcro).c.puerta.marcas).toEqual(piezasLona(pendiente).c.puerta.marcas);
    const con = corte(conVelcro);
    const sin = corte(pendiente);
    expect(con.cortes[0].entidades.lineas).toEqual(sin.cortes[0].entidades.lineas);
    expect(con.cortes[0].entidades.circulos).toEqual(sin.cortes[0].entidades.circulos);
    expect(con.cortes[0].avisos.join('\n')).toContain('Puerta lateral con velcro: confección y tiras de velcro en taller, revisar.');
    expect(con.cortes[0].avisos.join('\n')).not.toContain('falta el cierre');
    expect(leerPlanoTexto(con.archivo.plano.dxf).modelo.some(p => p.valor === 'PUERTA LATERAL CON VELCRO')).toBe(true);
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
