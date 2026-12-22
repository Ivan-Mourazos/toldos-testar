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
// ARAUJO: actualizadas con la colocación legible del 04/11; el cálculo y las rayas del bot se conservan.
const casos = [
  ['5036', () => puertaPlanoReal('AR2605036'), '895a4a2be8ccd58176d342350a55aa24ab41a2b216a7dd4bf9da4db875489286', '56e5b6013ad8b6e1809479a7d38117d2bb8d91eea74a0d498df83a4c3a5a9e30'],
  ['apilable300', apilable, 'dee39a2c3e1ca430c4f70b2a7e455dfe58f306437303707454bedd01dba9b00f', '8daa3add249116408f51ce96f11837883f1f4849652a651c74e1352deda59a38'],
  ['apilable600', () => ({ ...apilable(), frente: 600 }), 'b2b09a7a7e76d54192422ec95ebba372d57859889e73a4a448711128667294ab', '6db721bcce4995501e3ae0d613903f33c4620242cbd5c27f127188582f35e4aa'],
  // 19/11/2026: el cálculo de la enrollable de ejemplo lleva el aviso ET_FALTA (una sola E.T.); bot y plano, iguales.
  ['enrollable', puerta4638, 'a399a03661571f857439c2e7d748c6211375af5a309a3d22c1aa7cecede6cce6', 'e15e5d5d89f142f35e44998c5fae8b28ffadd2e5308c768227b8a9ccbfabe15f'],
  ['autorreparable', autorreparable, 'e5b8c8be33933ca02e6c60433fa852e675484755da0910e50a6901fa7fd7b1f2', '1580fa828c2feddb45d4d64b307acc15b3a16b9148bc670c44ff27eae242a40f'],
  ['araujo5365', araujo5365, '72e6bdc92868d2f53fd79d8988da9ed4db1ed46c65a0cdf4cb68b38ca4bea726', '4a4a5ee5b2dad512107f4893e92248802ec8fbf7ec858e9fd424bed898f8d77f'],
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
