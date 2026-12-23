import { cajasRotulos, crucesRotulosLineas } from '../domain/corteLona/auditoriaRotulos.ts';
import { geometriaCota } from '../domain/corteLona/presentacion.js';
import { segmentos } from '../domain/corteLona/rotulosImpresion.js';
import { AIRE_AVISO_PAPEL_MM, ALTURAS_AVISO_PAPEL, esAvisoOpcion } from './opcionesRestos.ts';

// Aire entre textos del corte, en proporción a la letra.
const AIRE_TEXTOS = .25;
// Aire entre el rótulo de una pieza y su contorno o sus rayas, en proporción a la letra (Iván, 23/12/2026).
const AIRE_PIEZA = .3;
const ALTURAS = [2, 1.92, 1.84, 1.76, 1.68, 1.6, 1.44, 1.28, 1.12, .96, .8, .64, .48, .32, .16, .08];
const contiene = (z, x, y) => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1;
const dentro = (b, z, margen = 0) => contiene(z, b.x0 - margen, b.y0 - margen) && contiene(z, b.x1 + margen, b.y1 + margen);
const interseca = (a, b, margen = 0) => Math.min(a.x1, b.x1) + margen > Math.max(a.x0, b.x0)
  && Math.min(a.y1, b.y1) + margen > Math.max(a.y0, b.y0);
const raya = (capa, a, b) => ({ tipo: 'raya', capa, a, b });
const bordesCorte = new Set(['DISCO1', 'DISCO2', 'CUTTER']);
const giroLegible = (giro, vista) => {
  const angulo = ((giro + vista) % 360 + 360) % 360;
  return angulo > 90 && angulo <= 270 ? giro - 180 : giro;
};

// El material y «CORTAR POR EL REVÉS» (o «POR EL DERECHO») debajo van del mismo tamaño (Iván, 06/11/2026) y sin
// tocarse (Iván, 16/12/2026). En papel la letra crece más que el paso del modelo: el material sube lo necesario.
const CARA = /^CORTAR POR EL (REVÉS|DERECHO)$/;
const mismaColumna = (a, b) => a !== b && !a.centrado && !b.centrado && !a.giro && !b.giro && Math.abs(a.x - b.x) < .001;
const caraDebajo = (t, textos) => CARA.test(t.valor) ? undefined
  : textos.find(o => mismaColumna(o, t) && CARA.test(o.valor) && t.y > o.y && t.y - o.y <= 2.5 * o.h);
const materialEncima = (t, textos) => CARA.test(t.valor)
  ? textos.find(o => mismaColumna(o, t) && o.y > t.y && o.y - t.y <= 2.5 * t.h) : undefined;

/** Ajusta la letra en su ancla original. La capa de texto del modelo sigue disponible para el flujo DWG. */
export function rotularCortePortanova(modelo, ventanas, piezas, conOpciones = false) {
  const textosPapel = [], cotas = new Map(), anotados = new Set(), alturaTitulo = new Map();
  const superficie = z => (z.x1 - z.x0) * (z.y1 - z.y0);
  const piezasPorTamanio = piezas.toSorted((a, b) => superficie(a) - superficie(b));
  const capas = l => bordesCorte.has(l.capa) ? 'DISCO1' : l.capa;
  const segmentosModelo = [
    ...modelo.lineas.map(l => raya(capas(l), [l.x1, l.y1], [l.x2, l.y2])),
    ...modelo.polilineas.flatMap(p => p.puntos.flatMap((a, i) => {
      const b = p.puntos[i + 1] ?? (p.cerrada ? p.puntos[0] : null);
      return b ? segmentos({ ...raya(capas(p), a, b), curva: p.curvas?.[i] }, .0005) : [];
    })),
    ...[...modelo.arcos, ...modelo.circulos].flatMap(p =>
      segmentos({ ...p, capa: capas(p), tipo: 'arco', punto: [p.x, p.y], desde: p.desde ?? 0, hasta: p.hasta ?? 360 }, .0005)),
  ];
  for (const v of ventanas) {
    const { z, escala, giro, centro } = v;
    const mx = (z.x0 + z.x1) / 2, my = (z.y0 + z.y1) / 2;
    const T = ([x, y]) => giro ? [centro[0] - (y - my) * escala, centro[1] + (x - mx) * escala]
      : [centro[0] + (x - mx) * escala, centro[1] + (y - my) * escala];
    const papel = caja(T([z.x0, z.y0]), T([z.x1, z.y1]));
    const segmento = (l, deCota) => ({ ...l, a: T(l.a), b: T(l.b), deCota });
    const contornos = segmentosModelo.filter(l => interseca(caja(l.a, l.b), z, .00001)).map(l => segmento(l, false));
    const textos = modelo.textos.filter(t => contiene(z, t.x, t.y) && !anotados.has(t));
    const ocupadas = cajasRotulos(textos.filter(t => t.capa === 'ROTULADOR').map(t =>
      ({ tipo: 'texto', valor: t.valor, punto: T([t.x, t.y]), giro: (t.giro ?? 0) + giro, h: t.h * escala, ancla: t.centrado ? 5 : 7 })));
    const rayasCota = new Map();
    for (const c of modelo.cotas) {
      if (!contiene(z, (c.x1 + c.x2) / 2, (c.y1 + c.y2) / 2) || cotas.has(c)) continue;
      const g = geometriaCota(c);
      rayasCota.set(c, [...g.referencias, ...g.bases].map(([a, b]) => segmento(raya(c.capa, a, b), true)));
    }
    const encajar = (t, zona, enCota, tope = Infinity, airePieza = 0) => {
      let menorQueCabe;
      // Los avisos de opción, más grandes. Ningún texto toca a otro: queda un aire de un cuarto de su letra y, si no
      // cabe, la letra baja (Iván, 16/12/2026: «algunos textos casi se solapan entre ellos»).
      const aviso = esAvisoOpcion(t.valor);
      for (const h of (aviso ? [...ALTURAS_AVISO_PAPEL, ...ALTURAS] : ALTURAS).filter(h => h <= tope)) {
        const aire = aviso ? AIRE_AVISO_PAPEL_MM : AIRE_TEXTOS * h;
        const [b] = cajasRotulos([{ ...t, h }]);
        if (!b || !dentro(b, zona, airePieza * h)) continue;
        menorQueCabe = { h, b };
        if (ocupadas.some(o => interseca(o, b, aire))) continue;
        const lineas = [...contornos, ...[...rayasCota].filter(([c]) => c !== enCota).flatMap(([, ls]) => ls)];
        if (enCota) {
          const g = geometriaCota({ ...enCota, posicionTexto: t.anclaModelo, alturaTexto: h / escala, huecoTexto: true });
          lineas.push(...[...g.referencias, ...g.bases].map(([a, b]) => segmento(raya(enCota.capa, a, b), true)));
        }
        if (!crucesRotulosLineas(lineas.filter(l => interseca(caja(l.a, l.b), b, .001 + airePieza * h)), airePieza ? -airePieza * h : .06, [b]).length) {
          ocupadas.push(b);
          return h;
        }
      }
      // Si dos elementos ya coinciden en el modelo, se conserva su ancla y se usa la menor letra que cabe.
      if (menorQueCabe) ocupadas.push(menorQueCabe.b);
      return menorQueCabe?.h ?? ALTURAS[ALTURAS.length - 1];
    };
    for (const c of rayasCota.keys()) {
      const g = geometriaCota(c), anclaModelo = [g.tx, g.ty], giroTexto = giroLegible(g.giro, giro);
      const h = encajar({ tipo: 'texto', valor: g.texto, punto: T(anclaModelo), giro: giroTexto + giro, ancla: 5, deCota: true,
        anclaModelo }, papel, c);
      const nueva = { ...c, posicionTexto: anclaModelo, giroTexto, alturaTexto: h / escala, huecoTexto: true };
      cotas.set(c, nueva);
      const final = geometriaCota(nueva);
      rayasCota.set(c, [...final.referencias, ...final.bases].map(([a, b]) => segmento(raya(c.capa, a, b), true)));
    }
    const sacos = new Map();
    for (const t of textos.filter(t => t.capa === 'texto')) {
      anotados.add(t);
      const ancla = t.ancla ?? (t.centrado ? 5 : 7);
      const punto = T([t.x, t.y]);
      const pieza = t.centrado && t.valor !== 'CORTAR DE RESTOS' ? piezasPorTamanio.find(p => contiene(p, t.x, t.y)) : null;
      const espacio = pieza ? caja(T([pieza.x0, pieza.y0]), T([pieza.x1, pieza.y1])) : papel;
      const zona = { x0: Math.max(espacio.x0, papel.x0), x1: Math.min(espacio.x1, papel.x1),
        y0: Math.max(espacio.y0, papel.y0), y1: Math.min(espacio.y1, papel.y1) };
      // Con dos opciones la escala baja. En papel orientar el nombre por el largo del cacho
      // y reservar el principio del siguiente título de material si comparten renglón.
      let angulo = t.giro ?? 0;
      if (conOpciones && pieza && textos.some(q => q.valor.endsWith('CACHO') && contiene(pieza, q.x, q.y))) {
        // La identificación y su OF, cada una centrada en su mitad.
        const horizontal = pieza.x1 - pieza.x0 > pieza.y1 - pieza.y0;
        angulo = horizontal ? 0 : 90;
        const eje = (horizontal === (giro === 0)) ? 'x' : 'y';
        const medio = (zona[eje + '0'] + zona[eje + '1']) / 2;
        zona[eje + (t.valor.endsWith('CACHO') ? '1' : '0')] = medio;
        punto[0] = (zona.x0 + zona.x1) / 2;
        punto[1] = (zona.y0 + zona.y1) / 2;
      }
      const giroPapel = giroLegible(angulo, giro) + giro;
      if (conOpciones && ancla === 4 && !angulo) {
        for (const otro of textos) {
          if (otro.centrado || otro.x <= t.x || Math.abs(otro.y - t.y) > .001) continue;
          const [sx, sy] = T([otro.x, otro.y]);
          if (giro) zona.y1 = Math.min(zona.y1, sy - .5);
          else zona.x1 = Math.min(zona.x1, sx - .5);
        }
      }
      const ancho = (t.ancho ?? 0) * escala;
      const cara = caraDebajo(t, textos), material = materialEncima(t, textos);
      if (cara) {
        const y = Math.max(t.y, cara.y + ALTURAS[0] * (1 + AIRE_TEXTOS) / escala);
        [punto[0], punto[1]] = T([t.x, y]);
      }
      const h = encajar({ tipo: 'texto', valor: t.valor, punto, ancla, giro: giroPapel, ancho }, zona, undefined,
        material ? alturaTitulo.get(material) : undefined, pieza ? AIRE_PIEZA : 0);
      if (cara) alturaTitulo.set(t, h);
      const rotulo = { x: punto[0], y: punto[1], h, ancho, ancla, giro: giroPapel, valor: t.valor };
      textosPapel.push(rotulo);
      if (pieza) sacos.set(pieza, [...sacos.get(pieza) ?? [], rotulo]);
    }
    // Los cuatro textos de un saco de stock, con la misma letra: la del que menos sitio tiene.
    for (const rs of sacos.values()) if (rs.some(r => r.valor === 'SACO')) {
      const h = Math.min(...rs.map(r => r.h));
      for (const r of rs) r.h = h;
    }
  }
  return { textosPapel, corte: { ...modelo, cotas: modelo.cotas.map(c => cotas.get(c) ?? c) } };
}

function caja(a, b) {
  return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) };
}

