import type { Material } from "../calc/materiales-seed.ts";
import type { CalcParams } from "../calc/params.ts";
import type { LonaInput } from "../calc/lona.ts";
import type { BaquetonInput } from "../calc/baqueton.ts";
import type { GanadoInput } from "../calc/ganado.ts";
import { emptyBaqueton, emptyGanado, emptyLona } from "../entradas-vacias.ts";
import type { LineaPedidoRps, PedidoRps } from "./types.ts";
import { materialPreferidoRps } from "./material-rps.ts";
import { GOMAS_SEED } from "../calc/goma.ts";
import { gomaPropuestaRps } from "./goma-rps.ts";

const normalizar = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^A-Z0-9]+/gi, " ")
  .trim()
  .toLocaleUpperCase("es-ES");

function cabeceraRps(
  pedido: PedidoRps,
  linea: LineaPedidoRps,
  version: string,
  realizadoPor: string,
) {
  return {
    numeroPedido: pedido.numero.trim(),
    version,
    cliente: (pedido.cliente.alias || pedido.cliente.nombre).trim(),
    revision: "",
    realizadoPor,
    ordenFabricacion: linea.ordenFabricacion ?? "",
    fecha: pedido.fecha ?? new Date().toISOString().slice(0, 10),
    fechaSalida: pedido.fechaSalida ?? "",
  };
}

export function crearInputDesdeRps(
  pedido: PedidoRps,
  linea: LineaPedidoRps,
  indice: number,
  materiales: Material[],
  params: CalcParams,
  realizadoPor = "",
): { tipo: "lona"; input: LonaInput } | { tipo: "baqueton"; input: BaquetonInput } | { tipo: "ganado"; input: GanadoInput } {
  const version = String(10 + indice);
  const material = linea.materialSugerido || materialPreferidoRps(linea, materiales);
  // Goma perimetral: solo qué goma dice el pedido, nunca sus metros (las cantidades de RPS no sirven).
  const goma = { codigo: linea.gomaSugerida ?? gomaPropuestaRps(pedido, linea, GOMAS_SEED) };
  // El de ganado trae sus piezas de la plantilla: de RPS, solo la cabecera, la cantidad y el material.
  if (linea.tipoTrabajo === "ganado") {
    return {
      tipo: "ganado",
      input: { ...emptyGanado(linea.modeloGanado ?? ""), cabecera: cabeceraRps(pedido, linea, version, realizadoPor), cantidad: linea.cantidad, material, goma },
    };
  }
  if (linea.tipoTrabajo === "baqueton") {
    const input = emptyBaqueton();
    const clienteNormalizado = normalizar(pedido.cliente.alias || pedido.cliente.nombre);
    const clienteEspecifico = params.clientesBaqueton.find((cliente) =>
      cliente.nombre !== "GENERAL" && clienteNormalizado.includes(normalizar(cliente.nombre)),
    )?.nombre ?? "GENERAL";
    return {
      tipo: "baqueton",
      input: {
        ...input,
        cabecera: cabeceraRps(pedido, linea, version, realizadoPor),
        cantidad: linea.cantidad,
        largo: linea.largo ?? 0,
        ancho: linea.ancho ?? 0,
        baqueton: linea.baqueton ?? 0,
        clienteEspecifico,
        material,
        goma,
        rotulacion: linea.rotulacion ?? input.rotulacion,
        observaciones: "",
      },
    };
  }

  const input = emptyLona();
  const altoComun = linea.alto ?? 0;
  return {
    tipo: "lona",
    input: {
      ...input,
      cabecera: cabeceraRps(pedido, linea, version, realizadoPor),
      cantidad: linea.cantidad,
      largo: linea.largo ?? 0,
      ancho: linea.ancho ?? 0,
      altoDelante: linea.altoDelante ?? altoComun,
      altoAtras: linea.altoAtras ?? linea.altoDelante ?? altoComun,
      aguas: linea.aguas ?? 0,
      // El perfil no lo aporta RPS: unas aguas no dicen si son rectas o curvas,
      // así que se queda sin elegir y lo decide quien plantea.
      ventana: linea.ventana,
      ...(linea.puertaLateral ? { puertaLateral: linea.puertaLateral } : {}),
      // RPS solo delata que el texto menciona una recogida, no de qué tipo es
      // —el importador ya avisa «Revisar el tipo de recogida»—, así que
      // mencionada se queda sin elegir y sin mencionar es un «NO».
      recogeDelante: linea.recogidaDelante ? "" : "NO",
      recogeAtras: linea.recogidaAtras ? "" : "NO",
      rotulacion: linea.rotulacion ?? input.rotulacion,
      material,
      goma,
      observaciones: "",
    },
  };
}
