import { elementosAprobacion, elementosSinOf, reglasPedido } from '../../flujoPedidos/pedido.ts';
import { normalizeOf } from '../../reviewRules.js';
import { awningLetter } from '../../domain/awningCompleteness.js';
import type { ResumenElemento } from '../../remolques/flujo/tipos.ts';
import { calcularPuerta, MODELOS_PUERTAS } from "../calcular.ts";
import { esCortina } from "../cortina.ts";
import type { PedidoPuertas, Puerta } from "../tipos.ts";
import {
  TIPO_PEDIDO_PUERTAS,
  type CabeceraPuertas, type PedidoPuertasGuardado,
} from "./tipos.ts";

export const PUERTA_NOUNS = { one: "puerta", many: "puertas", none: "El pedido no tiene puertas.", femenino: true };
export function nombresElementosPuertas(pedido: Pick<PedidoPuertas, "elementos">) {
  if(pedido.elementos.length&&pedido.elementos.every(e=>e.input.modelo==='ABRIGO')) return {one:'línea de abrigo',many:'líneas de abrigo',none:'El pedido no tiene líneas de abrigo.',femenino:true};
  if(pedido.elementos.length&&pedido.elementos.every(e=>e.input.modelo==='SACOARENA')) return {one:'saco confeccionado',many:'sacos confeccionados',none:'El pedido no tiene sacos confeccionados.',femenino:false};
  if(pedido.elementos.length&&pedido.elementos.every(e=>esCortina(e.input))) return {one:'lona cortina',many:'lonas cortina',none:'El pedido no tiene lonas cortina.',femenino:true};
  return pedido.elementos.length && pedido.elementos.every(e => e.input.modelo === 'SYSTEMDOCK')
    ? { one: 'lona System Dock', many: 'lonas System Dock', none: 'El pedido no tiene lonas System Dock.', femenino: true }
    : PUERTA_NOUNS;
}
const ofDe = (puerta: Puerta) => normalizeOf(puerta.of ?? "");
export function resumenElementos(pedido: Pick<PedidoPuertas, "elementos">): ResumenElemento[] {
  return pedido.elementos.map(({ input }, indice) => {
    const errores = calcularPuerta(input).avisos.filter((aviso) => aviso.nivel === "error").map((aviso) => aviso.texto);
    return { letter: awningLetter(indice), model: MODELOS_PUERTAS[input.modelo], of: ofDe(input), state: errores.length ? "error" : "ok", notes: errores };
  });
}

export const reglasPuertas = {
  tipo: TIPO_PEDIDO_PUERTAS,
  textos: { deProducto: 'de puertas', revisa: 'las puertas' },
  modelo: (input: Puerta) => MODELOS_PUERTAS[String(input.modelo) as keyof typeof MODELOS_PUERTAS],
  nombres: nombresElementosPuertas,
  resumenElementos,
} as const;

export { anioPedido, datosParaHuellaCorte } from '../../flujoPedidos/pedido.ts';
export { elementosAprobacion, elementosSinOf as puertasSinOf };
export const {
  exigirOfs: exigirOfsPuertas, validarCabecera: validarCabeceraPuertas, resumenPedido,
  crearPedido: crearPedidoPuertas, apuntarEdicion: apuntarEdicionPuertas,
  ofsSinGenerar: ofsSinGenerarPuertas, marcarPedidoGenerado, resumenBandeja,
} = reglasPedido<PedidoPuertasGuardado>(reglasPuertas);

/** Para volver a la pantalla («Corregir» o «Reutilizar datos»): el documento del configurador. */
export function pedidoParaEditar(pedido: PedidoPuertasGuardado): PedidoPuertas & { cabecera: CabeceraPuertas } {
  return { schemaVersion: 1, kind: TIPO_PEDIDO_PUERTAS, orderCode: pedido.numeroPedido, cabecera: pedido.cabecera,
    ...(pedido.largosRollo && { largosRollo: structuredClone(pedido.largosRollo) }),
    elementos: structuredClone(pedido.elementos) };
}
