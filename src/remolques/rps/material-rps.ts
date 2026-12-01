import type { Material } from "../calc/materiales-seed.ts";
import type { LineaPedidoRps } from "./types.ts";
import { opcionesSimples } from "../stockMaterial.ts";

const normalizar = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^A-Z0-9]+/gi, " ")
  .trim()
  .toLocaleUpperCase("es-ES");

/** Ignífuga: VIP-FR, «IGNÍFUGA», «FIRE»… Solo se propone si la línea lo pide o no hay otra. */
const esIgnifuga = (texto: string) => /\b(?:FR|IGNIFUG\w*|FIRE\w*|M1)\b/.test(normalizar(texto));

/** Lona compatible con gramaje/color de RPS: la de la bobina con más stock en Arzúa, por su nombre simple. */
export function materialPreferidoRps(linea: LineaPedidoRps, materiales: Material[]): string {
  const { gramaje, color } = linea.materialRps;
  if (!color) return "";
  const tokens = normalizar(color).split(" ")
    .filter((token) => token.length >= 3 || /^\d{3,4}$/.test(token));
  // Con número RAL manda el número: «GRIS OSCURO 7037» es la misma lona que «GRIS 7037» (AR2605823).
  const numeros = tokens.filter((token) => /^\d{3,4}$/.test(token));
  const tokensColor = numeros.length ? numeros : tokens;
  const compatibles = materiales.filter((material) => {
    const nombre = normalizar(material.nombre);
    if (gramaje && !nombre.includes(String(gramaje))) return false;
    return tokensColor.every((token) => nombre.includes(token));
  });
  const pideIgnifuga = esIgnifuga(`${linea.detalle ?? ""} ${linea.materialRps.texto ?? ""}`);
  const normales = compatibles.filter((material) => !esIgnifuga(material.nombre));
  const ignifugas = compatibles.filter((material) => esIgnifuga(material.nombre));
  const candidatas = pideIgnifuga ? (ignifugas.length ? ignifugas : compatibles) : (normales.length ? normales : compatibles);
  if (candidatas.length === 0) return "";
  candidatas.sort((a, b) => {
    const stockA = a.stockArzua == null ? Number.NEGATIVE_INFINITY : Number(a.stockArzua);
    const stockB = b.stockArzua == null ? Number.NEGATIVE_INFINITY : Number(b.stockArzua);
    return stockB - stockA || a.nombre.localeCompare(b.nombre, "es");
  });
  // Se propone el nombre simple de esa lona (todas las marcas), como en el buscador.
  const elegida = candidatas[0];
  return opcionesSimples(materiales).find((o) => o.marcas?.some((m) => m.codigoBobina === elegida.codigoBobina))?.nombre ?? elegida.nombre;
}

