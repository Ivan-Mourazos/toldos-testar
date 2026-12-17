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
  ['5036', () => puertaPlanoReal('AR2605036'), 'f5284e9985e23d1265cdbe4dcd4b6e0faef448109b2b45dac4d0ac8886c2284b', '56e5b6013ad8b6e1809479a7d38117d2bb8d91eea74a0d498df83a4c3a5a9e30'],
  ['apilable300', apilable, '9fd323a53b72232df738349e05039d524926c765053bd7cfcdaf376987f638b2', '8daa3add249116408f51ce96f11837883f1f4849652a651c74e1352deda59a38'],
  ['apilable600', () => ({ ...apilable(), frente: 600 }), '2762b9db3435bdf988d99ca2ec89b20756a1489097334837e5d720eeb25aafce', '6db721bcce4995501e3ae0d613903f33c4620242cbd5c27f127188582f35e4aa'],
  // 19/11/2026: el cálculo de la enrollable de ejemplo lleva el aviso ET_FALTA (una sola E.T.); bot y plano, iguales.
  ['enrollable', puerta4638, 'f09c84a0e14bc5733071929d29b480afe699a178e687d975121f2e897e0e909a', 'e15e5d5d89f142f35e44998c5fae8b28ffadd2e5308c768227b8a9ccbfabe15f'],
  ['autorreparable', autorreparable, 'd6caf2f8261e504df27f2145997b1a2f7fd386bddc81d9a4dc8c84021dbd8d84', '1580fa828c2feddb45d4d64b307acc15b3a16b9148bc670c44ff27eae242a40f'],
  ['araujo5365', araujo5365, '72e6bdc92868d2f53fd79d8988da9ed4db1ed46c65a0cdf4cb68b38ca4bea726', '4a4a5ee5b2dad512107f4893e92248802ec8fbf7ec858e9fd424bed898f8d77f'],
  ['araujo5733', araujo5733, 'ac0df5d734e0055d8c2157ef504ff41590b2faff32bd0113bd087c973b48bb8d', '37317a5f38aba560097c6507ec2b4f05e9959a18bc926785893a274f5793811b'],
] as const;

describe('el escuadrado del 5391 conserva las demás confecciones', () => {
  it.each(casos)('%s: mismas piezas, posiciones, rótulos y archivos', (id, crear, huella, core) => {
    const p = crear(), pedido = pedidoDe(id, p), r = calcularPuerta(p);
    const calculado = corteHistorico(generarCortePuertas(pedido));
    const huellas = [hash(r), hash(geometriaAlzado(p, r)), hash(calculado),
      hash(escribirPlanoPuertas({ pedido, calculado, cabecera: { cliente: 'PRUEBA', tecnico: 'IVÁN', revisor: '', fecha: '04/11/2026' } }))];
    expect(hash(huellas.slice(0, 3).join(':'))).toBe(core);
    expect(hash(huellas.join(':'))).toBe(huella);
  });
});
