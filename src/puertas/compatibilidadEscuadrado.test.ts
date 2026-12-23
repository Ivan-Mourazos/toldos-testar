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
  ['5036', () => puertaPlanoReal('AR2605036'), '480cdba6b6070d461a11fed8d048d6ee4d96fb63c5caa2f02a535030ac994e1a', 'be06e2593165a2f0def142f895230951f9befa56466fc643ad6a31ce9019ab2f'],
  ['apilable300', apilable, '3efa8063aba79ff3321562997836f87ab2829e03ba89e300f39043f612973586', '06625ca48a4a230d6ca19db20988498abbdcc9590a70f1cc3b53ae25d2216146'],
  ['apilable600', () => ({ ...apilable(), frente: 600 }), '5c8ce6aad2242eebe43f4db5317851f29bcf4073c67c581fa505221d39ce6545', 'aa2b6ac6ae29dd53c65714ce61060f844309628733e225bd59bc7dc88f45d05c'],
  // 19/11/2026: el cálculo de la enrollable de ejemplo lleva el aviso ET_FALTA (una sola E.T.); bot y plano, iguales.
  ['enrollable', puerta4638, '759c7e24d1099a323a3c70e356e8787c01859aca3452ec3cafd77e3e5bd7dc47', 'f635c7acf8614bb8cce4860554e1e85581a33ab37eb9ded5d2d3cc06517bb98b'],
  ['autorreparable', autorreparable, '557069172f316a59c1f5d3bb118be78cb58859fb132456ac1e0785078f956cce', '588d6a299c65aaf6894fc78fcab19e8e1ec7c0dde0a68e35a2f7dc058508d843'],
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
