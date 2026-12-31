import { escribirDxf2004 } from './dxfCorte.js';
import { anchoArial } from './texto.js';

const metros = mm => (mm / 1000).toLocaleString('es-ES', { maximumFractionDigits: 3 });

/**
 * Los rótulos de cada opción, de abajo arriba: los mismos en el DXF de la máquina y en el recuadro CORTE del plano, con
 * las palabras de puertas (src/puertas/opcionesRestos.ts).
 */
export const rotulosOpcion = (corte, indice) => [
  `OPCIÓN ${indice + 1} · ${indice ? 'CON RESTOS' : `TODO EN EL ROLLO${corte.sacos?.length ? ' · CON SACOS' : ''}`} · ${metros(corte.largoMaterial ?? corte.largo)} M`,
  'CORTAR SOLO UNA DE LAS DOS OPCIONES'
];
/** Lo que sube cada línea del rótulo de la opción, en mm. */
export const PASO_ROTULO_OPCION = 250;

// Un solo DXF por pedido con todas las telas, una encima de otra (Iván, 22/10/2026: en la máquina hay un
// técnico que elige el corte, así que las dos opciones van en el mismo archivo). Una tela con alternativa
// lleva sus dos opciones seguidas y rotuladas; la bamba sola, una vez. La clave incluye el ancho porque un
// mismo código puede venir en rollos distintos.
export function archivoCorte(cortes, pedido) {
  if (!cortes.conSacos.length) return null;
  const dibujo = { lineas: [], textos: [], arcos: [], circulos: [] };
  let siguiente = 0;
  const alcance = t => t.giro ? anchoArial(t.valor, t.h) : t.h;
  const apilar = (corte, rotulos = []) => {
    const { lineas, textos } = corte.dibujo;
    // Se reserva espacio para cabeceras y avisos de restos, además de todo el ancho del rollo.
    const abajo = Math.min(0, ...lineas.flatMap(l => [l.y1, l.y2]), ...textos.map(t => t.y - alcance(t)));
    const arriba = Math.max(corte.anchoRollo, ...lineas.flatMap(l => [l.y1, l.y2]), ...textos.map(t => t.y + alcance(t)));
    const dy = siguiente - abajo;
    dibujo.lineas.push(...lineas.map(l => ({ ...l, y1: l.y1 + dy, y2: l.y2 + dy })));
    dibujo.textos.push(...textos.map(t => ({ ...t, y: t.y + dy })));
    // Iván, 28/10/2026: el archivo final del corte conserva los arcos reales de los embudos.
    dibujo.arcos.push(...(corte.dibujo.arcos ?? []).map(a => ({ ...a, y: a.y + dy })));
    dibujo.circulos.push(...(corte.dibujo.circulos ?? []).map(c => ({ ...c, y: c.y + dy })));
    let techo = arriba + dy;
    for (const valor of rotulos) {
      dibujo.textos.push({ capa: 'texto', x: 0, y: techo + PASO_ROTULO_OPCION, h: 150, valor });
      techo += PASO_ROTULO_OPCION;
    }
    if (rotulos.length) techo += 150;
    siguiente = techo + 1000;
  };
  for (const corte of cortes.conSacos) {
    const separado = !corte.sinAnidar && cortes.trozoSeparado?.find(o => o.codigoTela === corte.codigoTela && o.anchoRollo === corte.anchoRollo);
    apilar(corte, separado ? rotulosOpcion(corte, 0) : []);
    if (separado) apilar(separado, rotulosOpcion(separado, 1));
  }
  return { filename: `${pedido}.dxf`, dibujo, dxf: escribirDxf2004(dibujo) };
}
