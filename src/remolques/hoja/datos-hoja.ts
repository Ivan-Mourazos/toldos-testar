import { bajo } from "../calc/bastilla.ts";
import { aguasLongitudinales, recorteDelantero, type LonaInput, type LonaResult } from "../calc/lona.ts";
import { GOMAS_SEED, textoGomaHoja } from "../calc/goma.ts";
import type { BaquetonInput, BaquetonResult } from "../calc/baqueton.ts";
import type { GanadoInput, GanadoResult } from "../calc/ganado.ts";
import type { PlanteamientoRecord, TipoPlanteamiento } from "../store/types.ts";
import { nombrePerfil } from "../calc/params.ts";
import { datosGeometriaPdf } from "./datos-geometria.ts";
import { cierrePuertaLateral, textoVelcroPuerta } from "../calc/puerta-lateral.ts";

// Textos de cada casilla de la hoja de taller. Copiado de la web vieja de remolques
// (Remolques-TGM/src/lib/pdf/datos-hoja.ts, commit a7ffef0); `paridad-hoja.test.ts` comprueba
// que los 32 planteamientos reales siguen dando lo mismo.

/** Una etiqueta con sus valores; varios valores se pintan uno por línea. */
export interface Dato { etiqueta: string; valores: string[] }
export interface Grupo { titulo: string; datos: Dato[] }
/** Celda de la banda de corte: `lineas` va en grande, `notas` en gris pequeño. */
export interface Celda { titulo: string; lineas: string[]; notas: string[] }
export interface CuerpoHoja {
  banda: Celda[];
  grupos: Grupo[];
  material: string;
  observaciones: string;
}

const fmt = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 2 });

/** Que un dato no esté puesto es justo lo que hay que poder ver. */
const oRaya = (valor: string) => (valor.trim() === "" ? "—" : valor);

/** «Sin elegir» no es un «NO»: imprimirlo como tal sería inventar la decisión. */
const siNo = (valor: boolean | null | undefined) => (valor == null ? "—" : valor ? "SÍ" : "NO");

/** «1 PAÑO DE» pero «2 PAÑOS DE»: la hoja anterior decía «2 PAÑO DE». */
export function textoPanos(cantidad: number, a: number, b: number | string): string {
  return `${cantidad} ${cantidad === 1 ? "PAÑO" : "PAÑOS"} DE ${fmt(a)} × ${typeof b === "string" ? b : fmt(b)}`;
}

/**
 * Un pedido de una sola pieza no necesita que le digan que es la 1 de 1; con
 * varias, quien tiene las hojas en la mano sabe cuál es cuál y si le falta una.
 */
export function tituloPagina(tipo: TipoPlanteamiento, indice: number, total: number): string {
  const nombre = tipo === "lona" ? "REMOLQUE" : tipo === "ganado" ? "REMOLQUE DE GANADO" : "BAQUETÓN";
  return total <= 1 ? nombre : `${nombre} · ${indice + 1} DE ${total}`;
}

function textoVentana(i: LonaInput): string {
  if (i.ventana == null) return "—";
  if (!i.ventana) return "NO";
  return (i.ventanaAncho ?? 0) > 0 && (i.ventanaAlto ?? 0) > 0
    ? `SÍ · ${fmt(i.ventanaAncho!)} × ${fmt(i.ventanaAlto!)} CM`
    : "SÍ · MEDIDAS PENDIENTES";
}

/**
 * Con el remolque distinto detrás el paño contorno se corta en trapecio: una medida en cada punta,
 * «169,3 DEL. / 170,8 TRAS.» como la tarjeta de resultados. Sin la de detrás todavía, una raya.
 */
function contornoPuntas(r: LonaResult): string {
  const detras = r.contornoAtrasAjustado ? fmt(r.contornoAtrasAjustado) : "—";
  return `${fmt(r.contornoAjustado)} DEL. / ${detras} TRAS.`;
}

/** Goma perimetral (17/12/2026); sin fila en los pedidos de antes, que no tienen el campo. */
function filaGoma(i: LonaInput | BaquetonInput | GanadoInput): Dato[] {
  const texto = textoGomaHoja(i, GOMAS_SEED);
  return texto == null ? [] : [{ etiqueta: "GOMA", valores: [texto] }];
}

export function hojaLona(i: LonaInput, r: LonaResult): CuerpoHoja {
  const borde = bajo(i);
  // vacío (0) = igual que delante
  const altoAtras = i.altoAtras > 0 ? i.altoAtras : i.altoDelante;
  const sesgado = (i.anchoAtras ?? 0) > 0 && i.anchoAtras !== i.ancho;
  const contornoSesgado = r.contornoAtrasAjustado !== undefined;
  // Alto del paño delantero a la línea por arriba; 0 si va hasta abajo como el resto.
  const delanteraHoja = recorteDelantero(i) > 0
    ? i.altoDelante - recorteDelantero(i) - (aguasLongitudinales(i) ? i.aguas ?? 0 : 0) : 0;
  const panos = [
    textoPanos(i.cantidad, r.panoDelantero.ancho, r.panoDelantero.alto),
    textoPanos(i.cantidad, r.panoTrasero.ancho, r.panoTrasero.alto),
    ...(r.contornoSoldado ? [
      `${textoPanos(i.cantidad, r.contornoSoldado.techo.ancho, r.contornoSoldado.techo.alto)} · TECHO`,
      `${textoPanos(i.cantidad * 2, r.contornoSoldado.lateral.ancho, r.contornoSoldado.lateral.alto)} · LATERALES CON PICO`,
    ] : []),
    ...(r.panoContorno
      ? [textoPanos(i.cantidad, r.panoContorno.ancho, contornoSesgado ? contornoPuntas(r) : r.panoContorno.alto)]
      : []),
  ];
  return {
    banda: [
      { titulo: "PAÑOS A CORTAR", lineas: panos, notas: [] },
      {
        titulo: "MEDIDA LONA HECHA",
        lineas: [
          `${fmt(r.lonaHecha.largo)} × ${fmt(r.lonaHecha.ancho)}`,
          // Solo las medidas, sin «a la línea por arriba» (Iván, 10/12/2026: «no hace falta tanto detalle»): eso se ve
          // en las vistas de delante y detrás, con lo que baja de más acotado.
          ...(aguasLongitudinales(i)
            ? [`ALTO CENTRO ${fmt(i.altoDelante)}`, delanteraHoja > 0
              ? `EXTREMOS ${fmt(i.altoDelante - (i.aguas ?? 0))} · DEL. ${fmt(delanteraHoja)}`
              : `EXTREMOS ${fmt(i.altoDelante - (i.aguas ?? 0))}`]
            : [delanteraHoja > 0
            ? `ALTO ${fmt(i.altoDelante)} · DEL. ${fmt(delanteraHoja)} / TRAS. ${fmt(altoAtras)}`
            : altoAtras === i.altoDelante
            ? `ALTO ${fmt(i.altoDelante)}`
            : `ALTO ${fmt(i.altoDelante)} DEL. / ${fmt(altoAtras)} TRAS.`]),
        ],
        notas: sesgado ? [`ANCHO ${fmt(i.ancho)} DEL. / ${fmt(i.anchoAtras!)} TRAS.`] : [],
      },
      {
        titulo: "CONTORNO DE CORTE",
        lineas: [r.contornoSoldado ? "TECHO Y DOS LATERALES" : !r.contornoAjustado ? "PENDIENTE" : contornoSesgado ? contornoPuntas(r) : fmt(r.contornoAjustado)],
        notas: [],
      },
    ],
    grupos: [
      {
        titulo: "FORMA",
        datos: [
          { etiqueta: "PERFIL", valores: [i.tipoPerfil ? nombrePerfil(i.tipoPerfil) : "—"] },
          { etiqueta: "GEOMETRÍA", valores: datosGeometriaPdf(i) },
        ],
      },
      {
        // El modo de ollaos no está aquí: ya lo dice el título de su tabla.
        titulo: "ACABADOS",
        datos: [
          { etiqueta: "RECOGE DELANTE", valores: [oRaya(r.recogeDelanteTexto)] },
          { etiqueta: "RECOGE ATRÁS", valores: [oRaya(r.recogeAtrasTexto)] },
          { etiqueta: "VENTANA", valores: [textoVentana(i)] },
          ...(i.puertaLateral ? [{
            etiqueta: "PUERTA LATERAL",
            valores: r.puertaLateral
              ? [`${r.puertaLateral.lado.toUpperCase()} · ${fmt(r.puertaLateral.ancho)} × ${fmt(r.puertaLateral.alto)} CM`,
                `A ${fmt(r.puertaLateral.distancia)} CM DE ${r.puertaLateral.desde === "delante" ? "DELANTE" : "DETRÁS"}`,
                (i.puertaLateral.cierre === "velcro" ? textoVelcroPuerta(i.puertaLateral) ?? "Velcro pendiente de concretar"
                  : cierrePuertaLateral(i.puertaLateral)).toUpperCase()]
              : ["MIRAR EL CROQUIS"],
          }] : []),
          // Fase 4: la bastilla cambia el corte y la hoja vieja no la decía.
          ...(borde.doble ? [{ etiqueta: "BASTILLA ABAJO", valores: ["DOBLE (4,5)"] }] : []),
          ...(borde.n14 ? [{ etiqueta: "OLLAOS", valores: [borde.n14] }] : []),
          { etiqueta: "BASTILLA ENFUNDAR", valores: [siNo(i.bastillaEnfundar)] },
          { etiqueta: "ROTULACIÓN", valores: [siNo(i.rotulacion)] },
          ...filaGoma(i),
        ],
      },
    ],
    material: oRaya(i.material),
    observaciones: oRaya(i.observaciones),
  };
}

export function hojaBaqueton(i: BaquetonInput, r: BaquetonResult): CuerpoHoja {
  return {
    banda: [
      {
        titulo: "PAÑOS A CORTAR",
        lineas: [textoPanos(i.cantidad, r.panoUnico.largo, r.panoUnico.ancho)],
        notas: [],
      },
      {
        // Como en la lona: es la medida de la lona ya hecha, no la del remolque.
        titulo: "MEDIDA LONA HECHA",
        lineas: [`${fmt(r.remolqueHecho.largo)} × ${fmt(r.remolqueHecho.ancho)}`],
        notas: [],
      },
      {
        titulo: "BAQUETÓN",
        lineas: [fmt(i.baqueton)],
        notas: r.baquetonDelantero == null && r.baquetonTrasero == null ? ["EN LÍNEA"] : [
          r.baquetonDelantero != null ? `DELANTERO ${fmt(r.baquetonDelantero)} · NO EN LÍNEA` : "DELANTE EN LÍNEA",
          r.baquetonTrasero != null ? `TRASERO ${fmt(r.baquetonTrasero)} · NO EN LÍNEA` : "DETRÁS EN LÍNEA",
        ],
      },
    ],
    grupos: [
      {
        titulo: "ACABADOS",
        datos: [
          { etiqueta: "CLIENTE ESPECÍFICO", valores: [oRaya(i.clienteEspecifico)] },
          // Los refuerzos de esquina, como en el corte (src/remolques/corte/index.js): lo marcado en el formulario o, sin
          // marcar, sí para PAMILAKAN (Iván, 10/12/2026: «los baquetones con refuerzos no se indican en el PDF»).
          { etiqueta: "REFUERZOS", valores: [(i.refuerzosEsquinas ?? /PAMILAKAN/i.test(i.cabecera?.cliente ?? "")) ? "SÍ · EN LAS ESQUINAS" : "NO"] },
          { etiqueta: "ROTULACIÓN", valores: [siNo(i.rotulacion)] },
          ...filaGoma(i),
        ],
      },
    ],
    material: oRaya(i.material),
    observaciones: oRaya(i.observaciones),
  };
}

/** El de ganado: el modelo y sus piezas, de la plantilla; el dibujo de confección va a la derecha. */
export function hojaGanado(i: GanadoInput, r: GanadoResult): CuerpoHoja {
  const cantidad = Math.max(1, Math.round(i.cantidad || 1));
  // En el estándar los acabados se leen en el dibujo acotado.
  // La columna resume las medidas; duplicar allí esas notas largas no cabe en el A4.
  const estandar = i.ganado === "REMOLCAR_ESTANDAR";
  const cal = i.ganado === "CAL_MEDIDAS";
  const parcial = cal && r.incompleto;
  const corteConjunto = i.ganado === "REMOLCAR_ECONOMICO" && cantidad > 1;
  const piezasColumna = estandar ? r.piezas.filter(p => !p.nombre.toLowerCase().includes('stock')) : r.piezas;
  return {
    banda: [
      { titulo: "MODELO", lineas: [oRaya(r.modelo)], notas: [i.ganado === "CAL_MEDIDAS" ? "POR MEDIDAS · EXTERIOR DEL ARCO" : "SEGÚN PLANTILLA DE LA OFICINA"] },
      { titulo: parcial ? "PIEZAS CALCULADAS" : "JUEGOS A CORTAR", lineas: [corteConjunto ? `${cantidad} JUEGOS` : cantidad === 1 ? "1 JUEGO" : `1 JUEGO · X${cantidad}`], notas: parcial ? [r.recogidas ? 'PARCIAL · REVISAR RECOGIDAS' : 'PARCIAL · FALTA LA PUERTA'] : cantidad > 1 && !corteConjunto ? [`EL CORTADOR LO REPITE ${cantidad} VECES`] : [] },
      { titulo: parcial ? "LARGO PARCIAL DE ROLLO" : corteConjunto ? "PLANTILLA" : "LARGO DE ROLLO", lineas: [`${fmt(r.largoJuego)} CM POR JUEGO`], notas: [`OCUPA ${fmt(r.anchoJuego)} DE ANCHO`] },
    ],
    grupos: [
      {
        titulo: "PIEZAS",
        datos: piezasColumna.map((p) => ({
          etiqueta: p.nombre.toUpperCase(),
          valores: estandar ? [p.corte ? `CORTE ${p.corte}` : `HECHO ${p.hecho}`]
            : [p.hecho && `HECHO ${p.hecho}`, p.corte && `CORTE ${p.corte}`, !cal && p.acabado.toUpperCase()].filter(Boolean) as string[],
        })),
      },
      ...(estandar ? [{ titulo: 'STOCK', datos: [{ etiqueta: 'REFUERZOS', valores: r.piezas
        .filter(p => p.nombre.toLowerCase().includes('stock')).map(p => `${p.nombre.startsWith('T.O.') ? 'T.O. / REF. 20' : 'REF. 16,5'}: ${p.corte}`) }] }] : []),
      ...(r.recogidas ? [{ titulo: 'RECOGIDAS', datos: [...r.recogidas.map(nota => {
        const [etiqueta, ...valores] = nota.split(' · ');
        return { etiqueta: etiqueta.toUpperCase(), valores: valores.map(v => v.toUpperCase()) };
      }), ...(!i.medidasCal?.recogidas?.puerta && i.medidasCal?.puertaMorro && i.medidasCal.puerta !== 'NINGUNA' ? [{
        etiqueta: `PUERTA ${i.medidasCal.puerta}`, valores: [`CREMALLERAS A ${fmt(i.medidasCal.puertaMorro.separacionBorde)}`, 'SIN SOLAPAS'],
      }] : [])] }] : cal ? [{ titulo: "ACABADOS DE CAL", datos: [
        { etiqueta: "CUERPO", valores: i.medidasCal?.recogidaAtras
          ? [`FRUNCIDO ${fmt(i.medidasCal.fruncir)} · ${i.medidasCal.recogidaAtras}`, 'B.N.(3); COSTURA 1']
          : [`B.N.(3); FRUNCIR ${fmt(i.medidasCal?.fruncir ?? 0)} ATRÁS`, 'COSTURA 1 DELANTE'] },
        { etiqueta: "MORRO", valores: ['B.N.(3); UNIONES 1'] },
        { etiqueta: "FRENTE", valores: ['B.N.(3); UNIÓN 1'] },
        ...(!parcial && i.medidasCal?.puertaMorro && i.medidasCal.puerta !== 'NINGUNA' ? [{ etiqueta: `PUERTA ${i.medidasCal.puerta}`, valores: ['EN DIAGONAL DEL MORRO', `CREMALLERAS A ${fmt(i.medidasCal.puertaMorro.separacionBorde)}`, 'SIN SOLAPAS'] }] : []),
        ...(parcial ? [{ etiqueta: "PUERTA", valores: [`FALTA DEFINIR ${i.medidasCal?.puerta} · CORTE COMPLETO A MANO`] }] : []),
      ] }] : []),
      { titulo: "ACABADOS", datos: [{ etiqueta: "ARCOS COMPROBADOS", valores: [i.arcosComprobados ? "SÍ" : "NO · COMPROBAR ANTES DE CORTAR"] }, ...filaGoma(i)] },
    ],
    material: oRaya(i.material),
    observaciones: oRaya(i.observaciones),
  };
}

export interface DatosHoja extends CuerpoHoja { titulo: string }

/** Lo único que la hoja necesita saber de un elemento. */
export function datosHoja(
  rec: Pick<PlanteamientoRecord, "tipo" | "input" | "result">, indice: number, total: number,
): DatosHoja {
  const cuerpo = rec.tipo === "lona"
    ? hojaLona(rec.input as LonaInput, rec.result as LonaResult)
    : rec.tipo === "ganado"
      ? hojaGanado(rec.input as GanadoInput, rec.result as GanadoResult)
      : hojaBaqueton(rec.input as BaquetonInput, rec.result as BaquetonResult);
  return { titulo: tituloPagina(rec.tipo, indice, total), ...cuerpo };
}
