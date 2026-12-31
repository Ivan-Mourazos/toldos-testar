// Arquillado con aguas (TIPO 03): el terminado tiene que dar las aguas y el contorno de la web, y la raya del centro
// sale de la línea rosa (Iván, 28/12/2026: «2 o 3 milímetros de fallos» y «se queda en la posición teórica del pico»).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { contornoCalculado } from '../geometry/contorno.ts';
import { calcLona } from '../calc/lona.ts';
import { DEFAULT_PARAMS } from '../calc/params.ts';
import { aguasArquilladas, piezasLona } from './lonaAlta.js';
import { generarCorteRemolques } from './index.js';
import { registrosDxf, valor, numero } from '../../domain/corteLona/dxfTestHelpers.js';

const leer = (n) => JSON.parse(fs.readFileSync(new URL(`./__fixtures__/${n}.json`, import.meta.url), 'utf8'));
const lonas = ['AR2604390', 'AR2604412', 'AR2604800', 'AR2605078', 'AR2605192', 'AR2605809']
  .flatMap((n) => leer(n).elementos.filter((e) => e.input?.tipoPerfil === 'TIPO 03').map((e) => [n, e]));

/** Lo que mide por la línea rosa (1 cm por dentro del corte), de base a base, y sus aguas; en mm. */
function terminado(f, w, h, base = 35, i = 10) {
  const g = aguasArquilladas(f, w, h), t = g.theta, tan = Math.tan(t), sec = 1 / Math.cos(t), mitad = w / 2 - i;
  const hombro = g.lateral + i * tan - i * sec - base, rh = Math.max(g.rh - i, 0), rc = Math.max(g.rc - i, 0);
  const tanHombro = Math.tan((Math.PI / 2 - t) / 2);
  return { aguas: mitad * tan, hombro,
    contorno: 2 * hombro + 2 * mitad * sec - 2 * (2 * rh * tanHombro - rh * (Math.PI / 2 - t)) - 2 * (rc * tan - rc * t) };
}

describe('arquillado con aguas: el terminado y la raya del centro', () => {
  it.each(lonas)('%s: las aguas y el contorno del terminado son los de la web', (_n, el) => {
    const i = el.input, P = piezasLona(el), r = terminado(P.f, P.anchoPerfil, el.result.panoDelantero.alto * 10);
    const web = contornoCalculado('TIPO 03', { ancho: el.result.lonaHecha.ancho, alto: i.altoDelante, aguas: i.aguas,
      radioCumbrera: i.radioCumbrera, radioHombro: i.radioHombro }) * 10;
    expect(r.aguas).toBeCloseTo(i.aguas * 10, 6);
    expect(Math.abs(r.hombro - (i.altoDelante - i.aguas) * 10)).toBeLessThan(0.5);
    expect(Math.abs(r.contorno - web)).toBeLessThan(0.5);
  });

  it.each(lonas)('%s: la raya del centro empieza 1 cm por debajo del corte de verdad, en la línea rosa', (_n, el) => {
    const P = piezasLona(el);
    for (const [p, w, h] of [[P.d.p, P.anchoPerfil, el.result.panoDelantero.alto * 10], [P.t.p, P.anchoPerfilTra, el.result.panoTrasero.alto * 10]]) {
      const cima = aguasArquilladas(P.f, w, h).alto(w / 2);
      const raya = p.rot.find(([x1, y1, x2, y2]) => Math.abs(x1 - p.w / 2) < 0.01 && Math.abs(x2 - x1) < 0.01 && Math.abs(Math.abs(y1 - y2) - 15) < 0.01 && Math.max(y1, y2) > h / 2);
      expect(Math.max(raya[1], raya[3])).toBeCloseTo(cima - 10, 2);
    }
  });

  // La doble (AR2606053) deja el terminado a 9 cm del corte en vez de 3,5: solo baja el bajo, el perfil no cambia.
  it.each(lonas)('%s con bastilla doble: mismas aguas y contorno, 5,5 cm más de alto por lado', (_n, el) => {
    const con = (bastillaAbajo) => {
      const input = { ...el.input, contorno: undefined, contornoAtras: undefined, bastillaAbajo };
      return { ...el, input, result: calcLona(input, DEFAULT_PARAMS) };
    };
    const normal = con('normal'), doble = con('doble'), i = doble.input;
    const N = piezasLona(normal), D = piezasLona(doble), alto = (e) => e.result.panoDelantero.alto * 10;
    expect(alto(doble) - alto(normal)).toBeCloseTo(55, 6);
    expect((doble.result.panoContorno.alto - normal.result.panoContorno.alto) * 10).toBeCloseTo(110, 6);
    const r = terminado(D.f, D.anchoPerfil, alto(doble), 90);
    expect(r).toEqual(Object.fromEntries(Object.entries(terminado(N.f, N.anchoPerfil, alto(normal))).map(([k, v]) => [k, expect.closeTo(v, 6)])));
    expect(r.aguas).toBeCloseTo(i.aguas * 10, 6);
    expect(Math.abs(r.contorno - doble.result.contornoIntroducido * 10)).toBeLessThan(1);
    const centro = ({ d }) => Math.max(...d.p.rot.filter(([x1, y1, x2, y2]) => Math.abs(x1 - d.p.w / 2) < 0.01 && Math.abs(x2 - x1) < 0.01
      && Math.abs(Math.abs(y1 - y2) - 15) < 0.01).flatMap(([, a, , b]) => [a, b]));
    expect(centro(D) - centro(N)).toBeCloseTo(55, 6);
  });

  it('con la cumbrera muy redonda la raya no se sale de la pieza', () => {
    const el = structuredClone(lonas.find(([n]) => n === 'AR2605192')[1]);
    Object.assign(el.input, { radioCumbrera: 60, aguas: 20 });
    const P = piezasLona(el), h = el.result.panoDelantero.alto * 10, cima = aguasArquilladas(P.f, P.anchoPerfil, h).alto(P.anchoPerfil / 2);
    expect(h - cima).toBeGreaterThan(10);
    const alta = Math.max(...P.d.p.rot.flatMap(([, a, , b]) => [a, b]));
    expect(alta).toBeLessThanOrEqual(cima - 9.99);
  });

  // Iván, 29/12/2026, en ZWCAD: «no quedan las rayas de corte pegadas». Se colocaban por el pico teórico, 2,4 mm más alto.
  it.each(lonas)('%s: cada cabeza ocupa en el rollo hasta su pico de verdad, no hasta el teórico', (_n, el) => {
    const P = piezasLona(el);
    for (const [p, w, alto] of [[P.d.p, P.anchoPerfil, el.result.panoDelantero.alto], [P.t.p, P.anchoPerfilTra, el.result.panoTrasero.alto]]) {
      expect(Math.abs(p.h - aguasArquilladas(P.f, w, alto * 10).alto(w / 2))).toBeLessThanOrEqual(0.0501);
    }
  });

  it('AR2605192: el pico de cada cabeza toca la raya de corte de la pieza de al lado', () => {
    const { arcos, lineas } = generarCorteRemolques(leer('AR2605192')).cortes[0].entidades;
    const cumbreras = arcos.filter((a) => a.capa === 'DISCO1' && Math.abs(a.r - 110) < 0.01);
    expect(cumbreras).toHaveLength(2);
    for (const { x, y, r, desde, hasta } of cumbreras) {
      const medio = (desde + (((hasta - desde) % 360) + 360) % 360 / 2) * Math.PI / 180, px = x + r * Math.cos(medio), py = y + r * Math.sin(medio);
      const huecos = lineas.filter((l) => l.capa === 'DISCO1').flatMap((l) => {
        if (Math.abs(l.x1 - l.x2) < 0.01 && Math.min(l.y1, l.y2) < py - 1 && Math.max(l.y1, l.y2) > py + 1) return [Math.abs(l.x1 - px)];
        if (Math.abs(l.y1 - l.y2) < 0.01 && Math.min(l.x1, l.x2) < px - 1 && Math.max(l.x1, l.x2) > px + 1) return [Math.abs(l.y1 - py)];
        return [];
      });
      expect(Math.min(...huecos)).toBeLessThan(0.06);
    }
  });

  it('AR2605192: en el DXF de corte, la raya está a 10 mm del arco de la cumbrera', () => {
    const rs = registrosDxf(generarCorteRemolques(leer('AR2605192')).archivo.dxf);
    const arcos = rs.filter((r) => r.tipo === 'ARC' && valor(r, 8) === 'DISCO1' && Math.abs(numero(r, 40) - 110) < 0.01);
    expect(arcos.length).toBeGreaterThan(0);
    for (const a of arcos) {
      const medio = (numero(a, 50) + (((numero(a, 51) - numero(a, 50)) % 360) + 360) % 360 / 2) * Math.PI / 180;
      const cima = [numero(a, 10) + 110 * Math.cos(medio), numero(a, 20) + 110 * Math.sin(medio)];
      const cerca = Math.min(...rs.filter((r) => r.tipo === 'LINE' && valor(r, 8) === 'ROTULADOR')
        .flatMap((r) => [[numero(r, 10), numero(r, 20)], [numero(r, 11), numero(r, 21)]].map(([x, y]) => Math.hypot(x - cima[0], y - cima[1]))));
      expect(cerca).toBeCloseTo(10, 1);
    }
  });
});
