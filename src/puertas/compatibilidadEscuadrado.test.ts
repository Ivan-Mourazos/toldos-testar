import { sinEstiloImpresion } from '../domain/corteLona/dxfTestHelpers.js';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { calcularPuerta } from './calcular.ts';
import { geometriaAlzado } from './alzado.ts';
import { corteHistorico } from './__fixtures__/corteHistorico.ts';
import { generarCortePuertas } from './corte.ts';
import { escribirPlanoPuertas } from './plano.ts';
import { apilable, autorreparable, pedidoDe, puerta4638 } from './__fixtures__/ejemplos.ts';
import { puertaPlanoReal } from './__fixtures__/planosReales.ts';
import { araujo5365, araujo5733 } from './__fixtures__/araujo.ts';

const hash = (x: unknown) => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex');
// 09/11: solo cambia la huella del plano A4; cálculo, alzado y bot fijados por separado.
// Huellas de main 3f3428e: cálculo, alzado de pantalla, corte completo y DXF del plano.
// 06/11/2026: el corte de las puertas sin «· CORTE» y con «CORTAR POR EL REVÉS» (Iván, AR2605429).
// ARAUJO: actualizadas con la colocación legible del 04/11; el cálculo y las rayas del DXF de corte se conservan.
const casos = [
  ['5036', () => puertaPlanoReal('AR2605036'), 'c2920f538cd1a78e62e1dbacc1452bd982211b92ee2050bfb2ae76af13e03413', '0ce8076de75c7497c6e024c0d761ccf82145b87ca3a5ac6080a7c38ee7cb1bd4'],
  ['apilable300', apilable, 'fbc23ba7f668199e64e14ce283b39bd5deea8a5e76474acda90520d275db414f', '36327f014587ec80380db4cdb66f73dded9b0e3f967b4ad4c54bdda00d5ae6f6'],
  ['apilable600', () => ({ ...apilable(), frente: 600 }), 'ee4a01fa53736269e1c90e59df60c7ed77d4dfe26631513e4c0e1e7c7f176de6', 'ef04ebedb57e6f9808f23499aec88bb58bad373a4cc9bc7927f7a89ba0414b4d'],
  // 19/11/2026: el cálculo de la enrollable de ejemplo lleva el aviso ET_FALTA (una sola E.T.); DXF de corte y plano, iguales.
  ['enrollable', puerta4638, 'c058fc41cce808957b9fbfb87660a14948ef8d4ce4272984ff35b3bb04c676e1', '223b4e276fadc00c8f63ed9e8fd9685aaf4d9a1173d0efccfc50ece0ba9977fd'],
  ['autorreparable', autorreparable, '36778eb79198b77b377ff468d1dc3ed8399332f2942c36f3151b15fce76b9f64', '06f1596d339d1bef750991712d4cd451cc4fc2b186c1c17a6f67e432014ceef7'],
  ['araujo5365', araujo5365, 'd9deec0bd1939097c87163c09aa1e033dd83f3520fcfdb37b5c4d0d69ad9f223', 'a02df121ae0158324e0286928e504b78690e655bc6b5e2d843204c1007f9f702'],
  ['araujo5733', araujo5733, 'ac0df5d734e0055d8c2157ef504ff41590b2faff32bd0113bd087c973b48bb8d', '37317a5f38aba560097c6507ec2b4f05e9959a18bc926785893a274f5793811b'],
] as const;

describe('el escuadrado del 5391 conserva las demás confecciones', () => {
  it.each(casos)('%s: mismas piezas, posiciones, rótulos y archivos', (id, crear, huella, core) => {
    const p = crear(), pedido = pedidoDe(id, p), r = calcularPuerta(p);
    const calculado = corteHistorico(generarCortePuertas(pedido));
    const huellas = [hash(r), hash(geometriaAlzado(p, r)), hash(calculado),
      hash(sinEstiloImpresion(escribirPlanoPuertas({ pedido, calculado, cabecera: { cliente: 'PRUEBA', tecnico: 'IVÁN', revisor: '', fecha: '04/11/2026' } })))];
    expect(hash(huellas.slice(0, 3).join(':'))).toBe(core);
    expect(hash(huellas.join(':'))).toBe(huella);
  });
});
