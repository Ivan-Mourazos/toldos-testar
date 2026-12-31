import { AIRE_SOBRE_AVISOS_CM, tieneOpciones } from './opcionesRestos.ts';
import { rotuloEnCajaAbrigo, rotulosAbrigo } from './rotulosAbrigo.ts';
import { BORDE_MINIMO_MM } from '../domain/corteLona/estirarAlBorde.js';
import { rotularCortePortanova } from './rotulosCortePortanova.js';
import { retocarPortanova } from './retoquesPortanova.js';
import { dibujarVentanasPlano } from './ventanasPlano.ts';
import { notaPlanoApilable, rotuloEntradaApilable, ventanalesApilable } from './ventanalesApilable.ts';
import { dibujarSacoConfeccionado, dibujarOpcionesSacoArena } from './planoSacoArena.ts';
import { dibujarCortina } from './planoCortina.ts';
import { esCortina } from './cortina.ts';
import { awningLetter } from '../domain/awningCompleteness.js';
import { escribirDxfPlano } from '../domain/corteLona/presentacion.js';
import { CRISTAL, rayasCristal } from '../domain/corteLona/estiloImpresion.js';
import { anchoArial, textoSeguro } from '../domain/corteLona/texto.js';
import { alturasTubos, calcularPuerta, desfaseCintas } from './calcular.ts';
import { huecosSinEscuadrado, llevaEscuadrado } from './escuadrado.ts';
import { flechaEmpate } from './marcasEmpate.ts';
import { fusionarCortesPuertas, RENGLON_TITULO_MM, SEPARACION_EXTRA_FILAS, TITULO_MATERIAL_MM } from './corte.ts';
import { esClientePortanova } from './clientePortanova.ts';
import { ALTO_PUERTA_DEL_SACO, esSoloSaco, materialVisible, puertaDelSaco } from './soloSaco.ts';
import { fichaDePuerta } from './clientes.ts';
import { bajoDobleSaco, desnivelSuelo, envoltorioDobleSaco, pestanaDerecha, rotuloSaco, sacoApilable, sacoPuerta, sacoUtil } from './saco.ts';
import { cajaRestos, corteEnPlano, cotasRestos, entidadesDePieza, textosFuera } from './corteEnPlano.ts';
import { bloqueFlechaEnrollable, dibujarAlzadoEnrollable, ENTRE_PUERTAS, hojasPuertas, lienzoAMetros, origenCorte, sumarLienzo, type LienzoEnrollable } from './planoEnrollable.ts';
import { cabenNotasEnFranja, DISPOSICIONES_PORTANOVA, presentacionPortanova, type RepartoPortanova } from './plantillaPortanova.ts';
import type { CortePuertas, EntidadesPuertas, Hueco, PedidoPuertas, PiezaPuerta, Puerta, Punto } from './tipos.ts';

// Alzados de oficina, separados del SVG del configurador. Referencias locales:
// AR2605036/4906 (apilables), AR2604904/4526 (autorreparables).
type Lienzo = LienzoEnrollable;
import { columnasDeFilas, escalaEnZona, modeloCortePortanova, repartirVentanasCorte, type FilaCorte, type Zona } from './repartoCorte.ts';
const vacio = (): Lienzo => ({ lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [] });
const num = (v: number) => v.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const linea = (l: Lienzo, capa: string, x1: number, y1: number, x2: number, y2: number, color?: number) =>
  l.lineas.push({ capa, x1, y1, x2, y2, ...(color == null ? {} : { color }) });
const texto = (l: Lienzo, valor: string, x: number, y: number, h: number, giro = 0, capa = 'texto') =>
  l.textos.push({ capa, valor: capa === 'ROTULADOR' ? valor : textoSeguro(valor), x, y, h, centrado: true, giro });
/** Cm entre sacos o cristales de la misma fila del corte: sitio para la cota de la derecha del saco partido. */
export const ENTRE_MUESTRAS = 80;
// El material de cada fila del corte, grande (Iván, 24/10/2026): hasta 20 cm, a lo ancho de la fila.
function sumarEntidades(l: Lienzo, e: EntidadesPuertas, dx = 0, dy = 0) {
  l.lineas.push(...e.lineas.map(a => ({ ...a, x1: a.x1 + dx, x2: a.x2 + dx, y1: a.y1 + dy, y2: a.y2 + dy })));
  l.arcos.push(...e.arcos.map(a => ({ ...a, x: a.x + dx, y: a.y + dy })));
  l.circulos.push(...e.circulos.map(a => ({ ...a, x: a.x + dx, y: a.y + dy })));
  l.textos.push(...e.textos.map(a => ({ ...a, x: a.x + dx, y: a.y + dy })));
}
/** Los textos del DXF de corte de fuera de las piezas, en una línea encima de la fila, grandes y sin pasarse de su ancho. */
function rotuloFila(l: Lienzo, textos: EntidadesPuertas['textos'], y: number) {
  // Del mismo tamaño que el título de la lona, aunque la fila sea corta (Iván, 26/10/2026).
  const alto = TITULO_MATERIAL_MM / 10;
  let x = 0;
  for (const a of textos) {
    l.textos.push({ capa: a.capa, valor: a.valor, x, y, h: alto, centrado: false, giro: 0, ...(a.literal ? { literal: true } : {}) });
    Object.assign(l.textos.at(-1)!, { ancla: 4 });
    x += anchoArial(`${a.valor}    `, alto);
  }
}
const contorno = (l: Lienzo, capa: string, puntos: Punto[], color?: number) => puntos.forEach((a, i) => {
  const b = puntos[(i + 1) % puntos.length]; linea(l, capa, ...a, ...b, color);
});
const rect = (l: Lienzo, capa: string, x: number, y: number, w: number, h: number): Punto[] => {
  const puntos: Punto[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  contorno(l, capa, puntos); return puntos;
};
const cota = (l: Lienzo, x1: number, y1: number, x2: number, y2: number, d: number, estilo = 'XERAL', posicionTexto?: Punto) =>
  l.cotas.push({ capa: 'cotas', estilo, x1, y1, x2, y2, d, giro: x1 === x2 ? 90 : 0, valor: Math.hypot(x2 - x1, y2 - y1), ...(posicionTexto ? { posicionTexto } : {}) });
const flecha = (l: Lienzo, x: number, y: number, giro: number, sx = 1) => l.inserciones.push({ capa: 'ROTULADOR', nombre: 'FLECHA2', x, y, giro, sx });

/** Contorno con arcos de 90°, conservados como bulges de la polilínea de oficina. */
function redondeado(l: Lienzo, capa: string, x: number, y: number, w: number, h: number, radio: number) {
  const r = Math.min(radio, w / 2, h / 2), b = Math.tan(Math.PI / 8);
  l.polilineas.push({ capa, cerrada: true, puntos: [[x + r, y], [x + w - r, y], [x + w, y + r], [x + w, y + h - r],
    [x + w - r, y + h], [x + r, y + h], [x, y + h - r], [x, y + r]], curvas: [0, b, 0, b, 0, b, 0, b] });
}

/** Huecos de una E.T. en coordenadas de la puerta (0 a F). Si la E.T. sobresale del frente (apilables de más de
 * 6 m, 1 cm por lado), los de los extremos se corren ese cm; las cintas ya se miden desde el borde de la puerta.
 * AR2605391 (Iván, 04/11/2026): la muesca del extremo derecho salía 1 cm fuera y la cadena daba 25 y 4 en vez de 23 y 6. */
function huecosEnPuerta(e: { largo: number; huecos: Hueco[] }, F: number): Hueco[] {
  const d = desfaseCintas(e, F);
  return e.huecos.map(h => (h.x <= 1.01 || h.x + h.ancho >= e.largo - 1.01) ? { ...h, x: h.x - d } : { ...h });
}

function huecoEntrada(l: Lienzo, h: Hueco, eje: number, altoEntrada: number, F: number, cerrado = false) {
  const y = eje - altoEntrada / 2 + h.y, r = Math.min(h.radio, h.ancho / 2, h.alto / 2), b = Math.tan(Math.PI / 8);
  // Los huecos laterales se abren hacia fuera; no se cierra ese lado en el alzado.
  if (!cerrado && (h.x <= 1.01 || h.x + h.ancho >= F - 1.01)) {
    const izq = h.x <= 1.01, x = izq ? h.x : h.x + h.ancho, signo = izq ? 1 : -1;
    l.polilineas.push({ capa: 'CUTTER', cerrada: false,
      puntos: [[x, y + h.alto], [x + signo * (h.ancho - r), y + h.alto], [x + signo * h.ancho, y + h.alto - r],
        [x + signo * h.ancho, y + r], [x + signo * (h.ancho - r), y], [x, y]], curvas: [0, -signo * b, 0, -signo * b, 0, 0] });
  } else redondeado(l, 'CUTTER', h.x, y, h.ancho, h.alto, h.radio);
}

/** Rótulos centrados en el mayor espacio libre del paño, evitando entradas, ventanas y empates. */
function rotulos(l: Lienzo, p: Puerta, codigo: string, x: number, abajo: number, arriba: number, ancho: number,
  obstaculos: Array<[number, number]>, primero: boolean, opciones: { cantidad?: boolean; reves?: boolean; of?: boolean } = {}) {
  let huecos: Array<[number, number]> = [[abajo + 4, arriba - 4]];
  for (const [a, b] of obstaculos) huecos = huecos.flatMap(([y0, y1]) => b <= y0 || a >= y1 ? [[y0, y1] as [number, number]]
    : [[y0, Math.min(y1, a - 4)], [Math.max(y0, b + 4), y1]].filter(([u, v]) => v > u) as Array<[number, number]>);
  const libre = huecos.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0] ?? [abajo, arriba];
  const cantidad = primero && opciones.cantidad !== false && p.cantidad > 1;
  const cantidadSeparada = cantidad && p.modelo === 'PUERTAPLE';
  const valores = [...(cantidad && !cantidadSeparada ? [`X${p.cantidad}`] : []), codigo,
    ...((opciones.reves ?? primero) ? ['REVÉS'] : []), ...((opciones.of ?? primero) && p.of.trim() ? [p.of.trim()] : [])];
  const alto = Math.max(1, libre[1] - libre[0]);
  const tope = p.modelo === 'PUERTAUTO' ? 25 : 20;
  // Iván, 06/11/2026: uno encima de otro y grandes, como en las enrollables, si hay sitio; en fila solo si así salen
  // más grandes (paños bajos).
  const apilados = [...(cantidad ? [`X${p.cantidad}`] : []), ...valores.filter(v => v !== `X${p.cantidad}`)];
  const hApilados = Math.min(tope, alto / (apilados.length * 1.5 + .5), ...apilados.map(v => ancho * .82 / anchoArial(v, 1)));
  const columna = ancho / valores.length;
  const hFila = p.modelo === 'PUERTAPLE' && valores.length > 1
    ? Math.min(tope, alto * (cantidadSeparada ? .3 : .65), ...valores.map(v => columna * .82 / anchoArial(v, 1))) : 0;
  const fila = hFila > hApilados;
  if (!fila) {
    apilados.forEach((v, i) => texto(l, v, x, (libre[0] + libre[1]) / 2 + ((apilados.length - 1) / 2 - i) * hApilados * 1.5, hApilados));
    return;
  }
  const h = hFila;
  valores.forEach((v, i) => texto(l, v, fila ? x - ancho / 2 + columna * (i + .5) : x,
    (libre[0] + libre[1]) / 2 + (fila ? cantidadSeparada ? -h * .65 : 0 : ((valores.length - 1) / 2 - i) * h * 1.5), h));
  if (cantidadSeparada) texto(l, `X${p.cantidad}`, x, (libre[0] + libre[1]) / 2 + h * .8, h * .8);
}

function dibujarSaco(l: Lienzo, p: Puerta, letraPuerta = '') {
  const destino = l, desnivel = desnivelSuelo(p), derecha = pestanaDerecha(p);
  const ple = p.modelo === 'PUERTAPLE', doble = ple && p.apilable.doble;
  if (desnivel || (derecha && !doble)) l = vacio();
  const env = envoltorioDobleSaco(p);
  const w = doble ? env.ancho : p.frente, h = doble ? env.corte : sacoPuerta(p).corte;
  const pestaña = ple ? doble ? env.pestana : 10 : 0, hp = ple ? doble ? env.altoPestana : sacoApilable(p).altoPestana : 0;
  // Con doble saco dejamos sitio debajo del faldón para las notas de solapa y velcros del saco interior (plantilla Portanova).
  const ys = doble ? -p.alto + bajoDobleSaco(p) - 58 : -p.alto - (ple ? 49.0879644349 : 40);
  const margen = llevaEscuadrado(p) ? 1 : 0;
  contorno(l, 'referencias', pestaña ? [[0, ys], [w + margen, ys], [w + margen, ys - h], [0, ys - h], [0, ys - 2 - hp],
    [-pestaña - margen, ys - 2 - hp], [-pestaña - margen, ys - 2], [0, ys - 2]] : [[0 - margen, ys], [w + margen, ys], [w + margen, ys - h], [0 - margen, ys - h]]);
  for (const y of [ys - 2, ys - h / 2, ys - h + 2]) linea(l, 'vent-pre-noimpr', 0, y, w, y);
  const sombrear = (x: number, y: number, ancho: number, alto: number, solido: boolean) => {
    const puntos = rect(l, 'referencia-1', x, y, ancho, alto); l.sombreados.push({ capa: 'referencia-1', puntos, solido });
  };
  if (ple && !doble) {
    sombrear(-pestaña, ys - 2 - hp, 5, hp, true);
    sombrear(3, ys - h + 2, 5, hp, false);
    const tx = 35, ht = Math.min(7, w / 45);
    for (const [cara, tipo, yc, borde, bx] of [
      ['REVÉS', 'BRAVO', ys + 17, ys - 2, -pestaña + 5],
      ['DERECHO', 'SUAVE', ys - h - 17, ys - h + 2, 5.5],
    ] as const) {
      // La nota empieza pasada la cota de la pestaña y del velcro, para que su flecha salga limpia.
      const nota = `COSER VELCRO ${cara}`, xn = Math.max(tx + 28, 20 + anchoArial(nota, ht) / 2);
      texto(l, nota, xn, yc + ht * .7, ht);
      texto(l, `DE 5 ${tipo}`, xn, yc - ht * .7, ht);
      linea(l, 'texto', tx - 2, yc, bx, borde);
    }
    // Su número no cabe entre las dos rayas: al lado, por fuera del saco.
    cota(l, 0, ys - h + 2, 3, ys - h + 2, ys - h - 10, 'XERAL', [-8, ys - h - 10]);
  } else if (doble) {
    // Envoltorio liso sin pestaña ni velcros: solo el texto centrado debajo (plantilla Portanova y AR2605641).
    texto(l, 'CENTRAR EL SACO AL ANCHO DE LA PUERTA', w / 2, ys - h - 15, Math.min(10, w / 40));
  } else {
    for (const x of [0, w - 3]) {
      sombrear(x, ys - h / 2, 3, h / 2, true); sombrear(x, ys - h, 3, h / 2, false);
      const tx = x === 0 ? w * .23 : w * .77;
      const ht = Math.min(7, w / 55);
      texto(l, 'VELCRO BRAVO REVÉS DE 3', tx, ys + 10, ht);
      texto(l, 'VELCRO SUAVE REVÉS DE 3', tx, ys - h - 10, ht);
      linea(l, 'texto', tx, ys + 6, x + 1.5, ys - h / 4);
      linea(l, 'texto', tx, ys - h - 6, x + 1.5, ys - h * 3 / 4);
    }
    texto(l, 'CREMALLERA SOLDADA HASTA MITAD DE SACO', w / 2, ys - h - 32, Math.min(10, w / 45));
  }
  // Con varias puertas, el saco dice de cuál es, con su letra (Iván, 24/10/2026, AR2605035).
  const material = letraPuerta ? `${rotuloSaco(p)} · ${letraPuerta}` : rotuloSaco(p);
  if (desnivel) {
    // Iván, 23/10/2026 (AR2605035): sin cota del largo y el material entre la raya de arriba
    // y la del medio, paralelo a ellas.
    const banda = h / 2 - 2;
    texto(l, material, w / 2, ys - 2 - banda / 2, Math.min(10, w / 40, banda * .6), Math.atan(desnivel / p.frente) * 180 / Math.PI);
  } else if (doble) {
    // Material en la mitad superior y cota del largo debajo de la línea central, como en la plantilla Portanova.
    const banda = h / 2 - 2;
    texto(l, material, w / 2, ys - 2 - banda / 2, Math.min(10, w / 40, banda * .65));
    cota(l, 0, ys - h, w, ys - h, ys - h * .62, 'XERAL 5');
  } else {
    // El material, en la mitad de arriba, y el largo debajo de la raya del medio: juntos se pisaban.
    const banda = h / 2 - 2;
    texto(l, material, w / 2, ys - 2 - banda / 2, Math.min(10, w / 40, banda * .65));
    cota(l, 0, ys - h, w, ys - h, ys - h * .7, 'XERAL 5');
  }
  cota(l, 0, ys - h, 0, ys, doble ? -18 : -25);
  if (derecha && !doble) {
    // Pestaña a la derecha: el mismo dibujo dado la vuelta; los textos van centrados y no se espejan.
    const x = (v: number) => w - v;
    for (const a of l.lineas) { a.x1 = x(a.x1); a.x2 = x(a.x2); }
    for (const a of l.textos) a.x = x(a.x);
    // Las notas de los velcros, 20 más hacia dentro para no chocar con la cota de la pestaña (AR2605035).
    for (const a of l.textos) if (/^(COSER VELCRO|DE 5 )/.test(a.valor)) a.x -= 20;
    for (const a of l.lineas) if (a.capa === 'texto') a.x1 -= 20;
    for (const a of l.sombreados) a.puntos = a.puntos.map(([u, v]): Punto => [x(u), v]);
    for (const a of l.cotas) {
      if (a.posicionTexto) a.posicionTexto = [x(a.posicionTexto[0]), a.posicionTexto[1]];
      if (a.giro === 90) { a.x1 = x(a.x1); a.x2 = x(a.x2); a.d = x(a.d); }
      else { [a.x1, a.x2] = [x(a.x2), x(a.x1)]; [a.y1, a.y2] = [a.y2, a.y1]; }
    }
  }
  if (desnivel) {
    const mover = (x:number,y:number) => y + desnivel*x/p.frente-Math.max(0,desnivel);
    // El saco como se corta (inclinarSaco): la mitad de arriba cizallada, con la cabeza vertical, y la de abajo su
    // reflejo sobre la raya del doblez, con la cabeza un poco torcida (Iván, 26/10/2026, AR2605035: el corte ya estaba
    // bien, pero el dibujo seguía con las dos cabezas verticales). Lo de fuera del saco solo se cizalla.
    const m = desnivel / p.frente, fold = ys - h / 2, k = 1 / (1 + m * m);
    const doblar = (x: number, y: number): [number, number] => {
      if (y >= fold - 1e-9 || y < ys - h - 1e-6) return [x, mover(x, y)];
      const dy = fold - y + m * x, t = (x + m * dy) * k;
      return [2 * t - x, fold + 2 * m * t - dy - Math.max(0, desnivel)];
    };
    // Las rayas que cruzan el doblez se parten en él, para que cada mitad tome su forma.
    l.lineas = l.lineas.flatMap(a => {
      if ((a.y1 - fold) * (a.y2 - fold) >= 0) return [a];
      const xc = a.x1 + (a.x2 - a.x1) * (fold - a.y1) / (a.y2 - a.y1);
      return [{ ...a, x2: xc, y2: fold }, { ...a, x1: xc, y1: fold }];
    });
    for (const a of l.lineas) { [a.x1, a.y1] = doblar(a.x1, a.y1); [a.x2, a.y2] = doblar(a.x2, a.y2); }
    // Los de fuera del saco, con la punta del texto que más se acerca a él: con la pendiente, el centro no basta y
    // los velcros pisaban la raya (Iván, 23/10/2026, AR2605035).
    for (const a of l.textos) {
      const m = anchoArial(a.valor, a.h) / 2, puntas = [mover(a.x - m, a.y), mover(a.x + m, a.y)];
      a.y = a.y > ys ? Math.max(...puntas) : a.y < ys - h ? Math.min(...puntas) : mover(a.x, a.y);
    }
    for (const a of l.sombreados) a.puntos=a.puntos.map(([x,y])=>doblar(x,y));
    for (const a of l.cotas) {
      // La del largo, alineada con el lado diagonal: mide lo que de verdad se corta (Iván, 23/10/2026, AR2605035).
      if (a.giro === 0) Object.assign(a, { alineada: true, desvio: a.d - a.y1 });
      // Los extremos se mueven como el saco (doblado), para que se enganchen a su propia raya y no a la de la puerta de al
      // lado (Iván, 28/10/2026, AR2605035: «la cota verde no se engancha donde debe»).
      const antes = a.y1;
      [a.x1, a.y1] = doblar(a.x1, a.y1); [a.x2, a.y2] = doblar(a.x2, a.y2);
      // El número que va fuera de su raya baja con ella.
      if (a.posicionTexto) a.posicionTexto = [a.posicionTexto[0], a.posicionTexto[1] + a.y1 - antes];
      a.valor=a.giro === 90 ? Math.abs(a.y2-a.y1) : Math.hypot(a.x2-a.x1,a.y2-a.y1);
    }
    // Sin el texto «LARGO DIAGONAL … · CABEZAS VERTICALES»: sobraba (Iván, 23/10/2026, AR2605035).
  }
  if (l !== destino) sumarLienzo(destino,l,0);
  return ys - h - (doble ? 32 : 48) - Math.abs(desnivel);
}

function alzadoAbrigo(puertas: Puerta[]) {
  const l=vacio(), piezas=new Map<string,PiezaPuerta>();
  for(const puerta of puertas) for(const pieza of calcularPuerta(puerta).piezas){
    const clave=JSON.stringify([pieza.nombre,pieza.contorno,pieza.of]);
    const previa=piezas.get(clave);
    if(previa) previa.cantidad+=pieza.cantidad;
    else piezas.set(clave,pieza);
  }
  const lista=[...piezas.values()];
  const frente=Math.max(180,...lista.filter(p=>p.nombre==='A'||p.nombre==='E').map(p=>p.ancho),
    ...lista.filter(p=>p.nombre==='B').map(p=>p.alto*2+160));
  let suelo=0, pvc=0, xMax=frente;
  for(const nombre of ['A','B','C','E','D']){
    let lateral=0;
    for(const p of lista.filter(p=>p.nombre===nombre)){
      const lado=nombre==='B'||nombre==='C';
      const x=nombre==='D'?frente+110:nombre==='C'?frente-p.alto:0;
      const y=lado?-(lista.filter(q=>q.nombre==='A').reduce((s,q)=>s+q.alto+110,0)+lateral+p.ancho):
        (nombre==='D'?pvc:suelo)-p.alto;
      const posicion=([a,b]:Punto):Punto=>lado?[x+b,y+a]:[x+a,y+b];
      const puntos=p.contorno.map(posicion);
      contorno(l,'DISCO1',puntos);
      for(const m of p.circulosMarca??[]){
        const [cx,cy]=posicion([m.x,m.y]);
        l.circulos.push({capa:'ROTULADOR',x:cx,y:cy,r:m.r});
      }
      if(lado){
        const largo=p.ancho,corto=Math.min(...p.contorno.filter(q=>q[0]>0).map(q=>q[0]));
        const xb=nombre==='B'?x:x+p.alto, xc=nombre==='B'?x+p.alto:x;
        cota(l,xb,y,xb,y+largo,xb+(nombre==='B'?-20:20));
        cota(l,xc,y,xc,y+corto,xc+(nombre==='B'?20:-20));
        cota(l,x,y,x+p.alto,y,y-18);
        const [a,b,c,d]=p.circulosMarca!;
        // Las cotas de la marca, fuera de «MARCA DERECHO», y la letra, la cantidad y la OF con aire a los lados
        // (Iván, 23/12/2026).
        const desahogo=corto>200;
        cota(l,x+a.y,y+a.x,x+b.y,y+b.x,desahogo?x+Math.max(a.y,d.y)+10:x+a.y+15);
        if(desahogo){
          cota(l,x+b.y,y+b.x,x+c.y,y+c.x,y+b.x+10);
          for(const m of l.cotas.slice(-2)) m.alPunto=true;
        }
        else cota(l,x+a.y,y+a.x,x+d.y,y+d.x,y+16);
        const marca=rotuloEnCajaAbrigo('MARCA DERECHO',6,-4.5,88,9);
        texto(l,marca.valor,x+p.alto/2,y+marca.x,marca.h,90);
        const inicio=desahogo?125:100, libre=Math.max(.1,corto-inicio), aire=p.alto*.15;
        const letra=rotuloEnCajaAbrigo(nombre,x+aire,y+inicio,p.alto-2*aire,libre*.25);
        const cantidad=rotuloEnCajaAbrigo(`X ${p.cantidad}`,x+aire,y+inicio+libre*.25,p.alto-2*aire,libre*.25);
        for(const r of [letra,cantidad]) texto(l,r.valor,r.x,r.y,r.h);
        const of=rotuloEnCajaAbrigo(`OF: ${p.of}`,0,0,libre*.42,p.alto-2*aire);
        texto(l,of.valor,x+p.alto/2,y+inicio+libre*.75,of.h,90);
        if(nombre==='B'){
          const pico=y+corto+28;
          linea(l,'texto',x+p.alto,y+corto,frente/2,pico);
          linea(l,'texto',frente/2,pico,frente-p.alto,y+corto);
          const nota=rotuloEnCajaAbrigo('OLLAO GRANDE EN ESQUINA',0,pico+2,frente,22);
          texto(l,nota.valor,nota.x,nota.y,nota.h);
        }
        lateral+=largo+100;
      }else{
        cota(l,x,y,x+p.ancho,y,y-16);
        cota(l,x,y,x,y+p.alto,x-18);
        for(const r of rotulosAbrigo(p)){
          // El frente de la presentación deja aire alrededor de la letra y la repetición (hojas de Portanova).
          const alto=nombre==='A'?Math.min(r.h,p.alto/3,p.ancho/3):r.h;
          texto(l,r.valor,x+r.x,y+r.y,alto,r.giro);
        }
        if(nombre==='E'){
          // Las tiras solo tienen 3 cm de ancho. Repetir el rótulo encima permite leerlo en A4.
          const r=rotuloEnCajaAbrigo(`E · X ${p.cantidad} · OF: ${p.of}`,x,y+p.alto+3,p.ancho,25);
          texto(l,r.valor,r.x,r.y,r.h);
        }
      }
      if(nombre==='D') pvc=y-95;
      else suelo=Math.min(suelo,y-110);
      xMax=Math.max(xMax,x+(lado?p.alto:p.ancho));
    }
  }
  const titulo=(valor:string,x:number,w:number)=>{
    const r=rotuloEnCajaAbrigo(valor,x,12,w,48);
    texto(l,r.valor,r.x,r.y,r.h);
  };
  if(lista.some(p=>p.nombre==='D')) titulo('PVC ALPHA 580 GR NEGRO',frente+110,Math.max(...lista.filter(p=>p.nombre==='D').map(p=>p.ancho)));
  titulo('LONA 3MM',0,frente);
  return {lienzo:l,zona:{x0:-45,x1:xMax+45,y0:Math.min(suelo,pvc),y1:65}};
}

/** `identificar`: con varias puertas, el saco y los cristales llevan la letra de su puerta. */
/** Saco solo: lo que la puerta de relleno dibuja por debajo de su bajo, sin las notas de la puerta (Iván, 11/12/2026). */
function dibujoDelSaco(p: Puerta, letra: string, identificar: boolean): { lienzo: Lienzo; zona: Zona } {
  const d = dibujarAlzadoTaller(puertaDelSaco(p), letra, identificar), l = d.lienzo;
  const limite = -ALTO_PUERTA_DEL_SACO - 5, debajo = (...ys: number[]) => Math.max(...ys) < limite;
  const dePuerta = /CACHOS|ESCUADRARLO|^CERRAR E\.?T|^2 CM MÁXIMO$/;
  const r: Lienzo = {
    lineas: l.lineas.filter(a => debajo(a.y1, a.y2)), polilineas: l.polilineas.filter(a => debajo(...a.puntos.map(q => q[1]))),
    textos: l.textos.filter(t => debajo(t.y) && !dePuerta.test(t.valor.trim())), cotas: l.cotas.filter(c => debajo(c.y1, c.y2)),
    inserciones: l.inserciones.filter(t => debajo(t.y)), sombreados: l.sombreados.filter(a => debajo(...a.puntos.map(q => q[1]))),
    arcos: l.arcos.filter(a => debajo(a.y)), circulos: l.circulos.filter(a => debajo(a.y)),
  };
  const xs = [...r.lineas.flatMap(a => [a.x1, a.x2]), ...r.textos.map(t => t.x)];
  const ys = [...r.lineas.flatMap(a => [a.y1, a.y2]), ...r.textos.map(t => t.y)];
  return { lienzo: r, zona: { x0: Math.min(d.zona.x0, ...xs) , x1: Math.max(...xs) + 40, y0: Math.min(...ys) - 30, y1: Math.max(...ys) + 20 } };
}

export function dibujarAlzadoTaller(p: Puerta, letra: string, identificar = false): { lienzo: Lienzo; zona: Zona } {
  if (esSoloSaco(p)) return dibujoDelSaco(p, letra, identificar);
  if (p.modelo === 'ABRIGO') return alzadoAbrigo([p]);
  if (p.modelo === 'SACOARENA') return dibujarSacoConfeccionado(p);
  if (esCortina(p)) return dibujarCortina(p, letra);
  if (p.modelo === 'PUERTAENR') return dibujarAlzadoEnrollable(p, letra, identificar);
  const l = vacio(), F = p.frente, H = p.alto, ple = p.modelo === 'PUERTAPLE', r = calcularPuerta(p);
  const escuadrado = llevaEscuadrado(p), margen = escuadrado ? 1 : 0;
  const desnivel = desnivelSuelo(p), altoDerecho = H-desnivel;
  // El paño arranca en el rematado del saco; el doble saco, más abajo, porque el interior sale del propio paño.
  const hSaco = sacoPuerta(p).rematado, doble = ple && p.apilable.doble, bajoDoble = doble ? bajoDobleSaco(p) : 0;
  const derecha = pestanaDerecha(p);
  const arriba = ple ? p.apilable.bolsillo / 2 : 3.5;
  const tubos = ple ? alturasTubos(p) : [];
  const { ventanales, tubosCompartidos } = ple ? ventanalesApilable(p, tubos) : { ventanales: [], tubosCompartidos: new Set<number>() };
  const panos = r.piezas.filter(x => x.clase === 'pano');
  if (ventanales.length) {
    for (const pieza of r.piezas) {
      if (!pieza.origenAlzado || !['pano', 'cacho', 'cristal'].includes(pieza.clase)) continue;
      const [x, y] = pieza.origenAlzado;
      contorno(l, 'DISCO1',
        pieza.contorno.map(([px, py]) => [x + px, -H + y + py]), pieza.clase === 'cristal' ? CRISTAL.color : undefined);
    }
    for (const v of ventanales) {
      const y = -H + (v.visibleDesde + v.visibleHasta) / 2;
      cota(l, 0, y, v.margen, y, y, 'XERAL 5');
      cota(l, v.margen, y, F - v.margen, y, y);
      cota(l, F - v.margen, y, F, y, y, 'XERAL 5');
    }
  } else if (doble) {
    // Plantilla Portanova (dibujos válidos del recuadro bueno): el contorno DISCO1 baja hasta bajoDoble y lleva la
    // pestaña lateral de 10 × rematado del saco interior; su borde exterior va en referencias.
    const xIzq = -margen, xDer = F + margen, yInf = -H + bajoDoble, ySup = arriba;
    if (!derecha) {
      linea(l, 'DISCO1', xDer, yInf, xDer, ySup);
      linea(l, 'DISCO1', xDer, ySup, xIzq, ySup);
      linea(l, 'DISCO1', xIzq, ySup, xIzq, -H + hSaco);
      linea(l, 'DISCO1', xIzq, -H + hSaco, xIzq - 10, -H + hSaco);
      linea(l, 'DISCO1', xIzq - 10, -H, xIzq, -H);
      linea(l, 'DISCO1', xIzq, -H, xIzq, yInf);
      linea(l, 'DISCO1', xIzq, yInf, xDer, yInf);
      linea(l, 'referencias', xIzq - 10, -H, xIzq - 10, -H + hSaco);
    } else {
      linea(l, 'DISCO1', xIzq, yInf, xIzq, ySup);
      linea(l, 'DISCO1', xIzq, ySup, xDer, ySup);
      linea(l, 'DISCO1', xDer, ySup, xDer, -H + hSaco);
      linea(l, 'DISCO1', xDer, -H + hSaco, xDer + 10, -H + hSaco);
      linea(l, 'DISCO1', xDer + 10, -H, xDer, -H);
      linea(l, 'DISCO1', xDer, -H, xDer, yInf);
      linea(l, 'DISCO1', xDer, yInf, xIzq, yInf);
      linea(l, 'referencias', xDer + 10, -H, xDer + 10, -H + hSaco);
    }
  } else {
    rect(l, 'DISCO1', 0 - margen, -H + hSaco, F + 2 * margen, H - hSaco + arriba);
  }
  for (const y of [0, -H]) linea(l, 'referencias', 0, y, F, y);
  const obstaculos: Array<[number, number]> = [];
  // La autorreparable también marca dónde se suelda el saco, 2 cm por encima del bajo del paño, como la enrollable
  // (Iván, 27/10/2026, AR2605249: faltaba la marca en la puerta).
  if (!ple) {
    linea(l, 'ROTULADOR', 0, -H + hSaco + 2, F, -H + hSaco + 2);
    linea(l, 'referencias', 0, -H, 0, -H + hSaco + 2);
    linea(l, 'referencias', F, -H, F, -H + hSaco);
  }
  if (ple) {
    linea(l, 'ROTULADOR', 0, -arriba, F, -arriba);
    if (doble) {
      // Saco interior integrado en el paño (plantilla Portanova y AR2605641, Iván 23/11/2026): borde superior en
      // borrar (+rematado) y raya de soldadura en ROTULADOR (+rematado + 2, a 2 × (rematado + 2) del borde de corte).
      linea(l, 'borrar', 0, -H + hSaco, F, -H + hSaco);
      linea(l, 'ROTULADOR', 0, -H + hSaco + 2, F, -H + hSaco + 2);
      const sombrearVelcro = (x: number, y: number, ancho: number, alto: number, solido: boolean) => {
        const puntos = rect(l, 'referencia-1', x, y, ancho, alto); l.sombreados.push({ capa: 'referencia-1', puntos, solido });
      };
      const hVelcroSuave = hSaco + 2;
      const vxBravo = derecha ? F + 5 : -10, vxSuave = derecha ? F - 8 : 3;
      sombrearVelcro(vxBravo, -H, 5, hSaco, true);
      sombrearVelcro(vxSuave, -H - hVelcroSuave, 5, hVelcroSuave, false);
      if (!derecha) {
        cota(l, -10, -H + hSaco, 0, -H + hSaco, -H + hSaco + 10, 'XERAL 5');
        cota(l, -10, -H, -10, -H + hSaco, -16, 'XERAL 5');
      } else {
        cota(l, F, -H + hSaco, F + 10, -H + hSaco, -H + hSaco + 10, 'XERAL 5');
        cota(l, F + 10, -H, F + 10, -H + hSaco, F + 16, 'XERAL 5');
      }
      // Notas de la solapa y velcros debajo del faldón, sin pisarse ni llegar al envoltorio.
      const ht = Math.min(7, F / 45), yF = -H + bajoDoble;
      const wBravo = anchoArial('SOLDAR 2 CM SOLAPA Y', ht), wSuave = anchoArial('DERECHO DE 5 SUAVE', ht);
      const x1 = derecha ? F - 22 : 22, y1 = yF - 30;
      const x2 = derecha
        ? Math.min(x1 - wBravo / 2 - wSuave / 2 - 12, F * .52)
        : Math.max(x1 + wBravo / 2 + wSuave / 2 + 12, F * .48);
      const y2 = yF - 18;
      texto(l, 'SOLDAR 2 CM SOLAPA Y', x1, y1 + ht * 1.4, ht);
      texto(l, 'COSER VELCRO REVÉS', x1, y1, ht);
      texto(l, 'DE 5 BRAVO', x1, y1 - ht * 1.4, ht);
      linea(l, 'texto', derecha ? F + 7.5 : -7.5, y1 + ht * 2.1, derecha ? F + 7.5 : -7.5, -H + hSaco / 2);
      texto(l, 'COSER VELCRO', x2, y2 + ht * .7, ht);
      texto(l, 'DERECHO DE 5 SUAVE', x2, y2 - ht * .7, ht);
      linea(l, 'texto', x2 + (derecha ? wSuave / 2 + 2 : -wSuave / 2 - 2), y2, derecha ? F - 8 : 8, -H - hVelcroSuave * .7);
    } else {
      linea(l, 'ROTULADOR', 0, -H + hSaco + 2, F, -H + hSaco + 2);
      linea(l, 'referencias', 0, -H, 0, -H + hSaco + 2);
      linea(l, 'referencias', F, -H, F, -H + hSaco);
    }
    texto(l, 'E.T Ø30 mm', F / 2, arriba + 7, 8);
    // El número, por encima: en el centro lo cruza la raya de la cota del primer tramo.
    cota(l, F, -arriba, F, arriba, F + 16, 'XERAL 5', [F + 16, arriba + 7]);
    const idxCintas = p.entradas.findIndex(e => e.huecos.length > 2);
    // En doble saco, si la 1ª E.T. lleva las cotas de cintas y hay sitio hacia el 2º tubo, subimos esa cota para
    // colocar «E.T Ø… mm» encima de su propia E.T. y evitar que baje sobre los textos de REFUERZO (AR2605641).
    const subirEt1 = doble && idxCintas === 0 && (tubos.length < 2 || tubos[1] - tubos[0] >= 36);
    for (const [i, e] of p.entradas.entries()) {
      const y = -H + (tubos[i] ?? e.altura), a = e.alto;
      const sobreVentanal = ventanales.some(v => v.tramo === i);
      const marcaEt = y + (sobreVentanal ? a / 2 : -a / 2);
      linea(l, 'ejes', 0, y, F, y);
      // Con ventanal no hay contorno de la puerta: cada E.T. se cierra en sus dos cabezas (Iván, 10/12/2026, AR2605940).
      if (ventanales.length) {
        const d = desfaseCintas(e, F);
        for (const x of [-d, F + d]) linea(l, 'DISCO1', x, y - a / 2, x, y + a / 2);
      }
      if (!r.uniones.some(u => u.tubo === i + 1)) {
        const borde = y + (sobreVentanal ? -a / 2 : a / 2);
        linea(l, 'borrar', 0, borde, F, borde);
        linea(l, 'ROTULADOR', 0, marcaEt, F, marcaEt);
      }
      flecha(l, F / 2, marcaEt, sobreVentanal ? 0 : 180, -1);
      const dosCaras = tubosCompartidos.has(i + 1);
      const rotulo = rotuloEntradaApilable(e.diametro, dosCaras);
      const h = dosCaras ? Math.min(8, a * .65, F * .9 / anchoArial(rotulo, 1)) : Math.min(8, a * .65);
      // Entre dos filas de ventanas no hay lona libre en el centro: a la izquierda, encima de su E.T. (Iván, 22/12/2026).
      const enCentro = p.ventanas.filter(v => v.x < F / 2 + anchoArial(rotulo, h) / 2 && v.x + v.ancho > F / 2 - anchoArial(rotulo, h) / 2);
      const pegada = (hueco: number) => hueco > -a && hueco < h * 2;
      const entreVentanas = enCentro.some(v => pegada(-H + v.y - (y + a / 2))) && enCentro.some(v => pegada(y - a / 2 - (-H + v.y + v.alto)));
      const libre = Math.min(...p.ventanas.map(v => v.x)) - 3, hLado = Math.min(h, (libre - 5) / anchoArial(rotulo.toUpperCase(), 1));
      if (entreVentanas && hLado > 4) texto(l, rotulo, libre / 2, y + a / 2 + hLado * .5 + 1.6, hLado);
      else texto(l, rotulo, F / 2, i === 0 && subirEt1 ? y + a / 2 + 5 : y, h);
      cota(l, 0, y - a / 2, 0, y + a / 2, -14);
      for (const h of escuadrado ? huecosSinEscuadrado(e, F) : huecosEnPuerta(e, F)) huecoEntrada(l, h, y, a, F);
      obstaculos.push([y - a / 2, y + a / 2]);
    }
    const hitos = [0, ...tubos, H];
    hitos.slice(1).forEach((v, i) => cota(l, F, -H + hitos[i], F, -H + v, F + 30, i === hitos.length - 2 ? 'XERA 15' : 'XERAL'));
    cota(l, F, -p.apilable.cabecera, F, -H, F + 54, 'XERA 15');
    texto(l, 'AL CORTE', -7, -p.apilable.cabecera / 2, 8, 90);
    texto(l, 'AL CORTE', F + 7, -p.apilable.cabecera / 2, 8, 90);
    if (idxCintas >= 0) {
      const i = idxCintas, e = p.entradas[i], y = -H + tubos[i];
      const hs = (escuadrado ? huecosSinEscuadrado(e, F) : huecosEnPuerta(e, F)).sort((a, b) => a.x - b.x), hitos = [0, hs[0].x + hs[0].ancho,
        ...hs.slice(1, -1).flatMap(h => [h.x, h.x + h.ancho]), hs.at(-1)!.x, F];
      hitos.slice(1).forEach((x, j) => {
        // Los huecos iguales interiores comparten la cota de ancho de los dos extremos.
        const repetido = hs.slice(2, -2).some(h => h.x === hitos[j] && h.x + h.ancho === x && h.ancho === hs[1].ancho);
        if (!repetido) cota(l, hitos[j], y, x, y, y + (subirEt1 ? 22 : 15), 'XERAL 5');
      });
      const yNota = -H + tubos[Math.min(tubos.length - 1, i + 4)] + 24;
      texto(l, 'CORTES EN ENTRADA DE TUBO (SOLO POR REVÉS)', F / 2, yNota, Math.min(8, F / 55));
      const destino = p.entradas.map((entrada, j) => ({ entrada, eje: -H + tubos[j] }))
        .filter(t => t.entrada.huecos.length > 2 && t.eje < yNota - 10).sort((a, b) => b.eje - a.eje)[0];
      if (destino) for (const h of destino.entrada.huecos) linea(l, 'texto', F / 2, yNota - 6, h.x + h.ancho / 2, destino.eje + destino.entrada.alto / 2);
    }
    // Detalles esquemáticos de AR2605036/4906: alturas de 13,5 y 11,5, redondeadas del DWG.
    for (const [x, ancho, alto, y] of [[10, 15, 13.5, -H + p.apilable.pie - 6.75], [10, 11, 13.5, -H],
      [F - 25, 15, 11.5, -H + p.apilable.pie - 5.75], [F - 25, 15, 13.5, -H]]) {
      // Con el bajo inclinado, los del bajo suben con él para no salirse de la lona (AR2605035).
      const sube = y === -H ? Math.max(desnivel * x / F, desnivel * (x + ancho) / F) : 0;
      const puntos = rect(l, 'referencia-1', x, y + sube, ancho, alto); l.sombreados.push({ capa: 'referencia-1', puntos, solido: false });
    }
    for (const [i, ancho] of [10, 15].entries()) {
      // Cada uno en su mitad, sin pisarse en las puertas estrechas (Iván, 23/10/2026: «adaptarlos mejor al hueco»).
      const borde = Math.min(90, F / 4), lineas = [`REFUERZO DE ${ancho} CM A 10 CM DEL BORDE`, 'SOLDADO · LONA DE 2 MM'];
      let x = i ? F - borde : borde, h = Math.min(6, F / 70, (2 * borde - 10) / anchoArial(lineas[0], 1)), yc = 31 - h * .7;
      // Si el bolsillo cae en este lado, el texto se aparta para no pisarlo (AR2605035).
      const b = r.bolsillo, m = anchoArial(lineas[0], h) / 2;
      if (b && (i ? b.x > F / 2 : b.x + b.ancho < F / 2)) x = i ? Math.min(x, b.x - 3 - m) : Math.max(x, b.x + b.ancho + 3 + m);
      {
        // Iván, 23/10/2026 (AR2605035): en el hueco entre la raya de soldar el saco (inclinada si el suelo lo está) y
        // la primera E.T.; más pequeños si no caben, sin pisar la raya en ningún punto del texto.
        const techo = tubos[0] - (p.entradas[0]?.alto ?? 12) / 2 - 1.5;
        const suelo = (hh: number) => { const m = anchoArial(lineas[0], hh) / 2;
          return hSaco + 2 + 1.5 + Math.max(desnivel * (x - m) / F, desnivel * (x + m) / F); };
        while (h > 2.5 && techo - suelo(h) < h * 2.6) h -= .25;
        yc = (techo + suelo(h)) / 2;
      }
      texto(l, lineas[0], x, -H + yc + h * .7, h);
      texto(l, lineas[1], x, -H + yc - h * .7, h);
      // Dos rayas desde la esquina de fuera del texto, una a cada refuerzo: el de la primera E.T. y el del bajo, que
      // sube con el desnivel (Iván, 23/10/2026: «faltan las rayas que indican a los refuerzos»).
      const [x0, x1] = i ? [F - 25, F - 10] : [10, 21], fuera = x + (i ? 1 : -1) * anchoArial(lineas[0], h) / 2, cx = i ? F - 17.5 : 17.5;
      linea(l, 'texto', fuera, -H + yc - h * 1.3, cx, -H + 13.5 + Math.max(desnivel * x0 / F, desnivel * x1 / F));
      linea(l, 'texto', fuera, -H + yc + h * 1.3, cx, -H + p.apilable.pie - (i ? 5.75 : 6.75));
    }
  } else {
    linea(l, 'ROTULADOR', 0, -3.5, F, -3.5);
    linea(l, 'ROTULADOR', 0, -20, F, -20);
    linea(l, 'ROTULADOR', 0, -30, F, -30);
    texto(l, 'VARILLA NEGRA (4,5)', F / 2, 14, 7);
    // Cada nota centrada entre sus dos rayas.
    texto(l, 'E.T POR DELANTE Y POR DETRÁS CORTADA DE 21', F / 2, -11.75, Math.min(7, F / 45));
    texto(l, 'E.T 5,5 cms MAS LARGAS EN CADA LADO', F / 2, -25, Math.min(7, F / 40));
    texto(l, 'AL CORTE', -7, -60, 8, 90);
    texto(l, 'AL CORTE', F + 7, -60, 8, 90);
    const d = p.autorreparable.distanciaEspaciador ?? 10, fin = -H + 14, centro = (fin - 30) / 2;
    for (const [x, giro, sx] of [[d, 90, -1], [F - d, 270, 1], ...(p.autorreparable.espaciadorCentral ? [[F / 2 - 1.9, 90, 1]] : [])]) {
      linea(l, 'ROTULADOR', x, -30, x, fin); flecha(l, x, centro, giro, sx);
    }
    if (p.autorreparable.espaciadorCentral) linea(l, 'referencias', F / 2, -30, F / 2, fin);
    const h = Math.min(8, (H - 44) / 35);
    // El texto central se centra entre cabecera y bajo; las flechas se apartan a un lado.
    if (p.autorreparable.espaciadorCentral) {
      const f = l.inserciones.at(-1)!; f.y = centro + Math.min(45, (H - 44) / 4);
    }
    // Los rótulos a lo alto, en el tramo entre empates donde caben más cerca del centro: el empate los cruzaba.
    const alturaRotulos = (() => {
      const medio = Math.max(...[fichaDePuerta(p).rotulos.cremallera, fichaDePuerta(p).rotulos.espaciador].map(v => anchoArial(v, h))) / 2 + 3;
      const cortes = [-30, ...r.uniones.filter(u => !u.tubo).map(u => -H + u.altura).sort((a, b) => b - a), fin];
      const sitios = cortes.slice(1).map((abajo, i) => [abajo + medio, cortes[i] - medio]).filter(([a, b]) => a <= b)
        .map(([a, b]) => Math.min(Math.max(centro, a), b));
      return sitios.sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro))[0] ?? centro;
    })();
    for (const [x, giro] of [[-10, 270], [F + 10, 90]]) texto(l, fichaDePuerta(p).rotulos.cremallera, x, alturaRotulos, h, giro);
    for (const [x, giro] of [[d + 7, 270], [F - d - 7, 90], ...(p.autorreparable.espaciadorCentral ? [[F / 2 - 8, 90]] : [])])
      texto(l, fichaDePuerta(p).rotulos.espaciador, x, alturaRotulos, h, giro);
    cota(l, 0, -H * .75, d, -H * .75, -H * .75, 'XERAL 5');
    cota(l, F - d, -H * .75, F, -H * .75, -H * .75, 'XERAL 5');
    cota(l, 0, -20, 0, -30, -15, 'XERAL 5');
    cota(l, F, -30, F, -H, F + 40);
    obstaculos.push([-30, 0]);
  }
  for (const u of r.uniones) {
    if (!ventanales.length) for (const signo of [-1, 1]) linea(l, ple ? 'DISCO1' : 'referencia-1', 0 - margen, -H + u.altura + signo * u.solape / 2, F + margen, -H + u.altura + signo * u.solape / 2);
    if (!u.tubo) {
      const y = -H + u.altura + u.solape / 2;
      linea(l, 'ROTULADOR', 0, y, F, y);
      for (const [x1, y1, x2, y2] of flechaEmpate(F / 2, y, -1)) linea(l, 'ROTULADOR', x1, y1, x2, y2);
      const anchoLibre = !ple && p.autorreparable.espaciadorCentral ? F / 2 - 40 : F - 40;
      const nota = `EMPATE ${num(u.solape)} CM`, h = Math.min(5, anchoLibre * .8 / anchoArial(nota, 1));
      texto(l, nota, !ple && p.autorreparable.espaciadorCentral ? F / 4 : F / 2, -H + u.altura + 8, h, 0, 'referencia-1');
    }
    obstaculos.push([-H + u.altura - 4, -H + u.altura + 15]);
  }
  dibujarVentanasPlano(l, p, letra, identificar);
  for (const v of p.ventanas) obstaculos.push([-H + v.y - 3, -H + v.y + v.alto + 3]);
  const limites = [arriba, ...r.uniones.map(u => -H + u.altura).sort((a, b) => b - a), -H + hSaco];
  const central = !ple && p.autorreparable.espaciadorCentral;
  if (ventanales.length) {
    [...panos].reverse().forEach((pieza, i) => {
      const y = -H + pieza.origenAlzado![1];
      rotulos(l, p, `${letra}${i + 1}`, F / 2, y, y + pieza.alto, F, obstaculos, i === 0);
    });
  } else limites.slice(1).forEach((y, i) => rotulos(l, p, `${letra}${i + 1}`, central ? F * .75 : F / 2, y, limites[i], central ? F / 2 - 20 : F, obstaculos, i === 0));
  cota(l, 0, arriba, F, arriba, arriba + 25, ple ? 'XERA 15' : 'XERAL');
  if (escuadrado) {
    // Iván, 05/11/2026: anotar la medida de la puerta y la del corte real (1 cm más por lado para escuadrar).
    cota(l, -margen, arriba, F + margen, arriba, arriba + 45, 'XERA 15');
    texto(l, `PUERTA ${F.toLocaleString('es-ES')} · CORTE ${(F + 2 * margen).toLocaleString('es-ES')} (1 CM MÁS POR LADO PARA ESCUADRAR)`,
      // Bien grande (Iván, 05/11/2026): casi todo lo ancho de la puerta, hasta 20 de alto.
      F / 2, arriba + 70, Math.min(20, F / 44));
  }
  cota(l, 0, 0, 0, -H, -40, ple ? 'XERA 15' : 'XERAL');
  if (!(doble && derecha)) cota(l, F, -H, F, -H + (ple ? hSaco : hSaco + 2), F + 12, 'XERAL 5');
  // Con el suelo inclinado, paralelo al bajo de la puerta (Iván, 23/10/2026, AR2605035).
  // Con doble saco, el rótulo del saco interior («SACO DE 120») va centrado dentro del faldón, como en la plantilla.
  texto(l, `SACO DE ${sacoUtil(p) ?? (ple ? 80 : 120)}`, F / 2,
    doble ? -H + bajoDoble / 2 + desnivel / 2 : -H - 12 + desnivel / 2,
    doble ? Math.min(9, F / 28, Math.abs(bajoDoble) * .55) : Math.min(10, F / 25),
    Math.atan(desnivel / F) * 180 / Math.PI);
  if (ple) {
    // Del lado contrario a la pestaña: con la pestaña a la derecha, a la izquierda (Iván, 23/10/2026, AR2605035).
    // A 7 y pegada a la puerta, para que no llegue a la raya que separa el dibujo de las notas de la hoja.
    const xc = derecha ? -48 : F + 48, xr = derecha ? -18 : F + 18;
    texto(l, 'CERRAR E.T', xc, -H - 16, 7); texto(l, '2 CM MÁXIMO', xc, -H - 27, 7);
    linea(l, 'texto', xr, -H - 12, derecha ? 0 : F, -H + hSaco);
  }
  if (r.bolsillo) {
    rect(l, 'referencias', r.bolsillo.x, -H + r.bolsillo.y, r.bolsillo.ancho, r.bolsillo.alto);
    // Una nota corta con su raya para que se vea que lleva bolsillo (Iván, 23/10/2026), justo bajo el bajo.
    const xb = r.bolsillo.x + r.bolsillo.ancho / 2, yb = -H + desnivel * xb / F;
    texto(l, 'BOLSILLO', xb, yb - 8, 5);
    linea(l, 'texto', xb, yb - 5.5, xb, -H + r.bolsillo.y);
    // La distancia al borde más cercano y el ancho, encima del bolsillo (Iván, 26/10/2026, AR2605035: las puso a mano).
    const alto = -H + r.bolsillo.y + r.bolsillo.alto, izquierda = r.bolsillo.x <= F - r.bolsillo.x - r.bolsillo.ancho;
    if (izquierda) cota(l, 0, alto, r.bolsillo.x, alto, alto + 5); else cota(l, r.bolsillo.x + r.bolsillo.ancho, alto, F, alto, alto + 5);
    cota(l, r.bolsillo.x, alto, r.bolsillo.x + r.bolsillo.ancho, alto, alto + 5);
  }
  // El alzado conserva horizontales todas las entradas y solo desplaza el bajo.
  if (desnivel) {
    const bajoCorte = -H+(doble?bajoDoble:hSaco);
    const soldadura = -H+hSaco+2;
    const bordeSaco = -H+hSaco;
    for (const a of l.lineas) {
      const inferior = !ventanales.length && a.capa==='DISCO1' && (Math.abs(a.y1-bajoCorte)<.001||Math.abs(a.y2-bajoCorte)<.001);
      const referencia = a.capa==='referencias' && (a.y1===-H||a.y2===-H);
      const marca = a.capa==='ROTULADOR' && Math.abs(a.y1-soldadura)<.001 && Math.abs(a.y2-soldadura)<.001;
      const lineaSaco = doble && a.capa==='borrar' && Math.abs(a.y1-bordeSaco)<.001 && Math.abs(a.y2-bordeSaco)<.001;
      if(inferior) {
        if(Math.abs(a.y1-bajoCorte)<.001) a.y1+=desnivel*a.x1/F;
        if(Math.abs(a.y2-bajoCorte)<.001) a.y2+=desnivel*a.x2/F;
      } else if(referencia||marca||lineaSaco) { a.y1+=desnivel*a.x1/F; a.y2+=desnivel*a.x2/F; }
    }
    // La primera cota derecha empieza en su bajo; el resto de la cadena no cambia.
    for (const a of l.cotas) {
      if(a.x1===F&&a.x2===F) {
        if(a.y1===-H) a.y1=-altoDerecho;
        if(a.y2===-H) a.y2=-altoDerecho;
        if(a.d===F+12) {a.y1=-altoDerecho;a.y2=-altoDerecho+hSaco;}
        a.valor=Math.abs(a.y2-a.y1);
      }
      if(a.x1===0&&a.x2===0&&a.d===-40) a.d=-56;
    }
    // A la izquierda solo se añade el pie, que es lo que cambia con el fondo en caída; los tramos van en la cadena de
    // la derecha, como en la apilable sin desnivel (Iván, 23/10/2026, AR2605035).
    cota(l,0,-H,0,-H+tubos[0],-34,'XERA 15');
    // La raya de arriba de esa cota cruza el número del ancho de la primera E.T.: va debajo.
    const primera = l.cotas.find(a => a.d === -14 && a.x1 === 0 && a.x2 === 0 && a.y1 < -H + tubos[0] && a.y2 > -H + tubos[0]);
    if (primera) primera.posicionTexto = [-14, primera.y1 - 10];
    cota(l,F,0,F,-altoDerecho,F+78,'XERA 15');
  }
  const abajo = dibujarSaco(l, p, identificar ? letra : '');
  const mininumeros = new Set<number>();
  for (const pieza of r.piezas.filter(p => p.origenAlzado)) {
    const [x, y] = pieza.origenAlzado!;
    for (const m of pieza.unionesCorte ?? []) {
      if (ventanales.length && mininumeros.has(m.numero)) continue;
      mininumeros.add(m.numero);
      texto(l, `${letra.toLowerCase()}${m.numero}`, x + m.x, -H + y + m.y, 1, m.giro ?? 0, 'ROTULADOR');
    }
  }
  // El dibujo del saco es el saco entero: las marcas de unión del saco partido («a2») solo van en su corte
  // (Iván, 23/10/2026: «unas marcas de rotulador que no tienen sentido»).
  // Cotas verticales más juntas para que la puerta salga más grande en la hoja (Iván, 23/10/2026).
  const izquierdaZona = Math.min(desnivel ? -72 : -60, ple && pestanaDerecha(p) ? -60 - anchoArial('2 CM MÁXIMO', 8) / 2 : 0);
  return { lienzo: l, zona: { x0: izquierdaZona, x1: F + (desnivel ? 100 : 82), y0: abajo, y1: arriba + 50 } };
}

const esMuestra = (c: CortePuertas) => c.colocadas.every(t => ['saco', 'cristal'].includes(t.pieza.clase));

/** Aire de más entre rollos cuando la lona se reparte por el largo que traen, en tanto por uno del rollo más largo, que
 * manda en la escala de la hoja: la cota de uno casi tocaba el rótulo del siguiente (Iván, 22/12/2026, AR2605997:
 * «el corte se ve muy apretado»). Se usa el mayor que no achique el corte. */
const AIRES_ENTRE_ROLLOS = [.017, .03, .045, .06];
const enRollos = (cortes: CortePuertas[]) => cortes.some(c => c.tramoRollo);

function dibujarCorteTaller(cortes: CortePuertas[], pedido: PedidoPuertas, anchoMuestras = Infinity, factorAire = AIRES_ENTRE_ROLLOS[0]): { lienzo: Lienzo; zona: Zona; zonasVista: Zona[]; columnas: Zona[][]; piezasVista: Zona[]; filas: FilaCorte[] } {
  const l = vacio(); let techo = 0, anchoMax = 250, techoZona = 45;
  let anchoSinRestos = 250, fondoMuestras = 45, anchoMuestrasVisto = 0;
  const zonasRollos: Zona[] = [];
  const piezasVista: Zona[] = [];
  const zonasRestos: Zona[] = [];
  const filas: FilaCorte[] = [];
  // El mismo corte para todas las puertas (Iván, 06/11/2026: «el criterio de colocación y los textos iguales en todas»):
  // primero el saco entero, luego el saco en dos, el cristal y, al final, la lona.
  const prioridad = (c: CortePuertas) => c.colocadas.every(t => t.pieza.clase === 'saco') ? 0
    : c.colocadas.every(t => t.pieza.clase === 'cristal') ? 1 : 2;
  const aire = enRollos(cortes) ? Math.max(45, factorAire * Math.max(...cortes.map(c => c.largo / 10))) : 0;
  const ordenOpcion = (c: CortePuertas) => c.opcion === 'con-restos' ? 0 : ['principal', 'saco-entero', 'saco-partido'].indexOf(c.opcion);
  const puertaDe = (p: PiezaPuerta) => p.id.split(':')[0];
  // El saco entero de cada puerta, para acotar el saco en dos con su largo ya empatado (Iván, 24/10/2026, AR2605035).
  const sacoEntero = (puerta: string) => cortes.filter(x => x.opcion !== 'saco-partido').flatMap(x => x.colocadas)
    .find(t => t.pieza.clase === 'saco' && !t.pieza.id.startsWith('stock-') && puertaDe(t.pieza) === puerta)?.pieza.ancho;
  // Iván, 06/11/2026: las muestras (sacos, alternativas, cristal) una al lado de otra si caben en el largo del corte de
  // la lona: así ocupan menos alto. Si no caben, debajo, como antes.
  const limite = Math.min(anchoMuestras, Math.max(0, ...cortes.filter(c => !esMuestra(c)).map(c => c.largo / 10)) || Infinity);
  let banda: { x: number; techo: number; fondo: number } | null = null;
  for (const c of [...cortes].sort((a, b) => prioridad(a) - prioridad(b) || ordenOpcion(a) - ordenOpcion(b))) {
    const sacoArena = pedido.elementos.find(e=>e.input.modelo==='SACOARENA'&&c.colocadas[0]?.pieza.id.startsWith(`${e.id}:`));
    if (sacoArena) {
      const d = dibujarOpcionesSacoArena(sacoArena.input, c), dy = techo-d.zona.y1;
      sumarLienzo(l,d.lienzo,0,dy);
      filas.push({y0:dy+d.zona.y0,y1:techo,piezas:[[d.zona.x0,d.zona.x1]]});
      anchoSinRestos = Math.max(anchoSinRestos, d.zona.x1);
      fondoMuestras = Math.min(fondoMuestras, dy + d.zona.y0);
      anchoMuestrasVisto = Math.max(anchoMuestrasVisto, d.zona.x1);
      anchoMax=Math.max(anchoMax,d.zona.x1);techo=dy+d.zona.y0-95; banda=null;
      continue;
    }
    const muestra = esMuestra(c);
    if (!muestra) banda = null;
    if (muestra) {
      const unicas = new Map(c.colocadas.map(t => [t.pieza.id, t.pieza]));
      // Por orden de puerta, A, B, C… (Iván, 28/10/2026, AR2605035: salía la D primero); las mitades del saco partido,
      // en el orden en que se cortan.
      const orden = (p: PiezaPuerta) => pedido.elementos.findIndex(e => p.id.startsWith(`${e.id}:`));
      const lista = [...unicas.values()].map((p, i) => ({ p, i })).sort((a, b) => orden(a.p) - orden(b.p) || a.i - b.i).map(x => x.p);
      // Con varias puertas, los sacos y los cristales en la misma fila, hacia la derecha (Iván, 23/10/2026, AR2605035);
      // las dos mitades de un saco partido, juntas una encima de otra.
      const grupos: Array<typeof lista> = [];
      for (const p of lista) {
        const g = grupos.at(-1);
        if (c.opcion === 'saco-partido' && g && puertaDe(g[0]) === puertaDe(p)) g.push(p); else grupos.push([p]);
      }
      const anchoGrupos = grupos.reduce((s, g) => s + Math.max(...g.map(p => p.ancho)) + ENTRE_MUESTRAS, 0) - ENTRE_MUESTRAS;
      const anchoTitulo = textosFuera(c).reduce((s, a) => s + anchoArial(`${a.valor}    `, TITULO_MATERIAL_MM / 10), 0);
      const ancho = Math.max(anchoGrupos, anchoTitulo);
      if (!banda || banda.x + ancho > limite) banda = { x: 0, techo, fondo: techo };
      const t0 = banda.techo, x0 = banda.x;
      let xo = 0, fondo = t0, linea = t0, largoFila = 0;
      const ocupa: Array<[number, number]> = [];
      for (const [k, g] of grupos.entries()) {
        const anchoGrupo = Math.max(...g.map(p => p.ancho));
        if (xo && xo + anchoGrupo > limite) { linea = fondo - 75; xo = 0; }
        const dibujo = vacio(); let arriba = linea;
        // Saco partido: las dos mitades se acotan como un saco, con su alto y el largo ya empatado, el del saco entero
        // de esa puerta (Iván, 24/10/2026, AR2605035); el rótulo, en una sola mitad.
        const entero = g.length > 1 ? sacoEntero(puertaDe(g[0])) ?? Math.max(...g.map(q => q.ancho)) : undefined;
        for (const [i, p] of g.entries()) {
          const y = arriba - p.alto;
          // Lo del DXF de corte dentro de la pieza (Iván, 24/10/2026, flujo del DWG: el corte del plano es el que se manda): rayas,
          // radios, marcas, mininúmeros y sus textos.
          const dentro = entidadesDePieza(c, c.colocadas.find(t => t.pieza.id === p.id)!, { cerrarOrillo: true, union: { arriba: i > 0, abajo: i < g.length - 1 } });
          // El cristal, en azul, como en el plano a mano de AR2605134 (el color no va a la máquina: solo cuenta la capa).
          if (p.clase === 'cristal') dentro.lineas = rayasCristal(dentro.lineas);
          sumarEntidades(dibujo, dentro, 0, y);
          piezasVista.push({ x0: x0 + xo, x1: x0 + xo + p.ancho, y0: y, y1: arriba });
          const anterior = g[i - 1], siguiente = g[i + 1];
          // Encima de la fila, grandes, los textos del DXF de corte que no son de ninguna pieza (el título del material, REVÉS…).
          if (!k && !i) rotuloFila(dibujo, textosFuera(c), t0 + 15);
          if (entero) {
            // El alto, de las dos mitades juntas (Iván, 24/10/2026).
            if (!siguiente) {
              const largo = Math.max(...g.map(q => q.ancho));
              // Solo en la primera pareja de la fila, como en las demás muestras: las otras miden lo mismo y su cota
              // caía entre las piezas de la pareja anterior (Iván, 02/12/2026, AR2605639).
              if (!xo) cota(dibujo, 0, y, 0, linea, -35, 'XERA 20');
              // La cota dice lo que mide cada mitad, no el saco ya empatado (Iván, 01/12/2026, AR2605668).
              cota(dibujo, 0, y, largo, y, y - 30, 'XERA 20');
            }
            arriba = y;
            continue;
          }
          cota(dibujo, 0, y, p.ancho, y, siguiente ? linea + 35 : y - 30, 'XERA 20');
          // Las dos mitades pegadas: la cota de la segunda, a su derecha, para que no se pisen (AR2605035).
          if (anterior) cota(dibujo, p.ancho, y, p.ancho, arriba, p.ancho + 40, 'XERA 20');
          else if (!xo) cota(dibujo, 0, y, 0, linea, -35, 'XERA 20');
          arriba = y;
        }
        sumarLienzo(l, dibujo, x0 + xo);
        ocupa.push([x0 + xo - (xo ? 5 : 40), x0 + xo + anchoGrupo + (g.length > 1 ? 45 : 5)]);
        xo += anchoGrupo + ENTRE_MUESTRAS; fondo = Math.min(fondo, arriba); largoFila = Math.max(largoFila, xo - ENTRE_MUESTRAS);
      }
      if (c.opcion === 'saco-partido') fusionarCortesPuertas(l);
      // 40 cm más entre filas que antes (Iván, 26/10/2026: «no dejes tan agrupado el corte… sin pasarse»).
      anchoMax = Math.max(anchoMax, x0 + largoFila, x0 + anchoTitulo);
      anchoSinRestos = Math.max(anchoSinRestos, x0 + largoFila, x0 + anchoTitulo);
      anchoMuestrasVisto = Math.max(anchoMuestrasVisto, x0 + largoFila, x0 + anchoTitulo);
      fondoMuestras = Math.min(fondoMuestras, fondo);
      ocupa[0] = [ocupa[0][0], Math.max(ocupa[0][1], x0 + anchoTitulo)];
      filas.push({ y0: fondo - 50, y1: t0 + 40, piezas: ocupa, muestras: true });
      banda.fondo = Math.min(banda.fondo, fondo); banda.x += Math.max(largoFila, anchoTitulo) + ENTRE_MUESTRAS * 2;
      techo = banda.fondo - 95 - SEPARACION_EXTRA_FILAS;
      continue;
    }
    // El primer rollo, también separado de los sacos y cristales de encima.
    if (aire && !zonasRollos.length && anchoMuestrasVisto) techo -= aire;
    const opciones = tieneOpciones(c);
    // Reservar el título completo antes de situar la fila, también si el rollo está lleno.
    const altoFila = opciones ? Math.max(c.anchoRollo, ...c.entidades.textos.map(t => t.y + t.h)) : c.anchoRollo;
    // Con «CORTAR POR EL REVÉS» debajo del material, la fila baja ese renglón: el mismo aire que las de un renglón
    // (Iván, 16/12/2026, AR2605639).
    const dosRenglones = !opciones && c.entidades.textos.some(t => /^CORTAR POR EL (REVÉS|DERECHO)$/.test(t.valor));
    const yc = techo - altoFila / 10 - (opciones ? AIRE_SOBRE_AVISOS_CM : dosRenglones ? RENGLON_TITULO_MM / 10 : 0);
    // Todo lo del DXF de corte en su sitio (Iván, 24/10/2026, flujo del DWG): rayas, giros, espaciadores, huecos, flechas,
    // mininúmeros y textos, también los de los sacos de stock. El plano no vuelve a anidar ni a rotular.
    // El negro de los contornos del abrigo es solo del dibujo; en el corte el CUTTER sigue en verde (Iván, 20/11/2026).
    sumarEntidades(l,corteEnPlano(c,yc));
    for (const { pieza, girada, x, y } of c.colocadas) {
      const px = x / 10, py = yc + y / 10;
      piezasVista.push({ x0: px, x1: px + (girada ? pieza.alto : pieza.ancho), y0: py, y1: py + (girada ? pieza.ancho : pieza.alto) });
      for (const e of pieza.entradasIncorporadas ?? []) {
        const a = e.y - e.alto / 2, b = e.y + e.alto / 2;
        piezasVista.push(girada ? { x0: px + pieza.alto - b, x1: px + pieza.alto - a, y0: py, y1: py + pieza.ancho }
          : { x0: px, x1: px + pieza.ancho, y0: py + a, y1: py + b });
      }
    }
    // Iván, 23/10/2026 (AR2605035): la cota, hasta la altura máxima de las piezas, y sin rayas del rollo, que no
    // son corte; como en las enrollables (planos a mano 4638 y 5220).
    const alto = Math.max(0, ...c.colocadas.filter(t => !t.aparte).map(t => t.y / 10 + (t.girada ? t.pieza.ancho : t.pieza.alto)));
    // Lo que queda a menos de 1 cm del borde se estira hasta él (Iván, 02/12/2026): la cota llega al rollo.
    const ocupado = c.anchoRollo / 10 - alto < BORDE_MINIMO_MM / 10 ? c.anchoRollo / 10 : alto;
    if (c.largo > 0) {
      cota(l, 0, yc, c.largo / 10, yc, yc - 30, 'XERA 20');
      cota(l, 0, yc, 0, yc + ocupado, -35, 'XERA 20');
    }
    const restos = cajaRestos(c, yc);
    if (restos) {
      const r = cotasRestos(restos, 30, 35);
      l.cotas.push(...r.cotas);
      anchoMax = Math.max(anchoMax, r.hasta);
      zonasRestos.push({ x0: restos.x0 - 20, x1: r.hasta + 25, y0: restos.y0 - 64, y1: restos.y1 + 65 });
    }
    const filaCortina = c.colocadas.some(({ pieza }) => pedido.elementos.some(e => esCortina(e.input) && puertaDe(pieza) === e.id));
    const titulos = filaCortina || opciones ? textosFuera(c).filter(t => t.valor !== 'CORTAR DE RESTOS') : [];
    // Los dos renglones deben entrar completos en la ventana CORTE.
    const limiteSuperior = Math.max(techo + 45, ...titulos.map(t => yc + (t.y + t.h) / 10 + 10));
    const anchoFila = Math.max(c.largo / 10, ...titulos.map(t => (t.x + anchoArial(t.valor, t.h)) / 10));
    anchoSinRestos = Math.max(anchoSinRestos, anchoFila);
    zonasRollos.push({ x0: -70, x1: anchoFila + 35, y0: yc - 66, y1: limiteSuperior });
    anchoMax = Math.max(anchoMax, anchoFila, (c.extensionDibujo ?? c.largo) / 10);
    techoZona = Math.max(techoZona, limiteSuperior);
    filas.push({ y0: yc - 45, y1: techo + 40, evitar: [c.largo / 20],
      piezas: c.colocadas.map(t => [t.x / 10, t.x / 10 + (t.girada ? t.pieza.alto : t.pieza.ancho)] as [number, number]) });
    techo = yc - 100 - SEPARACION_EXTRA_FILAS - aire;
  }
  const zona = { x0: -70, x1: anchoMax + 35, y0: techo + 45, y1: techoZona };
  const principal = { ...zona, x1: anchoSinRestos + 35 };
  // Si otro rollo llega más lejos, su caja conjunta incluiría los restos del rollo más corto.
  // Se encuadra cada rollo completo por separado en ese caso.
  const muestras = anchoMuestrasVisto ? [{ x0: -70, x1: anchoMuestrasVisto + 55, y0: fondoMuestras - 55, y1: zona.y1 }] : [];
  // En las alternativas cada resto se mantiene junto a su opción, en la misma zona.
  if (cortes.some(tieneOpciones)) return { lienzo: l, zona, filas, piezasVista, columnas: [], zonasVista: [zona] };
  const zonasVista = zonasRestos.some(r => r.x0 < principal.x1) ? [...zonasRollos, ...muestras] : [principal];
  // Con la lona en varios rollos, la hoja puede enseñarlos en columnas; en el modelo siguen uno debajo de otro.
  const columnas = aire && !zonasRestos.length ? columnasDeFilas([...muestras,
    // Arriba de cada columna, sitio para los dos renglones del rótulo.
    ...zonasRollos.map(z => ({ ...z, y1: z.y1 + aire + 25 }))]) : [];
  return { lienzo: l, zona, filas, piezasVista, columnas, zonasVista: [...zonasVista, ...zonasRestos] };
}

type RepartoHoja = ReturnType<typeof repartirHojaPortanova>[number];
function repartirHojaPortanova(zonas: Zona[], puertas: Zona[], sinGiro: boolean, pedido: PedidoPuertas) {
  const opciones: Array<RepartoPortanova & { escala: number }> = [];
  for (const nombre of ['lado', 'arriba'] as const) {
    const sitio = DISPOSICIONES_PORTANOVA[nombre];
    for (const giro of (sinGiro ? [0] : [0, 90]) as (0 | 90)[]) {
      opciones.push({ nombre, dibujo: sitio.dibujo, rayas: sitio.rayas,
        ...repartirVentanasCorte(zonas, sitio.corte, giro, nombre === 'arriba' ? 'izquierda' : 'centro') });
    }
  }
  if (!sinGiro) {
    const y1 = 201.88;
    const banda = repartirVentanasCorte(zonas, { x0: 9, x1: 288, y0: y1 - 68, y1 }, 0);
    const y = Math.min(...banda.ventanas.map(v => v.centro[1] - v.alto / 2)) - 2;
    opciones.push({ nombre: 'banda arriba', ...banda,
      dibujo: { ...DISPOSICIONES_PORTANOVA.lado.dibujo, y1: y - 2 }, rayas: [[[16, y], [281, y]], [[160.5, 16], [160.5, y]]] });
    if (cabenNotasEnFranja(pedido)) {
      const y0 = 56;
      const derecha = repartirVentanasCorte(zonas, { x0: 109, x1: 288, y0, y1 }, 90, 'derecha');
      const x = Math.min(...derecha.ventanas.map(v => v.centro[0] - v.ancho / 2)) - 2;
      if (x >= 111) opciones.push({ nombre: 'girado a la derecha', ...derecha,
        dibujo: { x0: 9, x1: x - 2, y0, y1 }, rayas: [[[9, 54], [288, 54]], [[x, y0], [x, 195]]] });
    }
  }
  const mejores = puertas.map(z => Math.max(...opciones.map(o => escalaEnZona(z, o.dibujo))));
  const fraccion = (o: RepartoPortanova) => Math.min(...puertas.map((z, i) => escalaEnZona(z, o.dibujo) / mejores[i]));
  const sumaDibujo = (o: RepartoPortanova) => puertas.reduce((s, z) => s + escalaEnZona(z, o.dibujo), 0);
  return opciones.filter(o => o.escala > 0).sort((a, b) => {
    const fa = fraccion(a), fb = fraccion(b);
    const va = fa >= .8 - 1e-8, vb = fb >= .8 - 1e-8;
    return Number(vb) - Number(va) || (va ? b.escala - a.escala || sumaDibujo(b) - sumaDibujo(a) : fb - fa || b.escala - a.escala);
  });
}

export function escribirPlanoTaller(pedido: PedidoPuertas, cortes: CortePuertas[], cabecera: { cliente: string; tecnico: string; revisor: string; fecha: string }) {
  const conSacosArena=pedido.elementos.some(e=>e.input.modelo==='SACOARENA');
  const soloCortinas = pedido.elementos.length > 0 && pedido.elementos.every(e => esCortina(e.input));
  const l = vacio(); let cursor = 0, abajo = 0, arriba = 0, izquierda = -65;
  const zonasPuertas: Zona[] = [];
  const soloAbrigo=pedido.elementos.length>0&&pedido.elementos.every(e=>e.input.modelo==='ABRIGO');
  for (const [i, e] of (soloAbrigo?pedido.elementos.slice(0,1):pedido.elementos).entries()) {
    const d = soloAbrigo?alzadoAbrigo(pedido.elementos.map(e=>e.input)):dibujarAlzadoTaller(e.input, awningLetter(i), pedido.elementos.length > 1), dx = i ? cursor - d.zona.x0 : 0;
    sumarLienzo(l, d.lienzo, dx); cursor = dx + d.zona.x1 + ENTRE_PUERTAS;
    izquierda = Math.min(izquierda,dx+d.zona.x0);
    let suelo = d.zona.y0;
    // Solo la nota que el técnico quiera ver en el plano; el texto de RPS sobraba (Iván, 23/10/2026).
    // En las enrollables la nota va en su alzado (la de los cachos, de serie con ventanal).
    const notaPlano = e.input.modelo === 'PUERTAPLE' ? notaPlanoApilable(e.input) : e.input.notaPlano ?? '';
    if (e.input.modelo !== 'PUERTAENR' && !esCortina(e.input) && notaPlano.trim()) {
      let actual = '';
      const lineas: string[] = [], ancho = d.zona.x1 - d.zona.x0;
      for (const palabra of textoSeguro(`OBSERVACIONES: ${notaPlano}`).split(/\s+/)) {
        if (actual && anchoArial(`${actual} ${palabra}`, 6) > ancho) { lineas.push(actual); actual = palabra; }
        else actual += (actual ? ' ' : '') + palabra;
      }
      if (actual) lineas.push(actual);
      lineas.forEach((v, j) => texto(l, v, dx + (d.zona.x0 + d.zona.x1) / 2, suelo - 12 - j * 10, 6));
      suelo -= lineas.length * 10 + 20;
    }
    abajo = Math.min(abajo, suelo); arriba = Math.max(arriba, d.zona.y1);
    zonasPuertas.push({ x0: dx + d.zona.x0, x1: dx + d.zona.x1, y0: suelo, y1: d.zona.y1 });
  }
  const zonaM = (z: Zona, x: number, y: number): Zona => ({ x0: x + z.x0 / 100, x1: x + z.x1 / 100, y0: y + z.y0 / 100, y1: y + z.y1 / 100 });
  const za = zonaM({ x0: izquierda, x1: cursor - ENTRE_PUERTAS, y0: abajo, y1: arriba }, 100, 100);
  // La plantilla de Puertas de Portanova lleva instrucciones fijas de sacos y entradas de tubo.
  const portanova = !soloCortinas && esClientePortanova(pedido, cabecera.cliente);
  const zonasHoja = zonasPuertas.map(z => zonaM(z, 100, 100));
  const sinGiro = conSacosArena || soloAbrigo;
  const largo = Math.max(0, ...cortes.filter(c => !esMuestra(c)).map(c => c.largo / 10));
  const componer = (factorAire?: number) => {
    const modelo = portanova ? modeloCortePortanova(ancho => dibujarCorteTaller(cortes, pedido, ancho, factorAire), zonasHoja,
      DISPOSICIONES_PORTANOVA.lado, DISPOSICIONES_PORTANOVA.arriba, largo, sinGiro) : null;
    const corte = modelo?.corte ?? dibujarCorteTaller(cortes, pedido, undefined, factorAire);
    const [ox, oy] = origenCorte(za, corte.zona);
    const repartir = (zonas: Zona[]) => repartirHojaPortanova(zonas.map(z => zonaM(z, ox, oy)), zonasHoja, sinGiro, pedido);
    const repartos = portanova ? repartir(corte.zonasVista) : [];
    // Los rollos, derechos siempre que se pueda y en las columnas que los dejen más grandes (Iván, 22/12/2026, AR2605997).
    const derecho = portanova ? corte.columnas.map(repartir).map(rs => rs.find(r => r.ventanas.every(v => !v.giro)))
      .reduce<RepartoHoja | undefined>((m, r) => (r && (!m || r.escala > 1.08 * m.escala) ? r : m), undefined) : undefined;
    const enColumnas = derecho && derecho.escala >= .85 * repartos[0].escala ? derecho : undefined;
    return { modelo, corte, ox, oy, repartos, enColumnas };
  };
  let hoja = componer();
  const escalaJusta = hoja.enColumnas?.escala ?? 0;
  if (hoja.enColumnas) for (const factor of AIRES_ENTRE_ROLLOS.slice(1)) {
    const prueba = componer(factor);
    if (!prueba.enColumnas || prueba.enColumnas.escala < .97 * escalaJusta) break;
    hoja = prueba;
  }
  const { modelo, corte, ox, oy, repartos, enColumnas } = hoja;
  if (modelo?.invertirTextos && !enColumnas) for (const t of corte.lienzo.textos) if (t.giro === 90) t.giro = 270;
  const zc = zonaM(corte.zona, ox, oy);
  const unicos = (xs: string[]) => [...new Set(xs.filter(Boolean))].join(' / '), ps = pedido.elementos.map(e => e.input);
  const escribir = (p: Parameters<typeof escribirDxfPlano>[0], c: Parameters<typeof escribirDxfPlano>[1]) => portanova
    ? retocarPortanova(p, c) : escribirDxfPlano(p, c);
  const dibujo=lienzoAMetros(l,100,100);
  const corteModelo = lienzoAMetros(corte.lienzo, ox, oy);
  const piezasVista = corte.piezasVista.map(z => zonaM(z, ox, oy));
  // Con varias opciones, prima la lectura de los avisos sin girar la hoja.
  const conOpciones = cortes.some(tieneOpciones);
  const reparto = conOpciones
    ? repartos.find(r => r.ventanas.every(v => !v.giro) && r.escala >= .75 * repartos[0].escala) ?? repartos[0]
    : enColumnas ?? repartos[0];
  const rotulos = reparto && !sinGiro ? rotularCortePortanova(corteModelo, reparto.ventanas, piezasVista, conOpciones) : null;
  if (rotulos && reparto) for (const v of reparto.ventanas) v.congelar = ['texto'];
  return escribir({ ...dibujo, corte: rotulos?.corte ?? corteModelo, zonas: { toldos: za, corte: zc, corteReal: zc }, corteDerecho: true,
    corteGirable: !portanova && !sinGiro, hojas: soloAbrigo?[{nombre:'ABRIGO',zona:za,cajetin:{OF:'VARIAS',HOJA:'1/1',MATERIAL:'LONA 3 MM / PVC ALPHA 580'}}]:hojasPuertas(pedido, zonasHoja, cortes),
    ...(portanova ? { ajustarVentanaALaZona: true } : {}),
    bloques: [bloqueFlechaEnrollable], coloresModelo: { ejes: 23, borrar: 40, curv: 3 },
    ...(reparto ? presentacionPortanova(pedido, cabecera, { toldos: za }, reparto, rotulos?.textosPapel ?? []) : {}),
  }, { pedido: pedido.orderCode, of: soloAbrigo?'VARIAS':unicos(ps.map(p => p.of)), cliente: textoSeguro(cabecera.cliente), tecnico: textoSeguro(cabecera.tecnico),
    revisor: textoSeguro(cabecera.revisor), fecha: cabecera.fecha.split('-').reverse().map((v, i) => i === 2 ? v.slice(2) : v).join('/'), pagina: '1/1',
    material: textoSeguro(unicos(ps.map(materialVisible))), subtitulo: soloAbrigo?'MEDIDAS EN CM · ABRIGO':soloCortinas?'MEDIDAS EN CM · CORTINA':ps.every(esSoloSaco)?'MEDIDAS EN CM · SACO DE PUERTA':ps.every(p=>p.modelo==='SACOARENA')?'MEDIDAS EN CM · SACO CONFECCIONADO':'MEDIDAS EN CM · PUERTA DE LONA' }).dxf;
}
