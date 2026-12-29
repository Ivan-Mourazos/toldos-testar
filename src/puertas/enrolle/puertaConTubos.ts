import { fichaPorId, usaCotasCliente } from '../clientes.ts';
import { sacoPuerta } from '../saco.ts';
import { engordeDelRollo, marcasDesdeCotasTgm, type EnrolleTgm } from '../tgm.ts';
import type { Puerta } from '../tipos.ts';
import { rotuloEntradas, tuboDeEntrada } from '../tuboEt.ts';
import { colocarTubos } from './colocar.ts';

/** Lo que la hoja de estos clientes no dice y hace falta para enrollar. En mm. */
export interface TubosSupuestos { diametroEnrolle: number; diametroTubo: number }

const decima = (x: number) => Math.round(x * 10) / 10;

/** Enrollables con los tubos puestos por la hoja del cliente: se comprueban con el mismo cálculo que TGM y
 * Alvarellos, pero sin moverlos ni tocar el despiece. */
export function admiteEnrolle(p: Puerta): boolean {
  return p.modelo === 'PUERTAENR' && !p.araujo && (!p.tgm || usaCotasCliente(p));
}

/** El mismo tubo que enseña el dibujo realista: el escrito a mano, el del plano o el más grueso de la hoja. Y el tubo de enrolle de la ficha de TGM, mientras no se escriba otro. */
export function tubosSupuestos(p: Puerta): TubosSupuestos {
  const base = fichaPorId('tgm')!.enrolle!;
  const delCliente = p.belts || p.puertasluz || p.santapau;
  const tubos = p.entradas.map(e => delCliente && e.alto > 0 ? tuboDeEntrada(e.alto, rotuloEntradas(p), p.tuboEt).tubo?.diametro ?? e.diametro
    : p.tgm && p.tuboEt ? p.tuboEt.diametro : e.diametro);
  return { diametroEnrolle: base.diametroEnrolle, diametroTubo: Math.max(0, ...tubos) || base.diametroTubo };
}

export function enrolleConTubos(p: Puerta, tubos: TubosSupuestos = tubosSupuestos(p)): EnrolleTgm | null {
  if (!admiteEnrolle(p) || !(p.frente > 0) || !(p.alto > 0) || !(tubos.diametroEnrolle > 0) || !(tubos.diametroTubo > 0)) return null;
  const conSaco = !p.enrollable.sinSaco;
  // Puertas genéricas sin saco: el tubo del cierre también se enrolla, aunque no lleva E.T. en la lista.
  const cierre = p.tgm?.cotasHoja && !conSaco ? marcasDesdeCotasTgm(p, p.tgm.cotasHoja)?.at(-1) : undefined;
  const largo = cierre ?? decima((p.alto - (conSaco ? sacoPuerta(p).rematado : 0)) * 10);
  const entradas = p.entradas.filter(e => e.altura > 0 && e.altura < p.alto).sort((a, b) => b.altura - a.altura);
  const marcas = [...entradas.map(e => decima((p.alto - e.altura) * 10)), ...(cierre === undefined ? [] : [cierre])];
  if (!marcas.length || !(largo > 0) || marcas.some((m, i) => m > largo || i > 0 && m <= marcas[i - 1])) return null;
  const { grosor: grosorLona, engordeMinimo, tolerancia, soldaduraEntrada, margen, desvio, ...ficha } = fichaPorId('tgm')!.enrolle!;
  const { grosor, engorde } = engordeDelRollo(grosorLona, engordeMinimo, ficha.engorde);
  const anchoEt = Math.min(...entradas.map(e => e.alto), ...(entradas.length ? [] : [p.tgm!.anchoEt]));
  const cfg = { ...tubos, grosor, altoPerfil: 0, anchoPerfil: 0, conFunda: true, mediaEntrada: Math.max(0, anchoEt * 5 - soldaduraEntrada) };
  const ajustes = { margen, desvio, anguloPerfil: 0, engorde, tolerancia };
  return { cfg, grosorLona, ajustes, largo, conSaco, altoLona: p.alto, anchoEt, cierreBajo: p.enrollable.cierreBajo ?? anchoEt, ultimoFijo: cierre !== undefined,
    colocacion: colocarTubos(cfg, ajustes, { largo, nTubos: marcas.length, conSaco, manual: marcas }) };
}
