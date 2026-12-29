// Al marcar y soldar, un tubo puede quedar unos milímetros fuera de su raya. Aquí se busca el reparto que mejor lo
// aguanta. `cfgs` son los supuestos del rollo (apretado o flojo, entradas ajustadas u holgadas); vale el peor.
import { admiteTubo, construir, revisarCiclo, type ConfigEnrolle, type MemoriaContornos, type ModeloEnrolle, type Pareja } from './geometria.ts';

export interface LimitesReparto {
  /** Hueco que tiene que quedar con cada tubo en su sitio exacto. */
  margen: number;
  /** mm que puede quedar cada tubo fuera de su sitio, hacia arriba o hacia abajo. */
  tolerancia: number;
  anguloPerfil: number;
  tramoMinimo: (tramo: number) => number;
  tramoMaximo: number;
  /** Lo que se puede alejar cada tubo del reparto igual. */
  desvio: number;
}
interface Pista { supuesto: number; errores: number[] }
export interface RepartoConErrores { marcas: number[]; hueco: number }

const APROXIMACION = 120; // mm, lo que el tubo ve de cerca del rollo antes de apoyarse
const decima = (x: number) => Math.round(x * 10) / 10;

/** Prueba todas las combinaciones de tubos movidos y devuelve el hueco de la peor, o el primero que no pase de `batir`. */
function peorCombinacion(cfgs: ConfigEnrolle[], marcas: number[], largo: number, tolerancia: number, batir: number, pista: Pista, memorias: MemoriaContornos[]) {
  let hueco = Infinity, supuesto = 0, movidas: number[] = [];
  const fin = largo + tolerancia;
  // Lo que descartó el último reparto suele descartar también a este: se prueba antes que nada.
  const { errores } = pista;
  for (let k = 1; k < errores.length; k++) {
    const puestas = marcas.slice(0, k).map((m, i) => m + errores[i]);
    const libre = admiteTubo(construir(cfgs[pista.supuesto], puestas, fin, memorias[pista.supuesto]), marcas[k] + errores[k], 0, batir, APROXIMACION);
    if (libre <= batir) return { hueco: libre, supuesto, movidas };
  }
  const bajar = (c: number, puestas: number[]): boolean => {
    const modelo = construir(cfgs[c], puestas, fin, memorias[c]);
    for (const error of [-tolerancia, tolerancia]) {
      const marca = marcas[puestas.length] + error;
      const libre = puestas.length ? admiteTubo(modelo, marca, 0, batir, APROXIMACION) : Infinity;
      if (libre < hueco) { hueco = libre; supuesto = c; movidas = [...puestas, marca]; }
      if (hueco <= batir) return true;
      if (puestas.length + 1 < marcas.length && bajar(c, [...puestas, marca])) return true;
    }
    return false;
  };
  for (let c = 0; c < cfgs.length; c++) if (bajar(c, [])) {
    pista.supuesto = c;
    pista.errores = movidas.map((m, k) => m - marcas[k]);
    break;
  }
  return { hueco, supuesto, movidas };
}

/** La pareja más justa cuando los tubos quedan `tolerancia` mm fuera de su sitio de la peor manera. */
export function parejaConErrores(cfgs: ConfigEnrolle[], marcas: number[], largo: number, tolerancia: number): Pareja | null {
  if (marcas.length < 2 || marcas.length > MAX_TUBOS_CON_ERRORES) return null;
  const { supuesto, movidas } = peorCombinacion(cfgs, marcas, largo, tolerancia, -Infinity, { supuesto: 0, errores: [] }, cfgs.map(() => new Map()));
  // Un reparto a mano puede tener los tubos pegados: la criba se para antes de llegar al último.
  const completas = marcas.map((m, k) => movidas[k] ?? m);
  return revisarCiclo(construir(cfgs[supuesto], completas, Math.max(largo, completas.at(-1)!)))[0];
}

/** Cada cuántos mm se prueba un tubo, cuántos repartos se guardan, cuántos se afinan al milímetro y cuántos comienzos
 * se miran. Con cinco tubos hay tantos que se abre la rejilla: de 4850 a 5550 mm sale casi el mismo hueco en la mitad
 * de tiempo. */
const trabajoPara = (nTubos: number) => nTubos > 4 ? { paso: 32, finalistas: 4, afinar: 2, comienzos: 1500 } : { paso: 25, finalistas: 6, afinar: 6, comienzos: 2500 };
// Más tubos no se comprueban: las combinaciones se doblan con cada uno.
const MAX_TUBOS_CON_ERRORES = 7;
// Un milímetro más de hueco no compensa dejar un tramo 5 cm más corto: ahí va el rótulo y queda peor repartido.
const CORTO_POR_MM = 50;

export function buscarConErrores(cfgs: ConfigEnrolle[], limites: LimitesReparto, largo: number, nTubos: number, conSaco: boolean, iguales: number[], memorias: MemoriaContornos[]): RepartoConErrores[] {
  const { margen, tolerancia, anguloPerfil, tramoMinimo, tramoMaximo, desvio } = limites;
  const trabajo = trabajoPara(nTubos);
  const tramos = nTubos + Number(conSaco), moviles = conSaco ? nTubos : nTubos - 1;
  const orden = cfgs.map((_, k) => k).reverse(); // primero el rollo flojo, que descarta más
  const vale = (marcas: number[]) => marcas.every((m, k) => {
    const tramo = m - (marcas[k - 1] ?? 0);
    return tramo >= tramoMinimo(k) - 1e-8 && tramo <= Math.max(tramoMaximo, tramoMinimo(k)) + 1e-8 && (k >= moviles || Math.abs(m - iguales[k]) <= desvio + 1e-8);
  }) && (!conSaco || largo - marcas[nTubos - 1] >= tramoMinimo(nTubos) - 1e-8 && largo - marcas[nTubos - 1] <= Math.max(tramoMaximo, tramoMinimo(nTubos)) + 1e-8);

  // Si dos tubos se mueven al revés, entre ellos cambia el doble. Con eso se criba rápido, moviendo solo el nuevo.
  const ventana = [0, -2 * tolerancia, 2 * tolerancia, -tolerancia, tolerancia];
  const cribar = (modelo: (c: number) => ModeloEnrolle, marca: number, corte: number) => {
    let nota = Infinity;
    for (const c of orden) for (const d of ventana) {
      const libre = admiteTubo(modelo(c), marca + d, d === 0 && c === 0 ? anguloPerfil : 0, corte, APROXIMACION);
      if (d === 0 && libre < margen) return -Infinity;
      if (libre < corte) return -Infinity;
      nota = Math.min(nota, libre);
    }
    return nota;
  };

  const masCorto = (marcas: number[]) => Math.min(...(conSaco ? [...marcas, largo] : marcas).map((m, k, todas) => m - (todas[k - 1] ?? 0)));
  // Hasta el margen manda el hueco; por encima, también que no quede un tramo corto.
  const nota = ({ marcas, hueco }: RepartoConErrores) => Math.min(hueco, margen) * 100 + hueco + masCorto(marcas) / CORTO_POR_MM;
  const finalistas: RepartoConErrores[] = [];
  let restantes = trabajo.comienzos;
  const corte = () => finalistas.length < trabajo.finalistas ? -8 : Math.min(margen, finalistas[trabajo.finalistas - 1].hueco);
  const probar = (marcas: number[], hueco: number) => {
    const k = marcas.length, pendientes = tramos - k - 1, anterior = marcas[k - 1] ?? 0;
    // Casi todas las marcas caen en el primer supuesto: los demás se calculan solo si hacen falta.
    const modelos: ModeloEnrolle[] = [];
    const modelo = (c: number) => modelos[c] ??= construir(cfgs[c], marcas, largo + 2 * tolerancia, memorias[c]);
    const pasos = pendientes ? Math.floor(Math.min(desvio, largo) / trabajo.paso) : 0;
    for (let i = 0; i <= 2 * pasos; i++) {
      if (restantes <= 0) return;
      const marca = pendientes ? decima(iguales[k] + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * trabajo.paso) : largo;
      const tramo = marca - anterior;
      if (tramo < tramoMinimo(k) - 1e-8 || tramo > Math.max(tramoMaximo, tramoMinimo(k)) + 1e-8
        || pendientes && largo - marca > pendientes * tramoMaximo + 1e-8) continue;
      const valor = Math.min(hueco, cribar(modelo, marca, corte()));
      if (valor === -Infinity) continue;
      const nuevas = [...marcas, marca];
      if (nuevas.length < nTubos) { restantes--; probar(nuevas, valor); } else if (vale(nuevas)) {
        finalistas.push({ marcas: nuevas, hueco: valor });
        finalistas.sort((a, b) => nota(b) - nota(a)).splice(trabajo.finalistas);
      }
    }
  };
  probar([], Infinity);

  const exacto = (marcas: number[]) => cfgs.every((cfg, c) => marcas.every((marca, k) =>
    admiteTubo(construir(cfg, marcas.slice(0, k), largo, memorias[c]), marca, c === 0 ? anguloPerfil : 0, margen, APROXIMACION) >= margen));
  const pista: Pista = { supuesto: 0, errores: [] };
  const medir = (marcas: number[], batir: number) => peorCombinacion(cfgs, marcas, largo, tolerancia, batir, pista, memorias).hueco;
  const pulir = (reparto: RepartoConErrores, pasos: number[]) => {
    let mejor = reparto;
    for (const paso of pasos) for (let mejora = true; mejora;) {
      mejora = false;
      // Mover un tubo o varios seguidos a la vez: así se conserva la distancia entre ellos.
      for (let desde = 0; desde < moviles; desde++) for (let hasta = desde; hasta < moviles; hasta++) for (const d of [-paso, paso]) {
        const nuevas = mejor.marcas.map((m, k) => k >= desde && k <= hasta ? decima(m + d) : m);
        if (!vale(nuevas)) continue;
        const hueco = medir(nuevas, mejor.hueco + 0.05);
        if (hueco > mejor.hueco + 0.05 && exacto(nuevas)) { mejor = { marcas: nuevas, hueco }; mejora = true; }
      }
    }
    return mejor;
  };
  const ordenar = (repartos: RepartoConErrores[]) => repartos.sort((a, b) => nota(b) - nota(a));
  const grueso = trabajo.afinar < trabajo.finalistas ? [12] : [12, 6];
  const gruesos = ordenar(finalistas.map(({ marcas }) => pulir({ marcas, hueco: medir(marcas, -Infinity) }, grueso)));
  // Los que siguen lejos de caber no llegan afinándolos: se pasa al límite siguiente.
  return ordenar(gruesos.filter(({ hueco }) => hueco > -5).slice(0, trabajo.afinar).map(reparto => pulir(reparto, [6, 3, 1])));
}
