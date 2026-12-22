import type { CortePuertas } from './tipos.ts';

export const AVISO_OPCIONES = 'CORTAR SOLO UNA DE LAS DOS OPCIONES';
export const TODO_EN_ROLLO = 'OPCIÓN 1 · TODO EN EL ROLLO';
export const CON_RESTOS = 'OPCIÓN 2 · CON RESTOS';
export const COLOR_OPCIONES = 23; // Teja, distinto de las capas de herramientas.
// Los avisos de opción, lo más grandes que se pueda y con aire entre cortes (Iván, 16/12/2026). En mm de lona:
// a la escala habitual del plano (1:100) salen a unos 3 mm, con renglones que no se tocan.
const ALTO_AVISO_MM = 320;
const PASO_AVISOS_MM = 520;
// Hueco entre el último aviso y el título del material, para que no se lean juntos.
const AIRE_BAJO_AVISOS_MM = 620;
/** Aire sobre los avisos en el plano, en cm, para que no se peguen al corte de encima. */
export const AIRE_SOBRE_AVISOS_CM = 30;
/** En papel, los avisos pueden pasar del tope de 2 mm del resto de textos del corte. */
export const ALTURAS_AVISO_PAPEL = [4, 3.6, 3.2, 2.8, 2.4];
/** Separación mínima en papel, en mm, entre un aviso y cualquier otro texto. */
export const AIRE_AVISO_PAPEL_MM = .8;

const ml = (mm: number) => (mm / 1000).toFixed(2).replace('.', ',');

// Las dos opciones dicen lo mismo: que son opciones y los ML de rollo. Sin «ahorra» ni el resto que hace falta: el
// bloque «CORTAR DE RESTOS» ya lleva sus cotas (Iván, 16/12/2026).
export function rotularOpciones(todo: CortePuertas, restos: CortePuertas,
  titulos: readonly [string, string] = [TODO_EN_ROLLO, CON_RESTOS]) {
  restos.opcion = 'con-restos';
  for (const c of [todo, restos]) {
    const lineas = [AVISO_OPCIONES, titulos[c === todo ? 0 : 1], `${ml(c.largo)} ML DE ROLLO`];
    const techo = Math.max(0, ...c.entidades.textos.map(t => t.y + t.h));
    lineas.forEach((valor, i) => {
      // La misma letra en todos los renglones, aunque pasen del largo del corte: la ventana del plano se ensancha.
      c.entidades.textos.push({ capa: 'texto', valor, x: 0, h: ALTO_AVISO_MM,
        y: techo + AIRE_BAJO_AVISOS_MM + (lineas.length - 1 - i) * PASO_AVISOS_MM, color: COLOR_OPCIONES });
    });
  }
}

export const tieneOpciones = (c: CortePuertas) => c.entidades.textos.some(t => t.valor === AVISO_OPCIONES);

export function esAvisoOpcion(valor: string) {
  return valor === AVISO_OPCIONES || /^OPCIÓN [12] · .+$/u.test(valor) || /^[\d,]+ ML DE ROLLO$/.test(valor);
}

// Los escritores comunes y la extracción del DWG no transportan el color de TEXT.
// Restituirlo solo en los avisos de opción, tanto en el modelo como en el papel.
export function colorOpcionesDxf(dxf: string): string {
  if (!dxf.includes(AVISO_OPCIONES)) return dxf;
  return dxf.replace(/^ {2}0\r?\nM?TEXT\r?\n[\s\S]*?(?=^ {2}0\r?$)/gm, entidad => {
    const valor = /^ {2}1\r?\n([^\r\n]*)/m.exec(entidad)?.[1];
    if (!valor || !/^ {2}8\r?\ntexto\r?$/m.test(entidad)) return entidad;
    if (!esAvisoOpcion(valor)) return entidad;
    return entidad.replace(/(^ {2}8\r?\ntexto(\r?\n))(?: 62\r?\n *\d+\r?\n)?/m, `$1 62$2${COLOR_OPCIONES}$2`);
  });
}
