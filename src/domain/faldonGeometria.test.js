import { describe, expect, it } from 'vitest';
import { faldonIssues, normalizeFaldon } from './faldonConfiguration.js';
import { pedido5652 } from './corteLona/fixtures/pedido5652.js';
import { geometriaFaldon } from './faldonGeometria.js';

const r = (v) => Math.round(v * 10) / 10;
const caja = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))].map(r);

const AR2602384B = { tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 },
  remates: { izquierda: { tipo: 'BN_VELCRO', bastilla: 1 }, derecha: { tipo: 'BN', bastilla: 4 } } };

describe('geometriaFaldon', () => {
  it.each(['MFI', 'MFD'])('AR2605652 A con los dos recortes, mano %s', (mano) => {
    const { faldon } = pedido5652().awnings[0];
    const g = geometriaFaldon({ ...faldon, mano }, { esPvc: false });
    const reflejar = ([x, y]) => [mano === 'MFI' ? x : g.caja.ancho - x, y].map(r);
    expect(g.recorteAbajo.map(reflejar)).toEqual([[4, 14], [32, 14], [32, 4]]);
    expect(g.corte.map(reflejar)).toEqual(expect.arrayContaining([[0, 10], [28, 10], [28, 0]]));
    const doblez = g.rayas.filter(l => l.borde === 'abajo');
    const rayas = doblez.flatMap(l => [[l.x1, l.y1], [l.x2, l.y2]]).map(reflejar);
    expect(rayas).toEqual(expect.arrayContaining([[36, 18], [36, 8]]));
    expect(doblez).toHaveLength(3);
    expect(g.recorte.y - g.recorteAbajo[0][1]).toBeCloseTo(221);
    expect(g.corte[g.saltoArco]).toEqual(expect.arrayContaining([expect.any(Number), expect.any(Number)]));
    expect(g.tubo.r).toBe(4);
  });

  it.each(['MFI', 'MFD'])('encuentro medido %s: 28 desde pared, 18 bajo el eje y 221 de pared útil', (mano) => {
    const f = { mano, medidaDesdePared: 209, anchoFaldon: 128, alturaAtras: 249, alturaDelante: 208,
      alturaDesdeSueloAtras: 249, alturaDesdeSueloDelante: 208, bajoDesdeSuelo: 10, separacion: 10,
      encuentroTubo: 'PEDIDO', anchoEncuentro: 28, bajadaEncuentro: 18 };
    const g = geometriaFaldon(f, { esPvc: false });
    expect(g.arco.r).toBe(10);
    expect(g.tubo.r).toBe(4);
    expect(g.recorte.y).toBeCloseTo(g.tubo.y - 18);
    const pared = mano === 'MFI' ? g.referenciaIzq : g.referenciaDer;
    expect(Math.abs(g.recorte.x - pared)).toBeCloseTo(28);
    expect(g.recorte.y - g.terminado[0][1]).toBeCloseTo(221);
    expect(faldonIssues({ ...f, ventana: { alto: 152 } })).toContainEqual(expect.objectContaining({ field: 'faldon_ventana' }));
    expect(faldonIssues({ ...f, ventana: { alto: 126 } })).toEqual([]);
  });

  it.each(['MFI', 'MFD'])('mide el margen de la ventana en el extremo más estrecho del frente %s', mano => {
    const f = { ...pedido5652().awnings[0].faldon, mano, ventana: { izquierda: 15, derecha: 20, abajo: 70, alto: 126 } };
    expect(f.medidaDesdePared).toBe(209);
    const g = geometriaFaldon(f, { esPvc: false });
    const paso = 81 * 70 / 208;
    expect(g.ventana[0][0] - g.referenciaIzq).toBeCloseTo(15 - (mano === 'MFD' ? paso : 0));
    expect(g.referenciaDer - g.ventana[1][0]).toBeCloseTo(20 - (mano === 'MFI' ? paso : 0));
    expect(g.cristal.ancho).toBeCloseTo(128 + paso - 35 + 4);
    expect(faldonIssues({ ...f, ventana: { ...f.ventana, izquierda: 115 } })).toEqual([]);
  });

  it('un encuentro medido estrecho conserva la escuadra y avisa si faltan el radio y el tubo', () => {
    const f = { mano: 'MFI', medidaDesdePared: 100, anchoFaldon: 50, alturaAtras: 220, alturaDelante: 190,
      separacion: 10, encuentroTubo: 'PEDIDO', anchoEncuentro: 8, bajadaEncuentro: 18 };
    const g = geometriaFaldon(f, { esPvc: false });
    expect(g.arco).toBeUndefined();
    expect(g.tubo).toBeNull();
    expect(g.corte).toContainEqual([g.recorte.x, g.recorte.y]);
    expect(g.avisosEncuentro).toHaveLength(2);
  });

  it.each(['MFI', 'MFD'])('inclina el frente %s hasta la carga y conserva el aumento perpendicular', (mano) => {
    const f = { mano, medidaDesdePared: 209, alturaAtras: 249, alturaDelante: 208, separacion: 10 };
    const entero = geometriaFaldon(f, { esPvc: false });
    const parcial = geometriaFaldon({ ...f, anchoFaldon: 128 }, { esPvc: false });
    const [altoFrente, altoPared] = mano === 'MFI' ? [2, 3] : [3, 2];
    const [xa, ya] = parcial.tornillo, [xb, yb] = parcial.terminado[3 - altoFrente];
    expect(parcial.terminado[altoFrente]).toEqual([xa, ya + 3]);
    expect(Math.abs(xa - parcial.terminado[altoPared][0])).toBeCloseTo(209);
    expect(Math.abs(xa - xb)).toBeCloseTo(81);
    expect(ya - yb).toBeCloseTo(208);
    expect(entero.terminado[altoFrente][0]).toBeCloseTo(entero.terminado[3 - altoFrente][0]);
    const distancia = (x, y) => ((x - xb) * (ya - yb) - (y - yb) * (xa - xb)) / Math.hypot(xa - xb, ya - yb);
    const signo = mano === 'MFI' ? 1 : -1;
    const marca = parcial.rayas.find(l => l.borde === (signo === 1 ? 'derecha' : 'izquierda'));
    expect(parcial.corte.filter(([x]) => Math.abs(x - xa - 4 * signo) < 1e-6)).toHaveLength(2);
    expect(distancia(marca.x1, marca.y1)).toBeCloseTo(-4 * signo);
    expect(distancia(marca.x2, marca.y2)).toBeCloseTo(-4 * signo);
    expect(parcial.corte.filter(p => Math.abs(distancia(...p) - 4 * signo) < 1e-6)).toHaveLength(2);
    expect(faldonIssues({ ...f, anchoFaldon: 210 })).toContainEqual(expect.objectContaining({ field: 'faldon_anchoFaldon' }));
    expect(faldonIssues({ ...f, anchoFaldon: 16 })).toEqual([]);
  });

  it.each([
    ['A', 'MFI', 'derecha', 231, 269, 233, 25, 244.5],
    ['B', 'MFD', 'izquierda', 225, 272, 234, 31, 238.5]
  ])('AR2502825 %s añade 8 + BN1 al borde delantero con velcro suave revés',
    (_, mano, lado, medidaDesdePared, alturaAtras, alturaDelante, separacion, ancho) => {
      const delante = { tipo: 'UNION_FRONTAL' };
      const f = { tipo: 'LATERAL', mano, medidaDesdePared, alturaAtras, alturaDelante, separacion,
        remates: { pared: { tipo: 'BN_OLLAOS', bastilla: 4.5 }, delante } };
      expect(normalizeFaldon(f).remates.delante).toMatchObject({ prolongacion: 8, bastilla: 1, velcro: 'SUAVE', velcroCara: 'REVÉS' });
      expect(faldonIssues(f)).toEqual([]);
      expect(geometriaFaldon(f, { esPvc: false }).caja.ancho).toBeCloseTo(ancho);

      const editada = geometriaFaldon({ ...f, remates: { ...f.remates, delante: { ...delante, prolongacion: 10, bastilla: 2 } } }, { esPvc: false });
      expect(editada.caja.ancho).toBeCloseTo(ancho + 3);
      expect(editada.rayas.some(raya => raya.borde === lado)).toBe(false);
    });

  it('un tramo de fleje conserva la bastilla inferior y su raya en ambas manos', () => {
    const f = { tipo: 'LATERAL', medidaDesdePared: 377, saliente: 4, separacion: 8, alturaAtras: 373,
      alturaDelante: 214, remates: { pared: { tipo: 'ET_FLEJE', flejeDesde: 65, desplazamientoFleje: 4 },
        delante: { tipo: 'BN', bastilla: 1 } } };
    for (const [mano, lado] of [['MFI', 'izquierda'], ['MFD', 'derecha']]) {
      const g = geometriaFaldon({ ...f, mano }, { esPvc: false });
      expect(g.caja.ancho).toBeCloseTo(384);
      const rayasPared = g.rayas.filter(r => r.borde === lado);
      expect(rayasPared.map(r => [r.distancia, Math.round(Math.max(r.y1, r.y2))])).toEqual([[8, 69], [12, 360]]);
    }
  });
  it.each([
    ['B1', 420, 211, 208, 'derecha', 427.5, 'BRAVO', 'DERECHO'],
    ['B2', 282, 208, 212, 'izquierda', 289.5, 'SUAVE', 'REVÉS']
  ])('AR2603365 %s prolonga la junta y mantiene la ventana desde las cotas del pedido', (_, frente, alturaIzq, alturaDer, borde, ancho, velcro, velcroCara) => {
    const remates = { [borde]: { tipo: 'UNION_FRONTAL', velcro, velcroCara }, abajo: { tipo: 'ET_BN', bastilla: 4.5 } };
    const g = geometriaFaldon({ tipo: 'FRONTAL', frente, alturaIzq, alturaDer, remates, ventana: { alto: 129, abajo: 69 } }, { esPvc: false });
    expect(g.caja.ancho).toBeCloseTo(ancho);
    expect(g.rayas.some(raya => raya.borde === borde)).toBe(false);
    expect(g.cristal.ancho).toBeCloseTo(frente - 36);
  });

  it('permite editar el BN y la prolongación de la unión sin añadir raya', () => {
    const g = geometriaFaldon({ ...AR2602384B,
      remates: { izquierda: { tipo: 'UNION_FRONTAL', bastilla: 2, prolongacion: 6 } } }, { esPvc: false });
    expect(g.caja.ancho).toBeCloseTo(349);
    expect(g.rayas.some(raya => raya.borde === 'izquierda')).toBe(false);
  });
  it.each([
    ['AR2602384 A', 245.6, 12, 309, 207.5, 6.29, 4, 'BN', 4, 1, false, 250.6, 327.1, 7.77],
    // El plano desplaza el bajo 4 cm respecto a la cota tomada a la mampara.
    ['AR2601308 A', 127, 12, 149, 108.85, 0, 4, 'ET', 6, 4, false, 135, 163.1, 8.11],
    ['AR2601308 B', 126, 12, 156, 112.69, 0, 4, 'ET', 6, 4, false, 134, 170, 8],
    ['AR2603868', 240, 9, 300, 200, 12.64, 4.5, 'BN', 4.5, 4.5, true, 249, 325.6, 8.25],
    ['AR2603365 A', 373, 8, 373, 214, 0, 6, 'BN', 4, 1, false, 380, 384.9, 7.86]
  ])('%s conserva la altura de corte y la posición de la punta', (_, ancho, separacion, alturaAtras, alturaDelante,
    desnivelBajo, pared, tipoBajo, bajo, frente, esPvc, anchoCorte, altoCorte, subida) => {
    const remates = { pared: { tipo: pared === 6 ? 'ET' : 'BN', bastilla: pared },
      abajo: { tipo: tipoBajo, bastilla: bajo }, delante: { tipo: 'BN', bastilla: frente } };
    const g = geometriaFaldon({ tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: ancho, separacion,
      alturaAtras, alturaDelante, desnivelBajo, remates }, { esPvc });
    expect(Math.abs(g.caja.alto - altoCorte)).toBeLessThan(0.1);
    expect(g.caja.ancho).toBeCloseTo(anchoCorte, 1);
    expect(Math.abs(g.caja.alto - g.tubo.y - subida)).toBeLessThan(0.1);
    expect(g.arco.r).toBe(10);
    expect(g.tubo.r).toBe(4);
  });

  it('traslada los bajos según las alturas de suelo y refleja el encuentro sin cambiar la caja', () => {
    const f = { tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 240, separacion: 0,
      alturaAtras: 300, alturaDelante: 212, alturaDesdeSueloAtras: 312, alturaDesdeSueloDelante: 212 };
    const izquierda = geometriaFaldon(f, { esPvc: true });
    const derecha = geometriaFaldon({ ...f, mano: 'MFD' }, { esPvc: true });
    expect(izquierda.terminado[0][1] - izquierda.terminado[1][1]).toBeCloseTo(12);
    expect(derecha.caja).toEqual(izquierda.caja);
    expect(derecha.tubo.x + izquierda.tubo.x).toBeCloseTo(izquierda.caja.ancho);
    expect([derecha.arco.desde, derecha.arco.hasta]).toEqual([180, 270]);
  });
  it('frontal AR2602384 B: corte 342 × 214', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    expect(r(g.caja.ancho)).toBe(342);
    expect(r(g.caja.alto)).toBe(214);
    expect(caja(g.terminado)).toEqual([1, 4, 338, 208]);
  });

  it('rayas como el DXF real: arriba a 12, abajo a 8 y 20, derecha a 8, izquierda (BN1) sin raya', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    const por = (b) => g.rayas.filter((x) => x.borde === b).map((x) => x.distancia).sort((a, b) => a - b);
    expect(por('arriba')).toEqual([12]);
    expect(por('abajo')).toEqual([8, 20]);
    expect(por('derecha')).toEqual([8]);
    expect(por('izquierda')).toEqual([]);
    const arriba = g.rayas.find((x) => x.borde === 'arriba');
    expect([r(arriba.y1), r(Math.min(arriba.x1, arriba.x2)), r(Math.max(arriba.x1, arriba.x2))]).toEqual([202, 1, 338]); // a lo largo del terminado
    const derecha = g.rayas.find((x) => x.borde === 'derecha');
    expect([r(derecha.x1), r(Math.min(derecha.y1, derecha.y2)), r(Math.max(derecha.y1, derecha.y2))]).toEqual([334, 4, 208]);
  });

  it('ventana 297 × 109 a 20 de los lados y 70 del bajo; cristal 301 × 113', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    expect(caja(g.ventana)).toEqual([21, 74, 318, 183]);
    expect(g.cristal).toEqual({ ancho: 301, alto: 113 });
  });

  it('E.T. en PVC suma 6,5', () => {
    const g = geometriaFaldon({ ...AR2602384B, ventana: null }, { esPvc: true });
    expect(r(g.caja.alto)).toBe(214.5);
  });

  it('lateral MFI: pared a la izquierda, arriba inclinado y aumento perpendicular', () => {
    const g = geometriaFaldon({ tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 260, alturaAtras: 385, alturaDelante: 257 }, { esPvc: false });
    expect(caja(g.terminado)).toEqual([4, 4, 264, 389]);
    expect(r(g.caja.ancho)).toBe(268);
    // borde de arriba inclinado: la esquina de arriba-izquierda sube 6 / cos(θ), θ = atan(128 / 260)
    const theta = Math.atan2(385 - 257, 260);
    expect(r(g.caja.alto)).toBe(r(4 + 385 + 6 / Math.cos(theta) + 4 * Math.tan(theta)));
  });

  it('lateral MFD: la pared queda a la derecha', () => {
    const g = geometriaFaldon({ tipo: 'LATERAL', mano: 'MFD', medidaDesdePared: 260, alturaAtras: 385, alturaDelante: 257 }, { esPvc: false });
    const t = g.terminado;
    expect(r(Math.max(...t.filter((p) => p[0] > 200).map((p) => p[1])))).toBe(389);
  });

  it('frontal con alturas distintas: arriba horizontal, bajo inclinado', () => {
    const g = geometriaFaldon({ tipo: 'FRONTAL', frente: 282, alturaIzq: 208, alturaDer: 212 }, { esPvc: false });
    const ys = g.terminado.map((p) => r(p[1]));
    expect(new Set(ys.filter((y) => y > 100)).size).toBe(1);
  });
});
