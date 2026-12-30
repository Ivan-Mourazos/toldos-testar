import { bajo } from "./bastilla.ts";
import { errorChaflanConAguas, type DefinicionChaflan } from "../geometry/chaflan.ts";
import { contornoCalculado } from "../geometry/contorno.ts";
import { excelRound } from "./redondeo.ts";
import type { GomaElegida } from "./goma.ts";
import { ajusteContorno, findRecogida, type CalcParams, type TipoPerfil } from "./params.ts";
import { calcOllaos, sinPosiciones, type ModoOllaos, type OllaosResult, type RepartoLados } from "./ollaos.ts";
import { ollaosSegunGanchos, sinReves, type LadosAlReves } from "./ganchos.ts";
import type { OllaosAdaptados } from "../clientes/adaptar-ollaos.ts";
import { desarrolloContornoSoldado, type DesarrolloContornoSoldado } from "../geometry/aguas-soldadas.ts";
import { calcularPuertaLateral, type PuertaLateral, type PuertaLateralInput } from "./puerta-lateral.ts";
import { rolloMm } from "../rollo.ts";

// El paño trasero usa la columna DELANTE de la recogida, igual que el Excel
// (G11 y RPS D7). Confirmado por Iván el 2026-07-17: es el comportamiento
// deseado. El interruptor queda por si algún día cambia la regla.
export const USAR_COLUMNA_ATRAS = false;

export interface CabeceraInput {
  numeroPedido: string; version: string; cliente: string; revision: string;
  realizadoPor: string; fecha: string; fechaSalida: string;
  /** Orden de fabricación, introducida manualmente por oficina técnica. */
  ordenFabricacion?: string;
}

export interface LonaInput extends DefinicionChaflan {
  cabecera: CabeceraInput;
  cantidad: number; largo: number; ancho: number;
  /** Valor de la ficha al crear el elemento; se conserva con el pedido. Ausente = sus parámetros. */
  demasiaLonaHecha?: number;
  /** Ancho trasero si el remolque va sesgado; 0 o ausente = igual al delantero. */
  anchoAtras?: number;
  altoDelante: number; altoAtras: number;
  /** El alto que dio el pedido, sin las aguas (clientes con «Alto del pedido sin aguas» en su ficha):
   *  mientras exista, el alto es este más las aguas. Se quita si el técnico escribe el alto. */
  altoSinAguas?: { delante: number; atras: number };
  /** Caída desde la cumbrera hasta los hombros del perfil. */
  aguas?: number;
  /** Ausente conserva las aguas hacia los laterales de los pedidos anteriores. */
  direccionAguas?: "laterales" | "delante-atras";
  /** Solape total entre el techo y cada lateral; por defecto 2 cm, confirmado por Iván. */
  solapeSoldaduraLateral?: number;
  /** Radio del arco de cumbrera (TIPO 03); 0 = pico vivo. */
  radioCumbrera?: number;
  /** Radio de los hombros (TIPO 03); 0 = esquina viva. */
  radioHombro?: number;
  /** Radio real de las esquinas superiores (TIPO 05); necesario para calcular el contorno. */
  radioEsquina?: number;
  /** Chaflán (TIPO 04): cara entre los dos vértices virtuales, no la pata; necesario para calcular el contorno. */
  chaflan?: number;
  /** Radio de la arista del chaflán contra la pared (TIPO 04); 0 = viva. */
  radioChaflanAbajo?: number;
  /** Radio de la arista del chaflán contra el techo (TIPO 04); 0 = viva. */
  radioChaflanArriba?: number;
  /** Contorno real del remolque, antes de añadir las bastillas y la demasía de curva. */
  contorno?: number;
  /** Contorno real en la punta de detrás, solo si el remolque es distinto detrás: el paño
   *  contorno se corta entonces en trapecio (CAD de Iván, 30/09/2026). */
  contornoAtras?: number;
  /** El alto de detrás es solo el del paño trasero, que va a la línea por arriba y queda más corto
   *  por abajo; el remolque sigue con el alto de delante y el contorno no se sesga (Iván, 20/10/2026,
   *  AR2605158: 87 de alto y la trasera de 83). Ausente o false = como siempre. */
  traseraPorArriba?: boolean;
  /** Solo el paño delantero queda más corto por abajo; el alto del remolque y el contorno se conservan. */
  delanteraPorArriba?: boolean;
  /** Centímetros que se acorta el delantero por abajo (AR2605589: 17). Solo con delanteraPorArriba. */
  delanteraRecorte?: number;
  /** Campo histórico: contenía directamente la medida final de corte. */
  contornoScad?: number;
  /** Sin elegir hasta que el usuario decide: un perfil recto por defecto pasaría
   *  la validación entera sin que nadie haya mirado la forma. */
  tipoPerfil: TipoPerfil | "";
  /** "" = sin elegir. "NO" es una respuesta, no la ausencia de una. */
  recogeDelante: string; recogeAtras: string;
  bastillaAbajo?: "normal" | "doble";
  ollao?: "normal" | "grande";
  ollaoAcabado?: string;
  /** null = sin elegir. false es «no lleva», que es una decisión distinta. */
  bastillaEnfundar: boolean | null;
  ventana: boolean | null;
  /** Medidas exteriores de la ventana en cm. */
  ventanaAncho?: number;
  ventanaAlto?: number;
  puertaLateral?: PuertaLateralInput;
  /** Solo se indica si va rotulado; el contenido no forma parte del
   *  planteamiento. null = sin elegir. */
  rotulacion: boolean | null;
  modoOllaos: ModoOllaos;
  pasoOllaos: number;
  /** Paso de delante y atrás; en pedidos anteriores se usa `pasoOllaos`. */
  pasoOllaosCabezas?: number;
  /** Distancia del primer y último ollao al borde; por defecto la de los parámetros. */
  primerOllao?: number;
  /** Primer y último ollao de delante y atrás; ausente = `primerOllao`. */
  primerOllaoCabezas?: number;
  ollaosManuales: { laterales: number[]; atras: number[]; delante: number[] };
  /** Propuesta copiada de la ficha; se conserva con el pedido y solo el técnico decide guardarla. */
  ollaosAdaptados?: OllaosAdaptados;
  /** Con «SEGUN GANCHOS»: posiciones de los ganchos sobre el remolque, con el convenio de los ollaos. */
  ganchos?: RepartoLados;
  /** Lados que el pedido mide desde el otro extremo. */
  ganchosAlReves?: LadosAlReves;
  /** Con «SEGUN GANCHOS»: un ollao más en cada extremo, a `primerOllao` del borde. Ausente = sí. */
  ollaosExtremos?: boolean;
  material: string; observaciones: string;
  /** Goma perimetral (17/12/2026); ausente en los pedidos de antes, que no la piden ni la llevan en la hoja. */
  goma?: GomaElegida;
}

export interface Pano {
  ancho: number; alto: number; etiqueta: string;
  /** Solo en el paño contorno de un remolque distinto detrás: la medida en la punta de detrás
   *  (`alto` es la de delante), porque se corta en trapecio. */
  altoAtras?: number;
}

export interface LonaResult {
  lonaHecha: { largo: number; ancho: number; anchoAtras: number };
  contornoIntroducido: number;
  ajusteContorno: number;
  contornoAjustado: number;
  /** Solo con el remolque distinto detrás: el contorno de detrás tal cual y con el mismo ajuste. */
  contornoAtrasIntroducido?: number;
  contornoAtrasAjustado?: number;
  panoDelantero: Pano; panoTrasero: Pano; panoContorno: Pano | null;
  /** Aguas hacia delante y atrás: un techo y dos laterales enteros con pico. */
  contornoSoldado?: { techo: Pano; lateral: Pano; desarrollo: DesarrolloContornoSoldado };
  ollaos: OllaosResult;
  reparto: { laterales: number[]; atras: number[]; delante: number[] };
  /** Solo con «SEGUN GANCHOS»: los ganchos ya sobre la lona hecha, para dibujarlos. */
  ganchos?: RepartoLados;
  metrosTela: number;
  recogeDelanteTexto: string; recogeAtrasTexto: string;
  notas: string[];
  puertaLateral?: PuertaLateral;
}

const r1 = (v: number) => excelRound(v, 1);

export const largoLonaHecha = (input: LonaInput, demasia: number) =>
  r1(input.largo + (input.demasiaLonaHecha ?? demasia));

export function altoParedLateral(input: LonaInput) {
  const atras = !input.traseraPorArriba && input.altoAtras > 0 ? input.altoAtras : input.altoDelante;
  return Math.min(input.altoDelante, atras) - (input.aguas ?? 0);
}

export const aguasLongitudinales = (input: Pick<LonaInput, "tipoPerfil" | "direccionAguas">): boolean =>
  input.tipoPerfil === "TIPO 02" && input.direccionAguas === "delante-atras";

export const CONTORNO_LONGITUDINAL_PENDIENTE =
  "El contorno lleva un techo y dos laterales enteros, unidos por soldadura en las líneas de bajada.";

export const solapeSoldadura = (input: Pick<LonaInput, "solapeSoldaduraLateral">): number => input.solapeSoldaduraLateral ?? 2;

export function errorContornoSoldado(input: LonaInput): string | null {
  if (!aguasLongitudinales(input)) return null;
  if (!Number.isFinite(solapeSoldadura(input)) || solapeSoldadura(input) <= 0) return "El solape de soldadura debe ser mayor que cero.";
  if (((input.anchoAtras ?? 0) > 0 && input.anchoAtras !== input.ancho)
    || (!input.traseraPorArriba && input.altoAtras > 0 && input.altoAtras !== input.altoDelante)) {
    return "El contorno con soldaduras necesita el mismo ancho y alto delante y detrás. Revisa las medidas de detrás.";
  }
  return null;
}

/** El remolque cambia de delante a detrás: otro ancho u otro alto (cero o ausente = igual). */
export function detrasDistinto(
  input: Pick<LonaInput, "ancho" | "anchoAtras" | "altoDelante" | "altoAtras">,
): boolean {
  return ((input.anchoAtras ?? 0) > 0 && input.anchoAtras !== input.ancho)
    || (input.altoAtras > 0 && input.altoAtras !== input.altoDelante);
}

/**
 * El paño contorno va en trapecio: el remolque cambia de delante a detrás. Con la trasera a la línea por
 * arriba, un alto de detrás distinto es solo del paño trasero y no sesga el contorno (sí un ancho distinto).
 */
export function contornoSesgado(
  input: Pick<LonaInput, "ancho" | "anchoAtras" | "altoDelante" | "altoAtras" | "traseraPorArriba">,
): boolean {
  if (!input.traseraPorArriba) return detrasDistinto(input);
  return (input.anchoAtras ?? 0) > 0 && input.anchoAtras !== input.ancho;
}

/**
 * El contorno que la web calcula sola (Iván, 21/10/2026: «que la web ya coja la medida que calcula de contorno»):
 * el del perfil sobre la lona hecha (ancho + demasía, validado contra la línea rosa del CAD), delante o, con
 * `atras`, con el ancho y el alto de detrás (cero = como delante). `null` si al perfil le falta un dato.
 */
export function contornoAutomatico(
  input: Pick<LonaInput, "tipoPerfil" | "ancho" | "anchoAtras" | "altoDelante" | "altoAtras" | "aguas" | "radioCumbrera"
    | "modoChaflan" | "anchoPlanoSuperior" | "radioHombro" | "radioEsquina" | "chaflan" | "radioChaflanAbajo" | "radioChaflanArriba" | "demasiaLonaHecha" | "direccionAguas">,
  demasiaLonaHecha: number,
  atras = false,
): number | null {
  // El contorno soldado tiene un techo y dos laterales: no se expresa con una sola medida.
  if (aguasLongitudinales(input)) return null;
  if (input.tipoPerfil === "TIPO 04" && input.modoChaflan === "plano-aguas" && errorChaflanConAguas(input)) return null;
  const ancho = atras && (input.anchoAtras ?? 0) > 0 ? input.anchoAtras! : input.ancho;
  const alto = atras && input.altoAtras > 0 ? input.altoAtras : input.altoDelante;
  const demasia = input.demasiaLonaHecha ?? demasiaLonaHecha;
  // Plano superior y aguas (Iván, 11/11/2026): la lona hecha es el remolque exacto desplazado
  // medio centímetro por todo el contorno; así gana el centímetro de ancho, el techo sube medio
  // y el plano sigue midiendo lo mismo entre curvas.
  const desfase = input.tipoPerfil === "TIPO 04" && input.modoChaflan === "plano-aguas" ? demasia / 2 : 0;
  const valor = contornoCalculado(input.tipoPerfil, {
    ancho: ancho + demasia, alto: alto + desfase, desfaseChaflan: desfase, radiosEnDesfase: desfase,
    modoChaflan: input.modoChaflan,
    anchoPlanoSuperior: input.anchoPlanoSuperior,
    aguas: input.aguas, radioCumbrera: input.radioCumbrera, radioHombro: input.radioHombro,
    radioEsquina: input.radioEsquina, chaflan: input.chaflan,
    radioChaflanAbajo: input.radioChaflanAbajo, radioChaflanArriba: input.radioChaflanArriba,
  });
  return valor == null ? null : r1(valor);
}

/** Diferencia desde la base del contorno al borde inferior del paño delantero. */
export function recorteDelantero(input: Pick<LonaInput, "delanteraPorArriba" | "delanteraRecorte">): number {
  return input.delanteraPorArriba && Number.isFinite(input.delanteraRecorte)
    ? Math.max(input.delanteraRecorte ?? 0, 0) : 0;
}

export function calcLona(input: LonaInput, params: CalcParams): LonaResult {
  const longitudinal = aguasLongitudinales(input);
  const recDel = findRecogida(params, input.recogeDelante);
  const recAtr = findRecogida(params, input.recogeAtras);

  const anchoAtras = (input.anchoAtras ?? 0) > 0 ? input.anchoAtras! : input.ancho;
  const altoAtras = input.altoAtras > 0 ? input.altoAtras : input.altoDelante;
  const demasia = input.demasiaLonaHecha ?? params.demasiaLonaHecha;
  // Las demasías de las recogidas ya incluyen la general. Solo añadimos lo que cambia
  // la ficha: los paños crecen lo mismo que la lona hecha, sin ensanchar las orejas.
  const deltaDemasia = demasia - params.demasiaLonaHecha;
  const lonaHecha = {
    largo: largoLonaHecha(input, demasia),
    ancho: r1(input.ancho + demasia),
    anchoAtras: r1(anchoAtras + demasia),
  };

  const { extra } = bajo(input);
  const ajuste = ajusteContorno(params, input.tipoPerfil, {
    abajo: input.radioChaflanAbajo, arriba: input.radioChaflanArriba,
  }) + 2 * extra;
  const contornoLegacy = longitudinal ? 0 : Math.max(input.contornoScad ?? 0, 0);
  const usaContornoLegacy = input.contorno == null && contornoLegacy > 0;
  // Sin contorno escrito (vacío o cero), el que calcula la web; el escrito a mano manda.
  const contornoNuevo = longitudinal ? 0 : (input.contorno ?? 0) > 0
    ? input.contorno!
    : contornoAutomatico(input, demasia) ?? 0;
  const contornoIntroducido = usaContornoLegacy
    ? r1(Math.max(contornoLegacy + 2 * extra - ajuste, 0))
    : contornoNuevo;
  const contornoAjustado = usaContornoLegacy
    ? contornoLegacy + 2 * extra
    : contornoIntroducido > 0
      ? r1(contornoIntroducido + ajuste)
      : 0;
  // Distinto detrás, el contorno cambia de una punta a otra y el paño se corta en trapecio: la
  // medida de detrás lleva el mismo ajuste. Si no, no se añade nada y el resultado queda igual.
  const sesgada = !longitudinal && contornoSesgado(input);
  const contornoAtrasIntroducido = (input.contornoAtras ?? 0) > 0
    ? input.contornoAtras!
    : sesgada ? contornoAutomatico(input, demasia, true) ?? 0 : 0;
  const contornoAtrasAjustado = contornoAtrasIntroducido > 0 ? r1(contornoAtrasIntroducido + ajuste) : 0;

  const panoDelantero: Pano = {
    ancho: r1(input.ancho + recDel.delante + deltaDemasia),
    alto: r1(input.altoDelante - recorteDelantero(input) - (longitudinal ? input.aguas ?? 0 : 0) + params.demasiaAlto + extra),
    etiqueta: "PAÑO DELANTERO",
  };
  const demasiaTrasera = USAR_COLUMNA_ATRAS ? recAtr.atras : recAtr.delante;
  // Hay recogidas cuya demasía ya cubre lo que el remolque crece detrás (los puentes de HPL,
  // CAD de Iván del 30/09/2026): su paño trasero se mide con el ancho de delante.
  const anchoPanoTrasero = recAtr.panoTraseroConAnchoDelante ? input.ancho : anchoAtras;
  const panoTrasero: Pano = {
    ancho: r1(anchoPanoTrasero + demasiaTrasera + deltaDemasia),
    alto: r1(altoAtras - (longitudinal ? input.aguas ?? 0 : 0) + params.demasiaAlto + extra),
    etiqueta: "PAÑO TRASERO",
  };

  const demasiaContorno = input.bastillaEnfundar
    ? params.demasiaContornoEnfundar
    : params.demasiaContornoNormal;
  const panoContorno: Pano | null =
    contornoAjustado > 0
      ? {
          ancho: r1(input.largo + demasiaContorno + recDel.lateralSoloDelante + recAtr.lateralSoloAtras + deltaDemasia),
          alto: contornoAjustado,
          etiqueta: "PAÑO CONTORNO",
          ...(sesgada && contornoAtrasAjustado > 0 ? { altoAtras: contornoAtrasAjustado } : {}),
        }
      : null;

  let contornoSoldado: LonaResult["contornoSoldado"];
  if (longitudinal && !errorContornoSoldado(input) && input.largo > 0 && input.ancho > 0
    && (input.aguas ?? 0) > 0 && input.altoDelante > input.aguas!) {
    const extraExtremos = (demasiaContorno + deltaDemasia - demasia) / 2;
    const desarrollo = desarrolloContornoSoldado({
      largo: lonaHecha.largo, ancho: lonaHecha.ancho, alto: input.altoDelante, aguas: input.aguas!,
      solape: solapeSoldadura(input), bastilla: params.ajusteContornoBase / 2 + extra,
      extraDelante: extraExtremos + recDel.lateralSoloDelante,
      extraAtras: extraExtremos + recAtr.lateralSoloAtras,
    });
    contornoSoldado = {
      desarrollo,
      techo: { ancho: r1(desarrollo.techo.largoCorte), alto: r1(desarrollo.techo.anchoCorte), etiqueta: "PAÑO TECHO" },
      lateral: { ancho: r1(desarrollo.lateral.anchoCorte), alto: r1(desarrollo.lateral.altoCorte), etiqueta: "PAÑO LATERAL" },
    };
  }

  const ollaos = calcOllaos(
    lonaHecha.largo, lonaHecha.ancho, input.pasoOllaos, params,
    input.primerOllao, lonaHecha.anchoAtras, input.pasoOllaosCabezas,
    input.primerOllaoCabezas ?? input.primerOllao,
  );
  const segunGanchos = input.modoOllaos === "SEGUN GANCHOS"
    ? ollaosSegunGanchos({
        ganchos: input.ganchos ?? sinPosiciones(),
        alReves: input.ganchosAlReves ?? sinReves(),
        extremos: input.ollaosExtremos ?? true,
        distanciaExtremo: input.primerOllao ?? params.primerOllao,
        medidas: {
          laterales: { remolque: input.largo, hecha: lonaHecha.largo },
          atras: { remolque: anchoAtras, hecha: lonaHecha.anchoAtras },
          delante: { remolque: input.ancho, hecha: lonaHecha.ancho },
        },
      })
    : null;
  // Sin modo elegido no se reparte nada: enseñar un reparto plausible que
  // nadie ha confirmado es justo el fallo que este bloque corrige, y aquí
  // acabaría dibujado en la hoja de taller.
  const reparto = input.modoOllaos === "" || input.modoOllaos === "SIN OLLAOS"
    ? { laterales: [], atras: [], delante: [] }
    : segunGanchos
      ? segunGanchos.ollaos
      : input.modoOllaos === "SEGUN SE INDICA"
        ? input.ollaosManuales
        : {
            laterales: ollaos.largo.posiciones,
            atras: ollaos.anchoAtras.posiciones,
            delante: ollaos.ancho.posiciones,
          };

  const rolloCm = rolloMm(input.material) / 10;
  const largoIndividual = (p: Pano) => Math.min(...[p.alto <= rolloCm ? p.ancho : Infinity, p.ancho <= rolloCm ? p.alto : Infinity]);
  const metrosSoldado = contornoSoldado ? input.cantidad * [panoDelantero, panoTrasero, contornoSoldado.techo, contornoSoldado.lateral, contornoSoldado.lateral]
    .reduce((s, p) => s + largoIndividual(p), 0) / 100 : 0;
  const metrosTela = contornoSoldado ? Number.isFinite(metrosSoldado) ? excelRound(metrosSoldado, 2) : 0 : panoContorno
    ? excelRound(
        (input.cantidad * (panoDelantero.ancho + panoTrasero.ancho + panoContorno.ancho)) / 100,
        2,
      )
    : 0;

  const notas: string[] = [];
  if (contornoSoldado) notas.push(`Techo y laterales con soldadura de ${solapeSoldadura(input).toLocaleString("es-ES")} cm de solape, todo en el techo, que monta encima del lateral. Los dos laterales quedan enteros.`);
  else if (longitudinal) notas.push(errorContornoSoldado(input) ?? "Completa las medidas para calcular el techo y los laterales soldados.");
  // Una recogida que ya no está en los parámetros (ficha renombrada o borrada, fichero roto) se calcula
  // como «NO»: se dice en el elemento para que no pase en silencio.
  for (const [lado, nombre] of [["delante", input.recogeDelante], ["detrás", input.recogeAtras]] as const) {
    if (nombre && !params.recogidas.some((r) => r.nombre === nombre)) {
      notas.push(`Falta la recogida «${nombre}» de ${lado}: ya no está en Parámetros ni en las fichas; se calcula sin recogida.`);
    }
  }
  if (input.recogeDelante === "GOMA" || input.recogeAtras === "GOMA") {
    notas.push("GOMA: preparar orejas por lado.");
  }
  // Q-R01 (Iván, 03/10/2026): los ganchos corazón los coloca el taller a ojo; el paño lleva lo mismo
  // que con la goma (27 y 27, en Parámetros).
  if (input.recogeDelante === "GANCHOS CORAZON" || input.recogeAtras === "GANCHOS CORAZON") {
    notas.push("GANCHOS CORAZÓN: el taller coloca los ganchos a ojo.");
  }
  // Correas (13/11/2026, AR2504631): la cinta en el paño, sin llegar a la oreja, y la hebilla en el lateral.
  if (input.recogeDelante === "CORREAS" || input.recogeAtras === "CORREAS") {
    notas.push("CORREAS: orejas sin ollaos; cinta en el paño y hebilla en el lateral, cosidas sobre las rayas del corte.");
  }
  if (extra) notas.push("Bastilla doble de 4,5 cm abajo.");
  if (input.bastillaEnfundar) notas.push("Bastilla de enfundar: paño contorno con demasía 13.");
  if (recorteDelantero(input) > 0) {
    notas.push(`Paño delantero de ${r1(input.altoDelante - recorteDelantero(input) - (longitudinal ? input.aguas ?? 0 : 0)).toLocaleString("es-ES")} a la línea por arriba: queda ${r1(recorteDelantero(input)).toLocaleString("es-ES")} cm más corto por abajo que el remolque.`);
  }
  if (input.traseraPorArriba && altoAtras !== input.altoDelante) {
    notas.push(`Paño trasero de ${r1(altoAtras)} a la línea por arriba: queda ${r1(Math.abs(input.altoDelante - altoAtras))} cm ${altoAtras < input.altoDelante ? "más corto" : "más largo"} por abajo que el remolque.`);
  }
  if (input.ventana) {
    const medida = (input.ventanaAncho ?? 0) > 0 && (input.ventanaAlto ?? 0) > 0
      ? ` (${r1(input.ventanaAncho!)} × ${r1(input.ventanaAlto!)} cm)`
      : "";
    notas.push(`Ventana indicada${medida}: verificar en taller.`);
  }
  if (input.rotulacion) notas.push("Incluye rotulación.");

  return {
    lonaHecha, contornoIntroducido, ajusteContorno: ajuste, contornoAjustado,
    ...(sesgada ? { contornoAtrasIntroducido, contornoAtrasAjustado } : {}),
    panoDelantero, panoTrasero, panoContorno, ...(contornoSoldado ? { contornoSoldado } : {}),
    ollaos, reparto, ...(segunGanchos ? { ganchos: segunGanchos.ganchos } : {}), metrosTela,
    recogeDelanteTexto: recDel.nombre,
    recogeAtrasTexto: recAtr.nombre,
    notas,
    ...(input.puertaLateral ? { puertaLateral: calcularPuertaLateral(input.puertaLateral, lonaHecha.largo, altoParedLateral(input)) } : {}),
  };
}
