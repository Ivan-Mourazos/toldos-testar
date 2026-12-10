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
  ['5036', () => puertaPlanoReal('AR2605036'), 'aa04a1e720ff8e1ce2336aa25c50269ef2f36db365b6dca6b39c28a200f6a1ef', 'b0b65c6894a6f0b8f36f82b5db3a556c6087f1661c56f45f4809a37948b2d2a5'],
  ['apilable300', apilable, 'b90c75e5826ea613adda24b36116b1ac81037dd52f80f63cc728fad331011c4c', 'b8e66660a7555938eb7c3096c1b8093bb50ffcf2908ee6017843fd7d046b1f1b'],
  ['apilable600', () => ({ ...apilable(), frente: 600 }), '3bd39d257f47afc17a042c6d6d3d5f1d8a0fc34a068a13e1bc84f26eb23c46cf', '12278e26ff20dd211f37046b0d05b69b0b2dbaf9bc58f55218d8720f0676a030'],
  // 19/11/2026: el cálculo de la enrollable de ejemplo lleva el aviso ET_FALTA (una sola E.T.); bot y plano, iguales.
  ['enrollable', puerta4638, 'a3ff4fc68377b8ede7231847f24ac21ac58a647433ffaa922ceeb5a7c049774d', 'e335b5af072fbbbbaaa03b3f1e316b834a14ecdda13eeb2ca1a53c830273609b'],
  ['autorreparable', autorreparable, '705db0a936fc4b44f0aa55e1ad74ec92b0b117fb5328a7f5dc0f9a0f27b7d60f', '53705d10c9ed29011ec1fdb56f3bc1edcde6d95b4d6b25ad726f744ded79a355'],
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
