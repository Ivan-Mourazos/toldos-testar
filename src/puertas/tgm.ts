import { colocarTubos, type AjustesEnrolle, type Colocacion } from './enrolle/colocar.ts';
import { fichaDePuerta, usaCotasCliente } from './clientes.ts';
import type { ConfigEnrolle } from './enrolle/geometria.ts';
import { sacoPuerta, sacoSoldadoEnEtTgm, sacoUtil } from './saco.ts';
import type { Puerta, ResultadoPuerta } from './tipos.ts';

/** Grosor por vuelta con el rollo apretado y lo que puede crecer desde ahí con el rollo flojo. Un rollo real nunca queda
 * tan apretado como la lona sola: hay aire, bastillas y entradas (Iván, 29/12/2026). Los pedidos anteriores no llevan el
 * mínimo y conservan su cuenta, que empezaba en el grosor de la lona. */
export function engordeDelRollo(grosor: number, minimo: number | undefined, maximo: number | undefined) {
  if (minimo === undefined) return { grosor, engorde: maximo };
  const mil = (x: number) => Math.round(x * 1000) / 1000;
  return { grosor: mil(grosor + minimo), engorde: mil(Math.max(0, (maximo ?? minimo) - minimo)) };
}

export interface EnrolleTgm {
  /** Con el grosor por vuelta del rollo apretado. */
  cfg: ConfigEnrolle;
  /** El de la lona, en mm. */
  grosorLona: number;
  ajustes: AjustesEnrolle;
  largo: number;
  conSaco: boolean;
  altoLona: number;
  anchoEt: number;
  cierreBajo: number;
  ultimoFijo?: boolean;
  colocacion: Colocacion;
}

const numero = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const decima = (x: number) => Math.round(x * 10) / 10;
const positivo = (x: number) => Number.isFinite(x) && x > 0;

export const SOLDADURA_BASE_TGM = 5; // cm, referencia de cierreBajo y marcaCierre en la ficha
// Iván, 11/12/2026: con 5 tubos pesa demasiado y el tubo de enrolle coge forma.
// Iván, 21/12/2026: pasa a ser un aviso; con más tubos se puede seguir.
export const MAX_TUBOS_TGM = 4;
// Alvarellos: su lona más alta necesita cinco (Iván, 29/12/2026, AR2606015).
export const maxTubosTgm = (p: Puerta) => conTramoMaximo(p) ? 5 : MAX_TUBOS_TGM;
const demasiadosTubos = (p: Puerta) => !usaCotasCliente(p) && (p.tgm?.nTubos ?? 0) > maxTubosTgm(p);

/** Confección de Alvarellos: su ficha limita lo que puede haber entre dos tubos. */
export const conTramoMaximo = (p: Puerta) => p.tgm?.ajustes.tramoMaximo !== undefined;

/** Tubos que hacen falta para que ningún tramo pase del máximo del cliente. Sin máximo o sin alto, los que tenga. */
export function tubosPorTramoMaximo(p: Puerta, alto: number): number {
  const maximo = p.tgm?.ajustes.tramoMaximo;
  return maximo && positivo(alto) ? Math.ceil(decima(alto * 10) / maximo) : p.tgm?.nTubos ?? 0;
}

export function rotuloCierreTgm(p: Puerta) {
  if (!p.tgm || p.tgm.abajo === 'saco' || p.tgm.lona === 'rejilla') return null;
  const ancho = p.tgm.soldadura === undefined ? SOLDADURA_BASE_TGM : p.tgm.soldadura;
  return [p.tgm.abajo === 'envolvente' ? 'SOLDADURA COMPARTIDA' : 'SOLDADURA DEL CIERRE',
    ancho === null ? 'SIN MEDIDA' : `${(ancho * 10).toLocaleString('es-ES')} mm`] as const;
}

// Plano de Jaime en AR2605499 (Iván, 19/11/2026): en rejilla el tubo de abajo va en una E.T. sándwich de PVC
// cortada de 31 que pisa 5 cm la rejilla; el bajo terminado queda 13,3 por debajo de la raya de soldar.
export const SANDWICH_TGM = { corte: 31, solape: 5, terminado: 13.3 } as const;
// Con Ø50, en los planos de Alvarellos (AR2603208, AR2604895, AR2606015): cortada de 33,5 y 14,1 terminada. Los dos
// tamaños cumplen lo mismo: la vuelta del tubo más 17,8 de corte, y el tubo más 9,1 de terminado.
const TUBOS_SANDWICH = [42, 50];
export const sandwichTgm = (diametroTubo: number) => diametroTubo > 42 ? {
  corte: Math.round((Math.PI * diametroTubo / 10 + 17.8) * 2) / 2, solape: SANDWICH_TGM.solape, terminado: decima(diametroTubo / 10 + 9.1),
} : SANDWICH_TGM;
// La del tubo de enrolle de Ø90, de los mismos planos: la rejilla se corta 15 por debajo del borde de arriba.
export const SANDWICH_ENROLLE = { diametro: 90, corte: 50.5, solape: 5, terminado: 20 } as const;
export const TIRA_LATERAL = 10;
/** cm de la tira de PVC de cada lado; 0 si no lleva. */
export const tiraLateralTgm = (p: Puerta) => p.tgm?.laterales === 'tira' ? p.tgm.tira === undefined ? TIRA_LATERAL : p.tgm.tira ?? 0 : 0;

/** cm de corte de la faldilla tipo fuelle: la E.T. del tubo de abajo más lo que cuelga, ida y vuelta. */
export const corteFaldillaTgm = (cuelga: number, diametroTubo: number) => decima(sandwichTgm(diametroTubo).corte + 2 * cuelga);

/** Bajo de la rejilla TGM en cm: lo que cuelga el saco de PVC por debajo de la lona y dónde acaba el corte. */
export function abajoRejillaTgm(p: Puerta) {
  const t = p.tgm;
  if (t?.lona !== 'rejilla') return null;
  // Q-TGM14: el saco cuelga su medida útil y se corta de 31 + 2 × lo que cuelga (61 para un saco de 15).
  const colgado = t.abajo === 'saco' ? (sacoUtil(p) ?? 0) / 10 : t.abajo === 'envolvente' ? t.terminado ?? 0 : 0;
  const sandwich = sandwichTgm(t.diametroTubo);
  const bajoLona = decima(colgado + sandwich.terminado - sandwich.solape);
  return { colgado, bajoLona, marca: sandwich.solape, terminado: sandwich.terminado, corteSandwich: sandwich.corte,
    corteSaco: colgado > 0 ? corteFaldillaTgm(colgado, t.diametroTubo) : null };
}

/** Cotas en cm desde el doblez del saco hasta la raya compartida con el cierre. */
export function envoltorioTgm(p: Puerta) {
  const t = p.tgm;
  if (t?.abajo !== 'envolvente' || t.lona === 'rejilla') return null;
  const terminado = t.terminado ?? 0;
  const soldadura = t.soldadura === undefined ? SOLDADURA_BASE_TGM : t.soldadura ?? 0;
  const bajoLona = terminado - (t.marcaCierre - t.cierreBajo);
  return { terminado, soldadura, alto: 2 * (terminado + soldadura), bajoLona,
    eje: bajoLona + t.diametroTubo / 20 };
}

export const BASTILLA_ARRIBA_TGM = 4.5;
// El aumento sube desde el borde terminado y la raya queda a esa misma distancia hacia dentro. Con E.T. sándwich arriba,
// el aumento es negativo: la rejilla se queda por debajo del borde.
export const aumentoArribaTgm = (p: Puerta) => p.tgm?.arriba === 'et' ? SANDWICH_ENROLLE.solape - SANDWICH_ENROLLE.terminado
  : p.tgm?.arriba === 'bastilla'
  ? p.tgm.bastillaArriba === undefined ? BASTILLA_ARRIBA_TGM : p.tgm.bastillaArriba ?? 0
  : 3.5;

/** cm desde el corte de arriba de la lona hasta su raya. */
export const marcaArribaTgm = (p: Puerta) => p.tgm?.arriba === 'et' ? SANDWICH_ENROLLE.solape : 2 * aumentoArribaTgm(p);

export const soldaduraEtTgm = (p: Puerta) => p.tgm?.ventanal || usaCotasCliente(p) ? p.tgm?.soldaduraEt ?? 0 : 0;
/** Rayas de soldadura en las E.T. (TGM con ventanal). Puertas genéricas las marca como Portanova: una raya en el
 * borde de la E.T. con su flecha, aunque lleve soldadura (Iván, 25/11/2026). */
export const rayasSoldaduraEtTgm = (p: Puerta) => usaCotasCliente(p) ? 0 : soldaduraEtTgm(p);

function medidasEnrolleTgm(p: Puerta) {
  const t = p.tgm;
  if (!t || ![p.frente, t.anchoEt].every(positivo)) return null;
  const manual = usaCotasCliente(p);
  if (!manual && (![t.altoHueco, t.diametroEnrolle, t.diametroTubo, t.grosor].every(positivo)
    || !Number.isInteger(t.nTubos) || t.nTubos < 1)) return null;

  const rejilla = abajoRejillaTgm(p);
  // La faldilla de Alvarellos cuelga por debajo del alto pedido (AR2604895: 451 + 15).
  const faldilla = t.arriba === 'et' ? rejilla?.colgado ?? 0 : 0;
  const altoLona = manual ? p.alto : t.altoTotal !== null && positivo(t.altoTotal) ? t.altoTotal : decima(t.altoHueco + t.anadido + faldilla);
  // En rejilla el tubo de abajo siempre va en la E.T. sándwich, también con saco.
  const conSaco = !rejilla && t.abajo === 'saco';
  // El enrolle se cuenta desde la varilla. Con tubo abajo termina en el eje del tubo del cierre (Q-TGM04).
  const bajo = rejilla ? rejilla.colgado + t.diametroTubo / 20
    : conSaco ? sacoPuerta(p).rematado : (envoltorioTgm(p)?.eje ?? t.diametroTubo / 20);
  const largo = decima((altoLona - bajo) * 10);
  if (!positivo(largo)) return null;

  const sacoEnEt = sacoSoldadoEnEtTgm(p);
  const ultimoFijo = !conSaco || sacoEnEt;
  const marcaInferior = sacoEnEt ? decima(largo - t.anchoEt * 5) : largo;
  return { altoLona, largo, conSaco, ultimoFijo, marcaInferior };
}

const SOLDADURA_CRISTAL = 2; // cm que el cristal pisa la lona por cada lado

/** Tramo de la ventana contado desde arriba (0, el primero) y lo que le quitan sus remates por arriba y por abajo, en cm.
 * Iván, 29/12/2026: la ventana se puede mover y no hay más mínimo que su soldadura. */
function tramoVentanaTgm(p: Puerta) {
  const t = p.tgm, v = t?.ventana;
  if (!t || !v || !Number.isInteger(v.tramo) || v.tramo < 1 || v.tramo > t.nTubos) return null;
  const tramo = t.nTubos - v.tramo;
  return { tramo, arriba: tramo === 0 ? marcaArribaTgm(p) - aumentoArribaTgm(p) : t.anchoEt / 2,
    // Abajo del todo no hay E.T.: el límite es la raya del cierre, contada desde el eje del tubo.
    abajo: v.tramo === 1 ? t.marcaCierre - t.cierreBajo - t.diametroTubo / 20 : t.anchoEt / 2 };
}

function ventanaTgm(p: Puerta, altoLona: number, marcas: number[]): Puerta['ventanas'] {
  const v = p.tgm?.ventana, sitio = tramoVentanaTgm(p);
  if (!v || !sitio) return [];
  // El cristal se corta de 70 para sacar dos a lo ancho del rollo de 140: se ven 66 (Iván, 29/12/2026).
  const visto = decima(v.alto - 2 * SOLDADURA_CRISTAL);
  const techo = altoLona - (marcas[sitio.tramo - 1] ?? 0) / 10 - sitio.arriba, suelo = altoLona - marcas[sitio.tramo] / 10 + sitio.abajo;
  return [{ x: (p.frente - v.ancho) / 2, y: decima((techo + suelo - visto) / 2), ancho: v.ancho, alto: visto, radio: 0, radioCristal: 0, marcado: true }];
}

/** Cotas entre ejes, desde el tubo inferior hasta el superior, en cm. */
export function marcasDesdeCotasTgm(p: Puerta, cotas: number[]): number[] | null {
  const m = medidasEnrolleTgm(p), t = p.tgm;
  if (!m || !t || (!usaCotasCliente(p) && cotas.length !== t.nTubos - 1) || cotas.length > 99 || !cotas.every(positivo)) return null;
  let marca = m.marcaInferior;
  const marcas = [marca, ...cotas.map(cota => (marca = decima(marca - cota * 10)))].reverse();
  return marcas[0] > 0 && marcas.every((x, i) => i === 0 || x > marcas[i - 1]) ? marcas : null;
}

/** Con saco, la cota de abajo ya va entre dos E.T.; sin saco (o en rejilla) el tubo de abajo va en el cierre. */
const tramosBajoCota = (p: Puerta) => p.tgm?.lona !== 'rejilla' && p.tgm?.abajo === 'saco' ? 1 : 0;

/** Tramo del ventanal (entre E.T., desde abajo) que corresponde a la cota «indice» de la hoja; null si no cabe. */
export function tramoVentanalDesdeCota(p: Puerta, indice: number): number | null {
  const tramo = indice + tramosBajoCota(p);
  return tramo >= 1 ? tramo : null;
}

/** Cota de la hoja en la que cae el ventanal, o null si no hay. */
export function cotaDelVentanalTgm(p: Puerta): number | null {
  const tramo = p.tgm?.ventanal?.tramo;
  return tramo ? tramo - tramosBajoCota(p) : null;
}

export function enrolleTgm(p: Puerta): EnrolleTgm | null {
  if (usaCotasCliente(p)) return null;
  const m = medidasEnrolleTgm(p), t = p.tgm;
  if (!m || !t) return null;
  const { altoLona, largo, conSaco, ultimoFijo, marcaInferior } = m;
  const { margen, desvio, altoPerfil, anchoPerfil, anguloPerfil, tolerancia, soldaduraEntrada } = t.ajustes;
  const { grosor, engorde } = engordeDelRollo(t.grosor, t.ajustes.engordeMinimo, t.ajustes.engorde);
  const cfg: ConfigEnrolle = {
    diametroEnrolle: t.diametroEnrolle, diametroTubo: t.diametroTubo, grosor, altoPerfil, anchoPerfil, conFunda: true,
    // Lo que se suelda cada borde de la E.T.; el resto es lo que abraza el tubo.
    ...(soldaduraEntrada === undefined ? {} : { mediaEntrada: Math.max(0, t.anchoEt * 5 - soldaduraEntrada) }),
  };
  const ajustes: AjustesEnrolle = { margen, desvio, engorde,
    // Sin perfil no hay nada que pisar. En los pedidos anteriores se deja como estaba, para no mover sus tubos.
    anguloPerfil: altoPerfil > 0 || engorde === undefined ? anguloPerfil : 0,
    ...(t.ajustes.tramoMaximo ? { tramoMaximo: t.ajustes.tramoMaximo } : {}), ...(tolerancia ? { tolerancia } : {}) };
  // El último eje sigue el bajo. Si cambia el alto o el saco, conserva los pasos de la hoja.
  const guardadas = t.tubosManual;
  const manual = ultimoFijo && guardadas?.length === t.nTubos
    ? t.ventanal
      ? guardadas.map(x => decima(x + marcaInferior - guardadas.at(-1)!))
      : [...guardadas.slice(0, -1), marcaInferior]
    : guardadas;
  if (t.ventanal && (manual?.length !== t.nTubos || manual.some((x, i) =>
    !positivo(x) || x > largo || (i > 0 && x <= manual[i - 1])))) return null;
  const ventana = tramoVentanaTgm(p);
  const colocacion = colocarTubos(cfg, ajustes, { largo, nTubos: t.nTubos, conSaco, manual,
    ...(ventana && positivo(t.ventana!.alto) ? { minimo: { tramo: ventana.tramo,
      largo: decima((t.ventana!.alto + ventana.arriba + ventana.abajo) * 10) } } : {}) });
  const cierreBajo = aumentoCierreTgm(t);
  return { cfg, grosorLona: t.grosor, ajustes, largo, conSaco, ultimoFijo, altoLona, anchoEt: t.anchoEt, cierreBajo, colocacion };
}

const aumentoCierreTgm = (t: NonNullable<Puerta['tgm']>) =>
  t.cierreBajo + ((t.soldadura ?? SOLDADURA_BASE_TGM) - SOLDADURA_BASE_TGM);

export function derivarPuertaTgm(p: Puerta, enrolle = enrolleTgm(p)): Puerta | null {
  const t = p.tgm;
  if (!t) return null;
  if (enrolle) return puertaTgmDerivada(p, enrolle);
  if (!usaCotasCliente(p) || !t.cotasHoja) return null;
  const medidas = medidasEnrolleTgm(p);
  const marcas = marcasDesdeCotasTgm(p, t.cotasHoja);
  if (!medidas || !marcas) return null;
  return puertaTgmDerivada(p, { ...medidas, cierreBajo: aumentoCierreTgm(t), colocacion: { marcas } });
}

/** Puerta que se dibuja en el alzado: con TGM, las E.T. y el ventanal salen de las cotas o del enrolle. */
export function puertaParaAlzadoTgm(p: Puerta): Puerta {
  if (!p.tgm) return p;
  return derivarPuertaTgm(p) ?? { ...p, enrollable: { ...p.enrollable, sinVentanal: true } };
}

/** Configuración de la enrollable con los ejes de la hoja o los del simulador. */
export function puertaTgmDerivada(p: Puerta, e: Pick<EnrolleTgm, 'altoLona' | 'conSaco' | 'cierreBajo'> & {
  colocacion: Pick<Colocacion, 'marcas'>;
}): Puerta {
  const { anchoEt, diametroTubo, cierreBajo, marcaCierre, lona, ventanal: ventanalTgm } = p.tgm!;
  // El último tubo sin saco va en el cierre y no lleva E.T.
  const marcas = e.conSaco ? e.colocacion.marcas : e.colocacion.marcas.slice(0, -1);
  const rejilla = abajoRejillaTgm(p);
  const tramo = ventanalTgm?.tramo;
  const precision = tramo === undefined && !usaCotasCliente(p) ? decima : (x: number) => Math.round(x * 100) / 100;
  const tramoValido = tramo !== undefined && Number.isInteger(tramo) && tramo >= 1 && tramo < marcas.length;
  const inferior = tramoValido ? marcas.at(-tramo) : undefined;
  const superior = tramoValido ? marcas.at(-tramo - 1) : undefined;
  const ventanal = inferior !== undefined && superior !== undefined
    ? { T: precision(superior / 10), D: precision((inferior - superior) / 10), margen: usaCotasCliente(p) ? p.enrollable.margen : 0,
      ventanales: [], sinEtArriba: false, sinEtAbajo: false } : undefined;
  const ventanas = ventanaTgm(p, e.altoLona, e.colocacion.marcas);
  return {
    ...p,
    alto: e.altoLona,
    material: lona === 'rejilla' && ['LAC650', 'LAC900'].includes(p.material.trim().toUpperCase()) ? 'REJILLA' : p.material,
    ventanas,
    enrollable: {
      ...p.enrollable,
      ...ventanal,
      sinVentanal: !ventanal && !ventanas.length,
      ventanasPequenas: ventanas.length > 0,
      sinSaco: !e.conSaco,
      anchoEt,
      cierreBajo: e.conSaco || rejilla ? undefined : e.cierreBajo,
      marcaCierre: rejilla ? rejilla.marca : e.conSaco ? undefined : marcaCierre + (e.cierreBajo - cierreBajo),
    },
    entradas: marcas.map(marca => ({
      altura: precision(e.altoLona - marca / 10), diametro: diametroTubo, largo: p.frente, alto: anchoEt,
      huecos: [],
    })),
  };
}

function avisosMedidaTubo(p: Puerta): ResultadoPuerta['avisos'] {
  const t = p.tgm;
  if (!t || usaCotasCliente(p)) return [];
  const avisos: ResultadoPuerta['avisos'] = [], o = numero(t.diametroTubo);
  // Los remates de abajo de cada ficha están medidos con su tubo: Ø42 en TGM (Q-TGM05 y Q-TGM07) y Ø50 en Alvarellos.
  const tuboDeLosRemates = fichaDePuerta(p).enrolle?.diametroTubo ?? 42;
  // La E.T. rodea medio tubo y se suelda por los dos lados.
  const medioTubo = Math.PI * (t.diametroTubo + t.grosor) / 2;
  if (t.anchoEt * 10 <= medioTubo) avisos.push({ codigo: 'TGM_ET_TUBO', nivel: 'error',
    texto: `La E.T. de ${numero(t.anchoEt)} cm no da la vuelta al tubo de Ø${o} y queda sin lona para soldar. Pon una E.T. más ancha.` });
  if (t.arriba === 'et' && Math.abs(t.diametroEnrolle - SANDWICH_ENROLLE.diametro) > 1.5) avisos.push({ codigo: 'TGM_ET_ENROLLE', nivel: 'aviso',
    texto: `La E.T. de arriba está medida para un tubo de enrolle de Ø${SANDWICH_ENROLLE.diametro}. Comprueba que cabe el de Ø${numero(t.diametroEnrolle)}.` });
  if (t.diametroTubo > tuboDeLosRemates && (t.lona === 'rejilla' ? !TUBOS_SANDWICH.includes(t.diametroTubo) : t.abajo === 'tubo')) avisos.push({ codigo: 'TGM_CIERRE_TUBO', nivel: 'aviso',
    texto: `El cierre de abajo está medido para un tubo de Ø${tuboDeLosRemates}. Comprueba que cabe el de Ø${o}.` });
  return avisos;
}

export function calcularTgm(p: Puerta, calcularEnrollable: (p: Puerta) => ResultadoPuerta, enrolle?: EnrolleTgm | null): ResultadoPuerta {
  const vacio = (codigo: string, texto: string): ResultadoPuerta => ({
    version: 1, piezas: [], alternativasSaco: null, empates: [], uniones: [], bolsillo: null,
    avisos: [{ codigo, nivel: 'error', texto }],
  });
  const t = p.tgm;
  if (t?.arriba === 'et') {
    if (t.lona !== 'rejilla') return vacio('TGM_ET_ARRIBA', 'La E.T. sándwich de arriba es solo para lonas de rejilla. Elige varilla o bastilla.');
  } else if (t?.arriba === 'bastilla') {
    if (!positivo(aumentoArribaTgm(p))) return vacio('TGM_BASTILLA_ARRIBA', 'Escribe cuánto mide la bastilla en «Bastilla de arriba».');
  } else if (t && !t.varilla) {
    return vacio('TGM_VARILLA', 'Elige la varilla de arriba: blanca (5,5) o negra (4,5).');
  }
  const manual = usaCotasCliente(p);
  if (t?.ventanal && (t.lona !== 'pvc' || (!manual && t.laterales === 'bastilla')))
    return vacio('TGM_VENTANAL', manual ? 'Selecciona lona de PVC para confeccionar el ventanal.'
      : 'El ventanal de lado a lado se confecciona en PVC con los laterales al corte.');
  if (t?.ventana && !(positivo(t.ventana.ancho) && t.ventana.alto > 2 * SOLDADURA_CRISTAL))
    return vacio('TGM_VENTANA', 'Escribe el ancho y el alto de la ventana con las medidas de la hoja.');
  if (t?.ventana && !tramoVentanaTgm(p))
    return vacio('TGM_TRAMO_VENTANA', `Elige en qué tramo va la ventana, contando desde abajo: del 1 al ${t.nTubos}.`);
  if (t?.faldilla === 0) return vacio('TGM_FUELLE', 'Escribe cuánto cuelga el fuelle por debajo del tubo de abajo.');
  // Iván, 25/11/2026: la hoja del cliente no dice si las E.T. se cierran; en Puertas genéricas es opcional.
  const soldaduraOpcional = manual && !positivo(soldaduraEtTgm(p));
  if (t && (t.ventanal || manual) && !soldaduraOpcional) {
    const soldadura = soldaduraEtTgm(p);
    if (!positivo(soldadura) || t.anchoEt - 2 * soldadura < t.diametroTubo / 10)
      return vacio('TGM_SOLDADURA_ET', 'Indica la soldadura de cada borde en «Soldadura de la E.T.» y deja hueco para el tubo entre las dos franjas.');
  }
  const e = enrolle === undefined ? enrolleTgm(p) : enrolle;
  const derivada = derivarPuertaTgm(p, e);
  if (!derivada) {
    if ((manual || t?.ventanal) && medidasEnrolleTgm(p))
      return vacio('TGM_COTAS_HOJA', 'Aplica las cotas de la hoja en E.T. y comprueba que los tubos caben entre la cabecera y el bajo.');
    return vacio('TGM_MEDIDAS', manual ? 'Revisa el frente, el alto terminado y el ancho de la E.T.'
      : 'Revisa el frente, el alto del hueco y de la lona, el número de tubos y las medidas del enrolle.');
  }
  if (t?.ventanal && derivada.enrollable.sinVentanal)
    return vacio('TGM_TRAMO_VENTANAL', 'Indica en qué tramo entre dos E.T. va el ventanal, contando desde abajo.');
  const r = calcularEnrollable(derivada);
  const tubos = demasiadosTubos(p) ? [{ codigo: 'TGM_MAX_TUBOS', nivel: 'aviso' as const,
    texto: conTramoMaximo(p) ? `Con más de ${maxTubosTgm(p)} tubos la lona pesa demasiado y el tubo de enrolle se dobla.`
      : `Las puertas TGM llevan ${MAX_TUBOS_TGM} tubos como máximo: con más pesa demasiado y el tubo de enrolle se dobla.` }] : [];
  return { ...r, avisos: [...tubos, ...avisosMedidaTubo(p), ...(e?.colocacion.avisos ?? []), ...r.avisos] };
}
