import { colorOpcionesDxf, rotularOpciones, tieneOpciones } from './opcionesRestos.ts';
import { metrosLonaPuertas } from './metrosPorOf.ts';
import { columnasPanos } from './columnasPanos.ts';
import { bloquesDelCorte, numerarRollos, repartirBloques } from './repartoRollos.ts';
import { largoRolloMm } from './largosRollo.ts';
import { escribirDxf2004 } from '../domain/corteLona/dxfCorte.js';
import { rayaAbajoDeResto } from '../domain/corteLona/rayaRestos.js';
import { estirarAlBorde } from '../domain/corteLona/estirarAlBorde.js';
import { unirRectas } from '../domain/corteLona/unirRectas.js';
import { anchoArial } from '../domain/corteLona/texto.js';
import { sacosEnRectangulos, valorarSacos } from '../domain/corteLona/colocacion.js';
import { calcularPuerta } from './calcular.ts';
import { esCortina } from './cortina.ts';
import { cortarSystemDock, medidaSystemDock } from './systemDock.ts';
import { rotulosAbrigo } from './rotulosAbrigo.ts';
import { rotuloSaco } from '../domain/corteLona/rotuloSaco.js';
import { cortarSacosArena } from './sacoArena.ts';
import { enderezarSaco, espejarPieza, invertirPanoInclinado, MATERIAL_SACO_AMARILLO } from './saco.ts';
import { centroLibre } from './unionesCorte.ts';
import { piezaSinMargenes } from './escuadrado.ts';
import { colocacionSantaPau } from './colocacionSantaPau.ts';
import { rotulosSantaPau } from './rotulosSantaPau.ts';
import { cajaLinea, componerRotulo } from './rotulosAraujo.ts';
import { rayasSueltasEnOrillo, recortar } from './corteEnPlano.ts';
import { esRejilla } from './ventanalesEnrollable.ts';
import { buscarColocacion, huecosLibres, huecosMaximos, PRESUPUESTO_TETRIS, type PresupuestoCorte, type RectanguloCorte } from '../domain/corteLona/colocacionTetris.ts';
import type { AvisoPuerta, CortePuertas, EntidadesPuertas, Hueco, PedidoPuertas, PiezaPuerta, Punto, VistaPuertas } from './tipos.ts';

const vacias = (): EntidadesPuertas => ({ lineas: [], textos: [], arcos: [], circulos: [] });
const mm = (x: number) => Math.round(x * 10000) / 1000;

/** Recorta la curva por el borde del paño impreso conservando arcos reales, también si el centro cae fuera. */
function arcosEnPano(cx:number,cy:number,r:number,desde:number,w:number,h:number) {
  const hasta=desde+90,cortes=[desde,hasta];
  for(const [d,seno] of [[-cx/r,false],[(w-cx)/r,false],[-cy/r,true],[(h-cy)/r,true]] as const){
    if(Math.abs(d)>1)continue;
    const a=(seno?Math.asin(d):Math.acos(d))*180/Math.PI;
    for(const g of [a,seno?180-a:-a])for(const vuelta of [-360,0,360])if(g+vuelta>desde&&g+vuelta<hasta)cortes.push(g+vuelta);
  }
  cortes.sort((a,b)=>a-b);
  return cortes.slice(1).flatMap((b,i)=>{
    const a=cortes[i],g=(a+b)/2*Math.PI/180,x=cx+r*Math.cos(g),y=cy+r*Math.sin(g);
    return b-a>1e-6&&x>=-1e-6&&x<=w+1e-6&&y>=-1e-6&&y<=h+1e-6?[[a,b]]:[];
  });
}

/** Une tramos colineales y elimina cortes sobre los orillos, como remolques/corte. */
/** Alto del título de cada material en el corte (mm): el mismo en la lona, el cristal y el saco (Iván, 26/10/2026). */
export const TITULO_MATERIAL_MM = 200;
/** Del renglón del material al de «CORTAR POR EL REVÉS», debajo (Iván, 06/11/2026). */
export const RENGLON_TITULO_MM = 280;
/** Espacio de más (cm) entre las filas del corte en el plano: lona, saco y cristal menos juntos (Iván, 26/10/2026). */
export const SEPARACION_EXTRA_FILAS = 40;

export function fusionarCortesPuertas(entidades: EntidadesPuertas, rollo?: number, capa = 'DISCO1') {
  const rectos: Array<['h' | 'v', number, number, number]> = [];
  const resto: EntidadesPuertas['lineas'] = [];
  for (const l of entidades.lineas) {
    if (l.capa !== capa) {
      resto.push(l);
      continue;
    }
    if (Math.abs(l.x1 - l.x2) < 0.001 && Math.abs(l.y1 - l.y2) < 0.001) continue;
    const horizontal = Math.abs(l.y1 - l.y2) < 0.001;
    if (rollo !== undefined && horizontal && (Math.abs(l.y1) < 0.001 || Math.abs(l.y1 - rollo) < 0.001)) continue;
    if (!horizontal && Math.abs(l.x1 - l.x2) > 0.001) {
      resto.push(l);
      continue;
    }
    rectos.push(horizontal ? ['h', l.y1, l.x1, l.x2] : ['v', l.x1, l.y1, l.y2]);
  }
  for (const [eje, recta, a, b] of unirRectas(rectos)) {
    const c = Number(recta.toFixed(3));
    resto.push(eje === 'h' ? { capa, x1: a, y1: c, x2: b, y2: c } : { capa, x1: c, y1: a, x2: c, y2: b });
  }
  entidades.lineas = resto;
}

function etiquetaClasePieza(pieza: PiezaPuerta, codigoPano?: string): string {
  if (pieza.clase === 'pano') {
    return codigoPano || 'PAÑO';
  }
  if (pieza.clase === 'cacho') return 'CACHO';
  if (pieza.clase === 'refuerzo') return /solapa/i.test(pieza.nombre) ? 'SOLAPA' : 'REFUERZO';
  // «ET» y no «ENTRADA» (Iván, 26/10/2026).
  if (pieza.clase === 'entrada') {
    const n = /(\d+)\s*$/.exec(pieza.nombre)?.[1];
    if (n) return `ET ${n}`;
    if (/delantera/i.test(pieza.nombre)) return 'ET DELANTERA';
    if (/trasera/i.test(pieza.nombre)) return 'ET TRASERA';
    if (/sándwich de arriba/i.test(pieza.nombre)) return 'ET SÁNDWICH ARRIBA';
    if (/sándwich/i.test(pieza.nombre)) return 'ET SÁNDWICH';
    if (/^faldilla/i.test(pieza.nombre)) return 'FALDILLA';
    if (/^tira/i.test(pieza.nombre)) return 'TIRA';
    if (/^saco/i.test(pieza.nombre)) return 'SACO';
    return 'ET';
  }
  if (pieza.clase === 'saco') {
    if (pieza.nombre.startsWith('Bolsa ')) return 'BOLSA';
    if (pieza.nombre === 'Saco para arena') return 'SACO ARENA';
    const nombre=pieza.nombre==='Faldón'?'FALDÓN':'SACO';
    return pieza.sacoDiagonalesAmarillas ? `${nombre} AMARILLO/NEGRO` : nombre;
  }
  // Ventanas de mosquitera: misma pieza que el transparente, cortada en rejilla.
  if (esRejilla(pieza.material)) return 'REJILLA';
  return 'CRISTAL';
}

/** Lo que mide la pieza en vertical en todo el tramo [x0, x1]: lo más alto de abajo y lo más bajo de arriba. */
function altoEnTramo(contorno: Punto[], x0: number, x1: number): [number, number] {
  let abajo = -Infinity, arriba = Infinity;
  for (const x of [x0, (x0 + x1) / 2, x1]) {
    const ys: number[] = [];
    contorno.forEach((p, i) => {
      const q = contorno[(i + 1) % contorno.length];
      if (p[0] === q[0] || x < Math.min(p[0], q[0]) || x > Math.max(p[0], q[0])) return;
      ys.push(p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]));
    });
    if (ys.length < 2) continue;
    abajo = Math.max(abajo, Math.min(...ys)); arriba = Math.min(arriba, Math.max(...ys));
  }
  return Number.isFinite(abajo) && Number.isFinite(arriba) ? [abajo, arriba] : [-Infinity, Infinity];
}

function rotulosPieza(
  entidades: EntidadesPuertas,
  pieza: PiezaPuerta,
  x: number,
  y: number,
  girada: boolean,
  codigoPano?: string,
  columnas = false,
  reves = false,
  araujo = false,
) {
  if (pieza.margenEscuadrado) {
    rotulosPieza(entidades, piezaSinMargenes(pieza), x + (girada ? 0 : mm(pieza.margenEscuadrado)), y + (girada ? mm(pieza.margenEscuadrado) : 0), girada, codigoPano, columnas, reves, araujo);
    return;
  }
  const wMm = girada ? mm(pieza.alto) : mm(pieza.ancho);
  const hMm = girada ? mm(pieza.ancho) : mm(pieza.alto);
  // En las piezas bajas, el rótulo va en la franja más ancha que dejan sus rayas, sin pisarlas (Iván, 23/12/2026).
  const rayas = pieza.alto > 40 ? [] : pieza.marcas.filter(m => m[1] === m[3] && Math.abs(m[2] - m[0]) > pieza.ancho / 2)
    .map(m => m[1]).filter(v => v > 0 && v < pieza.alto).sort((a, b) => a - b);
  const bordes = [0, ...rayas, pieza.alto];
  const [v0, v1] = bordes.slice(1).map((v, i) => [bordes[i], v]).reduce((a, b) => (b[1] - b[0] > a[1] - a[0] + .01 ? b : a));
  const centroV = mm((v0 + v1) / 2);
  // El texto sigue el frente de confección; solo gira cuando gira la pieza en el rollo.
  const vertical = girada;
  const largoMm = mm(pieza.ancho);
  const cortoMm = mm(v1 - v0);
  // Las E.T., en su tramo libre más largo, no encima del recorte de la cinta del centro (AR2605035).
  const aLo = pieza.clase === 'entrada' ? mm(centroLibre(pieza.huecos, pieza.ancho)) : largoMm / 2;
  const cx = x + (girada ? rayas.length ? mm(pieza.alto) - centroV : wMm / 2 : aLo);
  const cy = y + (girada ? aLo : rayas.length ? centroV : hMm / 2);
  const of = (pieza.of.trim() || 'SIN OF').toUpperCase();
  const clase = pieza.clase === 'pano' ? etiquetaClasePieza(pieza, codigoPano)
    : `${codigoPano ?? ''} · ${etiquetaClasePieza(pieza)}`;
  if(araujo){
    const lineas=[clase.toUpperCase(),of,...reves&&pieza.clase==='pano'?['REVÉS']:[],
      ...(pieza.multiplicador??1)>1?['X'+pieza.multiplicador]:[]];
    const obstaculos=[...pieza.marcas.map(([a,b,c,d])=>cajaLinea(a,b,c,d,1.5)),
      ...pieza.huecos.map(q=>({x:q.x-2,y:q.y-2,ancho:q.ancho+4,alto:q.alto+4})),
      ...pieza.impresionAraujo?.entradas.map(e=>({x:0,y:e.y-e.ancho/2-2,ancho:pieza.ancho,alto:e.ancho+4}))??[]];
    const rotulos=componerRotulo(lineas,{x:2,y:2,ancho:pieza.ancho-4,alto:pieza.alto-4},obstaculos,pieza.clase==='pano'?30:20);
    // El cálculo usa Y hacia arriba; invertir el bloque conserva el orden de lectura de la columna.
    for(const r of rotulos){
      const v=2*r.centroY-r.y;
      entidades.textos.push({capa:'texto',valor:r.valor,x:x+mm(girada?pieza.alto-v:r.x),y:y+mm(girada?r.x:v),h:mm(r.tamano),giro:girada?90:0,centrado:true});
    }
    return;
  }
  // La E.T. que va dentro del paño, rotulada en su franja como las sueltas (Iván, 23/10/2026).
  for (const e of pieza.entradasIncorporadas ?? []) {
    const valor = `${/^[A-Z]+/.exec(codigoPano ?? '')?.[0] ?? ''} · ET ${e.tubo}`.replace(/^ · /, '');
    const h = Math.min(mm(e.alto) * .55, mm(pieza.ancho) * .3 / anchoArial(valor, 1));
    const u = centroLibre(pieza.huecos.filter(q => q.y < e.y + e.alto / 2 && q.y + q.alto > e.y - e.alto / 2), pieza.ancho);
    entidades.textos.push({ capa: 'texto', x: x + mm(girada ? pieza.alto - e.y : u), y: y + mm(girada ? u : e.y),
      h, valor, giro: girada ? 90 : 0, centrado: true });
  }
  if ((columnas || pieza.rotulosEnHueco) && pieza.clase === 'pano') {
    const valores = [of, clase, ...reves ? ['REVÉS'] : []];
    const obstaculos = [...pieza.huecos.map(h => [h.y - 4, h.y + h.alto + 4]),
      ...pieza.marcas.filter(m => m[1] === m[3] && Math.abs(m[2] - m[0]) > pieza.ancho / 2).map(m => [m[1] - 4, m[1] + 4])];
    const margenY = Math.min(4, pieza.alto / 5);
    let huecos = [[margenY, pieza.alto - margenY]];
    for (const [a, b] of obstaculos) huecos = huecos.flatMap(([u, v]) => b <= u || a >= v ? [[u, v]]
      : [[u, Math.min(v, a)], [Math.max(u, b), v]].filter(([c, d]) => d > c));
    const libre = huecos.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0] ?? [margenY, pieza.alto - margenY];
    const central = pieza.marcas.some(m => m[0] === m[2] && Math.abs(m[0] - pieza.ancho / 2) < 2 && Math.abs(m[3] - m[1]) > pieza.alto / 2);
    const margenX = Math.min(10, pieza.ancho / 10);
    let inicio = central ? pieza.ancho / 2 + margenX : margenX, fin = pieza.ancho - margenX;
    // Si la pieza es inclinada, los textos van en su parte alta: donde mide al menos el 70 % de lo más alto.
    const muestras = Array.from({ length: 21 }, (_, k) => inicio + (fin - inicio) * k / 20)
      .map(x => { const [u, v] = altoEnTramo(pieza.contorno, x, x); return { x, alto: Math.min(v, libre[1]) - Math.max(u, libre[0]) }; });
    const maximo = Math.max(...muestras.map(m => m.alto));
    if (Number.isFinite(maximo)) {
      const altas = muestras.filter(m => m.alto >= maximo * .7);
      [inicio, fin] = [altas[0].x, altas.at(-1)!.x];
    }
    const w = (fin - inicio) / valores.length;
    // En los paños inclinados (suelo inclinado) cada texto se mide con el alto real de la pieza en su tramo, no con
    // el de la caja: si no, casi se salen por el borde inclinado (Iván, 28/10/2026, AR2605035).
    const franjas = valores.map((_, i) => {
      const a = inicio + w * (i + .5), [b0, b1] = altoEnTramo(pieza.contorno, a - w * .41, a + w * .41);
      return [Math.max(libre[0], b0 + margenY), Math.min(libre[1], b1 - margenY)];
    });
    const h = Math.min(25, ...franjas.map(([u, v]) => (v - u) * .65), ...valores.map(v => w * .82 / anchoArial(v, 1)));
    // Iván, 06/11/2026: en los paños rectos, uno encima de otro y grandes, como en las enrollables, si así salen
    // más grandes que en fila.
    const apilados = [clase, of, ...reves ? ['REVÉS'] : []];
    const recto = !pieza.contorno || pieza.contorno.every(([u, v]) => (Math.abs(u) < .01 || Math.abs(u - pieza.ancho) < .01) && (Math.abs(v) < .01 || Math.abs(v - pieza.alto) < .01));
    const hApilados = !recto ? 0 : Math.min(25, (libre[1] - libre[0]) * .82 / (apilados.length * 1.5 - .5),
      ...apilados.map(v => (fin - inicio) * .82 / anchoArial(v, 1)));
    if (hApilados > h) {
      const cx = (inicio + fin) / 2, cy = (libre[0] + libre[1]) / 2;
      apilados.forEach((valor, i) => {
        const b = cy + ((apilados.length - 1) / 2 - i) * hApilados * 1.5;
        entidades.textos.push({ capa: 'texto', x: x + mm(girada ? pieza.alto - b : cx), y: y + mm(girada ? cx : b),
          h: mm(hApilados), valor, giro: girada ? 90 : 0, centrado: true });
      });
      return;
    }
    valores.forEach((valor, i) => {
      const a = inicio + w * (i + .5), b = (franjas[i][0] + franjas[i][1]) / 2;
      entidades.textos.push({ capa: 'texto', x: x + mm(girada ? pieza.alto - b : a), y: y + mm(girada ? a : b),
        h: mm(h), valor, giro: girada ? 90 : 0, centrado: true });
    });
    return;
  }

  const multiplicador = (pieza.multiplicador ?? 1) > 1 ? [`X${pieza.multiplicador}`] : [];
  // Sin REVÉS: va una vez al principio del material (Iván, 22/10/2026).
  // La E.T. sin OF: comparte la letra con su puerta y la OF ya va en la pieza grande (Iván, 26/10/2026).
  const conOf = pieza.clase === 'entrada' ? [clase] : cortoMm < 130 ? [`${clase} · ${of}`] : [clase, of];
  const lineasTexto = [...conOf, ...multiplicador];

  // Con aire hasta las líneas de la pieza (Iván, 23/12/2026): en las E.T. la letra tocaba la raya.
  const maxPorCorto = (cortoMm * (lineasTexto.length > 1 ? 0.72 : 0.65)) / ((lineasTexto.length - 1) * 1.5 + 1);
  const maxPorLargo = Math.min(...lineasTexto.map(v => (largoMm * 0.88) / Math.max(1, anchoArial(v, 1))));
  // DXF AR2604638: 200 mm; AR2604725: 300 en el paño alto y 200 en el bajo.
  const tope = pieza.clase === 'pano' && cortoMm >= 2000 ? 300 : 200;
  const alto = Math.floor(Math.min(tope, maxPorCorto, maxPorLargo) * 10) / 10;

  // Sacos y cristales (Iván, 10/12/2026, AR2605940): los textos repartidos en fila a lo largo, uno a la izquierda y
  // otro a la derecha, no uno encima del otro: en el saco en dos se pisaban con los de la otra mitad y, repartidos,
  // salen más grandes. Los sacos siempre; los cristales, si así la letra sale más grande (no en ventanas pequeñas).
  const tramo = largoMm / lineasTexto.length;
  const enFila = Math.floor(Math.min(200, cortoMm * .55, ...lineasTexto.map(v => tramo * .82 / Math.max(1, anchoArial(v, 1)))) * 10) / 10;
  if (lineasTexto.length > 1 && (pieza.clase === 'saco' || (pieza.clase === 'cristal' && enFila > alto))) {
    const h = enFila;
    lineasTexto.forEach((valor, i) => {
      const a = tramo * (i + .5);
      entidades.textos.push(vertical
        ? { capa: 'texto', x: cx, y: y + a, h, valor: valor.toUpperCase(), giro: 90, centrado: true }
        : { capa: 'texto', x: x + a, y: cy, h, valor: valor.toUpperCase(), centrado: true });
    });
    return;
  }

  lineasTexto.forEach((valor, i) => {
    // El texto centrado se dibuja algo alto: en la franja baja de una E.T. se compensa para que no se arrime a la raya.
    const d = (i - (lineasTexto.length - 1) / 2) * alto * 1.5 + (lineasTexto.length > 1 ? 0 : alto * .1);
    entidades.textos.push(
      vertical
        ? { capa: 'texto', x: cx + d, y: cy, h: alto, valor: valor.toUpperCase(), giro: 90, centrado: true }
        : { capa: 'texto', x: cx, y: cy - d, h: alto, valor: valor.toUpperCase(), centrado: true },
    );
  });
}

function dibujarPieza(
  entidades: EntidadesPuertas,
  pieza: PiezaPuerta,
  x: number,
  y: number,
  girada: boolean,
  codigoPano?: string,
  columnas = false,
  reves = false,
  araujo = false,
) {
  const transformar = ([a, b]: Punto): Punto => (girada ? [x + mm(pieza.alto - b), y + mm(a)] : [x + mm(a), y + mm(b)]);
  const linea = (capa: string, a: Punto, b: Punto) => {
    if(pieza.impresionAraujo){
      const r=recortar([...a,...b],{x0:0,y0:0,x1:pieza.ancho,y1:pieza.alto},0);
      if(!r)return;
      a=[r[0],r[1]];b=[r[2],r[3]];
    }
    const [x1, y1] = transformar(a);
    const [x2, y2] = transformar(b);
    entidades.lineas.push({ capa, x1, y1, x2, y2 });
  };
  function redondeado(h: Hueco, hueco: boolean) {
    const { x: a, y: b, ancho: w, alto: hg, radio: r } = h;
    const capa = h.marcado ? 'ROTULADOR' : hueco ? 'CUTTER' : 'DISCO1';
    // Las bocas laterales de E.T. quedan abiertas hacia el borde, igual que el DXF de corte a mano.
    const izquierda = hueco && h.abierto === 'izquierda';
    const derecha = hueco && h.abierto === 'derecha';
    for (const [p0, p1] of [
      [[izquierda ? a : a + r, b], [derecha ? a + w : a + w - r, b]],
      ...derecha ? [] : [[[a + w, b + r], [a + w, b + hg - r]]],
      [[derecha ? a + w : a + w - r, b + hg], [izquierda ? a : a + r, b + hg]],
      ...izquierda ? [] : [[[a, b + hg - r], [a, b + r]]],
    ] as [Punto, Punto][]) {
      linea(capa, p0, p1);
    }
    if (r > 0) {
      for (const [cx, cy, desde] of [
        [a + r, b + r, 180],
        [a + w - r, b + r, 270],
        [a + w - r, b + hg - r, 0],
        [a + r, b + hg - r, 90],
      ]) {
        if (izquierda && (desde === 90 || desde === 180) || derecha && (desde === 0 || desde === 270)) continue;
        const [px, py] = transformar([cx, cy]);
        const tramos=pieza.impresionAraujo?arcosEnPano(cx,cy,r,desde,pieza.ancho,pieza.alto):[[desde,desde+90]];
        for(const [inicio,fin] of tramos)entidades.arcos.push({
          capa: 'CUTTER',
          x: px,
          y: py,
          r: mm(r),
          desde: (inicio + (girada ? 90 : 0)) % 360,
          hasta: (fin + (girada ? 90 : 0)) % 360,
        });
      }
    }
  }
  if (pieza.radio > 0) redondeado({ x: 0, y: 0, ancho: pieza.ancho, alto: pieza.alto, radio: pieza.radio }, false);
  else pieza.contorno.forEach((p, i) => linea(pieza.abrigo?.capa ?? 'DISCO1', p, pieza.contorno[(i + 1) % pieza.contorno.length]));
  for (const [a, b, c, d] of pieza.marcas) linea('ROTULADOR', [a, b], [c, d]);
  for(const c of pieza.circulosMarca??[]){
    const [cx,cy]=transformar([c.x,c.y]);
    entidades.circulos.push({capa:'ROTULADOR',x:cx,y:cy,r:mm(c.r)});
  }
  for (const texto of pieza.textos) {
    const [tx, ty] = transformar([texto.x, texto.y]);
    entidades.textos.push({ capa: 'ROTULADOR', x: tx, y: ty, h: 32, giro: girada ? 90 : 0, valor: texto.valor, centrado: true });
  }
  const letra = codigoPano?.match(/^[A-Z]+/)?.[0].toLowerCase() ?? 'a';
  for (const u of pieza.unionesCorte ?? []) {
    if (![u.x,u.y].every(Number.isFinite)||u.x<0||u.x>pieza.ancho||u.y<0||u.y>pieza.alto) continue;
    const [tx, ty] = transformar([u.x, u.y]);
    entidades.textos.push({ capa: 'ROTULADOR', x: tx, y: ty, h: 10,
      giro: ((u.giro ?? 0) + (girada ? 90 : 0)) % 360,
      valor: `${letra}${u.numero}`, centrado: true, literal: true });
  }
  pieza.huecos.forEach(h => redondeado(h, true));
  if(pieza.abrigo){
    for(const r of rotulosAbrigo(pieza)){
      const [tx,ty]=transformar([r.x,r.y]);
      entidades.textos.push({capa:'texto',valor:r.valor,x:tx,y:ty,h:mm(r.h),centrado:true,giro:(r.giro+(girada?90:0))%180});
    }
    return;
  }
  if(pieza.id.includes(':santapau-')){
    for(const t of rotulosSantaPau(pieza,codigoPano??'A')){
      const [tx,ty]=transformar([t.x,t.y]);
      entidades.textos.push({capa:'texto',valor:t.valor,x:tx,y:ty,h:mm(t.h),centrado:true,giro:girada?90:0});
    }
  }else rotulosPieza(entidades, pieza, x, y, girada, codigoPano, columnas, reves, araujo);
}

// `alLado`: la pieza va a la derecha de la anterior, en su misma fila, sin subir la columna.
type Columna = { ancho: number; alto: number; piezas: Array<{ pieza: PiezaPuerta; h: number; girada: boolean; alLado?: boolean }> };
const largoDe = (columnas: Columna[]) => columnas.reduce((suma, c) => suma + c.ancho, 0);

/** Columnas a lo largo del rollo con las piezas una encima de otra; `nueva` dice cómo se pone cada pieza que abre columna. */
function empaquetar(grupo: PiezaPuerta[], rollo: number, nueva: (p: PiezaPuerta) => 'estrecha' | 'ancha', orden: 'corto' | 'largo', conservarFrente: (p: PiezaPuerta) => boolean): Columna[] {
  const columnas: Columna[] = [];
  const lado = (p: PiezaPuerta) => (orden === 'corto' ? Math.min(p.ancho, p.alto) : Math.max(p.ancho, p.alto));
  for (const p of [...grupo].sort((a, b) => lado(b) - lado(a))) {
    for (let k = 0; k < p.cantidad; k++) {
      const opciones = [
        { w: mm(p.ancho), h: mm(p.alto), g: false },
        { w: mm(p.alto), h: mm(p.ancho), g: true },
      ].filter(t => t.h <= rollo && (!p.sinGiro || !t.g) && (!t.g || !conservarFrente(p) || mm(p.alto) > rollo));
      const viables = columnas
        .flatMap((columna, i) =>
          opciones
            .filter(t => t.w <= columna.ancho + 0.001 && t.h + columna.alto <= rollo + 0.001)
            // Lo que queda sin usar a lo largo de la columna junto a la pieza: una E.T. de 212 × 8 tumbada en una
            // columna de 212 no desperdicia nada; de pie, casi toda la columna.
            .map(t => ({ i, t, resto: rollo - columna.alto - t.h, desperdicio: (columna.ancho - t.w) * t.h, alLado: false })),
        )
        // Al lado de la última pieza si es igual y aún cabe en su fila: los dos cachos del cristal de AR2605220 en
        // una fila de 9 encima de las E.T., no uno encima de otro (Iván, 23/10/2026).
        .concat(columnas.flatMap((columna, i) => {
          const fila = filaFinal(columna);
          const ultima = fila.at(-1);
          if (!ultima || ultima.pieza.id !== p.id) return [];
          const usado = fila.reduce((s, f) => s + anchoEnFila(f), 0);
          return opciones.filter(t => t.g === ultima.girada && usado + t.w <= columna.ancho + 0.001)
            .map(t => ({ i, t, resto: rollo - columna.alto, desperdicio: 0, alLado: true }));
        }))
        .sort((a, b) => a.desperdicio - b.desperdicio || a.resto - b.resto);
      let elegida = viables[0];
      if (!elegida) {
        opciones.sort((a, b) => (nueva(p) === 'estrecha' ? a.w - b.w || b.h - a.h : b.w - a.w || a.h - b.h));
        const t = opciones[0];
        elegida = { i: columnas.length, t, resto: rollo - t.h, desperdicio: 0, alLado: false };
        columnas.push({ ancho: t.w, alto: 0, piezas: [] });
      }
      const columna = columnas[elegida.i];
      columna.piezas.push({ pieza: p, h: elegida.t.h, girada: elegida.t.g, ...(elegida.alLado ? { alLado: true } : {}) });
      if (!elegida.alLado) columna.alto += elegida.t.h;
    }
  }
  return columnas;
}

const anchoEnFila = (f: Columna['piezas'][number]) => mm(f.girada ? f.pieza.alto : f.pieza.ancho);

function situarColumnas(columnas: Columna[]) {
  let largo = 0;
  const sitios: Array<{ t: Columna['piezas'][number]; x: number; y: number; c: number; anchoColumna: number; junta?: boolean }> = [];
  columnas.forEach((columna, c) => {
    let y = 0, x = largo, alto = 0;
    for (const t of columna.piezas) {
      if (t.alLado) x += anchoEnFila(sitios.at(-1)!.t);
      else { y += alto; x = largo; alto = t.h; }
      sitios.push({ t, x, y, c, anchoColumna: columna.ancho });
    }
    largo += columna.ancho;
  });
  return { largo, sitios };
}
/** La última fila de la columna: la última pieza apilada y las que tiene al lado. */
function filaFinal(columna: Columna) {
  let inicio = columna.piezas.length - 1;
  while (inicio >= 0 && columna.piezas[inicio].alLado) inicio--;
  return inicio < 0 ? [] : columna.piezas.slice(inicio);
}

/**
 * Sacos de stock en la lona que sobra, como en toldos (Iván, 22/10/2026: «en estos casos se ponen sacos para
 * aprovechar el material»; en el corte a mano de AR2604725 van cuatro encima de A2): las mismas medidas y la
 * misma OF de stock (src/domain/corteLona/colocacion.js), rotulados con la OF, SACO, su medida y STOCK.
 */
function sacosDeStock(ocupadas: Array<{ x: number; y: number; ancho: number; hueco: number }>, rollo: number, ofStock: string, entidades: EntidadesPuertas, material: string, rolloCm: number) {
  const largo = Math.max(0, ...ocupadas.map(p => p.x + p.ancho));
  const libres = huecosLibres(ocupadas.map(p => ({ x: p.x, y: p.y, w: p.ancho, h: p.hueco })), largo, rollo);
  // Iván, 17/11/2026: se emparejan los trozos entre todos los retales de este material.
  const sacos = sacosEnRectangulos(libres, ofStock, { franjas: true }) as Array<{ x: number; y: number; ancho: number; hueco: number; medida: string }>;
  return sacos.map((saco, i) => {
    const [x0, y0, w, h] = [saco.x, saco.y, saco.ancho, saco.hueco];
    entidades.lineas.push(
      { capa: 'DISCO1', x1: x0, y1: y0, x2: x0 + w, y2: y0 }, { capa: 'DISCO1', x1: x0 + w, y1: y0, x2: x0 + w, y2: y0 + h },
      { capa: 'DISCO1', x1: x0 + w, y1: y0 + h, x2: x0, y2: y0 + h }, { capa: 'DISCO1', x1: x0, y1: y0 + h, x2: x0, y2: y0 },
    );
    entidades.textos.push(...rotuloSaco(saco, ofStock, saco.medida));
    const pieza: PiezaPuerta = { id: `stock-${i}`, nombre: 'Saco de stock', clase: 'saco', ancho: w / 10, alto: h / 10, cantidad: 1, material, rollo: rolloCm,
      of: ofStock, contorno: [[0, 0], [w / 10, 0], [w / 10, h / 10], [0, h / 10]], radio: 0, marcas: [], textos: [], huecos: [] };
    return { pieza, x: x0, y: y0, girada: false };
  });
}

// Umbral de Iván: lo que no cabe junto a los paños sale suelto, de restos, si no llega a medio rollo; si llega, va
// todo en la lona.
const FRACCION_ROLLO_ET_DE_RESTOS = 0.5;

// Iván, 20/11/2026 (bambalinas de toldos): solo compensa buscar un resto si el rollo baja al menos 30 cm.
const AHORRO_MINIMO_RESTOS_MM = 300;

function distribuirEntradas(grupo: PiezaPuerta[], completo: CortePuertas, anidar: (piezas: PiezaPuerta[]) => CortePuertas,
  dibujar: (p: PiezaPuerta, x: number, y: number, entidades: EntidadesPuertas, girada?: boolean) => void,
  esEnrollable: (idPieza: string) => boolean = () => false): CortePuertas {
  const soloEntradas = repartirRestos(grupo, completo, anidar, dibujar, p => p.clase === 'entrada');
  // Iván, 26/11/2026 (AR2605742): «sean cachos o lo que sea, debería ir separado»: con paños, todo lo demás (E.T.,
  // cachos, sacos, refuerzos…) puede salir de restos si no llega a medio rollo. Solo cuando el rollo baja al menos
  // 30 cm: si no, sería trabajo de más (AR2605669: el saco y las E.T. caben de pie en 1,76 m).
  if (!grupo.some(p => p.clase === 'pano')) return soloEntradas;
  const general = repartirRestos(grupo, completo, anidar, dibujar, p => p.clase !== 'pano');
  // Iván, 23/12/2026 (AR2606108): a restos va lo más pequeño. Sin gastar más rollo, los dos cachos antes que una E.T.
  // El saco queda fuera de este criterio: solo sale a restos si ahorra los 30 cm.
  const aRestos = (c: CortePuertas) => c.colocadas.filter(t => t.aparte).map(t => t.pieza);
  const lona = (piezas: PiezaPuerta[]) => piezas.reduce((s, p) => s + p.ancho * p.alto, 0);
  const sueltas = aRestos(general);
  const masPequeno = sueltas.length > 0 && !sueltas.some(p => p.clase === 'saco')
    && general.largo <= soloEntradas.largo + .001 && lona(sueltas) < lona(aRestos(soloEntradas)) - .001;
  const elegido = masPequeno || soloEntradas.largo - general.largo >= AHORRO_MINIMO_RESTOS_MM ? general : soloEntradas;
  // Iván, 01/12/2026 (AR2605668): en las enrollables, el paño bajo que no llega a medio rollo (A2) va junto con los
  // cachos y las E.T.; si todo eso no llega a la mitad del rollo, sale separado, de restos, y el rollo se queda con
  // los paños grandes, sin sacos de stock en el hueco. Mismo umbral de ahorro que lo demás.
  const bajo = (p: PiezaPuerta) => p.clase === 'pano' && esEnrollable(p.id)
    && mm(Math.min(p.ancho, p.alto)) < completo.anchoRollo * FRACCION_ROLLO_ET_DE_RESTOS;
  // Iván, 02/12/2026 (AR2605639): los A2 cuentan juntos, uno encima de otro. Los dos C2 de 125,75 ocupan 251,5 de los
  // 300 del rollo: van en la lona y no sueltos a restos.
  const altoBajos = grupo.filter(bajo).reduce((s, p) => s + mm(Math.min(p.ancho, p.alto)) * p.cantidad, 0);
  const panoBajo = (p: PiezaPuerta) => bajo(p) && altoBajos < completo.anchoRollo * FRACCION_ROLLO_ET_DE_RESTOS;
  if (!grupo.some(panoBajo) || grupo.every(p => p.clase !== 'pano' || panoBajo(p))) return elegido;
  const conPanoBajo = repartirRestos(grupo, completo, anidar, dibujar, p => p.clase !== 'pano' || panoBajo(p));
  return elegido.largo - conPanoBajo.largo >= AHORRO_MINIMO_RESTOS_MM ? conPanoBajo : elegido;
}

function repartirRestos(grupo: PiezaPuerta[], completo: CortePuertas, anidar: (piezas: PiezaPuerta[]) => CortePuertas,
  dibujar: (p: PiezaPuerta, x: number, y: number, entidades: EntidadesPuertas, girada?: boolean) => void,
  apartable: (p: PiezaPuerta) => boolean): CortePuertas {
  const principales = grupo.filter(p => !apartable(p));
  if (principales.length === grupo.length) return completo;
  let principal: CortePuertas = principales.length ? anidar(principales) : {
    material: completo.material, anchoRollo: completo.anchoRollo, opcion: completo.opcion, largo: 0,
    colocadas: [], entidades: { ...vacias(), textos: completo.entidades.textos.filter(t => t.valor === completo.material) },
  };
  const limite = principal.largo;
  if (completo.largo <= limite + .001) return completo;

  const sobran: PiezaPuerta[] = [];
  // Primero las E.T. y después el resto, en el orden del pedido.
  for (const p of [...grupo.filter(p => apartable(p) && p.clase === 'entrada'), ...grupo.filter(p => apartable(p) && p.clase !== 'entrada')]) {
    // Las copias tienen la misma geometría. Buscar cuántas entran evita una búsqueda por unidad.
    let dentro = 0, maximo = p.cantidad;
    while (limite > 0 && dentro < maximo) {
      const n = Math.ceil((dentro + maximo) / 2);
      const prueba = anidar([...principales, { ...p, cantidad: n }]);
      if (prueba.largo <= limite + .001) { dentro = n; principal = prueba; }
      else maximo = n - 1;
    }
    if (dentro) principales.push({ ...p, cantidad: dentro });
    for (let i = dentro; i < p.cantidad; i++) sobran.push({ ...p, cantidad: 1 });
  }
  // Lo que la búsqueda no ha metido se prueba en los huecos que quedan libres sin alargar el corte, de pie o tumbado
  // (Iván, 20/11/2026, AR2605669: con el saco en la lona, las tres E.T. cabían de pie al lado de los cachos y salían
  // a cortar de restos).
  const rollo = principal.anchoRollo;
  const ocupadas = principal.colocadas.map(t => ({ x: t.x, y: t.y, w: mm(t.girada ? t.pieza.alto : t.pieza.ancho), h: mm(t.girada ? t.pieza.ancho : t.pieza.alto) }));
  const aparte: PiezaPuerta[] = [];
  let metidas = 0;
  for (const pieza of sobran) {
    const formas = [{ w: mm(pieza.alto), h: mm(pieza.ancho), girada: true }, { w: mm(pieza.ancho), h: mm(pieza.alto), girada: false }]
      .filter(f => f.h <= rollo + .001 && (!pieza.sinGiro || !f.girada));
    // De pie (a lo ancho del rollo) si cabe; si no, tumbada. En cada forma, el hueco más justo.
    let mejor: { x: number; y: number; w: number; h: number; girada: boolean; sobra: number } | null = null;
    const huecos = limite > 0 ? huecosMaximos(ocupadas, limite, rollo) : [];
    for (const f of formas) {
      for (const hueco of huecos) {
        if (f.w > hueco.w + .001 || f.h > hueco.h + .001) continue;
        const sobra = hueco.w * hueco.h - f.w * f.h;
        if (!mejor || sobra < mejor.sobra - .001) mejor = { x: hueco.x, y: hueco.y, w: f.w, h: f.h, girada: f.girada, sobra };
      }
      if (mejor) break;
    }
    if (!mejor) { aparte.push(pieza); continue; }
    ocupadas.push(mejor);
    dibujar(pieza, mejor.x, mejor.y, principal.entidades, mejor.girada);
    principal.colocadas.push({ pieza, x: mejor.x, y: mejor.y, girada: mejor.girada });
    metidas++;
  }
  // Las líneas que comparten con sus vecinas se cortan una vez, como en el anidado.
  // Nunca la raya del borde del rollo, tampoco en sacos, cristales ni abrigos (Iván, 16/12/2026).
  if (metidas) fusionarCortesPuertas(principal.entidades, rollo, grupo[0].abrigo?.capa);
  if (!aparte.length) return principal;
  // El bloque de restos, por filas: las E.T. apiladas sin hueco, con la raya común cortada una vez y la de abajo del
  // todo, que es el borde del resto, suelta (Iván, 23/11/2026, AR2605694, y 17/12/2026); encima, lo demás tumbado (el lado largo a lo
  // largo del rollo, para que ocupe menos) y en fila (Iván, 26/11/2026, AR2605742: los cachos de los ventanales).
  const formas = aparte.map(pieza => {
    const tumbar = pieza.clase !== 'entrada' && !pieza.sinGiro && pieza.alto > pieza.ancho;
    return { pieza, girada: tumbar, w: mm(tumbar ? pieza.alto : pieza.ancho), h: mm(tumbar ? pieza.ancho : pieza.alto) };
  });
  const largoFila = Math.max(principal.largo, ...formas.map(f => f.w));
  const filas: Array<{ y: number; alto: number; largo: number; piezas: Array<(typeof formas)[number] & { x: number }> }> = [];
  for (const f of formas) {
    const ultima = filas.at(-1);
    const otraFila = !ultima || f.pieza.clase === 'entrada' || ultima.piezas[0].pieza.clase === 'entrada' || ultima.largo + f.w > largoFila + .001;
    const fila = otraFila ? (filas.push({ y: ultima ? ultima.y + ultima.alto : 0, alto: 0, largo: 0, piezas: [] }), filas.at(-1)!) : ultima;
    fila.piezas.push({ ...f, x: fila.largo });
    fila.largo += f.w; fila.alto = Math.max(fila.alto, f.h);
  }
  const y = filas.reduce((s, f) => s + f.alto, 0);
  if (y >= completo.anchoRollo * FRACCION_ROLLO_ET_DE_RESTOS) return completo;
  const x = principal.largo + 1500;
  const ancho = Math.max(...filas.map(f => f.largo));
  for (const fila of filas) for (const f of fila.piezas) {
    dibujar(f.pieza, x + f.x, fila.y, principal.entidades, f.girada);
    principal.colocadas.push({ pieza: f.pieza, x: x + f.x, y: fila.y, girada: f.girada, aparte: true });
  }
  const capa = grupo[0].abrigo?.capa ?? 'DISCO1';
  const deAbajo = (l: EntidadesPuertas['lineas'][number]) => l.capa === capa && Math.abs(l.y1) < .001
    && Math.abs(l.y2) < .001 && Math.min(l.x1, l.x2) >= x - .001;
  const abajo = principal.entidades.lineas.filter(deAbajo);
  principal.entidades.lineas = principal.entidades.lineas.filter(l => !deAbajo(l));
  fusionarCortesPuertas(principal.entidades, undefined, capa);
  // La de abajo del todo, que es el borde del resto, va en cada pieza separada medio centímetro de sus lados (Iván,
  // 17/12/2026): suelta, se puede borrar en la máquina sin llevarse otras rayas.
  for (const f of filas[0].piezas) {
    const [x0, x1] = [x + f.x, x + f.x + f.w];
    const suyas = abajo.filter(l => Math.min(l.x1, l.x2) >= x0 - .001 && Math.max(l.x1, l.x2) <= x1 + .001);
    if (!suyas.length) continue;
    const raya = rayaAbajoDeResto(Math.min(...suyas.map(l => Math.min(l.x1, l.x2))), Math.max(...suyas.map(l => Math.max(l.x1, l.x2))), 0, capa);
    if (raya) principal.entidades.lineas.push(raya);
  }
  principal.extensionDibujo = x + ancho;
  principal.largoRestos = ancho;
  principal.entidades.textos.push({ capa: 'texto', valor: 'CORTAR DE RESTOS', centrado: true,
    x: x + ancho / 2, y: y + 100, h: Math.min(150, ancho / anchoArial('CORTAR DE RESTOS', 1)) });
  return principal;
}

function colocar(
  piezas: PiezaPuerta[],
  opcion: CortePuertas['opcion'],
  codigosPano: Map<string, string>,
  esEnrollable: (idPieza: string) => boolean,
  esAutorreparable: (idPieza: string) => boolean,
  presupuesto: PresupuestoCorte,
  ofStock?: string,
  esAraujo: (id: string) => boolean = () => false,
  esPiezaCortina: (id: string) => boolean = () => false,
  { limiteRollo = () => undefined, avisar = () => {} }: {
    /** Largo del rollo de esa lona, en mm; sin él, el corte no tiene límite. */
    limiteRollo?: (material: string, anchoRollo: number) => number | undefined;
    avisar?: (aviso: AvisoPuerta) => void;
  } = {},
): CortePuertas[] {
  const grupos = new Map<string, PiezaPuerta[]>();
  const variasPuertasAraujo=new Set(piezas.filter(p=>esAraujo(p.id)).map(p=>p.id.split(':')[0])).size>1;
  for (const p of piezas) {
    if (![p.rollo, p.ancho, p.alto].every(Number.isFinite) || p.rollo <= 0 || p.ancho <= 0 || p.alto <= 0 || Math.min(p.ancho, p.alto) > p.rollo || p.sinGiro && p.alto > p.rollo) {
      continue;
    }
    // Las muestras auxiliares de Araujo pertenecen a su puerta, aunque compartan material y OF.
    const puertaMuestra=esAraujo(p.id)&&(p.clase==='cristal'||p.clase==='saco')?p.id.split(':')[0]:'';
    // Las cortinas deciden la cara del rollo según las marcas que se van a hacer.
    const k = JSON.stringify([p.material, p.rollo, puertaMuestra, p.abrigo?.capa, esPiezaCortina(p.id)]);
    const g = grupos.get(k) ?? [];
    g.push(puertaMuestra&&variasPuertasAraujo&&p.alto<=p.rollo?{...p,sinGiro:true}:p);
    grupos.set(k, g);
  }
  function anidar(grupoOriginal: PiezaPuerta[], presupuesto: PresupuestoCorte): CortePuertas {
    const santa=colocacionSantaPau(grupoOriginal);
    let corteSanta:CortePuertas|null=null;
    if(santa){
      const entidades=vacias(),rollo=mm(grupoOriginal[0].rollo);
      for(const t of santa)dibujarPieza(entidades,t.pieza,t.x,t.y,t.girada,codigosPano.get(t.pieza.id));
      entidades.textos.push({capa:'texto',valor:grupoOriginal[0].material,x:0,y:rollo+250,h:TITULO_MATERIAL_MM});
      fusionarCortesPuertas(entidades,rollo);
      corteSanta={material:grupoOriginal[0].material,anchoRollo:rollo,largo:Math.max(...santa.map(t=>t.x+mm(t.girada?t.pieza.alto:t.pieza.ancho))),opcion,entidades,colocadas:santa};
    }
    // Los cristales iguales no se colocan uno a uno: se dibuja uno con cuántos son, porque se cortan de
    // restos (Iván, 21/10/2026; en los cortes hechos, «X2», «X3»… dentro de la pieza).
    const grupo: PiezaPuerta[] = [];
    const cristales = new Map<string, PiezaPuerta>();
    // Los sacos, igual: con dos puertas iguales en una OF, un saco con «X2» (Iván, 28/10/2026, AR2605246: el plano y el
    // DXF de corte dibujan cada saco una vez y salía uno solo para las dos puertas).
    for (const p of grupoOriginal) {
      if (p.clase !== 'cristal' && p.clase !== 'saco') { grupo.push(p); continue; }
      // El saco, por su forma: el partido con pestaña y el sin ella no son iguales.
      const clave = JSON.stringify(p.clase === 'saco' ? ['saco', p.nombre, p.ancho, p.alto, p.of, p.contorno] : [p.ancho, p.alto, p.of, p.radio]);
      const igual = cristales.get(clave);
      if (igual) igual.multiplicador = (igual.multiplicador ?? 1) + p.cantidad;
      else { const una = { ...p, cantidad: 1, multiplicador: p.cantidad * (p.multiplicador ?? 1) }; cristales.set(clave, una); grupo.push(una); }
    }
    const rollo = mm(grupo[0].rollo);
    // Aprovechamiento del rollo (Iván, 21/10/2026: «no aprovecha bien el corte»). Se colocan las piezas en
    // columnas a lo largo del rollo, una encima de otra a lo ancho, y se prueban varias maneras: columnas
    // estrechas (piezas de pie) o anchas (frente a lo largo, como el corte a mano de AR2604638, que gasta 172 cm
    // de rollo en vez de 278), ordenando por el lado corto o el largo. También se mezclan: las piezas estrechas de
    // pie y las grandes tumbadas, como el corte a mano de AR2605134 (Iván, 22/10/2026: paños con el frente a lo
    // largo y las E.T. de pie una al lado de otra, 708 cm en vez de 848). Se queda la que gasta menos rollo.
    const umbrales = [...new Set(grupo.map(p => Math.min(p.ancho, p.alto)))].sort((a, b) => a - b);
    const maneras: Array<(p: PiezaPuerta) => 'estrecha' | 'ancha'> = [
      () => 'estrecha',
      () => 'ancha',
      ...umbrales.map(u => (p: PiezaPuerta) => (Math.min(p.ancho, p.alto) <= u ? 'estrecha' as const : 'ancha' as const)),
    ];
    const columnas = maneras
      .flatMap(nueva => (['corto', 'largo'] as const).map(orden => empaquetar(grupo, rollo, nueva, orden,
        p => p.clase === 'pano' && esAutorreparable(p.id))))
      .reduce((mejor, otra) => (largoDe(otra) < largoDe(mejor) - 0.001 ? otra : mejor));
    // Al principio del rollo, primero las piezas que ocupan su ancho entero.
    if (grupo.some(p => !esEnrollable(p.id))) columnas.sort((a, b) =>
      Number(b.piezas.some(t => Math.abs(t.h - rollo) < .001)) - Number(a.piezas.some(t => Math.abs(t.h - rollo) < .001)));
    // Enrollables: A1 arriba y A2 debajo, como en el alzado (Iván, 22/10/2026, corte a mano de AR2605134). Se
    // apila desde abajo, así que sus paños se reordenan de código mayor a menor en los mismos huecos que ocupaban;
    // lo demás (E.T., cachos, otros modelos, que ya cuadraban con sus cortes a mano) no se mueve.
    const codigo = (t: Columna['piezas'][number]) => codigosPano.get(t.pieza.id) ?? '';
    const reordenable = (t: Columna['piezas'][number]) => t.pieza.clase === 'pano' && esEnrollable(t.pieza.id);
    for (const columna of columnas) {
      const ordenados = columna.piezas.filter(reordenable).sort((a, b) => codigo(b).localeCompare(codigo(a), 'es', { numeric: true }));
      columna.piezas = columna.piezas.map(t => (reordenable(t) ? ordenados.shift()! : t));
      // Las filas de piezas juntas que no llenan la columna, arriba del todo, junto al orillo (como el corte a mano
      // de AR2605220: los cachos encima de las E.T.). Lo que sobra queda seguido con el resto del rollo.
      const filas: Array<Columna['piezas']> = [];
      for (const t of columna.piezas) { if (t.alLado) filas.at(-1)!.push(t); else filas.push([t]); }
      const incompleta = (f: Columna['piezas']) => f.length > 1 && f.reduce((s, t) => s + anchoEnFila(t), 0) < columna.ancho - 0.001;
      columna.piezas = [...filas.filter(f => !incompleta(f)), ...filas.filter(incompleta)].flat();
    }
    const { largo: largoColumnas, sitios } = situarColumnas(columnas);
    // Las piezas iguales en fila que son más estrechas que su columna (los cachos de pie encima de las E.T.) van
    // pegadas, compartiendo el corte, y no sueltas con un hueco cada una (Iván, 22/10/2026, AR2605134).
    const ancho = (s: (typeof sitios)[number]) => mm(s.t.girada ? s.t.pieza.alto : s.t.pieza.ancho);
    for (const s of sitios) {
      if (s.junta || s.t.alLado || ancho(s) >= s.anchoColumna - 0.001) continue;
      const fila = [s];
      while (true) {
        const ultima = fila.at(-1)!;
        const otra = sitios.find(o => o.c === ultima.c + 1 && Math.abs(o.y - s.y) < 0.001 && Math.abs(o.t.h - s.t.h) < 0.001
          && Math.abs(ancho(o) - ancho(s)) < 0.001 && o.t.pieza.clase === s.t.pieza.clase);
        if (!otra) break;
        fila.push(otra);
      }
      if (fila.length > 1) fila.forEach((o, i) => { o.x = s.x + i * ancho(s); o.junta = true; });
    }
    const inicial = sitios.map((s, i) => ({ id: String(i), x: s.x, y: s.y, w: ancho(s), h: s.t.h, girada: s.t.girada }));
    const piezasBusqueda = sitios.map((s, i) => ({ id: String(i), simetria: s.t.pieza.clase === 'pano' && esEnrollable(s.t.pieza.id) ? s.t.pieza.id : '', formas: [
      { w: mm(s.t.pieza.ancho), h: mm(s.t.pieza.alto), girada: false },
      { w: mm(s.t.pieza.alto), h: mm(s.t.pieza.ancho), girada: true },
    ].filter(f => f.h <= rollo && (!s.t.pieza.sinGiro || !f.girada) && (!f.girada || s.t.pieza.clase !== 'pano' || !esAutorreparable(s.t.pieza.id) || mm(s.t.pieza.alto) > rollo)) }));
    const valida = (rs: RectanguloCorte[]) => rs.every((a, i) => rs.slice(i + 1).every(b => {
      const pa = sitios[Number(a.id)].t.pieza, pb = sitios[Number(b.id)].t.pieza;
      // Los paños que comparten columna conservan el orden del alzado, con Y hacia arriba.
      if (pa.clase !== 'pano' || pb.clase !== 'pano' || !esEnrollable(pa.id) || !esEnrollable(pb.id)
        || a.girada || b.girada || pa.id.split(':')[0] !== pb.id.split(':')[0]
        || a.x >= b.x + b.w - .001 || b.x >= a.x + a.w - .001) return true;
      const ca = codigosPano.get(pa.id)!, cb = codigosPano.get(pb.id)!;
      return ca === cb || (ca.localeCompare(cb, 'es', { numeric: true }) < 0 ? a.y > b.y : b.y > a.y);
    }));
    const aprovechamiento = (libres: ReturnType<typeof huecosLibres>) => {
      const sacos = sacosEnRectangulos(libres, ofStock);
      // Se valora el mismo ancho total que acota el plano, incluidos los sacos que irán al corte.
      return valorarSacos(sacos);
    };
    const conStock = Boolean(!grupo[0].abrigo && ofStock && opcion === 'principal' && grupo.some(p => p.clase === 'pano'));
    const alternativa = grupo.some(p => p.clase === 'entrada') && grupo.filter(p => p.clase === 'pano').length > 2
      ? columnasPanos(piezasBusqueda, id => sitios[Number(id)].t.pieza.clase === 'pano', rollo) : null;
    const semilla = alternativa && Math.max(...alternativa.map(r=>r.x+r.w)) < largoColumnas ? alternativa : inicial;
    const elegidas = buscarColocacion(piezasBusqueda, rollo, semilla, presupuesto, valida, conStock ? aprovechamiento : undefined);
    // Las franjas que llenan el rollo separan el anidado: trasladarlas al inicio no altera su consumo.
    const completas = elegidas.filter(s => Math.abs(s.h - rollo) < .001).sort((a, b) => a.x - b.x);
    let seleccionadas = elegidas.map(s => {
      const completa = completas.includes(s);
      const antes = completas.filter(t => t.x < s.x).reduce((n, t) => n + t.w, 0);
      const x = completa ? antes : s.x - antes + completas.reduce((n, t) => n + t.w, 0);
      return { t: { pieza: sitios[Number(s.id)].t.pieza, h: s.h, girada: s.girada }, x, y: s.y };
    });
    let largo = Math.max(0, ...seleccionadas.map(s => s.x + anchoEnFila(s.t)));
    if (opcion === 'saco-partido' && grupo[0].material.trim().toUpperCase() === MATERIAL_SACO_AMARILLO
      && seleccionadas.some(s => s.t.girada) && grupo.every(p => mm(p.alto) <= rollo)) {
      // Las mitades a lo largo del rollo son preferibles si cuestan los mismos metros o menos.
      const horizontal = (['corto', 'largo'] as const)
        .map(orden => empaquetar(grupo, rollo, () => 'ancha', orden, () => true))
        .reduce((a, b) => largoDe(a) <= largoDe(b) ? a : b);
      if (largoDe(horizontal) <= largo) ({ sitios: seleccionadas, largo } = situarColumnas(horizontal));
    }
    const corte = construir(grupo, seleccionadas, largo);
    return corteSanta && corteSanta.largo <= largo ? corteSanta : corte;
  }
  /** Dibuja un rollo con las piezas ya colocadas. `grupo` es la lona entera: aunque el rollo solo lleve una parte, la
   * cara por la que se corta y los sacos de stock son los de toda la lona. */
  function construir(grupo: PiezaPuerta[], seleccionadas: Array<{ t: { pieza: PiezaPuerta; h: number; girada: boolean }; x: number; y: number }>, largo: number): CortePuertas {
    const rollo = mm(grupo[0].rollo);
    const entidades = vacias();
    const colocadas: CortePuertas['colocadas'] = [];
    const primerPano = seleccionadas.find(s => s.t.pieza.clase === 'pano');
    const panoDeLaLona = primerPano?.t.pieza ?? grupo.find(p => p.clase === 'pano');
    const esCorteDeCortinas = esPiezaCortina(grupo[0].id);
    const cortinaAlReves = esCorteDeCortinas && grupo.some(pieza => pieza.marcas.length || pieza.textos.length);
    for (const s of seleccionadas) {
      const pieza = cortinaAlReves ? { ...s.t.pieza } : s.t.pieza;
      if (cortinaAlReves) espejarPieza(pieza);
      colocadas.push({ pieza, x: s.x, y: s.y, girada: s.t.girada });
      dibujarPieza(entidades, pieza, s.x, s.y, s.t.girada, codigosPano.get(pieza.id), !esEnrollable(pieza.id),
        // Sin REVÉS en las piezas: lo dice el título del material, «CORTAR POR EL REVÉS», en todas las puertas (Iván, 06/11/2026).
        s === primerPano && esAraujo(s.t.pieza.id), esAraujo(s.t.pieza.id));
    }
    // Solo en la lona de la puerta (la de los paños) y en el corte principal: no en el transparente ni en el saco.
    if (!esCorteDeCortinas && !grupo[0].abrigo && ofStock && opcion === 'principal' && grupo.some(p => p.clase === 'pano')) {
      const ocupadas = seleccionadas.map(s => ({ x: s.x, y: s.y, ancho: mm(s.t.girada ? s.t.pieza.alto : s.t.pieza.ancho), hueco: s.t.h }));
      colocadas.push(...sacosDeStock(ocupadas, rollo, ofStock, entidades, grupo[0].material, grupo[0].rollo));
    }
    const titulo =
      opcion === 'principal'
        ? 'CORTE'
        : opcion === 'saco-entero'
          ? 'SACO ENTERO'
          : 'SACO EN DOS';
    // Sacos y cristales, en todas las puertas, sin «REVÉS» (Iván, 26/10/2026); la raya del orillo, en ellos, va suelta
    // (Iván, 29/12/2026). La lona de
    // los paños se corta por el revés: va en el mismo renglón que el material y del mismo tamaño, porque es muy
    // importante y antes se veía poco (Iván, 06/11/2026). El corte principal no lleva «CORTE».
    const santaPau = grupo.every(p=>p.id.includes(':santapau-'));
    const porElReves = esCorteDeCortinas ? cortinaAlReves
      : !grupo[0].abrigo && Boolean(panoDeLaLona) && !esAraujo(panoDeLaLona!.id) && !santaPau;
    const cara = porElReves ? 'CORTAR POR EL REVÉS' : esCorteDeCortinas ? 'CORTAR POR EL DERECHO' : '';
    const rotuloMaterial = santaPau
      ? grupo[0].clase==='saco'&&grupo[0].sacoDiagonalesAmarillas?'SACO 900 GR AMARILLO/NEGRO':grupo[0].material
      : [grupo[0].material, ...(opcion === 'principal' ? [] : [titulo])].join(' · ');
    // El título de cada material, grande y del mismo tamaño en la lona, el cristal y el saco (Iván, 26/10/2026). Por
    // dónde se corta, en su renglón debajo del material y del mismo tamaño (Iván, 06/11/2026).
    // Pegado a lo que se corta y no al ancho entero del rollo: si las piezas no lo llenan, el título quedaba lejos
    // (Iván, 06/11/2026). Cuenta también los sacos de stock que rellenan el rollo.
    const ocupado = Math.min(rollo, Math.max(0, ...colocadas.map(t => t.y + mm(t.girada ? t.pieza.ancho : t.pieza.alto))));
    const base = esAraujo(grupo[0].id) ? rollo + 250 : (ocupado || rollo) + 120;
    entidades.textos.push({ capa: 'texto', x: 0, y: base + (cara ? RENGLON_TITULO_MM : 0), h: grupo[0].abrigo ? Math.min(400,largo*.95/anchoArial(rotuloMaterial,1)) : TITULO_MATERIAL_MM, valor: rotuloMaterial });
    if (cara) entidades.textos.push({ capa: 'texto', x: 0, y: base, h: TITULO_MATERIAL_MM, valor: cara });
    fusionarCortesPuertas(entidades, rollo, grupo[0].abrigo?.capa);
    return { material: grupo[0].material, anchoRollo: rollo, largo, opcion, entidades, colocadas };
  }
  const pruebasRestos = { restantes: PRESUPUESTO_TETRIS }, pruebasRollos = { restantes: PRESUPUESTO_TETRIS };
  /** La lona repartida en rollos de `limite` (Iván, 22/12/2026): los menos rollos posibles, después los menos metros. */
  function enRollos(grupo: PiezaPuerta[], completo: CortePuertas, limite: number): CortePuertas[] {
    const { material } = completo;
    const largoMinimo = (p: PiezaPuerta) => Math.min(...[{ w: mm(p.ancho), h: mm(p.alto), girada: false }, { w: mm(p.alto), h: mm(p.ancho), girada: true }]
      .filter(f => f.h <= completo.anchoRollo + .001 && (!f.girada || !p.sinGiro && !(p.clase === 'pano' && esAutorreparable(p.id) && mm(p.alto) <= completo.anchoRollo)))
      .map(f => f.w));
    const larga = [...grupo].sort((a, b) => largoMinimo(b) - largoMinimo(a))[0];
    if (largoMinimo(larga) > limite + .001) {
      const m = (v: number) => (v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2 });
      avisar({ codigo: 'LARGO_ROLLO', nivel: 'error',
        texto: `${material}: la pieza ${codigosPano.get(larga.id) ?? larga.nombre} mide ${m(largoMinimo(larga))} m y no cabe en un rollo de ${m(limite)} m. Pon un rollo más largo o quita el límite.` });
      return [completo];
    }
    const originales = new Map(grupo.map(p => [p.id, p]));
    // Los sacos y cristales iguales van una vez con su «X2», aunque sean de varias puertas: esos, como están colocados.
    const muestra = (p: PiezaPuerta) => p.clase === 'saco' || p.clase === 'cristal';
    const sueltas = completo.colocadas.filter(t => originales.has(t.pieza.id))
      .map(t => ({ pieza: muestra(t.pieza) ? t.pieza : originales.get(t.pieza.id)!, girada: t.girada, x: t.x, y: t.y,
        w: mm(t.girada ? t.pieza.alto : t.pieza.ancho), h: mm(t.girada ? t.pieza.ancho : t.pieza.alto) }))
      .sort((a, b) => a.x - b.x || a.y - b.y);
    const juntar = (piezas: PiezaPuerta[]) => {
      const porId = new Map<string, PiezaPuerta>();
      for (const p of piezas) {
        const igual = porId.get(p.id);
        if (igual) igual.cantidad++;
        else porId.set(p.id, { ...p, cantidad: 1 });
      }
      return [...porId.values()];
    };
    const bloques = bloquesDelCorte(sueltas), reparto = repartirBloques(bloques.map(b => b.largo), limite);
    const minimo = Math.ceil((completo.largo - .001) / limite);
    const total = (rollos: CortePuertas[]) => rollos.reduce((s, c) => s + c.largo, 0);
    // Primero, el mismo corte partido por costados limpios: no gasta ni un metro más.
    const porCostados = reparto?.map(rollo => {
      let x = 0;
      const sitios = rollo.flatMap(b => {
        const suyas = bloques[b].piezas.map(i => sueltas[i]).map(s => ({ t: { pieza: s.pieza, h: s.h, girada: s.girada }, x: x + s.x - bloques[b].x, y: s.y }));
        x += bloques[b].largo;
        return suyas;
      });
      const igual = construir(grupo, sitios, x);
      const otra = anidar(juntar(sitios.map(s => s.t.pieza)), pruebasRollos);
      return otra.largo < igual.largo - .001 ? otra : igual;
    });
    if (porCostados && porCostados.length <= minimo) return numerarRollos(porCostados.sort((a, b) => b.largo - a.largo));
    // Si las piezas van trabadas o sobra un rollo, se llena cada uno desde cero: las que siguen en el corte y, en lo
    // que quede, cualquier otra que quepa sin pasarse.
    const cabe = (piezas: PiezaPuerta[]) => anidar(juntar(piezas), { restantes: 0 }).largo <= limite + .001;
    const llenados: CortePuertas[] = [];
    let libres = sueltas.map(s => s.pieza);
    while (libres.length && (!porCostados || llenados.length < porCostados.length)) {
      let dentro = 1, maximo = libres.length;
      while (dentro < maximo) {
        const n = Math.ceil((dentro + maximo) / 2);
        if (cabe(libres.slice(0, n))) dentro = n; else maximo = n - 1;
      }
      const rollo = libres.slice(0, dentro);
      libres = libres.slice(dentro);
      for (const id of new Set([...libres].sort((a, b) => b.ancho * b.alto - a.ancho * a.alto).map(p => p.id))) {
        for (let i = libres.findIndex(p => p.id === id); i >= 0 && cabe([...rollo, libres[i]]); i = libres.findIndex(p => p.id === id)) {
          rollo.push(...libres.splice(i, 1));
        }
      }
      llenados.push(anidar(juntar(rollo), pruebasRollos));
    }
    const mejor = !porCostados || !libres.length && (llenados.length < porCostados.length
      || llenados.length === porCostados.length && total(llenados) < total(porCostados) - .001) ? llenados : porCostados;
    return numerarRollos(mejor.sort((a, b) => b.largo - a.largo));
  }
  return [...grupos.values()].flatMap(grupo => {
    const completo = anidar(grupo, presupuesto);
    if (opcion !== 'principal') return completo;
    const elegido = distribuirEntradas(grupo, completo, piezas => anidar(piezas, pruebasRestos),
      (p, x, y, entidades, girada = false) => dibujarPieza(entidades, p, x, y, girada, codigosPano.get(p.id), !esEnrollable(p.id), false, esAraujo(p.id)),
      esEnrollable);
    const conRestos = elegido.colocadas.some(t => t.aparte), entero = conRestos ? completo : elegido;
    // Con el largo del rollo puesto y sin caber en uno, todo va en los rollos: sin la opción de cortar de restos.
    const limite = grupo.some(p => p.clase !== 'saco' && p.clase !== 'cristal') ? limiteRollo(entero.material, entero.anchoRollo) : undefined;
    if (limite !== undefined && entero.largo > limite + .001) return enRollos(grupo, entero, limite);
    if (!conRestos) return elegido;
    rotularOpciones(completo, elegido);
    return [completo, elegido];
  });
}

export function generarCortePuertas(
  pedido: PedidoPuertas,
  { ofStockSacos, incluirMetrosLona = false }: { ofStockSacos?: string; incluirMetrosLona?: boolean } = {},
): VistaPuertas & { metrosLona?: ReturnType<typeof metrosLonaPuertas>; archivo: { nombre: string; dxf: string; entidades: EntidadesPuertas } | null } {
  // El id de una pieza se repite entre puertas (clase-n-nombre): se le pone delante el de su puerta para que
  // cada paño se rotule con la letra de la suya (con dos puertas salían todos como B).
  const resultados = pedido.elementos.map(e => {
    const r = calcularPuerta(e.input);
    const propia = (x: PiezaPuerta) => ({ ...x, id: `${e.id}:${x.id}`,
      ...(x.clase === 'saco' && e.input.sacoDiagonalesAmarillas && x.sacoDiagonalesAmarillas !== false ? { sacoDiagonalesAmarillas: true } : {}) });
    return { ...r, piezas: r.piezas.map(propia),
      alternativasSaco: r.alternativasSaco && { entero: r.alternativasSaco.entero.map(propia), partido: r.alternativasSaco.partido.map(propia) } };
  });
  const codigosPano = new Map<string, string>();
  resultados.forEach((r, idxPuerta) => {
    let indice=idxPuerta+1,letra='';
    while(indice>0) { indice--;letra=String.fromCharCode(65+indice%26)+letra;indice=Math.floor(indice/26); }
    const panos = r.piezas.filter(p => p.clase === 'pano' || pedido.elementos[idxPuerta].input.araujo && p.clase === 'saco');
    // El cálculo recorre apilables y autorreparables desde abajo; en el plano de taller A1 va arriba.
    if (pedido.elementos[idxPuerta].input.modelo !== 'PUERTAENR' && !pedido.elementos[idxPuerta].input.araujo) panos.reverse();
    // Enrollables: también A1 arriba cuando un paño lleva empates, en el mismo orden que el alzado (Iván, 06/11/2026, AR2605429).
    else if (!pedido.elementos[idxPuerta].input.araujo && panos.every(p => p.origenAlzado)) panos.sort((a, b) => b.origenAlzado![1] - a.origenAlzado![1]);
    panos.forEach((p, i) => codigosPano.set(p.id, p.impresionAraujo
      ? `${letra}${p.impresionAraujo.tramo+1}${p.impresionAraujo.partes>1?'.'+p.impresionAraujo.parte:''}`
      : `${letra}${pedido.elementos[idxPuerta].input.araujo?.corteTrasImprimir&&p.clase==='saco'?Number(/(\d+)$/.exec(p.nombre)?.[1]??i+1):i+1}`));
    for (const pieza of r.piezas) {
      if (!codigosPano.has(pieza.id)) codigosPano.set(pieza.id, letra);
    }
    for (const pieza of [...r.alternativasSaco?.entero ?? [], ...r.alternativasSaco?.partido ?? []]) codigosPano.set(pieza.id, letra);
  });
  const avisos = resultados.flatMap((r, i) => r.avisos.map(a => ({ ...a, texto: `${esCortina(pedido.elementos[i].input) ? 'Lona' : 'Puerta'} ${i + 1}: ${a.texto}` })));
  const sinOf = pedido.elementos
    .filter(e => !e.input.of.trim() || e.input.of.trim().toUpperCase() === 'SIN OF')
    .map(e => e.id);
  const enrollables = pedido.elementos.filter(e => e.input.modelo === 'PUERTAENR' && !e.input.araujo).map(e => `${e.id}:`);
  const esEnrollable = (idPieza: string) => enrollables.some(prefijo => idPieza.startsWith(prefijo));
  const araujos=pedido.elementos.filter(e=>e.input.araujo).map(e=>e.id+':');
  const esAraujo=(id:string)=>araujos.some(prefijo=>id.startsWith(prefijo));
  const autorreparables = pedido.elementos.filter(e => e.input.modelo === 'PUERTAUTO').map(e => `${e.id}:`);
  const esAutorreparable = (idPieza: string) => autorreparables.some(prefijo => idPieza.startsWith(prefijo));
  const cortinas = pedido.elementos.filter(e => esCortina(e.input)).map(e => `${e.id}:`);
  const esPiezaCortina = (id: string) => cortinas.some(prefijo => id.startsWith(prefijo));
  // El saco inclinado se corta con su lado largo recto con el rollo (Iván, 23/10/2026, AR2605035).
  const principal = resultados.flatMap(r => r.piezas).map(enderezarSaco).map(invertirPanoInclinado);
  const entero = resultados.flatMap(r => r.alternativasSaco?.entero ?? []).map(enderezarSaco);
  const partido = resultados.flatMap(r => r.alternativasSaco?.partido ?? []).map(enderezarSaco);
  const presupuesto: PresupuestoCorte = { restantes: PRESUPUESTO_TETRIS };
  // SYSTEM DOCK: lonas rectangulares por tandas, sin las reglas de las puertas (systemDock.ts).
  const systemDock = pedido.elementos.flatMap((e, i) => e.input.modelo === 'SYSTEMDOCK'
    ? resultados[i].piezas.map(pieza => ({ pieza, medida: medidaSystemDock(e.input) })) : []);
  const deSystemDock = new Set(systemDock.map(l => l.pieza.id));
  const sacosArena = pedido.elementos.flatMap((e,i)=>e.input.modelo==='SACOARENA'?resultados[i].piezas.map(pieza=>({puerta:e.input,pieza})):[]);
  const deSacoArena = new Set(sacosArena.map(s=>s.pieza.id));
  const confeccionados = cortarSacosArena(sacosArena);
  const cortes = [
    // Las dos mitades del saco van apiladas y comparten un lado: se corta una sola vez.
    ...confeccionados.map(c => { fusionarCortesPuertas(c.entidades, c.anchoRollo); return c; }),
    ...cortarSystemDock(systemDock).map(c => { fusionarCortesPuertas(c.entidades, c.anchoRollo); return c; }),
    ...colocar(principal.filter(p => !deSystemDock.has(p.id)&&!deSacoArena.has(p.id)), 'principal', codigosPano, esEnrollable, esAutorreparable, presupuesto, ofStockSacos, esAraujo, esPiezaCortina,
      { limiteRollo: (material, ancho) => largoRolloMm(pedido.largosRollo, material, ancho), avisar: a => avisos.push(a) }),
    ...colocar(entero, 'saco-entero', codigosPano, esEnrollable, esAutorreparable, presupuesto),
    ...colocar(partido, 'saco-partido', codigosPano, esEnrollable, esAutorreparable, presupuesto),
  ];
  // A menos de 1 cm del borde del rollo la máquina corta mal: la pieza se estira hasta el borde (Iván, 02/12/2026).
  // La raya del orillo, solo en sacos y cristales y suelta, para poder borrarla en la máquina (Iván, 29/12/2026).
  for (const c of cortes) { estirarAlBorde(c.entidades, c.anchoRollo); rayasSueltasEnOrillo(c, confeccionados.includes(c) || undefined); }
  // El título de Santa Pau queda centrado sobre su rollo, sin tocar cortes ni marcas.
  if(pedido.elementos.every(e=>e.input.santapau))for(const c of cortes)for(const t of c.entidades.textos.filter(t=>!t.centrado && !t.color && (c.largo > 120 || !tieneOpciones(c)))){
    t.x=c.largo/2;t.centrado=true;t.h=Math.min(TITULO_MATERIAL_MM,(c.largo-120)/anchoArial(t.valor,1));
  }
  // Con el saco en dos de alternativa, el saco entero se rotula igual en todas las puertas (Iván, 06/11/2026).
  if (partido.length) for (const c of cortes.filter(c => c.opcion === 'principal' && c.colocadas.length && c.colocadas.every(t => t.pieza.clase === 'saco'))) {
    const t = c.entidades.textos.find(t => t.h === TITULO_MATERIAL_MM && t.valor === c.material);
    if (t) t.valor = `${t.valor} · SACO ENTERO`;
  }
  let archivo = null;
  if (!sinOf.length && !avisos.some(a => a.nivel === 'error') && pedido.orderCode.trim() && cortes.length) {
    archivo = archivoCortePuertas(pedido.orderCode, cortes);
  }
  return { resultados, cortes, avisos, sinOf, archivo,
    ...(incluirMetrosLona ? { metrosLona: metrosLonaPuertas(cortes, pedido.elementos) } : {}) };
}

export function archivoCortePuertas(nombre: string, cortes: CortePuertas[]) {
  const entidades = vacias();
  let dy = 0;
  for (const c of cortes) {
    entidades.lineas.push(...c.entidades.lineas.map(l => ({ ...l, y1: l.y1 + dy, y2: l.y2 + dy })));
    entidades.textos.push(...c.entidades.textos.map(t => ({ ...t, y: t.y + dy })));
    entidades.arcos.push(...c.entidades.arcos.map(a => ({ ...a, y: a.y + dy })));
    entidades.circulos.push(...c.entidades.circulos.map(a => ({ ...a, y: a.y + dy })));
    dy += (tieneOpciones(c) ? Math.max(c.anchoRollo, ...c.entidades.textos.map(t => t.y + t.h)) : c.anchoRollo) + 1500;
  }
  return { nombre, dxf: colorOpcionesDxf(escribirDxf2004(entidades)), entidades };
}
