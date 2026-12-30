import { DEFAULT_PARAMS } from '../../remolques/calc/params.ts';
import type { BaquetonInput } from '../../remolques/calc/baqueton.ts';
import type { LonaInput } from '../../remolques/calc/lona.ts';
import { construirEscena } from '../../remolques/escena/index.ts';
import type { ElementoEscena } from '../../remolques/escena/tipos.ts';
import { prepararPedidoHoja } from '../../remolques/hoja/pedido.ts';
import type { ElementoPedidoHoja } from '../../remolques/hoja/tipos.ts';
import { VISTAS_HOJA, type Capturador } from '../remolques/render/captura';

// Lo que hace la página de la hoja mientras espera a su pedido (`?espera=1`): dibujar un remolque inventado, que no se
// enseña a nadie. Sin tarjeta gráfica, montar el 3D y sus materiales cuesta en el servidor unos 8 s la primera vez, y
// con esto ya están hechos cuando llega el pedido de verdad. Lleva ventana, cremallera, goma y baquetón: así pasan por
// aquí casi todos los materiales. Va por pasos: en cuanto llega un pedido se deja, para no hacerle esperar.

const cabecera = (version: string) => ({
  numeroPedido: 'AR.26.99986', version, cliente: '', revision: '', realizadoPor: '', ordenFabricacion: '', fecha: '2026-01-01', fechaSalida: '',
});
const MATERIAL = 'LONA ALPHA 1L 580 g/m² :AZUL 5015 :250 AN (580)';
const SIN_OLLAOS_A_MANO = { laterales: [], atras: [], delante: [] };

const LONA: LonaInput = {
  cabecera: cabecera('10'), cantidad: 1, largo: 200, ancho: 121, anchoAtras: 0, altoDelante: 93, altoAtras: 93,
  aguas: 8, radioCumbrera: 0, radioHombro: 10.1, radioEsquina: 0, chaflan: 0, radioChaflanAbajo: 0, radioChaflanArriba: 0,
  contorno: 286.7, tipoPerfil: 'TIPO 03', recogeDelante: 'CREMALLERA', recogeAtras: 'GOMA', bastillaEnfundar: false,
  ventana: true, ventanaAncho: 50, ventanaAlto: 35, rotulacion: true,
  modoOllaos: 'REPARTIDOS', pasoOllaos: 38, primerOllao: 2.5, ollaosManuales: SIN_OLLAOS_A_MANO, material: MATERIAL, observaciones: '',
};
const BAQUETON: BaquetonInput = {
  cabecera: cabecera('11'), cantidad: 1, largo: 260, ancho: 160, baqueton: 12, clienteEspecifico: 'GENERAL',
  modoOllaos: 'REPARTIDOS', pasoOllaos: 32, primerOllao: 2.5, ollaosManuales: SIN_OLLAOS_A_MANO, rotulacion: true, material: MATERIAL, observaciones: '',
};
export const REMOLQUES_DE_CALENTAR: ElementoPedidoHoja[] = [
  { version: '10', tipo: 'lona', input: LONA },
  { version: '11', tipo: 'baqueton', input: BAQUETON },
];

/** Deja que la página atienda lo que haya llegado mientras tanto. */
const respiro = () => new Promise<void>((resolver) => { setTimeout(resolver, 0); });

export async function calentar(capturador: () => Capturador, sigue: () => boolean): Promise<void> {
  await respiro();
  if (!sigue()) return;
  const { elementos, params } = prepararPedidoHoja(REMOLQUES_DE_CALENTAR, DEFAULT_PARAMS);
  const enMarcha = capturador();
  for (const { tipo, input, result } of elementos) {
    const escena = construirEscena({ tipo, input, res: result } as ElementoEscena, params);
    if (!escena) throw new Error(`El remolque inventado (${tipo}) no se puede dibujar.`);
    for (const vista of VISTAS_HOJA) {
      await respiro();
      if (!sigue()) return;
      enMarcha.capturar(escena, vista, 480, 320);
    }
  }
}
