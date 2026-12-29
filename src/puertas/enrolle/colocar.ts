import type { AvisoPuerta } from '../tipos.ts';
import { admiteTubo, angulosAlPerfil, construir, diametroFinal, revisarCiclo, separacionFinal, type ConfigEnrolle, type MemoriaContornos, type ModeloEnrolle, type Pareja } from './geometria.ts';
import { buscarConErrores, parejaConErrores, type RepartoConErrores } from './tolerancia.ts';

export interface AjustesEnrolle {
  margen: number;
  desvio: number;
  anguloPerfil: number;
  /** mm de más que puede crecer cada vuelta sobre `cfg.grosor`, el del rollo apretado (aire, bastillas, E.T.). Sin valor, el pedido es
   * anterior al 29/12/2026: conserva su reparto, calculado con un solo grosor, y solo se revisa. */
  engorde?: number;
  /** Longitud máxima en mm de cada tramo, incluido el que llega al saco. */
  tramoMaximo?: number;
  /** mm que puede quedar cada tubo fuera de su sitio al marcarlo y soldarlo. Sin valor, el reparto se calculó exacto. */
  tolerancia?: number;
}
/** Cómo queda la lona junto al tubo: con lo que la E.T. deja sin soldar, soldada hasta el tubo o recta. */
export type EntradaEnrolle = 'medida' | 'ajustada' | 'holgada';
export const entradaDe = (cfg: ConfigEnrolle): EntradaEnrolle => !cfg.conFunda ? 'holgada' : cfg.mediaEntrada ? 'medida' : 'ajustada';
/** El rollo en un supuesto: su pareja de tubos más justa y su diámetro. `holgada`: la lona pasa recta junto al tubo. */
export interface CasoEnrolle { grosor: number; holgada: boolean; entrada: EntradaEnrolle; pareja: Pareja | null; diametroFinal: number }
export interface DatosColocar {
  largo: number;
  nTubos: number;
  conSaco: boolean;
  manual?: number[] | null;
  /** Lo que tiene que medir al menos un tramo (contado desde arriba, el primero es el 0) para que quepa su ventana. */
  minimo?: { tramo: number; largo: number };
}
export interface Colocacion {
  marcas: number[];
  iguales: number[];
  parejas: Pareja[];
  angulos: number[];
  diametroFinal: number;
  desvioUsado: number;
  avisos: AvisoPuerta[];
  /** Primero el de la lona apretada con las entradas ajustadas; después, con más grosor y con las entradas holgadas. */
  casos: CasoEnrolle[];
  /** El caso con los tubos más juntos; null con menos de dos tubos. */
  peor: CasoEnrolle & { pareja: Pareja } | null;
  /** La pareja más justa si los tubos se colocan `tolerancia` mm fuera de su sitio de la peor manera. */
  conErrores?: Pareja | null;
}
// Sin medir todavía en un rollo real (Q-ENR-P01): con 0,4 el AR2605784 sale montado, que es lo que pasó al instalarlo.
export const ENGORDE_POR_DEFECTO = 0.4;
/** Los supuestos que se comprueban. Grosor por vuelta: el de la lona, el del rollo flojo y el de en medio. Entradas: la
 * lona abraza medio tubo, y se acorta, o pasa recta; la entrada real queda entre las dos (contraste del AR2605784).
 * Si se sabe cuánto queda sin soldar, esa entrada va la primera y las otras dos son los extremos. */
function supuestos(cfg: ConfigEnrolle, engorde: number): ConfigEnrolle[] {
  if (!(engorde > 0)) return [cfg];
  const entradas: Array<Partial<ConfigEnrolle>> = !cfg.conFunda ? [{}]
    : [{}, ...(cfg.mediaEntrada ? [{ mediaEntrada: 0 }] : []), { conFunda: false }];
  return entradas.flatMap(entrada => [0, engorde / 2, engorde].map(mas => ({ ...cfg, ...entrada, grosor: Math.round((cfg.grosor + mas) * 1000) / 1000 })));
}
const TRAMO_MINIMO = 50; // mm entre dos tubos o entre el último y el saco
const mm = (x: number) => Math.round(x).toLocaleString('es-ES');

export function repartoIgual(largo: number, nTubos: number, conSaco: boolean): number[] {
  const tramos = conSaco ? nTubos + 1 : nTubos;
  return Array.from({ length: nTubos }, (_, k) => {
    if (k + 1 === tramos) return largo;
    return Math.round(largo * (k + 1) / tramos * 10) / 10;
  });
}

interface Candidata {
  marcas: number[];
  separacion: number;
  sobrePerfil: number;
}

function compararFinal(a: Candidata, b: Candidata): number {
  return a.sobrePerfil - b.sobrePerfil || b.separacion - a.separacion;
}

// Cada tubo usa una base prima distinta de la secuencia de Halton para repartir bien los arranques.
function coordenadaHalton(muestra: number, base: number): number {
  let coordenada = 0;
  let peso = 1;
  for (let cifra = muestra; cifra > 0; cifra = Math.floor(cifra / base)) {
    peso /= base;
    coordenada += (cifra % base) * peso;
  }
  return coordenada;
}

function buscar(cfg: ConfigEnrolle, ajustes: AjustesEnrolle, datos: DatosColocar, iguales: number[], desvio: number, memorias: MemoriaContornos[]): Colocacion {
  const { largo, conSaco } = datos;
  const cfgs = supuestos(cfg, ajustes.engorde ?? 0);
  const moviles = conSaco ? iguales.length : iguales.length - 1;
  if (moviles <= 0 || desvio === 0) return evaluar(cfg, ajustes, largo, iguales.slice(), iguales, desvio, memorias);

  // Primero el rollo flojo, que es el que más repartos descarta.
  const orden = cfgs.map((_, k) => k).sort((a, b) => cfgs[b].grosor - cfgs[a].grosor || a - b);
  const cache = new Map<string, Candidata>();
  // Con otro supuesto la nota solo puede bajar: en cuanto no mejora a la que hay que batir, se deja.
  const puntuar = (marcas: number[], batir?: Candidata): Candidata => {
    const clave = marcas.join(',');
    const previa = cache.get(clave);
    if (previa) return previa;

    // Vale lo que valga en el supuesto que peor le va. Pisar el perfil con la lona apretada pesa más que con el rollo flojo.
    const candidata: Candidata = { marcas, separacion: marcas.length < 2 ? 0 : Infinity, sobrePerfil: 0 };
    for (const [n, k] of orden.entries()) {
      const modelo = construir(cfgs[k], marcas, largo, memorias[k]);
      if (marcas.length > 1) candidata.separacion = Math.min(candidata.separacion, separacionFinal(modelo).separacion);
      if (angulosAlPerfil(modelo).some(angulo => angulo < ajustes.anguloPerfil)) candidata.sobrePerfil += k === 0 ? cfgs.length : 1;
      if (batir && n < cfgs.length - 1 && compararFinal(candidata, batir) >= -1e-6) return candidata;
    }
    cache.set(clave, candidata);
    return candidata;
  };
  const pulir = (arranque: Candidata, pasoInicial: number, pasoMinimo = 1): Candidata => {
    let mejor = arranque;
    for (let paso = pasoInicial; paso >= pasoMinimo; paso /= 2) {
      let mejora = true;
      while (mejora) {
        mejora = false;
        for (let k = 0; k < moviles; k++) {
          for (const desplazamiento of [-paso, paso]) {
            const marca = mejor.marcas[k] + desplazamiento;
            const antes = mejor.marcas[k - 1] ?? 0;
            const despues = mejor.marcas[k + 1] ?? largo;
            if (Math.abs(marca - iguales[k]) > desvio || marca < antes + TRAMO_MINIMO || marca > despues - TRAMO_MINIMO) continue;

            const marcas = mejor.marcas.slice();
            marcas[k] = marca;
            const candidata = puntuar(marcas, mejor);
            if (compararFinal(candidata, mejor) < -1e-6) {
              mejor = candidata;
              mejora = true;
            }
          }
        }
      }
    }
    return mejor;
  };

  const pocosTubos = iguales.length <= 3;
  const tramosValidos = (marcas: number[]) =>
    marcas.every((marca, k) => marca - (marcas[k - 1] ?? 0) >= TRAMO_MINIMO)
    && (!conSaco || largo - marcas[marcas.length - 1] >= TRAMO_MINIMO);
  const arranqueIgual = tramosValidos(iguales) ? puntuar(iguales.slice()) : undefined;
  const arranques = new Set<Candidata>();
  if (arranqueIgual) arranques.add(arranqueIgual);

  const bases: number[] = [];
  for (let primo = 2; bases.length < moviles; primo++) {
    if (bases.every(base => primo % base !== 0)) bases.push(primo);
  }
  const limite = Math.floor(desvio);
  // Con varios supuestos hay muchos más repartos malos: se parte de más sitios y solo se pulen los mejores.
  const robusto = cfgs.length > 1, muestras = robusto ? 150 : pocosTubos ? 16 : 32;
  const APULIR = 8, mejores: Candidata[] = [];
  for (let i = 1; i <= muestras; i++) {
    const marcas = iguales.slice();
    for (let k = 0; k < moviles; k++) {
      let punto = coordenadaHalton(i, bases[k]);
      // En cadenas largas, probar arranques más alejados del reparto igual.
      if (!pocosTubos) punto = punto < 0.5 ? punto * 0.75 : 0.25 + punto * 0.75;
      marcas[k] += Math.floor(punto * (2 * limite + 1)) - limite;
    }
    if (!tramosValidos(marcas)) continue;
    const candidata = puntuar(marcas, robusto ? mejores[APULIR - 1] : undefined);
    if (robusto) {
      mejores.push(candidata);
      mejores.sort(compararFinal).splice(APULIR);
    } else arranques.add(candidata);
  }

  for (const c of mejores) arranques.add(c);
  const ordenadas = [...arranques].sort(compararFinal);
  if (!ordenadas.length) return evaluar(cfg, ajustes, largo, iguales.slice(), iguales, desvio, memorias);

  let pulidas: Candidata[];
  if (robusto) {
    pulidas = [...mejores, ...(arranqueIgual ? [arranqueIgual] : [])].map(c => pulir(c, 16));
  } else if (pocosTubos && arranqueIgual) {
    const alternativas = ordenadas.filter(c => c !== arranqueIgual).slice(0, 2);
    pulidas = [pulir(arranqueIgual, 50), ...alternativas.map(c => pulir(c, 8))];
  } else {
    const gruesas = ordenadas.slice(0, 4).map(c => pulir(c, 32, 16));
    pulidas = [...new Set(gruesas)].sort(compararFinal).slice(0, 3).map(c => pulir(c, 8));
  }

  // El mínimo de todo el enrollado decide entre las mejores al terminar el rollo.
  const [primera, ...finalistas] = [...new Set(pulidas)].sort(compararFinal).slice(0, robusto ? 6 : 3);
  const nota = (c: Colocacion) => (cfgs.length > 1 ? c.peor?.pareja : c.parejas[0])?.separacion ?? Infinity;
  // Redondear antes de revisar el ciclo. Se conserva el extremo exacto y el cálculo de pedidos antiguos.
  const revisar = (c: Candidata) => {
    const marcas = ajustes.engorde === undefined || iguales.length > 5 ? c.marcas
      : c.marcas.map((m, k) => k < moviles ? Math.round(m * 10) / 10 : m);
    return evaluar(cfg, ajustes, largo, marcas, iguales, desvio, memorias);
  };
  let mejor = revisar(primera);
  for (const candidata of finalistas) {
    if (candidata.sobrePerfil !== primera.sobrePerfil) break;
    const resultado = revisar(candidata);
    if (nota(resultado) > nota(mejor)) mejor = resultado;
  }
  return mejor;
}

function evaluar(cfg: ConfigEnrolle, ajustes: AjustesEnrolle, largo: number, marcas: number[], iguales: number[], desvioUsado: number, memorias: MemoriaContornos[] = []): Colocacion {
  const modelo = construir(cfg, marcas, largo, memorias[0]);
  const parejas = revisarCiclo(modelo);
  const casos: CasoEnrolle[] = supuestos(cfg, ajustes.engorde ?? ENGORDE_POR_DEFECTO).map((c, k) => {
    const m = k === 0 ? modelo : construir(c, marcas, largo, memorias[k]);
    return { grosor: c.grosor, holgada: !c.conFunda, entrada: entradaDe(c), pareja: (k === 0 ? parejas : revisarCiclo(m))[0] ?? null, diametroFinal: diametroFinal(m) };
  });
  const peor = casos.reduce<Colocacion['peor']>((p, { pareja, ...caso }) =>
    pareja && (!p || pareja.separacion < p.pareja.separacion) ? { ...caso, pareja } : p, null);
  const angulos = angulosAlPerfil(modelo);
  const avisos: AvisoPuerta[] = [];
  const justa = parejas[0];
  if (justa && justa.separacion < ajustes.margen) {
    avisos.push({
      codigo: 'TUBOS_SOLAPAN',
      nivel: 'error',
      texto: `Los tubos ${comoQuedan(justa, ajustes.margen)}. Cambia el número de tubos o el reparto.`,
    });
  } else if (peor && peor.pareja.separacion < ajustes.margen) {
    // Solo pasa si el rollo engorda o las entradas quedan holgadas, y eso está sin medir: avisa, pero deja seguir.
    avisos.push({
      codigo: 'TUBOS_JUSTOS',
      nivel: 'aviso',
      texto: `Con ${decimales(peor.grosor)} mm por vuelta y las entradas de tubo ${{ medida: 'como se sueldan', ajustada: 'ajustadas', holgada: 'holgadas' }[peor.entrada]}, los tubos ${comoQuedan(peor.pareja, ajustes.margen)}. ${
        ajustes.engorde === undefined ? 'Este reparto se calculó sin contar con ello: recalcúlalo en el simulador.' : 'Cambia el número de tubos o el reparto.'}`,
    });
  }
  const encima = angulos.findIndex(angulo => angulo < ajustes.anguloPerfil);
  if (encima >= 0) {
    avisos.push({
      codigo: 'TUBO_SOBRE_PERFIL',
      nivel: 'error',
      texto: `El tubo ${encima + 1} cae encima del perfil fleco (${Math.round(angulos[encima])}°, mínimo ${mm(ajustes.anguloPerfil)}°).`,
    });
  }
  return { marcas, iguales, parejas, angulos, diametroFinal: casos[0].diametroFinal, desvioUsado, avisos, casos, peor };
}

const decimales = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 1 });
const comoQuedan = ({ i, j, separacion }: Pareja, margen: number) => separacion < 0
  ? `${i + 1} y ${j + 1} se montan al enrollar (les faltan ${decimales(-separacion)} mm)`
  : `${i + 1} y ${j + 1} quedan a ${decimales(separacion)} mm al enrollar (mínimo ${mm(margen)} mm)`;

// La pantalla, el corte y el plano piden el mismo reparto varias veces seguidas, y buscarlo es lo que tarda.
const RECIENTES = 30;
const recientes = new Map<string, Colocacion>();

export function colocarTubos(cfg: ConfigEnrolle, ajustes: AjustesEnrolle, datos: DatosColocar): Colocacion {
  const clave = JSON.stringify([cfg, ajustes, datos]);
  let colocacion = recientes.get(clave);
  if (!colocacion) {
    colocacion = calcularColocacion(cfg, ajustes, datos);
    if (recientes.size >= RECIENTES) recientes.delete(recientes.keys().next().value!);
    recientes.set(clave, colocacion);
  }
  return { ...colocacion, marcas: [...colocacion.marcas], avisos: [...colocacion.avisos] };
}

// Cada tubo ya colocado conserva su posición al añadir los siguientes. Si falla
// una pareja, descartamos de golpe todos los repartos que empiezan igual.
function buscarPorTramos(cfg: ConfigEnrolle, ajustes: AjustesEnrolle, datos: DatosColocar, iguales: number[]): Colocacion | undefined {
  const { largo, nTubos, conSaco, minimo } = datos;
  const { margen, desvio, tramoMaximo = Infinity } = ajustes;
  const tramos = nTubos + Number(conSaco);
  const minimoDe = (k: number) => minimo?.tramo === k ? minimo.largo : TRAMO_MINIMO;
  if (!nTubos || largo > tramos * tramoMaximo + 1e-8) return;
  const cfgs = supuestos(cfg, ajustes.engorde ?? 0);
  const memorias: MemoriaContornos[] = cfgs.map(() => new Map());
  const finalistas: Array<{ marcas: number[]; nota: number }> = [];
  const marcas: number[] = [];
  // Probar primero cerca del reparto igual. Acotar el trabajo también cuando
  // sobran huecos y muy pocas ramas se descartan (tubos pequeños o con saco).
  const divisiones = nTubos <= 3 ? 60 : Number.isFinite(tramoMaximo) ? 14 : 12;
  const pasos = [0];
  for (let i = 1; i <= divisiones && desvio > 0; i++) {
    const paso = Math.floor(3.5 * desvio * i / divisiones * 10) / 10;
    pasos.push(-paso, paso);
  }
  let restantes = 2200;
  function probar(nota: number) {
    const k = marcas.length;
    const anterior = marcas[k - 1] ?? 0;
    const pendientes = tramos - k - 1;
    const modelos: ModeloEnrolle[] = [];
    const opciones = pendientes ? pasos : [0];
    for (const paso of opciones) {
      if (restantes <= 0) return;
      const marca = pendientes ? Math.round((iguales[k] + paso) * 10) / 10 : largo;
      const tramo = marca - anterior;
      if (tramo < minimoDe(k) - 1e-8 || tramo > Math.max(tramoMaximo, minimoDe(k)) + 1e-8 || largo - marca < pendientes * TRAMO_MINIMO
        || (pendientes && largo - marca > pendientes * tramoMaximo + 1e-8)) continue;
      const corte = Math.max(margen, finalistas[1]?.nota ?? -Infinity);
      let valor = nota;
      for (let i = 0; i < cfgs.length; i++) {
        const modelo = modelos[i] ??= construir(cfgs[i], marcas, largo, memorias[i]);
        valor = Math.min(valor, admiteTubo(modelo, marca, i === 0 ? ajustes.anguloPerfil : 0, corte));
        if (valor < corte) break;
      }
      if (valor < corte) continue;
      marcas.push(marca);
      if (marcas.length === nTubos) {
        finalistas.push({ marcas: marcas.slice(), nota: valor });
        finalistas.sort((a, b) => b.nota - a.nota).splice(2);
      } else {
        restantes--;
        probar(valor);
      }
      marcas.pop();
    }
  }
  probar(Infinity);
  for (const { marcas } of finalistas) {
    const usado = Math.round(Math.max(...marcas.map((m, i) => Math.abs(m - iguales[i]))) * 10) / 10;
    const c = evaluar(cfg, ajustes, largo, marcas, iguales, usado, memorias);
    if (c.avisos.length) continue;
    if (usado > desvio + 1e-8) avisarDesvio(c, desvio);
    return c;
  }
}

const SUBIR_TRAMO = [1, 1.04, 1.08, 1.12, 1.16];
const SUBIR_DESVIO = [1, 2, 3.5];

/** El reparto que mejor aguanta los errores de colocación. Se amplía el límite solo hasta que los tubos no se montan. */
function buscarHolgado(cfg: ConfigEnrolle, ajustes: AjustesEnrolle, datos: DatosColocar): Colocacion | undefined {
  const { largo, nTubos, conSaco, minimo } = datos;
  const { margen, tolerancia, anguloPerfil, desvio, tramoMaximo } = ajustes;
  if (!tolerancia || nTubos < 2) return;
  const iguales = repartoIgual(largo, nTubos, conSaco), cfgs = supuestos(cfg, ajustes.engorde ?? 0);
  const memorias: MemoriaContornos[] = cfgs.map(() => new Map());
  let mejor: RepartoConErrores | undefined;
  for (const veces of tramoMaximo ? SUBIR_TRAMO : SUBIR_DESVIO) {
    const [reparto] = buscarConErrores(cfgs, {
      margen, tolerancia, anguloPerfil, tramoMinimo: k => minimo?.tramo === k ? minimo.largo : TRAMO_MINIMO,
      tramoMaximo: tramoMaximo ? tramoMaximo * veces : Infinity, desvio: tramoMaximo ? Infinity : desvio * veces,
    }, largo, nTubos, conSaco, iguales, memorias);
    if (reparto && (!mejor || reparto.hueco > mejor.hueco)) mejor = reparto;
    if (mejor && mejor.hueco >= 0) break;
  }
  if (!mejor) return;
  const usado = Math.round(Math.max(...mejor.marcas.map((m, k) => Math.abs(m - iguales[k]))) * 10) / 10;
  const c = evaluar(cfg, ajustes, largo, mejor.marcas, iguales, usado);
  if (c.avisos.length) return;
  if (usado > desvio + 1e-8) avisarDesvio(c, desvio);
  return c;
}

function revisarErrores(c: Colocacion, cfg: ConfigEnrolle, { engorde, margen, tolerancia }: AjustesEnrolle, largo: number) {
  if (!tolerancia) return;
  c.conErrores = parejaConErrores(supuestos(cfg, engorde ?? ENGORDE_POR_DEFECTO), c.marcas, largo, tolerancia);
  // Si ya no caben en su sitio exacto, basta con ese aviso.
  if (!c.conErrores || c.conErrores.separacion >= 0 || !c.peor || c.peor.pareja.separacion < margen) return;
  const { i, j, separacion } = c.conErrores;
  c.avisos.push({
    codigo: 'TUBOS_SIN_HOLGURA', nivel: 'aviso',
    texto: `Si los tubos se colocan ${decimales(tolerancia)} mm fuera de su sitio, el ${i + 1} y el ${j + 1} se montan al enrollar (les faltan ${decimales(-separacion)} mm). Cambia el número de tubos o el reparto, o colócalos con mucho cuidado.`,
  });
}

function calcularColocacion(cfg: ConfigEnrolle, ajustes: AjustesEnrolle, datos: DatosColocar): Colocacion {
  const { largo, nTubos, conSaco, manual } = datos;
  const { tramoMaximo, engorde } = ajustes;
  const automatico = engorde !== undefined && manual?.length !== nTubos && nTubos <= 5;
  let limitada: Colocacion | undefined;
  if (automatico) limitada = buscarHolgado(cfg, ajustes, datos);
  if (!limitada && tramoMaximo !== undefined && automatico) {
    // Si con el máximo no hay sitio, se sube poco a poco: antes 125 que saltar a un tramo de 150.
    for (const veces of SUBIR_TRAMO) {
      limitada = buscarPorTramos(cfg, { ...ajustes, tramoMaximo: tramoMaximo * veces }, datos, repartoIgual(largo, nTubos, conSaco));
      if (limitada) break;
    }
  }
  const c = limitada ?? calcularSinLimite(cfg, ajustes, datos);
  revisarErrores(c, cfg, ajustes, largo);
  if (tramoMaximo !== undefined && engorde !== undefined) {
    // Con un máximo entre tubos, eso es lo que manda: alejarse del reparto igual ya no dice nada.
    c.avisos = c.avisos.filter(a => a.codigo !== 'DESVIO_EXCEDIDO');
    const puntos = conSaco ? [...c.marcas, largo] : c.marcas;
    puntos.forEach((marca, i) => {
      const tramo = marca - (puntos[i - 1] ?? 0);
      if (tramo <= tramoMaximo + 1e-8) return;
      const desde = i === 0 ? cfg.altoPerfil > 0 ? 'perfil' : 'borde de arriba' : 'tubo ' + i;
      const hasta = i === nTubos ? 'saco' : 'tubo ' + (i + 1);
      c.avisos.push({
        codigo: 'TRAMO_LARGO', nivel: 'aviso',
        texto: `El tramo del ${desde} al ${hasta} mide ${decimales(tramo)} mm y el máximo es ${decimales(tramoMaximo)} mm.`,
      });
    });
  }
  return c;
}

function calcularSinLimite(cfg: ConfigEnrolle, ajustes: AjustesEnrolle, datos: DatosColocar): Colocacion {
  const { largo, nTubos, conSaco, manual } = datos;
  const { desvio } = ajustes;
  const iguales = repartoIgual(largo, nTubos, conSaco);
  // Con ventana, solo vale la búsqueda que le guarda el sitio. Si no hay reparto, queda el igual con su aviso.
  if (datos.minimo && manual?.length !== nTubos && nTubos <= 5)
    return buscarPorTramos(cfg, { ...ajustes, tramoMaximo: undefined }, datos, iguales) ?? evaluar(cfg, ajustes, largo, iguales, iguales, 0);
  if (manual?.length === nTubos) {
    const usado = Math.max(0, ...manual.map((marca, k) => Math.abs(marca - iguales[k])));
    return evaluar(cfg, ajustes, largo, manual, iguales, usado);
  }
  const anterior = ajustes.engorde === undefined;
  // Lo que valga con la lona apretada, revisado después en todos los supuestos.
  const soloApretado = () => {
    const apretado = calcularSinLimite(cfg, { ...ajustes, engorde: 0 }, datos);
    const c = evaluar(cfg, ajustes, largo, apretado.marcas, iguales, apretado.desvioUsado);
    return { ...c, avisos: [...apretado.avisos.filter(a => a.codigo === 'DESVIO_EXCEDIDO'), ...c.avisos] };
  };
  if (ajustes.engorde && nTubos > 5) return soloApretado();
  if (ajustes.engorde && nTubos === 5) {
    return buscarPorTramos(cfg, { ...ajustes, tramoMaximo: undefined }, datos, iguales) ?? soloApretado();
  }
  const memorias: MemoriaContornos[] = supuestos(cfg, ajustes.engorde ?? ENGORDE_POR_DEFECTO).map(() => new Map());
  // En los pedidos anteriores solo cuenta lo que contaba entonces, para que salga el mismo reparto.
  const cabe = (c: Colocacion) => !c.avisos.some(a => !anterior || a.codigo !== 'TUBOS_JUSTOS');
  const dentro = buscar(cfg, ajustes, datos, iguales, desvio, memorias);
  if (cabe(dentro)) return dentro;
  // Si no cabe dentro del desvío, se prueba con más y se avisa para que lo decida el técnico.
  let fuera: Colocacion | undefined;
  for (const veces of anterior ? [2] : [2, 3.5]) {
    const c = buscar(cfg, ajustes, datos, iguales, veces * desvio, memorias);
    if (cabe(c)) { fuera = c; break; }
  }
  if (!fuera) {
    if (ajustes.engorde && nTubos === 4) {
      const alternativa = buscarPorTramos(cfg, { ...ajustes, tramoMaximo: undefined }, datos, iguales);
      if (alternativa) return alternativa;
    }
    if (!ajustes.engorde || !dentro.avisos.some(a => a.nivel === 'error')) return dentro;
    // Ningún reparto aguanta en todos los supuestos: al menos, que valga con la lona apretada, como hasta ahora.
    const apretado = soloApretado();
    return apretado.avisos.some(a => a.nivel === 'error') ? dentro : apretado;
  }
  avisarDesvio(fuera, desvio);
  return fuera;
}

function avisarDesvio(fuera: Colocacion, desvio: number) {
  fuera.avisos.unshift({
    codigo: 'DESVIO_EXCEDIDO',
    nivel: 'aviso',
    texto: `Para separar los tubos, algún tramo se aleja del reparto igual más de ${mm(desvio)} mm. Revisa las posiciones.`,
  });
}
