import { activeFabrics, resolveFabric } from './domain/fabricCatalog.js';
import { claveLona, leerLona, nombreLona } from './domain/lonaSimple.js';
import { CODIGO_RPS, codigoStockMaterial } from './remolques/stockMaterial.ts';
import { entregasPedido, numeroEntrega } from './entregas.js';
import { generarCorteLona } from './domain/corteLona/index.js';
import { esCristalFaldon } from './domain/faldonRules.js';
import { OF_STOCK_POR_DEFECTO } from './ofStockSacos.js';
import { normalizeOf } from './reviewRules.js';
export { textoAvisoStock } from './stockLonaAviso.js';
export { esLonaAcrilica } from './domain/stockSinComprobar.js';

/** `enRollo`: es uno de los rollos en que se reparte la lona, porque se puso el largo que trae (Iván, 22/12/2026).
 * @typedef {{ ofs: string[], codigo: string, descripcion?: string, ml: number, origen: 'corte' | 'reserva', enRollo?: boolean }} LineaLona */
/** `tramos`: los metros de cada rollo; cada uno puede salir de una bobina distinta. Sin él, todo de una sola.
 * @typedef {{ codigo: string, descripcion: string, ml: number, ofs: string[], origen: LineaLona['origen'] | 'manual', tramos?: number[] }} NecesidadLona */
/** @typedef {{ codigo: string, descripcion: string, necesita: number, disponible: number, stock: number, reservado: number, reservadoPropio: number, ofs: string[], reservas?: { pedido: string, ml: number }[] }} FaltaLona */
/** @typedef {Pick<ReturnType<typeof import('./remolques/corte/index.js').generarCorteRemolques>['cortes'][number], 'material' | 'largo' | 'opcion' | 'elementos'> & { apartes?: { w: number }[] }} CorteStockRemolque */

const redondear = ml => Math.round(ml * 100) / 100;

/** ML de un corte: el rollo (con sus repeticiones) y lo que va a «CORTAR DE RESTOS», porque si no hay
 * resto se corta del rollo (Iván, 04/12/2026).
 * @param {{ largo: number, largoMaterial?: number, largoRestos?: number }} corte */
export const metrosDelCorte = ({ largo, largoMaterial, largoRestos }) => ((largoMaterial ?? largo) + (largoRestos ?? 0)) / 1000;

export const entregaStockLona = pedido =>
  pedido.entregaActual != null || entregasPedido(pedido).length ? numeroEntrega(pedido) : null;

/** @param {LineaLona[]} lineas @returns {NecesidadLona[]} */
export function necesidadesLona(lineas) {
  const porCodigo = new Map();
  for (const { ofs, origen, codigo, descripcion, ml, enRollo } of lineas) {
    if (!CODIGO_RPS.test(codigo) || !Number.isFinite(ml) || ml <= 0) continue;
    if (!porCodigo.has(codigo)) porCodigo.set(codigo, { codigo, descripcion: '', ml: 0, ofs: new Set(), origen, tramos: [], enRollos: false });
    const lona = porCodigo.get(codigo);
    lona.descripcion ||= descripcion || '';
    lona.ml += ml;
    lona.tramos.push(redondear(ml));
    lona.enRollos ||= Boolean(enRollo);
    for (const of of ofs.map(normalizeOf).filter(Boolean)) lona.ofs.add(of);
  }
  return [...porCodigo.values()].map(({ tramos, enRollos, ...lona }) => ({
    ...lona, ml: redondear(lona.ml), ofs: [...lona.ofs].sort(), ...(enRollos && { tramos }),
  }));
}

/** @typedef {{ code: string, metros?: number, reservado?: number, reservadoPropio?: number, disponible: number, mayorBobinaDisponible?: number, bobinasLibres?: number[], reservas?: { pedido: string, ml: number }[] }} StockCodigo */
/** La misma lona de otras marcas (domain/lonaSimple.js `lonasDelGrupo`).
 * @typedef {{ nombre: string | null, mismoAncho: string[], masAnchas: { codigo: string, ancho: number }[] }} GrupoLona */
/** @typedef {FaltaLona & { masAncha: { codigo: string, ancho: number, bobina: number } }} DudaAncho */

const soloElla = codigo => ({ nombre: null, mismoAncho: [codigo], masAnchas: [] });
// Lo que queda libre en la bobina mayor. Sin el dato (pruebas antiguas), el total.
const bobinaMayor = s => s?.mayorBobinaDisponible ?? s?.disponible ?? 0;

/** ¿Salen todos los rollos de las bobinas de una lona? Cada rollo, entero de una bobina; de una bobina pueden salir varios.
 * @param {number[]} tramos @param {number[]} bobinas */
export function cabenEnBobinas(tramos, bobinas) {
  const pendientes = [...tramos].sort((a, b) => b - a), libres = [...bobinas];
  // Del rollo más largo al más corto, probando todas las bobinas. Con tope: si no se aclara, mejor avisar de más.
  let intentos = 20000;
  const poner = k => {
    if (k === pendientes.length) return true;
    const probadas = new Set();
    for (const [i, libre] of libres.entries()) {
      if (libre + .001 < pendientes[k] || probadas.has(libre)) continue;
      if (intentos-- <= 0) return false;
      probadas.add(libre);
      libres[i] = libre - pendientes[k];
      if (poner(k + 1)) return true;
      libres[i] = libre;
    }
    return false;
  };
  return poner(0);
}

/** Cada lona del pedido tiene que salir de una sola bobina (Iván, 26/11/2026: «no se pueden
 * utilizar paños diferentes ni marcas diferentes en un mismo pedido»), de la marca que sea. Si se puso el largo del
 * rollo, de varias bobinas de la misma marca, una por cada rollo del corte (Iván, 22/12/2026).
 * Las lonas que son la misma (mismo nombre simple) se juntan antes de mirar.
 * - Llega si una bobina del mismo ancho tiene sitio para todo: no se avisa.
 * - Si no, pero llega una bobina más ancha: es una duda; quien pasa el pedido decide si avisar.
 * - Si no: falta. Lleva la cuenta del ancho pedido sumando todas sus marcas.
 * @param {NecesidadLona[]} necesidades @param {StockCodigo[]} stock @param {GrupoLona[]} [grupos] (uno por necesidad)
 * @returns {{ faltas: (FaltaLona & { bobinaMayor?: number })[], dudas: DudaAncho[] }} */
export function evaluarStockLona(necesidades, stock, grupos = []) {
  const porCodigo = new Map(stock.map(s => [s.code, s]));
  const juntas = new Map();
  necesidades.forEach((lona, i) => {
    const grupo = grupos[i] ?? soloElla(lona.codigo);
    const clave = grupo.nombre ?? `código ${lona.codigo}`;
    const junta = juntas.get(clave);
    if (!junta) {
      juntas.set(clave, { codigo: lona.codigo, descripcion: grupo.nombre ?? lona.descripcion, ml: lona.ml, ofs: new Set(lona.ofs), grupo, tramos: lona.tramos });
      return;
    }
    if (junta.tramos || lona.tramos) junta.tramos = [...junta.tramos ?? [junta.ml], ...lona.tramos ?? [lona.ml]];
    junta.ml = redondear(junta.ml + lona.ml);
    for (const of of lona.ofs) junta.ofs.add(of);
  });
  const faltas = [];
  const dudas = [];
  for (const { codigo, descripcion, ml, ofs, grupo, tramos } of juntas.values()) {
    const mismas = grupo.mismoAncho.map(c => porCodigo.get(c)).filter(Boolean);
    const mayor = Math.max(0, ...mismas.map(bobinaMayor));
    if (mayor >= ml) continue;
    const llegan = s => Boolean(tramos && s && cabenEnBobinas(tramos, s.bobinasLibres ?? [bobinaMayor(s)]));
    if (mismas.some(llegan)) continue;
    const suma = clave => redondear(mismas.reduce((total, s) => total + (s[clave] ?? 0), 0));
    const disponible = suma('disponible');
    // Lo reservado por cada otro pedido, sumando todas las marcas (para el correo a Compras).
    const porPedido = new Map();
    for (const s of mismas) for (const r of s.reservas ?? []) porPedido.set(r.pedido, redondear((porPedido.get(r.pedido) ?? 0) + r.ml));
    const reservas = [...porPedido].map(([pedido, metros]) => ({ pedido, ml: metros }))
      .sort((a, b) => b.ml - a.ml || a.pedido.localeCompare(b.pedido)).slice(0, 30);
    const falta = {
      codigo, descripcion, necesita: ml, stock: suma('metros'), reservado: suma('reservado'), reservadoPropio: suma('reservadoPropio'),
      disponible, ...(disponible >= ml && { bobinaMayor: redondear(mayor) }), ...(tramos && { tramos }), ...(reservas.length && { reservas }), ofs: [...ofs].sort(),
    };
    const ancha = grupo.masAnchas
      .map(({ codigo: otro, ancho }) => ({ codigo: otro, ancho, bobina: bobinaMayor(porCodigo.get(otro)) }))
      .filter(opcion => opcion.bobina >= ml || llegan(porCodigo.get(opcion.codigo)))
      .sort((a, b) => a.ancho - b.ancho || b.bobina - a.bobina)[0];
    if (ancha) dudas.push({ ...falta, masAncha: { ...ancha, bobina: redondear(ancha.bobina) } });
    else faltas.push(falta);
  }
  return { faltas, dudas };
}

/** @param {NecesidadLona[]} necesidades @param {StockCodigo[]} stock @param {GrupoLona[]} [grupos] */
export const faltasLona = (necesidades, stock, grupos) => evaluarStockLona(necesidades, stock, grupos).faltas;

/** Lo que recibe CoordinaOT (desde el 26/11/2026 acepta `reservas` y `bobinaMayor`): con
 * `bobinaMayor`, sumando llega y `disponible` es el total; lo que falta es una bobina con el largo.
 * @param {FaltaLona & { bobinaMayor?: number, tramos?: number[], reservas?: { pedido: string, ml: number }[] }} falta */
export function faltaParaCoordina({ tramos: _, ...falta }) {
  return { ...falta, descripcion: String(falta.descripcion ?? '').slice(0, 250) };
}

/** @param {{ order?: any, corteLona?: { toldos?: unknown[], ajustes?: Record<string, any>, ofStockSacos?: string } }} pedido
 * @param {ReturnType<typeof import('./materialesEntrega.js').materialesReserva>} materiales @returns {LineaLona[]} */
export function lineasLonaToldos({ order, corteLona }, materiales) {
  if (corteLona?.toldos?.length) {
    const { cortes } = generarCorteLona(order, { ajustes: corteLona.ajustes, ofStockSacos: corteLona.ofStockSacos ?? OF_STOCK_POR_DEFECTO });
    if (cortes.conSacos.length) return cortes.conSacos.flatMap(corte => {
      if (esCristalFaldon(corte.codigoTela)) return [];
      // El trazado de faldones no mide el consumo del rollo. Se aplican los paños verticales de la reserva.
      if (corte.sinAnidar) {
        const metros = new Map();
        for (const { of, ml } of corte.reservaTela) metros.set(of, (metros.get(of) ?? 0) + ml);
        return [...metros].map(([of, ml]) => ({
          codigo: corte.codigoTela, descripcion: corte.material, ofs: [of], origen: 'reserva', ml
        }));
      }
      const ofs = corte.colocadas.filter(p => !p.saco).map(p => p.of);
      return !ofs.length ? [] : [{
        codigo: corte.codigoTela, descripcion: corte.material, ml: metrosDelCorte(corte), ofs, origen: 'corte',
      }];
    });
  }
  return materiales.flatMap(({ of, codigo, cantidad }) => {
    const tela = CODIGO_RPS.test(codigo) && resolveFabric(codigo);
    return tela?.code === codigo ? [{ ofs: [of], codigo, descripcion: tela.description, ml: cantidad, origen: 'reserva' }] : [];
  });
}

/** @param {CorteStockRemolque[]} cortes
 * @param {Parameters<typeof codigoStockMaterial>[1]} materialesCatalogo @returns {LineaLona[]} */
export function lineasLonaRemolques(cortes, materialesCatalogo) {
  return cortes.flatMap(({ material, largo, opcion, elementos, apartes = [] }) => {
    if (opcion && !opcion.startsWith('OPCIÓN 1')) return [];
    const codigo = codigoStockMaterial(material, materialesCatalogo);
    // Las tiras y tapas que van aparte, para cortar de restos, también cuentan: si no hay resto, salen del rollo.
    const largoRestos = apartes.reduce((suma, aparte) => suma + aparte.w, 0);
    return codigo ? [{ ofs: elementos.map(e => e.of), codigo, descripcion: material, ml: metrosDelCorte({ largo, largoRestos }), origen: 'corte' }] : [];
  });
}

// Nombres del corte y bobinas del catálogo. El ancho también tiene que coincidir.
const bobinasPuertas = {
  'LAC900 AZUL 5002': 'LAC900AZ02P300',
  'LAC900 AZUL 5010': 'LAC900AZ10P300',
  'LAC900 BLANCO 9016': 'LAC900BLANP300',
  'LAC900 GRIS 7037': 'LAC900GROSP300',
  'LAC900 GRIS 7038': 'LAC900GR38P300',
  'LAC900 GRIS 9006': 'LAC900PL06P300',
  'LAC900 PLATA 9006': 'LAC900PL06P300',
  'LAC900 NEGRO 9005': 'LAC900NE05P300',
  'LAC900 ROJO 3002': 'LAC900RO02P300',
  'LAC650 VERDE 6026': 'LAC650VE26P300',
  'PVC G650 NEGRO': 'G650NEGRP250',
  'PVC ALPHA 580 GR NEGRO': 'ALPHANEGRP250',
  // Pendientes de confirmar:
  // 'LAC900 AMARILLO': 'LAC900AM03P300',
  // 'LAC900 BLANCO': 'LAC900BLANP300',
  // 'LAC900 NEGRO': 'LAC900NE05P300',
  // 'LAC900 IGNÍFUGA M2 ROJO 3002': 'PANAIGRO20P300',
  // 'LAC900 IGNÍFUGA M2 BLANCO': 'PANAIGBLANP300',
  // 'TENTALU PLATA/NEGRO': 'TENTALUP/NP250' (el corte usa 300 cm).
};

// Lo que en el nombre del corte va con la marca y no es color: «LAC900 IGNÍFUGA M2», «ALPHA 580 GR».
const PALABRA_DE_MARCA = /^(IGN[IÍ]FUGA|IGN|M2|B1|FR|GR)$/i;
const primeraPalabra = texto => String(texto ?? '').split(' ')[0];

/** «LAC900 BLANCO» en un rollo de 3000 mm, leído como lona simple (900, BLANCO, sin RAL, 300 AN).
 * null si no es una lona de PVC de las de siempre (TENTALU, LAC450…). */
function lonaDelCorte(nombre, anchoRollo) {
  const palabras = nombre.replace(/^PVC\s+/i, '').split(/\s+/).filter(Boolean);
  let marca = 1;
  while (marca < palabras.length && ((/\d/.test(palabras[marca]) && !/^\d{4}$/.test(palabras[marca])) || PALABRA_DE_MARCA.test(palabras[marca]))) marca++;
  if (marca >= palabras.length) return null;
  return leerLona(`LONA ${palabras.slice(0, marca).join(' ')} :${palabras.slice(marca).join(' ')} :${anchoRollo / 10}AN`);
}

/** Las lonas del catálogo que pueden ser la del corte, una por grupo (nombre simple). Con RAL, solo
 * ese RAL; sin RAL, todos los grupos de ese color. De cada grupo, la marca del nombre si la hay. */
function opcionesLonaCorte(nombre, anchoRollo) {
  const lona = lonaDelCorte(nombre, anchoRollo);
  if (!lona?.ancho) return [];
  const marca = primeraPalabra(nombre.replace(/^PVC\s+/i, '').toUpperCase());
  const grupos = new Map();
  for (const tela of activeFabrics()) {
    if (!CODIGO_RPS.test(tela.code)) continue;
    const otra = leerLona(tela.description, tela.width);
    if (!otra || otra.ancho !== lona.ancho || otra.gramaje !== lona.gramaje || otra.ignifuga !== lona.ignifuga) continue;
    if (lona.ral ? otra.ral !== lona.ral : primeraPalabra(otra.color) !== primeraPalabra(lona.color)) continue;
    const clave = claveLona(otra);
    if (!grupos.has(clave)) grupos.set(clave, { nombre: nombreLona(otra), telas: [] });
    grupos.get(clave).telas.push(tela);
  }
  return [...grupos.values()].map(({ nombre: simple, telas }) => {
    const porCodigo = [...telas].sort((a, b) => a.code.localeCompare(b.code));
    return { codigo: (porCodigo.find(t => t.description.toUpperCase().includes(marca)) ?? porCodigo[0]).code, nombre: simple };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Cada rollo principal con sus OF y las bobinas que le corresponden: la de la tabla o la del catálogo
 * con el mismo nombre; si no, las de su grupo de lonas (Iván, 26/11/2026). */
function rollosPuertas({ cortes }, ofsEntrega) {
  const seleccionadas = ofsEntrega && new Set(ofsEntrega);
  return cortes.flatMap(({ material, opcion, anchoRollo, largo, largoConsumo, largoRestos, colocadas, tramoRollo }) => {
    if (opcion !== 'principal') return [];
    const ofs = colocadas.filter(t => t.pieza.clase !== 'cristal').map(t => normalizeOf(t.pieza.of))
      .filter(of => of && (!seleccionadas || seleccionadas.has(of)));
    if (!ofs.length) return [];
    const nombre = material.replace(/\s*·\s*impresa$/i, '').trim();
    const clave = nombre.toUpperCase();
    const alias = Object.hasOwn(bobinasPuertas, clave) && bobinasPuertas[clave];
    const catalogada = resolveFabric(alias || nombre);
    const coincide = catalogada?.width * 10 === anchoRollo && (alias || catalogada.description === nombre);
    const opciones = coincide && CODIGO_RPS.test(catalogada.code)
      ? [{ codigo: catalogada.code, nombre: material }]
      : opcionesLonaCorte(nombre, anchoRollo);
    // System Dock dibuja cada tanda una vez: se gasta `largoConsumo` (todas las veces que se corta).
    return [{ ofs: [...new Set(ofs)], material, ml: metrosDelCorte({ largo, largoMaterial: largoConsumo, largoRestos }), opciones, enRollo: Boolean(tramoRollo) }];
  });
}

/** @param {Pick<ReturnType<typeof import('./puertas/corte.ts').generarCortePuertas>, 'cortes'>} resultadoCorte
 * @param {string[]} [ofsEntrega]
 * @returns {LineaLona[]}
 */
export function lineasLonaPuertas(resultadoCorte, ofsEntrega) {
  return rollosPuertas(resultadoCorte, ofsEntrega).flatMap(({ ofs, material, ml, opciones, enRollo }) =>
    opciones.length === 1 ? [{ ofs, codigo: opciones[0].codigo, descripcion: material, ml, origen: 'corte', ...(enRollo && { enRollo }) }] : []);
}

/** Rollos cuya lona puede ser de varios grupos («LAC900 AZUL» sin RAL: 5002 o 5010): el técnico elige
 * en la ventana. Los rollos del mismo material se suman.
 * @param {Pick<ReturnType<typeof import('./puertas/corte.ts').generarCortePuertas>, 'cortes'>} resultadoCorte
 * @param {string[]} [ofsEntrega]
 * @returns {{ descripcion: string, ml: number, ofs: string[], opciones: { codigo: string, nombre: string }[] }[]} */
export function lonasPorElegirPuertas(resultadoCorte, ofsEntrega) {
  const porMaterial = new Map();
  for (const { ofs, material, ml, opciones } of rollosPuertas(resultadoCorte, ofsEntrega)) {
    if (opciones.length < 2) continue;
    if (!porMaterial.has(material)) porMaterial.set(material, { descripcion: material, ml: 0, ofs: new Set(), opciones });
    const lona = porMaterial.get(material);
    lona.ml += ml;
    for (const of of ofs) lona.ofs.add(of);
  }
  return [...porMaterial.values()].map(lona => ({ ...lona, ml: redondear(lona.ml), ofs: [...lona.ofs] }));
}
