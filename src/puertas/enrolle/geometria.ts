// Geometría del rollo de una puerta enrollable. Traducción de las simulaciones de Codex (18/11/2026):
// la lona tensa se modela como el contorno de varios discos (tubo de enrolle y tubos ya enrollados) que crecen
// un grosor de lona por vuelta. Todo en mm y radianes.
export interface ConfigEnrolle {
  diametroEnrolle: number; diametroTubo: number; grosor: number; altoPerfil: number; anchoPerfil: number;
  /** El tubo va centrado entre dos lonas, la puerta y la E.T., y la lona se acorta al abrazarlo. Sin ella, la lona pasa recta. */
  conFunda?: boolean;
  /** mm de E.T. sin soldar a cada lado del eje. Con 0, las soldaduras llegan hasta el tubo. Los pedidos anteriores no lo
   * llevan y conservan su cálculo, que contaba un grosor de lona de más entre el tubo y la vuelta de debajo. */
  mediaEntrada?: number;
}
export const CONFIG_CODEX: ConfigEnrolle = { diametroEnrolle: 88.9, diametroTubo: 42, grosor: 0.8, altoPerfil: 0, anchoPerfil: 0 };
export interface Punto { x: number; y: number }
export interface TuboColocado extends Punto { marca: number; angulo: number }
export interface Pareja { i: number; j: number; separacion: number; donde: number }
interface Disco { x: number; y: number; base: number; inicio: number }
interface Apoyo extends Punto { a: number }
type Tramo =
  | { tipo: 'linea'; a: number; desde: Apoyo; inicio: number; fin: number }
  | { tipo: 'arco'; a: number; r: number; disco: Disco; inicio: number; fin: number };
/** Largo y marcas proyectados, con los tubos montados. `nucleo`: el tubo de enrolle y su perfil, sin los tubos. */
export interface ModeloEnrolle { cfg: ConfigEnrolle; largo: number; marcas: number[]; tubos: TuboColocado[]; camino: Tramo[]; nucleo: Disco[]; proyectar: (mm: number) => number; desplegar: (mm: number) => number }

const TAU = 2 * Math.PI, PRECISION = 0.02;
export const radioMedioTubo = (cfg: ConfigEnrolle) => (cfg.diametroTubo + cfg.grosor) / 2;
const medidas = (cfg: ConfigEnrolle) => {
  const tubo = cfg.diametroTubo / 2;
  const exterior = tubo + (cfg.conFunda ? cfg.grosor : 0);
  const mediaLona = cfg.grosor / 2;
  return {
    eje: cfg.diametroEnrolle / 2, exterior,
    // Del eje de la lona que pasa por debajo al centro del tubo, y de ahí al eje de la vuelta que pasa por encima de la E.T.
    desfase: (cfg.mediaEntrada === undefined ? exterior : tubo) + mediaLona, encima: exterior + mediaLona,
    crecimiento: cfg.grosor / TAU,
  };
};

/**
 * La lona y la E.T. salen juntas de una soldadura, abrazan el tubo por los dos lados y se juntan en la otra. De cada
 * mitad: `lona`, los mm de lona plana entre el eje y la soldadura, y `avance`, lo que ocupan con el tubo puesto.
 */
export function mediaBolsa(cfg: ConfigEnrolle): MediaBolsa {
  let bolsa = bolsas.get(cfg);
  if (!bolsa) bolsas.set(cfg, bolsa = calcularBolsa(cfg));
  return bolsa;
}
interface MediaBolsa { lona: number; avance: number; proporcion: number }
// Se pide miles de veces por reparto y solo depende de la configuración, que no se modifica.
const bolsas = new WeakMap<ConfigEnrolle, MediaBolsa>();
function calcularBolsa(cfg: ConfigEnrolle): MediaBolsa {
  const r = radioMedioTubo(cfg), libre = cfg.mediaEntrada ?? 0, minima = Math.PI * r / 2;
  if (libre <= minima) return { lona: minima, avance: r, proporcion: 2 / Math.PI };
  // La tangente desde la soldadura más el arco hasta el eje miden lo que hay sin soldar.
  let lo = r, hi = libre;
  for (let n = 0; n < 50; n++) {
    const s = (lo + hi) / 2;
    if (Math.sqrt(s * s - r * r) + r * Math.asin(r / s) < libre) lo = s; else hi = s;
  }
  return { lona: libre, avance: hi, proporcion: hi / libre };
}

const identidad = (mm: number) => mm;

function proyectarLona(cfg: ConfigEnrolle, marcas: number[], largo: number) {
  if (!cfg.conFunda) return { marcas, largo, proyectar: identidad, desplegar: identidad };
  const { lona: medioArco, proporcion } = mediaBolsa(cfg);
  const abultados: Array<{ desde: number; hasta: number }> = [];
  for (const marca of marcas) {
    const desde = Math.max(0, marca - medioArco), hasta = marca + medioArco;
    const anterior = abultados.at(-1);
    // Si dos tubos manuales se pisan, la proyección sigue siendo monótona y la revisión detecta el solape.
    if (anterior && desde <= anterior.hasta) anterior.hasta = hasta;
    else abultados.push({ desde, hasta });
  }
  const proyectar = (mm: number) => {
    const sobreTubos = abultados.reduce((suma, { desde, hasta }) => suma + Math.max(0, Math.min(mm, hasta) - desde), 0);
    return mm - (1 - proporcion) * sobreTubos;
  };
  const desplegar = (avance: number) => {
    let mm = avance;
    for (const { desde, hasta } of abultados) {
      const sobreTubo = Math.min(Math.max(0, mm - desde) / proporcion, hasta - desde);
      mm += (1 - proporcion) * sobreTubo;
    }
    return mm;
  };
  return { marcas: marcas.map(proyectar), largo: proyectar(largo), proyectar, desplegar };
}

function apoyo(d: Disco, a: number, g: number): Apoyo {
  const c = Math.cos(a), s = Math.sin(a), r = d.base + g * a;
  return { x: d.x + r * c - g * s, y: d.y + r * s + g * c, a };
}

function contorno(cfg: ConfigEnrolle, discos: Disco[], largo: number): Tramo[] {
  const { crecimiento: g } = medidas(cfg);
  // El rollo nunca da más vueltas que la lona sola sobre el tubo de enrolle; la vuelta de más cubre los bultos.
  const eje = discos[0].base, fin = 2 * largo / (eje + Math.sqrt(eje * eje + 2 * g * largo)) + TAU, lista = [0, fin];
  for (let i = 1; i < discos.length; i++) {
    const d = discos[i];
    if (d.inicio < fin) lista.push(d.inicio);
    for (let k = 0; k < i; k++) {
      const p = discos[k];
      const dx = d.x - p.x, dy = d.y - p.y, sep = Math.hypot(dx, dy);
      if (!sep || Math.abs(p.base - d.base) > sep) continue;
      const dir = Math.atan2(dy, dx), medio = Math.acos((p.base - d.base) / sep), desde = Math.max(p.inicio, d.inicio);
      for (let lado = 0; lado < 2; lado++) {
        const raiz = lado ? dir + medio : dir - medio;
        for (let a = raiz + TAU * Math.ceil((desde - raiz) / TAU); a < fin; a += TAU) if (a > desde) lista.push(a);
      }
    }
  }
  // Ordenar como números en un array tipado es mucho más rápido que con una función de comparación.
  const eventos = Float64Array.from(lista).sort();
  const tramos: Tramo[] = [];
  let recorrido = 0, anterior: Apoyo | null = null;
  /** Añade el arco de un disco y la recta que llega hasta él; dice si ya se ha cubierto todo el largo. */
  const cubrir = ({ a, b, disco }: { a: number; b: number; disco: Disco }): boolean => {
    const primero = apoyo(disco, a, g);
    if (anterior) {
      const tramo = Math.hypot(primero.x - anterior.x, primero.y - anterior.y);
      if (tramo > 1e-8) { tramos.push({ tipo: 'linea', a, desde: anterior, inicio: recorrido, fin: recorrido + tramo }); recorrido += tramo; }
      if (recorrido >= largo) return true;
    }
    const r = disco.base + g * a, tramo = (b - a) * (r + g * (b - a) / 2);
    tramos.push({ tipo: 'arco', a, r, disco, inicio: recorrido, fin: recorrido + tramo });
    recorrido += tramo;
    anterior = apoyo(disco, b, g);
    return recorrido >= largo;
  };
  let ultimo: { a: number; b: number; disco: Disco } | undefined;
  for (let i = 1; i < eventos.length; i++) {
    const a = eventos[i - 1], b = eventos[i];
    if (b - a < 1e-10) continue;
    const m = (a + b) / 2, c = Math.cos(m), s = Math.sin(m);
    let dueno = discos[0], alto = dueno.base;
    for (let k = 1; k < discos.length; k++) {
      const d = discos[k];
      if (m < d.inicio) continue;
      const h = d.base + d.x * c + d.y * s;
      if (h > alto) { dueno = d; alto = h; }
    }
    if (ultimo && ultimo.disco === dueno) { ultimo.b = b; continue; }
    // Cada arco se cubre al empezar el siguiente: lo que pasa del largo ya no hace falta calcularlo.
    if (ultimo && cubrir(ultimo)) return tramos;
    ultimo = { a, b, disco: dueno };
  }
  if (ultimo) cubrir(ultimo);
  return tramos;
}

function anguloEnArco(tramo: Extract<Tramo, { tipo: 'arco' }>, distancia: number, crecimiento: number): number {
  const { a, r } = tramo;
  return a + 2 * distancia / (r + Math.sqrt(r * r + 2 * crecimiento * distancia));
}

function en(cfg: ConfigEnrolle, camino: Tramo[], largo: number): Apoyo {
  const g = cfg.grosor / TAU; // el crecimiento de medidas(), sin crear el objeto en cada punto
  let lo = 0, hi = camino.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (camino[m].fin < largo) lo = m + 1; else hi = m; }
  const p = camino[lo], ds = largo - p.inicio;
  if (p.tipo === 'linea') return { x: p.desde.x - ds * Math.sin(p.a), y: p.desde.y + ds * Math.cos(p.a), a: p.a };
  return apoyo(p.disco, anguloEnArco(p, ds, g), g);
}

/** El perfil fleco abulta en la lona a partir de la vuelta siguiente. */
function discosIniciales(cfg: ConfigEnrolle): Disco[] {
  const { eje, crecimiento } = medidas(cfg);
  const discos: Disco[] = [{ x: 0, y: 0, base: eje + cfg.grosor / 2, inicio: 0 }];
  if (cfg.altoPerfil > 0 && cfg.anchoPerfil > 0) {
    const radioPerfil = cfg.anchoPerfil / 2;
    const inicio = Math.PI;
    discos.push({
      x: eje + cfg.altoPerfil - radioPerfil,
      y: 0,
      inicio,
      base: radioPerfil + cfg.grosor / 2 - crecimiento * inicio,
    });
  }
  return discos;
}

/**
 * Contornos ya calculados, por largo y marcas anteriores. Al buscar el reparto se prueban cientos de
 * colocaciones que solo cambian un tubo: los contornos de los tubos de delante no cambian y se reutilizan.
 * Solo vale para una misma configuración.
 */
export type MemoriaContornos = Map<string, Tramo[]>;

export function construir(cfg: ConfigEnrolle, marcasPlanas: number[], largoPlano = marcasPlanas.at(-1) ?? 0, memoria?: MemoriaContornos): ModeloEnrolle {
  const { marcas, largo, proyectar, desplegar } = proyectarLona(cfg, marcasPlanas, largoPlano);
  const { desfase, encima, crecimiento: g } = medidas(cfg);
  const nucleo = discosIniciales(cfg), discos = [...nucleo], tubos: TuboColocado[] = [];
  let clave = String(largo);
  const calcular = () => {
    if (!memoria) return contorno(cfg, discos, largo);
    let camino = memoria.get(clave);
    if (!camino) { camino = contorno(cfg, discos, largo); memoria.set(clave, camino); }
    return camino;
  };
  let camino = calcular();
  for (const marca of marcas) {
    const p = en(cfg, camino, marca);
    const x = p.x + desfase * Math.cos(p.a), y = p.y + desfase * Math.sin(p.a);
    tubos.push({ x, y, marca, angulo: p.a });
    if (marca < largo) {
      // El tubo empieza a estorbar en la vuelta siguiente, por el lado contrario (Codex).
      // Por ambas caras, el disco de apoyo incluye un grosor de lona.
      const inicio = p.a + Math.PI;
      discos.push({ x, y, inicio, base: encima - g * inicio });
      clave += ',' + marca;
      camino = calcular();
    }
  }
  return { cfg, largo, marcas, tubos, camino, nucleo, proyectar, desplegar };
}

export function posicionLona(m: ModeloEnrolle, avance: number): Apoyo {
  return en(m.cfg, m.camino, avance);
}

/** Centro de un tubo al que le faltan `distancia` mm para llegar a donde la lona toca el rollo. */
function centroLibre(m: ModeloEnrolle, p: Apoyo, distancia: number, desfase: number, entrada: number, c: number, s: number): Punto {
  // Al llegar el bulto a la tangente, se levanta progresivamente hasta apoyar en la vuelta de debajo.
  let altura = entrada > 0 ? desfase * Math.max(0, 1 - distancia / entrada) : desfase;
  if (m.cfg.mediaEntrada !== undefined && altura < desfase && distancia < ALCANCE_APOYO * desfase) {
    // Antes de llegar ya toca el rollo y rueda sobre él, sin atravesarlo. Con los otros tubos no se hace: si llegan a
    // tocarse es que se montan, y eso tiene que salir en la separación.
    const g = medidas(m.cfg).crecimiento;
    for (const d of m.nucleo) {
      if (p.a < d.inicio) continue;
      const vx = p.x - distancia * s - d.x, vy = p.y + distancia * c - d.y, lejos = d.base + g * p.a + desfase;
      const falta = vx * vx + vy * vy - lejos * lejos;
      if (falta >= 0) continue;
      const b = vx * c + vy * s;
      altura = Math.max(altura, Math.sqrt(b * b - falta) - b);
    }
  }
  return { x: p.x + altura * c - distancia * s, y: p.y + altura * s + distancia * c };
}

export function centros(m: ModeloEnrolle, avance: number): Punto[] {
  const { desfase } = medidas(m.cfg), p = posicionLona(m, avance), c = Math.cos(p.a), s = Math.sin(p.a);
  const entrada = m.cfg.conFunda ? mediaBolsa(m.cfg).avance : 0;
  return m.tubos.map(t => avance >= t.marca ? t : centroLibre(m, p, t.marca - avance, desfase, entrada, c, s));
}

const PASO_ALCANCE = 10;
// En radios de tubo, a qué distancia puede tocar ya el rollo. Subiendo por él avanza menos de 2 mm por cada mm de lona.
const ALCANCE_APOYO = 4, SUBIDA_APOYO = 2;

/** Criba rápida para probar muchas marcas sobre el mismo contorno, sin reconstruirlo
 * hasta elegir el tubo siguiente. Solo muestrea la entrada, luego se revisa el ciclo entero. Con `alcance` mira también
 * los últimos mm antes de llegar al rollo, donde el tubo ya puede rozar con otro. */
export function admiteTubo(m: ModeloEnrolle, plana: number, anguloMinimo: number, minimo: number, alcance = 0): number {
  const { exterior, desfase } = medidas(m.cfg);
  const entrada = m.cfg.conFunda ? mediaBolsa(m.cfg).avance : 0;
  // Dos medias entradas solapadas ya dejan menos de un diámetro entre centros.
  const ultimo = m.tubos.at(-1);
  const bolsa = m.cfg.conFunda ? mediaBolsa(m.cfg) : { lona: 0, proporcion: 1 };
  if (ultimo && plana - m.desplegar(ultimo.marca) < 2 * bolsa.lona) return -Infinity;
  const marca = m.proyectar(plana) - Math.min(plana, bolsa.lona) * (1 - bolsa.proporcion);
  let mejor = Infinity;
  const pasos = !m.tubos.length ? 0 : alcance ? Math.ceil(alcance / PASO_ALCANCE) : entrada ? 2 : 0;
  for (let paso = 0; paso <= pasos; paso++) {
    const distancia = alcance ? Math.min(paso * PASO_ALCANCE, marca) : paso * entrada / 2;
    const p = en(m.cfg, m.camino, marca - distancia);
    const c = Math.cos(p.a);
    if (!paso && c > Math.cos(anguloMinimo * Math.PI / 180)) return -Infinity;
    const q = centroLibre(m, p, distancia, desfase, entrada, c, Math.sin(p.a));
    for (const t of m.tubos) {
      mejor = Math.min(mejor, Math.hypot(q.x - t.x, q.y - t.y) - 2 * exterior);
      if (mejor < minimo) return mejor;
    }
  }
  return mejor;
}

/** Ángulo de apoyo de cada tubo respecto al perfil, en grados de 0 a 180. */
export function angulosAlPerfil(m: ModeloEnrolle): number[] {
  return m.tubos.map(t => {
    const angulo = ((t.angulo % TAU) + TAU) % TAU;
    return Math.min(angulo, TAU - angulo) * 180 / Math.PI;
  });
}

export function separacionFinal(m: ModeloEnrolle): Pareja {
  const diametro = 2 * medidas(m.cfg).exterior;
  let mejor: Pareja = { i: 0, j: 0, separacion: Infinity, donde: m.largo };
  for (let i = 0; i < m.tubos.length; i++) for (let j = i + 1; j < m.tubos.length; j++) {
    const a = m.tubos[i], b = m.tubos[j];
    const s = Math.hypot(a.x - b.x, a.y - b.y) - diametro;
    if (s < mejor.separacion) mejor = { i, j, separacion: s, donde: m.largo };
  }
  return mejor;
}

/** Antes de la primera marca ambos tubos avanzan juntos; tras la segunda quedan fijos. */
export function revisarCiclo(m: ModeloEnrolle): Pareja[] {
  const { desfase, exterior } = medidas(m.cfg), parejas: Pareja[] = [];
  const diametro = 2 * exterior;
  const entrada = m.cfg.conFunda ? mediaBolsa(m.cfg).avance : 0;
  const rueda = entrada > 0 && m.cfg.mediaEntrada !== undefined;
  const cerca = rueda ? ALCANCE_APOYO * desfase : entrada, subiendo = rueda ? SUBIDA_APOYO : desfase / entrada;
  const iniciales = entrada > 0 ? centros(m, 0) : [];
  for (let i = 0; i < m.tubos.length; i++) for (let j = i + 1; j < m.tubos.length; j++) {
    const desde = m.marcas[i], hasta = m.marcas[j];
    const fijo = m.tubos[i], segundo = m.tubos[j];
    let mejor = entrada > 0 ? Math.hypot(iniciales[i].x - iniciales[j].x, iniciales[i].y - iniciales[j].y) - diametro : Infinity;
    let donde = entrada > 0 ? 0 : desde;
    const medir = (avance: number) => {
      // Entre las dos marcas solo se mueve el segundo tubo de la pareja.
      let q: Punto = segundo;
      if (avance < hasta) {
        const p = posicionLona(m, avance);
        q = centroLibre(m, p, hasta - avance, desfase, entrada, Math.cos(p.a), Math.sin(p.a));
      }
      const s = Math.hypot(fijo.x - q.x, fijo.y - q.y) - diametro;
      if (s < mejor) { mejor = s; donde = avance; }
      return s;
    };
    const afinar = (a: number, b: number, sa: number, sb: number, rMin: number) => {
      const subida = entrada > 0 && b > hasta - cerca ? subiendo : 0;
      const ritmo = Math.hypot(hasta - a, desfase) / rMin + subida;
      if (Math.min(sa, sb) - ritmo * (b - a) / 2 >= mejor - PRECISION) return;
      const medio = (a + b) / 2, sm = medir(medio);
      afinar(a, medio, sa, sm, rMin); afinar(medio, b, sm, sb, rMin);
    };
    for (const t of m.camino) {
      const lo = Math.max(desde, t.inicio), hi = Math.min(hasta, t.fin);
      if (lo >= hi) continue;
      let a = lo, sa = medir(a);
      if (t.tipo === 'linea') {
        if (entrada > 0 && hi > hasta - cerca) afinar(a, hi, sa, medir(hi), Infinity);
        continue;
      }
      for (let b = Math.min(a + 12, hi); a < hi; b = Math.min(a + 12, hi)) {
        const sb = medir(b); afinar(a, b, sa, sb, t.r); a = b; sa = sb;
      }
    }
    parejas.push({ i, j, separacion: mejor, donde });
  }
  return parejas.sort((a, b) => a.separacion - b.separacion);
}

export function diametroFinal(m: ModeloEnrolle): number {
  const { eje, exterior, crecimiento } = medidas(m.cfg);
  const radioTubo = m.cfg.conFunda ? exterior : exterior + m.cfg.grosor;
  let radio = eje;
  for (const t of m.tubos) radio = Math.max(radio, Math.hypot(t.x, t.y) + radioTubo);

  const medir = (p: Punto) => Math.hypot(p.x, p.y) + m.cfg.grosor / 2;
  for (const tramo of m.camino) {
    if (tramo.inicio >= m.largo) break;
    const distancia = Math.min(tramo.fin, m.largo) - tramo.inicio;
    if (tramo.tipo === 'linea') {
      // El punto más alejado de un segmento está en uno de sus extremos.
      const { a, desde } = tramo;
      const fin = { x: desde.x - distancia * Math.sin(a), y: desde.y + distancia * Math.cos(a) };
      radio = Math.max(radio, medir(desde), medir(fin));
      continue;
    }

    const { a, disco } = tramo;
    const fin = anguloEnArco(tramo, distancia, crecimiento);
    radio = Math.max(radio, medir(apoyo(disco, a, crecimiento)), medir(apoyo(disco, fin, crecimiento)));
    const distanciaEje = Math.hypot(disco.x, disco.y);
    if (distanciaEje <= crecimiento) continue;
    // El último máximo radial del arco es el mayor porque la lona crece en cada vuelta.
    const maximo = Math.atan2(disco.y, disco.x) + Math.asin(crecimiento / distanciaEje);
    const angulo = maximo + TAU * Math.floor((fin - maximo) / TAU);
    if (angulo > a) radio = Math.max(radio, medir(apoyo(disco, angulo, crecimiento)));
  }
  return 2 * radio;
}
