import { abrirEntrega, entregasPedido, ofsEntrega } from '../entregas.js';
import { awningLetter } from "../domain/awningCompleteness.js";
import { normalizeOf } from "../reviewRules.js";
import { codigoPedido, ErrorPedidoRemolques, validarClienteRps } from "../remolques/flujo/pedido.ts";
import type { ResumenPedido } from "../remolques/flujo/tipos.ts";
import { anioDelPlanteamiento } from "../remolques/salida/nombre-pdf.ts";
import type { Cabecera, Elementos, FicheroPlano, Formulario, PedidoFlujo, ReglasProducto } from './producto.ts';

const OF_PROVISIONAL = "SIN OF";
const ofDe = (input: { of: string }) => normalizeOf(input.of ?? "");
const unicos = (valores: string[]) => [...new Set(valores.filter(Boolean))];
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Las letras y OF que se preguntan a CoordinaOT, en el orden del pedido (A, B…). */
export function elementosAprobacion(pedido: Elementos<PedidoFlujo>): { letter: string; of: string }[] {
  return pedido.elementos.map((elemento, indice) => ({ letter: awningLetter(indice), of: ofDe(elemento.input) }));
}

/** Los elementos sin OF (o con la provisional): solo sirven para la vista previa. */
export function elementosSinOf(pedido: Elementos<PedidoFlujo>): string[] {
  return elementosAprobacion(pedido).filter(({ of }) => !of || of.toUpperCase() === OF_PROVISIONAL).map(({ letter }) => letter);
}

/** Los datos de los que sale el corte. Sin límites de rollo se mantiene la lista original para que sigan valiendo las huellas guardadas. */
export function datosParaHuellaCorte<I>({ elementos, largosRollo }: { elementos: { input: I }[]; largosRollo?: Record<string, number> }) {
  const puertas = elementos.map(e => e.input);
  return largosRollo && Object.keys(largosRollo).length ? { puertas, largosRollo } : puertas;
}

/** El año del pedido para Pedidos: las dos cifras tras «AR» o, si no, el de su fecha. */
export function anioPedido(pedido: Pick<PedidoFlujo, "numeroPedido" | "summary" | "createdAt">): number {
  return anioDelPlanteamiento(pedido.numeroPedido, pedido.summary.orderDate || pedido.createdAt.slice(0, 10));
}

export function reglasPedido<P extends PedidoFlujo>(producto: ReglasProducto<P>) {
  function exigirOfs(pedido: Elementos<P>) {
    const sinOf = elementosSinOf(pedido);
    if (sinOf.length) {
      const nombres = producto.nombres(pedido);
      throw new ErrorPedidoRemolques(`Falta la OF de ${sinOf.length === 1 ? `${nombres.femenino?'la':'el'} ${nombres.one}` : `${nombres.femenino?'las':'los'} ${nombres.many}`} ${sinOf.join(", ")}: escríbela antes de guardar, descargar o enviar el corte.`, 409);
    }
  }

  /** La cabecera que manda la pantalla, comprobada. Sin fecha vale la de hoy. */
  function validarCabecera(bruto: unknown, hoy: string): Cabecera {
    const c = (bruto ?? {}) as { cliente?: unknown; fecha?: unknown; clienteRps?: unknown };
    if (typeof bruto !== "object" || Array.isArray(bruto) || (c.cliente !== undefined && typeof c.cliente !== "string")
      || (c.fecha !== undefined && c.fecha !== "" && (typeof c.fecha !== "string" || !FECHA.test(c.fecha)))) {
      throw new ErrorPedidoRemolques(`Revisa el cliente y la fecha del pedido ${producto.textos.deProducto}.`);
    }
    const clienteRps = validarClienteRps(c.clienteRps);
    return {
      cliente: (c.cliente ?? "").trim().slice(0, 200),
      fecha: typeof c.fecha === "string" && c.fecha ? c.fecha : hoy,
      ...(clienteRps ? { clienteRps } : {}),
    };
  }

  function resumenPedido(pedido: Elementos<P>, cabecera: Cabecera,
    autoria: { technician: string; reviewer: string }): ResumenPedido {
    return {
      customer: cabecera.cliente || cabecera.clienteRps?.nombre || "",
      orderDate: cabecera.fecha,
      technician: autoria.technician,
      reviewer: autoria.reviewer,
      awnings: pedido.elementos.length,
      ofs: unicos(pedido.elementos.map((e) => ofDe(e.input))),
      models: unicos(pedido.elementos.map((e) => producto.modelo(e.input))),
      diagnostics: 0,
    };
  }

  /** El pedido que se guarda para revisión, a partir del que manda la pantalla (ya validado). */
  function crearPedido({ pedido, cabecera, autoria, existente, ahora }: {
    pedido: Formulario<P>;
    cabecera: Cabecera;
    autoria: { technician: string; reviewer: string };
    existente: P | null;
    ahora: string;
  }): P {
    const numeroPedido = pedido.orderCode.trim();
    // «Corregir» no trae el cliente de RPS: se queda el que tenía.
    const conCliente = cabecera.clienteRps || !existente?.cabecera.clienteRps ? cabecera : { ...cabecera, clienteRps: existente.cabecera.clienteRps };
    return abrirEntrega({
      schemaVersion: 1 as const,
      kind: producto.tipo,
      orderCode: codigoPedido(numeroPedido),
      numeroPedido,
      cabecera: conCliente,
      status: "PENDING_REVIEW" as const,
      createdAt: existente?.createdAt ?? ahora,
      updatedAt: ahora,
      createdBy: existente?.createdBy || autoria.technician,
      reviewedAt: null,
      reviewedBy: "",
      reviewNote: "",
      production: null,
      ...(existente?.ediciones ? { ediciones: structuredClone(existente.ediciones) } : {}),
      enviosCorte: structuredClone(existente?.enviosCorte ?? []),
      summary: resumenPedido(pedido, conCliente, autoria),
      ...(pedido.largosRollo && { largosRollo: pedido.largosRollo }),
      elementos: pedido.elementos.map(({ id, input }) => ({ id, input })),
    }, existente) as P;
  }

  /** Apunta una edición del registro sin cambiar el autor original ni el estado. */
  function apuntarEdicion(pedido: P, usuario: string, fecha: string): P {
    return {
      ...pedido,
      updatedAt: fecha,
      updatedBy: usuario,
      ediciones: [...(pedido.ediciones ?? []), { usuario, fecha, nota: "Editado sin revisar" }],
    };
  }

  /** OF nuevas del formulario que todavía no están en ninguna entrega generada del pedido. */
  function ofsSinGenerar(existente: P, enviado: Elementos<P>): string[] {
    const hechas = new Set((entregasPedido(existente) as Array<{ ofs: string[] }>).flatMap((e) => e.ofs));
    return unicos(enviado.elementos.map((e) => ofDe(e.input)).filter((of) => of && of.toUpperCase() !== OF_PROVISIONAL && !hechas.has(of)));
  }

  /** Generado: PRODUCED, con su plano y el revisor de CoordinaOT (si no da ninguno, no se nombra a nadie). */
  function marcarPedidoGenerado(pedido: P, { revisor, ficheros, ahora }: {
    revisor: string;
    ficheros: FicheroPlano<P['kind']>[];
    ahora: string;
  }): P {
    return {
      ...pedido,
      status: "PRODUCED",
      updatedAt: ahora,
      reviewedAt: revisor ? ahora : null,
      reviewedBy: revisor,
      summary: { ...pedido.summary, reviewer: revisor },
      production: { createdAt: ahora, createdBy: pedido.summary.technician || pedido.createdBy, files: ficheros },
    };
  }

  /** Lo que lista Pedidos: sin los elementos y con el estado de cada uno. */
  function resumenBandeja(pedido: P): Omit<P, "elementos"> {
    const copia: Partial<P> = { ...pedido };
    delete copia.elementos;
    return { ...(copia as Omit<P, "elementos">), ofsEntregaActual: ofsEntrega(pedido), summary: { ...pedido.summary, awningList: producto.resumenElementos(pedido) } };
  }

  return { exigirOfs, validarCabecera, resumenPedido, crearPedido, apuntarEdicion, ofsSinGenerar, marcarPedidoGenerado, resumenBandeja };
}
