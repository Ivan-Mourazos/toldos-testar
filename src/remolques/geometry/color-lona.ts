import { aplicarValor, VALOR_PLANO } from "./tono.ts";

/**
 * Un color por plano del dibujo, no por nombre de material. `cubiertaLejana`
 * es la vertiente que queda al otro lado de la cumbrera, que recibe menos luz
 * que la cercana.
 */
export interface ColoresLona {
  cubierta: string;
  cubiertaLejana: string;
  frontal: string;
  lateral: string;
}

const COLORES_RAL: Record<string, string> = {
  "1003": "#f2a900",
  "1013": "#e9e5ce",
  "1014": "#ded09f",
  "1018": "#f3e03b",
  "2004": "#e25303",
  "3002": "#a72920",
  "5015": "#2874b2",
  "6024": "#008351",
  "6026": "#005f4e",
  "7037": "#7a888e",
  "7038": "#b5b8b1",
  "9005": "#1d2025",
  "9010": "#f4f4f0",
};

const COLORES_NOMBRE: Array<[RegExp, string]> = [
  [/AZUL EUROPA/, "#24466f"],
  [/AZUL CLARO|AZUL/, "#2874b2"],
  [/AMARILLO/, "#f2b705"],
  [/BURDEOS/, "#702f43"],
  [/ARENA/, "#c7ad7f"],
  [/CREMA|MARFIL/, "#e5d9b6"],
  [/MARR[OÓ]N/, "#704a2f"],
  [/NARANJA/, "#e85d04"],
  [/NEGRO/, "#252a31"],
  [/PLATA/, "#aab2ba"],
  [/ROJO/, "#b82b2f"],
  [/VERDE/, "#147a52"],
  [/GRIS.*OSCURO/, "#657079"],
  [/GRIS/, "#aeb4b2"],
  [/BLANCO/, "#f4f4f0"],
];

const NEUTRO = "#9aa8b5";

export function colorBaseMaterial(material: string): string {
  const texto = material.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const ral = Object.keys(COLORES_RAL).find((codigo) => texto.includes(codigo));
  if (ral) return COLORES_RAL[ral];
  return COLORES_NOMBRE.find(([patron]) => patron.test(texto))?.[1] ?? NEUTRO;
}

/**
 * El material aporta el tono; la cara aporta el valor. Antes se mezclaba el
 * color base con blanco o negro en proporciones fijas, así que la claridad
 * final dependía del material: una lona negra salía oscura entera y el volumen
 * se perdía al imprimir en gris.
 */
export function coloresMaterial(material: string): ColoresLona {
  const base = colorBaseMaterial(material);
  return {
    cubierta: aplicarValor(base, VALOR_PLANO.cubierta),
    // Entre la cubierta y el frontal: la vertiente lejana pierde luz pero
    // sigue siendo cubierta.
    cubiertaLejana: aplicarValor(base, (VALOR_PLANO.cubierta + VALOR_PLANO.frontal) / 2),
    frontal: aplicarValor(base, VALOR_PLANO.frontal),
    lateral: aplicarValor(base, VALOR_PLANO.lateral),
  };
}

/** Tinta clara u oscura para escribir encima de un color. Con la luz del dibujo, la lona se ve algo más clara que su color. */
export function tintaSobre(color: string): 'clara' | 'oscura' {
  const lineal = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lineal[0] + 0.7152 * lineal[1] + 0.0722 * lineal[2] > 0.2 ? 'oscura' : 'clara';
}
