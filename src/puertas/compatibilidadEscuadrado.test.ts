import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { calcularPuerta } from './calcular.ts';
import { geometriaAlzado } from './alzado.ts';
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
  ['5036', () => puertaPlanoReal('AR2605036'), 'e0a6c2dfe354225aa32b3478d67cc45ae4f0c16ececa321938756f569bade942', 'a6a23dc5c586eebe2c8d8a924e3f4e30ab75e52e4056e66271634c1631f427b1'],
  ['apilable300', apilable, '347414fad4f0c65a3325a1ab70aa61897fcaf6621e3d8ece2cf51b33c5932172', 'aba390c4b60879d58e7fca98be13125576f44d4bcb622be2468ab1168e1f1ecc'],
  ['apilable600', () => ({ ...apilable(), frente: 600 }), '0561adb7594a5ff26fdbba3201cd09afc1be0ee8f7c2944977ffdbd24abf63b4', '6b8fbc8bfeaed1be94417924c1b6d544d9b29992d48daf6e5b19a21d104a7194'],
  // 19/11/2026: el cálculo de la enrollable de ejemplo lleva el aviso ET_FALTA (una sola E.T.); bot y plano, iguales.
  ['enrollable', puerta4638, '8f214e1aa4c00f15e956d146870504cae5486ec727ec7c2cf253754db3849319', '9ce02b80e3990e29839f58c8b7a38d61f68297a50b7ba2b6f0b68170ee258ed9'],
  ['autorreparable', autorreparable, '41767652fb31c1f4491ff003c43664c9ecfaf7bc41a41df6db5117dd8344e344', '63412d67292406654da9cffd6630e38ebe3dc4f434f184bbe4966f5f72277846'],
  ['araujo5365', araujo5365, 'b8829583cd5c41ed9ba1c134de92c9f5debb7ed401d63088c87285e17493b648', '1c38a9a287a6cbedd1402b02c131aae5adbde61c690c4ae4bd7a23b1135df180'],
  ['araujo5733', araujo5733, 'ac0df5d734e0055d8c2157ef504ff41590b2faff32bd0113bd087c973b48bb8d', '37317a5f38aba560097c6507ec2b4f05e9959a18bc926785893a274f5793811b'],
] as const;

describe('el escuadrado del 5391 conserva las demás confecciones', () => {
  it.each(casos)('%s: mismas piezas, posiciones, rótulos y archivos', (id, crear, huella, core) => {
    const p = crear(), pedido = pedidoDe(id, p), r = calcularPuerta(p);
    const huellas = [hash(r), hash(geometriaAlzado(p, r)), hash(generarCortePuertas(pedido)),
      hash(escribirPlanoPuertas({ pedido, cabecera: { cliente: 'PRUEBA', tecnico: 'IVÁN', revisor: '', fecha: '04/11/2026' } }))];
    expect(hash(huellas.slice(0, 3).join(':'))).toBe(core);
    expect(hash(huellas.join(':'))).toBe(huella);
  });
});
