import type { AvisoPuerta, Puerta, ResultadoPuerta } from './tipos.ts';

/**
 * Saco de abajo suelto, sin la puerta (Iván, 11/12/2026, AR2605880: «no estaría mal poder hacer el saco solo»).
 * Se calcula, dibuja y corta con las mismas reglas del saco de su modelo: por dentro se monta una puerta ciega de
 * relleno y solo se queda el saco. El alto de la puerta no cuenta.
 */
export const ALTO_PUERTA_DEL_SACO = 300;

/** Solo las puertas con el motor de Portanova y las generales; los clientes con plano propio, no. */
export const admiteSoloSaco = (p: Puerta) => (p.modelo === 'PUERTAENR' || p.modelo === 'PUERTAPLE' || p.modelo === 'PUERTAUTO')
  && !p.araujo && !p.santapau && !p.belts && !p.puertasluz && !p.tgm && !p.abrigo;

export const esSoloSaco = (p: Puerta) => Boolean(p.soloSaco) && admiteSoloSaco(p);

/** La puerta ciega de relleno: el mismo modelo, frente, saco y lona del saco, sin E.T., ventanas ni bolsillo. */
export function puertaDelSaco(p: Puerta): Puerta {
  const H = ALTO_PUERTA_DEL_SACO, pie = 50;
  return {
    ...p, soloSaco: false, alto: H, ventanas: [], bolsillo: false, observaciones: '', articuloOrigen: '',
    notaPlano: p.notaPlano ?? '', ventanasConfirmadas: true,
    material: p.material.trim() || p.materialSaco, color: p.color.trim() || '-', rollo: p.rollo || p.rolloSaco,
    entradas: p.modelo === 'PUERTAPLE' ? [{ diametro: 30, largo: p.frente, alto: 12, huecos: [], altura: pie }] : [],
    enrollable: { ...p.enrollable, T: 0, D: 0, ventanales: [], ventanasPequenas: false, sinVentanal: true, empates: [],
      sinSaco: false, sinEtArriba: undefined, sinEtAbajo: undefined },
    apilable: { ...p.apilable, pie, pasos: [], cabecera: H - pie, doble: false, sueloInclinado: undefined, ventanales: [], empates: null },
    autorreparable: { ...p.autorreparable, empates: [] },
  };
}

/** Los avisos que tienen que ver con el saco; los de la puerta de relleno sobran. */
const AVISOS_DEL_SACO = new Set(['MODELO', 'SACO', 'MEDIDAS', 'CANTIDAD', 'SIN_OF', 'ESCUADRADO', 'CLIENTE_SIN_REGLAS',
  'PIEZA', 'ROLLO_MATERIAL', 'NO_CABE', 'MATERIAL', 'RADIO', 'UNION_MARCA']);

export function quedarseConElSaco(r: ResultadoPuerta, p: Puerta): ResultadoPuerta {
  const piezas = r.piezas.filter(x => x.clase === 'saco');
  const avisos: AvisoPuerta[] = r.avisos.filter(a => AVISOS_DEL_SACO.has(a.codigo) && !(a.codigo === 'MATERIAL' && !a.texto.includes(':')))
    .map(a => a.codigo === 'MEDIDAS' ? { ...a, texto: 'Falta el frente del saco (en mm).' }
      : a.codigo === 'MODELO' ? { ...a, texto: 'Falta marcar «Confirmado con el pedido»: comprueba el modelo, el frente y el saco.' } : a);
  if (!p.materialSaco.trim()) avisos.push({ codigo: 'MATERIAL', nivel: 'error', texto: 'Falta el material del saco (en «Otros ajustes»).' });
  return { ...r, piezas, empates: [], uniones: [], bolsillo: null, avisos };
}

/** La lona del saco como se lee en el plano: el amarillo con franjas negras, «AMARILLO/NEGRO» (Iván, 01/12/2026). */
export const materialSacoVisible = (p: Puerta) => p.sacoDiagonalesAmarillas
  ? p.materialSaco.replace(/(NEGRO|AMARILLO)\s*$/i, 'AMARILLO/NEGRO') : p.materialSaco;

/** Lo que se lee del material en el plano y en el cajetín. */
export const materialVisible = (p: Puerta) => esSoloSaco(p) ? materialSacoVisible(p) : `${p.material} ${p.color}`;
