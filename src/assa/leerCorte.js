// Lectura del corte real, sin consultar medidas esperadas ni el generador.
import { codigoAssa } from './codigos.js';
import { familiaTunel } from './tuneles.js';

export { codigoAssa };

const EPS = 0.01;
const cerca = (a, b) => Math.abs(a - b) < EPS;
const red = n => Math.round(n * 1000) / 1000;

export function extraerPanos(modelo, { distanciaRotulo: distanciaMaxima = 700, altoMaximo = 1100 } = {}) {
  const discos = modelo.filter(p => !p.deCota && p.tipo === 'raya' && p.capa === 'DISCO1' && !p.curva);
  // Dos paños unidos a lo largo, con una raya de rotulador entre ellos, para envarillar dos de un golpe y separarlos
  // después (Tamara, 28/10/2026; LOTE 31-10: 0034 de 8020 = 2 × 4010). Esa raya cruza la fila entera, justo en medio (las
  // marcas de dentro del paño son cortas). El paño doble se lee entero y después se parte en dos.
  const uniones = modelo.filter(p => !p.deCota && p.tipo === 'raya' && p.capa === 'ROTULADOR' && !p.curva && cerca(p.a[0], p.b[0]) && Math.abs(p.a[1] - p.b[1]) >= 500)
    .map(p => ({ x: p.a[0], y0: Math.min(p.a[1], p.b[1]), y1: Math.max(p.a[1], p.b[1]), union: true }));
  // La raya de un paño doble va en dos tramos que se tocan en la unión: para leerlo entero, se juntan ahí.
  const tramos = discos.filter(p => cerca(p.a[1], p.b[1]) && Math.abs(p.a[0] - p.b[0]) > 2000)
    .map(p => ({ x0: Math.min(p.a[0], p.b[0]), x1: Math.max(p.a[0], p.b[0]), y: p.a[1] })).sort((p, q) => p.y - q.y || p.x0 - q.x0);
  const hs = [];
  for (const t of tramos) {
    const previo = hs.at(-1);
    if (previo && cerca(previo.y, t.y) && cerca(previo.x1, t.x0) && uniones.some(u => cerca(u.x, t.x0) && u.y0 <= t.y + EPS && u.y1 >= t.y - EPS)) previo.x1 = t.x1;
    else hs.push({ ...t });
  }
  const vs = discos.filter(p => cerca(p.a[0], p.b[0]) && Math.abs(p.a[1] - p.b[1]) >= 100)
    .map(p => ({ x: p.a[0], y0: Math.min(p.a[1], p.b[1]), y1: Math.max(p.a[1], p.b[1]) }));
  const titulos = modelo.filter(p => p.tipo === 'texto' && !p.deCota && codigoAssa(p.valor));
  const cubre = (h, x0, x1) => h.x0 <= x0 + EPS && h.x1 >= x1 - EPS;
  // El extremo superior de dos costados también puede terminar en el orillo.
  // No se presupone que el borde sin cortar sea siempre el de abajo.
  const techos = [...hs];
  for (const v of vs) {
    const finales = vs.filter(q => cerca(q.y1, v.y1)).sort((a, b) => a.x - b.x);
    const i = finales.indexOf(v), siguiente = finales[i + 1];
    if (siguiente && siguiente.x - v.x > 2000 && !hs.some(h => cerca(h.y, v.y1) && cubre(h, v.x, siguiente.x))) {
      techos.push({ x0: v.x, x1: siguiente.x, y: v.y1, orillo: true });
    }
  }
  const panos = [], vistos = new Set();
  for (const h of techos) {
    // Los costados fijan la longitud del paño. La horizontal puede prolongarse
    // para cortar también una suelta más larga que comparte este borde.
    const lados = vs.filter(v => v.x >= h.x0 - EPS && v.x <= h.x1 + EPS && h.y - v.y0 >= 100 - EPS && v.y1 >= h.y - EPS)
      .sort((a, b) => a.x - b.x);
    const columnas = lados.filter((v, i) => !i || !cerca(v.x, lados[i - 1].x));
    for (let i = 1; i < columnas.length; i++) {
      const a = columnas[i - 1], b = columnas[i], x0 = a.x, x1 = b.x, y1 = h.y;
      if (x1 - x0 <= 2000) continue;
      const limites = [a.y0, b.y0, ...hs.filter(q => q.y < y1 - EPS && cubre(q, x0, x1)).map(q => q.y)];
      const y0 = Math.max(...limites);
      if (y1 - y0 < 100 || y1 - y0 > altoMaximo) continue;
      if (h.orillo && !hs.some(q => cerca(q.y, y0) && cubre(q, x0, x1))) continue;
      const clave = [x0, x1, y0, y1].map(red).join('|');
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      const margen = (y1 - y0) * 0.1;
      // La raya puede empezar o acabar un poco dentro del paño (en el 31-10, 2 cm por encima del orillo).
      // Se admiten parejas (2) y tiras triples (3, p. ej. 420102-0021 en 21-06-2025 y 03-10-2026).
      const unionEn = x => uniones.find(v => Math.abs(v.x - x) < 1 && v.y0 <= y0 + margen + EPS && v.y1 >= y1 - margen - EPS);
      const cortes = [2, 3].map(n => {
        if ((x1 - x0) / n <= 2000) return null;
        const us = Array.from({ length: n - 1 }, (_, k) => unionEn(x0 + (k + 1) * (x1 - x0) / n));
        return us.every(Boolean) ? [x0, ...us.map(u => u.x), x1] : null;
      }).find(Boolean);
      if (cortes) {
        const orilloSuperior = !!h.orillo, orilloInferior = !hs.some(q => cerca(q.y, y0) && cubre(q, x0, x1));
        for (let k = 0; k < cortes.length - 1; k++) {
          const a = cortes[k], b = cortes[k + 1];
          const u = [k > 0 ? cortes[k] : null, k < cortes.length - 2 ? cortes[k + 1] : null].filter(v => v !== null);
          panos.push({ caja: { x0: a, x1: b, y0, y1 }, medidasMm: [red(b - a), red(y1 - y0)], uniones: u,
            tira: { x0, x1 }, orilloSuperior, orilloInferior });
        }
        continue;
      }
      panos.push({ caja: { x0, x1, y0, y1 }, medidasMm: [red(x1 - x0), red(y1 - y0)], uniones: [],
        orilloSuperior: !!h.orillo, orilloInferior: !hs.some(q => cerca(q.y, y0) && cubre(q, x0, x1)) });
    }
  }
  const vecinos = p => panos.filter(q => q !== p && cerca(q.caja.x0, p.caja.x0) && (cerca(q.caja.y1, p.caja.y0) || cerca(q.caja.y0, p.caja.y1)));
  const llegaAlOrillo = (p, vistos = new Set()) => {
    if (p.orilloInferior || p.orilloSuperior) return true;
    if (vistos.has(p)) return false;
    vistos.add(p);
    return vecinos(p).some(q => llegaAlOrillo(q, vistos));
  };
  for (const p of panos) p.orilloDelConjunto = llegaAlOrillo(p);
  const grupos = new Map(), grupoDe = new Map();
  for (const p of [...panos].sort((a, b) => a.caja.x0 - b.caja.x0 || a.caja.y0 - b.caja.y0)) {
    // El siguiente de una tira unida (de 2 o 3 paños) va con el de su izquierda: mismo rótulo y mismas repeticiones.
    const pareja = p.uniones.some(x => cerca(x, p.caja.x0)) && panos.find(q => cerca(q.caja.x1, p.caja.x0) && cerca(q.caja.y0, p.caja.y0) && cerca(q.caja.y1, p.caja.y1));
    if (pareja && grupoDe.has(pareja)) { grupos.get(grupoDe.get(pareja)).panos.push(p); grupoDe.set(p, grupoDe.get(pareja)); continue; }
    const { x0, x1, y0, y1 } = p.caja;
    const rx0 = p.tira?.x0 ?? x0, rx1 = p.tira?.x1 ?? x1;
    const interiores = titulos.filter(t => t.punto[0] >= rx0 && t.punto[0] <= rx1 && t.punto[1] > y0 && t.punto[1] < y1);
    // Un único código interior sirve de rótulo común de las sueltas contiguas.
    // Si hay códigos distintos, cada paño necesita su título propio.
    const pila = new Set([p]), pendientes = [p];
    while (pendientes.length) for (const q of vecinos(pendientes.pop()).filter(q => cerca(q.caja.x1, x1))) {
      if (!pila.has(q)) { pila.add(q); pendientes.push(q); }
    }
    const techo = Math.max(...[...pila].map(q => q.caja.y1));
    const interioresPila = titulos.filter(t => [...pila].some(q => t.punto[0] >= rx0 && t.punto[0] <= rx1 && t.punto[1] > q.caja.y0 && t.punto[1] < q.caja.y1));
    const comun = new Set(interioresPila.map(t => codigoAssa(t.valor))).size === 1 ? interioresPila[0] : null;
    // En LOTE 05-12 el rótulo del techo -0002 está 1126 mm por encima de la pila.
    // El catálogo de plantillas pide más margen (CRAWFORD 15/12: 430172-0043 a 730 mm); los lotes siguen a 700.
    const distanciaRotulo = t => familiaTunel(codigoAssa(t.valor)) ? 1400 : distanciaMaxima;
    const superiores = titulos.filter(t => t.punto[0] >= rx0 && t.punto[0] <= rx1 && t.punto[1] >= techo && t.punto[1] - techo < distanciaRotulo(t))
      .sort((a, b) => a.punto[1] - b.punto[1]);
    const titulo = interiores.length === 1 ? interiores[0] : interiores.length ? null : comun ?? superiores[0];
    if (!titulo) continue;
    const clave = [titulo.handle ?? modelo.indexOf(titulo), red(rx0), red(rx1)].join('|');
    if (!grupos.has(clave)) grupos.set(clave, { codigo: codigoAssa(titulo.valor), titulo, x0: rx0, x1: rx1, panos: [], repeticiones: 1, multiplicador: null });
    grupos.get(clave).panos.push(p);
    grupoDe.set(p, clave);
  }
  for (const g of grupos.values()) {
    g.panos.sort((a, b) => a.caja.y0 - b.caja.y0);
    const y1 = Math.max(...g.panos.map(p => p.caja.y1));
    // Las sueltas con rótulo interior no heredan multiplicadores de otro dibujo.
    const interior = g.panos.some(p => g.titulo.punto[1] < p.caja.y1 && g.titulo.punto[1] > p.caja.y0);
    const multiplicadores = interior ? [] : modelo.filter(p => p.tipo === 'texto' && /^x\s*\d+$/i.test(p.valor.trim()) && p.punto[0] >= g.x0 && p.punto[0] <= g.x1 && p.punto[1] > y1 && p.punto[1] - y1 < 2000)
      .sort((a, b) => a.punto[1] - b.punto[1]);
    if (multiplicadores.length) {
      g.multiplicador = multiplicadores[0];
      g.repeticiones = Number(g.multiplicador.valor.replace(/\D/g, ''));
    }
  }
  return [...grupos.values()];
}
