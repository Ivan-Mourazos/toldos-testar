import { errorChaflanConAguas } from "../geometry/chaflan.ts";
import { aguasLongitudinales, recorteDelantero, errorContornoSoldado, contornoAutomatico, contornoSesgado, altoParedLateral, largoLonaHecha, type LonaInput } from "../calc/lona.ts";
import type { BaquetonInput } from "../calc/baqueton.ts";
import { esModeloGanado, type GanadoInput } from "../calc/ganado.ts";
import { calcularMedidasCal } from "../ganado/medidas.ts";
import { erroresGanchos, medidasRemolque } from "../calc/ganchos.ts";
import { PASO_MINIMO_OLLAOS, sinPosiciones } from "../calc/ollaos.ts";
import { DEFAULT_PARAMS } from "../calc/params.ts";
import { erroresPuertaLateral } from "../calc/puerta-lateral.ts";
import { metrosGoma, SIN_GOMA } from "../calc/goma.ts";

export interface ErrorPlanteamiento {
  campo: string;
  mensaje: string;
}

const positivo = (valor: number | null | undefined) => Number.isFinite(valor) && Number(valor) > 0;
const pasoValido = (valor: number | null | undefined) => Number.isFinite(valor) && Number(valor) >= PASO_MINIMO_OLLAOS;

/** El remolque de ganado se distingue por su modelo de plantilla (`ganado`), igual que el baquetón por `baqueton`. */
export const esGanado = (input: LonaInput | BaquetonInput | GanadoInput): input is GanadoInput => "ganado" in input;

/**
 * Goma perimetral (17/12/2026). Solo si el elemento tiene el campo: los pedidos de antes no lo tienen y no la piden.
 */
function erroresGoma(input: LonaInput | BaquetonInput | GanadoInput): ErrorPlanteamiento[] {
  const goma = input.goma;
  if (!goma) return [];
  if (!goma.codigo) return [{ campo: "goma", mensaje: "Elige la goma del contorno o marca «Sin goma»." }];
  if (goma.codigo === SIN_GOMA) return [];
  if (goma.metrosManual !== undefined && !(Number.isFinite(goma.metrosManual) && goma.metrosManual > 0)) {
    return [{ campo: "gomaMetros", mensaje: "Escribe los metros de goma o vuelve a los calculados." }];
  }
  if (metrosGoma(input) == null && esGanado(input) && input.ganado === "CAL_MEDIDAS") {
    return [{ campo: "gomaMetros", mensaje: "Escribe los metros de goma: en Cal por medidas no se calculan." }];
  }
  return [];
}

export function erroresPlanteamiento(input: LonaInput | BaquetonInput | GanadoInput, demasiaLonaHecha = DEFAULT_PARAMS.demasiaLonaHecha): ErrorPlanteamiento[] {
  const errores: ErrorPlanteamiento[] = [];
  const agregar = (condicion: boolean, campo: string, mensaje: string) => {
    if (condicion) errores.push({ campo, mensaje });
  };

  agregar(!input.cabecera.numeroPedido.trim(), "numeroPedido", "Introduce el número de pedido.");
  agregar(!positivo(input.cantidad), "cantidad", "La cantidad debe ser mayor que cero.");
  // El de ganado trae sus piezas de la plantilla: solo hace falta el modelo y el material.
  if (esGanado(input)) {
    if (input.ganado === 'CAL_MEDIDAS') {
      try {
        if (!input.medidasCal) throw Error('Introduce las medidas de Cal.');
        calcularMedidasCal(input.medidasCal);
      } catch (e) { agregar(true, 'medidasCal', e instanceof Error ? e.message : 'Revisa las medidas de Cal.'); }
    }
    agregar(!esModeloGanado(input.ganado), "ganado", "Elige el modelo del remolque de ganado.");
    agregar(!input.material.trim(), "material", "Selecciona o escribe el material.");
    errores.push(...erroresGoma(input));
    return errores;
  }
  agregar(!positivo(input.largo), "largo", "Introduce el largo del remolque.");
  agregar(!positivo(input.ancho), "ancho", "Introduce el ancho del remolque.");
  agregar(!input.material.trim(), "material", "Selecciona o escribe el material.");
  errores.push(...erroresGoma(input));

  if ("baqueton" in input) {
    agregar(!positivo(input.baqueton), "baqueton", "Introduce la medida del baquetón.");
    for (const campo of ["baquetonDelante", "baquetonDetras"] as const) {
      agregar(input[campo] != null && !positivo(input[campo]), campo, "Introduce una caída de lona mayor que cero.");
    }
  } else {
    const errorSoldadura = errorContornoSoldado(input);
    agregar(Boolean(errorSoldadura), (input.solapeSoldaduraLateral ?? 2) <= 0 || !Number.isFinite(input.solapeSoldaduraLateral ?? 2) ? "solapeSoldaduraLateral" : "direccionAguas", errorSoldadura ?? "");
    agregar(aguasLongitudinales(input) && (input.aguas ?? 0) >= Math.min(input.altoDelante, input.altoAtras > 0 ? input.altoAtras : input.altoDelante),
      "aguas", "Las aguas deben ser menores que el alto del centro para dejar altura en los extremos.");
    agregar(!positivo(input.altoDelante), "altoDelante", "Introduce el alto delantero.");
    // AR2605676: el pedido daba 40 y las aguas (p.8) iban aparte; sin sumarlas la lona sale corta.
    agregar(input.altoSinAguas != null && !((input.aguas ?? 0) > 0), "altoDelante",
      "Su pedido da el alto sin aguas: escribe las aguas (lo que va tras «p.») o el alto completo a mano.");
    agregar(input.delanteraPorArriba === true && (!positivo(input.delanteraRecorte)
      || input.delanteraRecorte! >= input.altoDelante - (aguasLongitudinales(input) ? input.aguas ?? 0 : 0)),
      "delanteraRecorte", "Introduce cuánto se acorta el delantero por abajo: mayor que cero y menor que el alto del paño.");
    // Las decisiones propias de la lona, con el mismo criterio: mientras no se
    // elija el perfil no se sabe qué medidas hacen falta, y las comprobaciones
    // de aguas, chaflán y radio de abajo callan a propósito hasta entonces.
    agregar(!input.tipoPerfil, "tipoPerfil", "Elige el tipo de perfil del remolque.");
    agregar(!input.recogeDelante, "recogeDelante", "Indica la recogida de delante.");
    agregar(!input.recogeAtras, "recogeAtras", "Indica la recogida de atrás.");
    agregar(input.ventana == null, "ventana", "Indica si lleva ventana.");
    if (input.puertaLateral) {
      errores.push(...erroresPuertaLateral(input.puertaLateral, largoLonaHecha(input, demasiaLonaHecha), altoParedLateral(input)));
    }
    agregar(input.bastillaEnfundar == null, "bastillaEnfundar", "Indica si lleva bastilla de enfundar.");
    agregar(
      ["TIPO 02", "TIPO 03"].includes(input.tipoPerfil) && !positivo(input.aguas),
      "aguas",
      "Introduce la medida de aguas.",
    );
    if (input.tipoPerfil === "TIPO 04" && input.modoChaflan === "plano-aguas") {
      const error = errorChaflanConAguas(input);
      if (error) errores.push(error);
    } else agregar(input.tipoPerfil === "TIPO 04" && !positivo(input.chaflan), "chaflan", "Introduce el chaflán.");
    agregar(
      input.tipoPerfil === "TIPO 05" && !positivo(input.radioEsquina),
      "radioEsquina",
      "Introduce el radio de esquina.",
    );
    // `ventana` ya puede estar sin elegir (null), y `null` no es un booleano:
    // solo un «sí» explícito pide las medidas. El comportamiento es el de
    // siempre —sin ventana no se piden—, el `=== true` es para el tipo.
    agregar(input.ventana === true && !positivo(input.ventanaAncho), "ventanaAncho", "Introduce el ancho de la ventana.");
    agregar(input.ventana === true && !positivo(input.ventanaAlto), "ventanaAlto", "Introduce el alto de la ventana.");
    agregar(
      input.ventana === true && positivo(input.ventanaAncho) && Number(input.ventanaAncho) >= input.ancho,
      "ventanaAncho",
      "El ancho de la ventana debe ser menor que el ancho del remolque.",
    );
    agregar(
      input.ventana === true && positivo(input.ventanaAlto) && Number(input.ventanaAlto) >= input.altoDelante - recorteDelantero(input) - (aguasLongitudinales(input) ? input.aguas ?? 0 : 0),
      "ventanaAlto",
      "El alto de la ventana debe ser menor que el alto delantero.",
    );
    // Sin escribir, la web lo calcula (Iván, 21/10/2026): solo se pide si no puede (perfil sin elegir o sin
    // el dato que lo define). La demasía de la lona hecha no cambia si se puede o no.
    agregar(
      !aguasLongitudinales(input) && !positivo(input.contorno) && !positivo(input.contornoScad) && contornoAutomatico(input, 1) == null,
      "contorno",
      "Confirma el contorno de corte antes de guardar o generar el PDF.",
    );
    // Distinto detrás, el paño contorno se corta en trapecio y hace falta la medida de cada punta (no con
    // la trasera a la línea por arriba: entonces el contorno no cambia).
    agregar(
      !aguasLongitudinales(input) && contornoSesgado(input) && !positivo(input.contornoAtras) && contornoAutomatico(input, 1, true) == null,
      "contornoAtras",
      "Confirma el contorno de corte de detrás antes de guardar o generar el PDF.",
    );
  }

  // Una decisión sin tomar no es un «no»: es que nadie ha mirado el dato.
  agregar(!input.modoOllaos, "modoOllaos", "Elige cómo van repartidos los ollaos.");
  agregar(input.rotulacion == null, "rotulacion", "Indica si lleva rotulación.");

  if (input.modoOllaos === "REPARTIDOS") {
    agregar(!pasoValido(input.pasoOllaos), "pasoOllaos", `El paso de ollaos de los laterales debe ser de al menos ${PASO_MINIMO_OLLAOS} cm.`);
    agregar(!pasoValido(input.pasoOllaosCabezas ?? input.pasoOllaos), "pasoOllaosCabezas", `El paso de ollaos de las cabezas debe ser de al menos ${PASO_MINIMO_OLLAOS} cm.`);
    agregar(
      !Number.isFinite(input.primerOllao) || Number(input.primerOllao) < 0,
      "primerOllao",
      "La distancia del primer ollao no puede ser negativa.",
    );
    agregar(
      input.primerOllaoCabezas != null && (!Number.isFinite(input.primerOllaoCabezas) || input.primerOllaoCabezas < 0),
      "primerOllaoCabezas",
      "La distancia del primer ollao de las cabezas no puede ser negativa.",
    );
  } else if (input.modoOllaos === "SEGUN GANCHOS") {
    for (const error of erroresGanchos(input.ganchos ?? sinPosiciones(), medidasRemolque(input))) {
      errores.push({ campo: "ganchos", mensaje: error.mensaje });
    }
    if (input.ollaosExtremos ?? true) {
      agregar(
        !Number.isFinite(input.primerOllao) || Number(input.primerOllao) < 0,
        "primerOllao",
        "La distancia del ollao del extremo no puede ser negativa.",
      );
    }
  } else if (input.modoOllaos !== "SIN OLLAOS") {
    const vacias = [
      ["laterales", input.ollaosManuales.laterales],
      ["atrás", input.ollaosManuales.atras],
      ["delante", input.ollaosManuales.delante],
    ].filter(([, posiciones]) => (posiciones as number[]).length === 0)
      .map(([nombre]) => nombre as string);
    if (vacias.length > 0) {
      errores.push({
        campo: "ollaosManuales",
        mensaje: `Completa los ollaos a medida de ${vacias.join(", ")} antes de guardar o generar el PDF.`,
      });
    }
  }

  return errores;
}

export function errorPlanteamientoIncompleto(input: LonaInput | BaquetonInput | GanadoInput, demasiaLonaHecha?: number): string | null {
  return erroresPlanteamiento(input, demasiaLonaHecha)[0]?.mensaje ?? null;
}

export function planteamientoGenerable(input: LonaInput | BaquetonInput | GanadoInput): boolean {
  return erroresPlanteamiento(input).length === 0;
}
