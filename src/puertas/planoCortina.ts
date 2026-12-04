import { anchoArial, textoSeguro } from '../domain/corteLona/texto.js';
import { calcularCortina, esCortina, medidasCortina, notasCortina, numeroCortina, ollaosCortina, r, REGLAS_CORTINA, rotuloBorde, ruedasCortina } from './cortina.ts';
import type { LienzoEnrollable } from './planoEnrollable.ts';
import type { Puerta } from './tipos.ts';

const vacio = (): LienzoEnrollable => ({ lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [] });
const rect = (l: LienzoEnrollable, capa: string, x: number, y: number, w: number, h: number) =>
  l.polilineas.push({ capa, puntos: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], cerrada: true });
const texto = (l: LienzoEnrollable, valor: string, x: number, y: number, h: number, giro = 0) =>
  l.textos.push({ capa: 'texto', valor: textoSeguro(valor), x, y, h, centrado: true, ...(giro ? { giro } : {}) });
// Cada cota mide lo que dice su número (Iván, 17/11/2026).
const cota = (l: LienzoEnrollable, x1: number, y1: number, x2: number, y2: number, d: number, T: number) =>
  l.cotas.push({ capa: 'cotas', estilo: 'XERA 20', x1, y1, x2, y2, d, giro: x1 === x2 ? 90 : 0, valor: r(x1 === x2 ? Math.abs(y2 - y1) : Math.abs(x2 - x1)), alturaTexto: T / 100 });
const doblez = (l: LienzoEnrollable, x1: number, y1: number, x2: number, y2: number) =>
  l.lineas.push({ capa: 'DISCO2', x1, y1, x2, y2 });

function ajustarNotas(notas: string[], ancho: number, alto: number) {
  const lineas: string[] = [];
  for (const nota of notas) {
    let linea = '';
    for (const palabra of textoSeguro(nota).split(/\s+/)) {
      const junta = linea ? linea + ' ' + palabra : palabra;
      if (linea && anchoArial(junta, alto) > ancho) {
        lineas.push(linea);
        linea = palabra;
      } else linea = junta;
    }
    if (linea) lineas.push(linea);
  }
  return lineas;
}

/**
 * Una lona cortina como el plano de Jaime (AR.26.05591), vista por el derecho, en cm con el origen en la esquina de
 * abajo a la izquierda del corte: DISCO1 el corte, DISCO2 la terminada y el solape, ROTULADOR los ollaos, las ruedas
 * arriba con sus cotas, un rótulo por borde, la raya del empate y las notas.
 */
export function dibujarCortina(p: Puerta, letra?: string) {
  if (!esCortina(p)) throw new Error('Elige un modelo de cortina para dibujar la lona.');
  const l = vacio(), c = p.cortina;
  const m = c && medidasCortina(p);
  if (!c || !m || !(p.frente > 0 && m.ancho > 0 && m.caida > 0 && m.anchoCorte > 0 && m.altoCorte > 0)) {
    if (letra) texto(l, 'LONA ' + letra, 100, 25, 8);
    texto(l, c ? 'INDICA EL ANCHO Y LA CAÍDA DE LA LONA' : 'REVISA LA CONFIGURACIÓN DE LA CORTINA', 100, 0, 6);
    return { lienzo: l, zona: { x0: 0, x1: 200, y0: -20, y1: 45 } };
  }
  const b = c.bordes;
  const T = Math.max(6, Math.max(m.anchoCorte, m.altoCorte) / 45), x0 = b.izquierda.medida, y0 = b.abajo.medida;
  const derecha = r(x0 + m.ancho), arriba = r(y0 + m.caida);
  rect(l, 'DISCO1', 0, 0, m.anchoCorte, m.altoCorte);
  // La B.D. lleva solo la raya rosa de la terminada, sin la del doblez (Iván, 04/12/2026).
  rect(l, 'DISCO2', x0, y0, m.ancho, m.caida);
  // Solape de la unión, solo cuando se sumó (medida del hueco).
  if (c.medidaDe === 'hueco') for (const lado of ['izquierda', 'derecha'] as const) {
    if (!b[lado].lleva.includes('union')) continue;
    const x = r(lado === 'izquierda' ? x0 + c.solape : derecha - c.solape);
    if (c.solape > 0) doblez(l, x, y0, x, arriba);
  }
  for (const o of ollaosCortina(p)) l.circulos.push({ capa: 'ROTULADOR', x: x0 + o.x, y: y0 + o.y, r: REGLAS_CORTINA.radioOllao });
  // Ruedas: un pequeño rectángulo sobre el borde de arriba y la cadena de cotas desde los extremos.
  const ruedas = ruedasCortina(p);
  for (const x of ruedas) rect(l, 'referencias', x0 + x - 1.5, arriba, 3, 3);
  if (ruedas.length) {
    const puntos = [0, ...ruedas, m.ancho];
    for (let i = 0; i < puntos.length - 1; i++) {
      if (puntos[i + 1] > puntos[i]) cota(l, x0 + puntos[i], arriba, x0 + puntos[i + 1], arriba, arriba + 2.5 * T, T);
    }
  }
  // Cotas de la terminada; con solape, también lo que queda sin él.
  cota(l, x0, y0, x0, arriba, -2.5 * T, T);
  cota(l, x0, y0, derecha, y0, -3.5 * T, T);
  if (c.medidaDe === 'hueco' && c.solape > 0) {
    const izq = b.izquierda.lleva.includes('union') ? c.solape : 0, der = b.derecha.lleva.includes('union') ? c.solape : 0;
    if (izq) cota(l, x0, y0, x0 + izq, y0, -2 * T, T);
    if (izq || der) cota(l, x0 + izq, y0, derecha - der, y0, -2 * T, T);
    if (der) cota(l, derecha - der, y0, derecha, y0, -2 * T, T);
  }
  // Un rótulo por borde, por fuera del corte.
  const centro = m.anchoCorte / 2;
  texto(l, rotuloBorde(p, 'arriba'), centro, m.altoCorte + 5 * T, T);
  texto(l, rotuloBorde(p, 'abajo'), m.anchoCorte / 2, -5.5 * T, T);
  for (const lado of ['izquierda', 'derecha'] as const) {
    const rotulo = rotuloBorde(p, lado);
    const x = lado === 'izquierda' ? -4.5 * T : m.anchoCorte + 2 * T;
    texto(l, rotulo, x, m.altoCorte / 2, Math.min(T, m.altoCorte / anchoArial(rotulo, 1)), 90);
  }
  // Empate: dos rayas donde se pisan la lona y la tira (05591), en otro color que la terminada, en «ejes» como en
  // los toldos (Iván, 04/12/2026), y los mininúmeros de rotulador en las esquinas, una vez por sitio.
  const calculo = calcularCortina(p), empate = calculo.uniones[0];
  if (empate) {
    for (const y of [empate.altura, r(empate.altura + empate.solape)]) l.lineas.push({ capa: 'ejes', x1: 0, y1: y, x2: m.anchoCorte, y2: y });
    const escritos = new Set<string>();
    for (const pieza of calculo.piezas) {
      const oy = pieza.nombre === 'Lona' ? 0 : empate.altura;
      for (const u of pieza.unionesCorte ?? []) {
        const x = r(u.x), y = r(oy + u.y), clave = `${u.numero}:${x}:${y}`;
        if (escritos.has(clave)) continue;
        escritos.add(clave);
        l.textos.push({ capa: 'ROTULADOR', valor: `${(letra || 'A').toLowerCase()}${u.numero}`, x, y, h: 1, centrado: true, ...(u.giro ? { giro: u.giro } : {}) });
      }
    }
    texto(l, `EMPATE ${numeroCortina(empate.solape)} CM`, centro, empate.altura - 2.5 * T, T);
    if (letra) {
      texto(l, letra + '1', centro, empate.altura / 2, 1.5 * T);
      texto(l, letra + '2', centro, (p.rollo + m.altoCorte) / 2, 1.5 * T);
    }
  }
  if (letra) texto(l, 'LONA ' + letra, centro, m.altoCorte + 7 * T, 1.25 * T);
  texto(l, 'VISTA POR EL DERECHO', centro, -8 * T, 0.9 * T);
  const margenIzq = -7 * T, margenDer = m.anchoCorte + 5 * T;
  const altoNota = 0.72 * T;
  const notas = ajustarNotas(notasCortina(p), margenDer - margenIzq - 2 * T, altoNota);
  notas.forEach((valor, i) => l.textos.push({ capa: 'texto', valor, x: margenIzq + T, y: -10.5 * T - i * 1.6 * T, h: altoNota }));
  return { lienzo: l, zona: { x0: margenIzq, x1: margenDer, y0: -12 * T - notas.length * 1.6 * T, y1: m.altoCorte + 9 * T } };
}
