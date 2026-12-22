import type { AvisoPiscina, FormaPiscina, Punto } from './tipos.ts';

// Contornos en sentido antihorario: lo de fuera queda siempre a la derecha de cada lado.

const TOLERANCIA_CIERRE = 1;

export const letraEsquina = (i: number) => String.fromCharCode(65 + i);
export const distancia = ([ax, ay]: Punto, [bx, by]: Punto) => Math.hypot(bx - ax, by - ay);
export const largosLados = (puntos: Punto[]) => puntos.map((p, i) => distancia(p, puntos[(i + 1) % puntos.length]));
export const superficie = (puntos: Punto[]) => puntos.reduce((s, [x, y], i) => {
  const [x2, y2] = puntos[(i + 1) % puntos.length];
  return s + x * y2 - x2 * y;
}, 0) / 2;
export function caja(puntos: Punto[]) {
  const xs = puntos.map(p => p[0]), ys = puntos.map(p => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
export function girar(puntos: Punto[], grados: number): Punto[] {
  const a = grados * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return puntos.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}

const enCm = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1, useGrouping: false });
const error = (codigo: string, texto: string): { puntos: Punto[]; avisos: AvisoPiscina[] } => ({ puntos: [], avisos: [{ codigo, nivel: 'error', texto }] });

/** Las esquinas de la forma, con A en el origen y el lado AB hacia la derecha. */
export function contornoForma(forma: FormaPiscina): { puntos: Punto[]; avisos: AvisoPiscina[] } {
  if (forma.tipo === 'rectangulo') {
    const { largo, ancho } = forma;
    if (!(largo > 0 && ancho > 0)) return error('medidas', 'Escribe el largo y el ancho.');
    return { puntos: [[0, 0], [largo, 0], [largo, ancho], [0, ancho]], avisos: [] };
  }
  const { lados, diagonales } = forma, n = lados.length;
  if (n < 3) return error('lados', 'Un polígono necesita al menos tres lados.');
  const nombreLado = (i: number) => letraEsquina(i) + letraEsquina((i + 1) % n);
  const vacio = lados.findIndex(l => !(l > 0));
  if (vacio >= 0) return error('medidas', `Falta la medida del lado ${nombreLado(vacio)}.`);
  const medida = (a: number, b: number) => diagonales.find(d => d.medida > 0
    && ((d.desde === a && d.hasta === b) || (d.desde === b && d.hasta === a)))?.medida;

  // Un triángulo tras otro desde A: cada esquina sale de la anterior, de su lado y de su diagonal.
  const puntos: Punto[] = [[0, 0], [lados[0], 0]];
  let radio = lados[0], angulo = 0;
  for (let i = 2; i < n; i++) {
    const siguiente = i === n - 1 ? lados[n - 1] : medida(0, i);
    if (!siguiente) return error('diagonal', `Falta la diagonal ${letraEsquina(0)}${letraEsquina(i)}.`);
    const coseno = (radio ** 2 + siguiente ** 2 - lados[i - 1] ** 2) / (2 * radio * siguiente);
    if (Math.abs(coseno) >= 1) {
      return error('no-cierra', `El triángulo A${letraEsquina(i - 1)}${letraEsquina(i)} no cierra con esas medidas. Revisa el lado ${nombreLado(i - 1)} y las diagonales desde A.`);
    }
    angulo += Math.acos(coseno);
    puntos.push([siguiente * Math.cos(angulo), siguiente * Math.sin(angulo)]);
    radio = siguiente;
  }
  if (angulo >= 2 * Math.PI || seCruza(puntos)) {
    return error('se-cruza', 'Con esas medidas los lados se cruzan. Si la piscina tiene una esquina hacia dentro, llama A a esa esquina.');
  }

  const avisos: AvisoPiscina[] = [];
  for (const d of diagonales) {
    if (!(d.medida > 0) || !puntos[d.desde] || !puntos[d.hasta]) continue;
    const daria = distancia(puntos[d.desde], puntos[d.hasta]);
    if (Math.abs(daria - d.medida) <= TOLERANCIA_CIERRE) continue;
    avisos.push({ codigo: 'diagonal-no-cuadra', nivel: 'aviso', texto:
      `La diagonal ${letraEsquina(d.desde)}${letraEsquina(d.hasta)} medida (${enCm(d.medida)}) no cuadra con los lados: daría ${enCm(daria)}. Revisa los lados o la diagonal.` });
  }
  return { puntos, avisos };
}

function seCruza(puntos: Punto[]) {
  const n = puntos.length;
  const giro = (a: Punto, b: Punto, c: Punto) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = puntos[i], b = puntos[i + 1], c = puntos[j], d = puntos[(j + 1) % n];
    if (giro(a, b, c) !== giro(a, b, d) && giro(c, d, a) !== giro(c, d, b)) return true;
  }
  return false;
}

/** Cada lado se mueve en paralelo (positivo hacia fuera) y las esquinas se cierran donde se cortan. */
export function desplazar(puntos: Punto[], cuanto: number): Punto[] {
  const n = puntos.length;
  const rectas = puntos.map((p, i) => {
    const q = puntos[(i + 1) % n], l = distancia(p, q);
    const u: Punto = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    return { p: [p[0] + u[1] * cuanto, p[1] - u[0] * cuanto] as Punto, u };
  });
  return rectas.map((b, i) => {
    const a = rectas[(i + n - 1) % n];
    const cruz = a.u[0] * b.u[1] - a.u[1] * b.u[0];
    // Dos lados seguidos en línea recta no se cortan: vale el punto ya movido.
    if (Math.abs(cruz) < 1e-9) return b.p;
    const t = ((b.p[0] - a.p[0]) * b.u[1] - (b.p[1] - a.p[1]) * b.u[0]) / cruz;
    return [a.p[0] + a.u[0] * t, a.p[1] + a.u[1] * t];
  });
}
