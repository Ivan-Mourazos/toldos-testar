import * as THREE from 'three';
import { crearMateriales, LADO_TRAMA, liberarMateriales } from '../enrolle3d/materiales';
import { FRANJAS_SANTA_PAU } from '../../../puertas/franjasSantaPau';
import { relieveEntrada, type CajaFrente, type PanelFrente } from './piezasFrente';

// La puerta colgada, vista de frente. En cm: x hacia la derecha, y hacia arriba (el borde de arriba está en 0) y z
// hacia quien mira. La lona está en z = 0, que es el plano donde se ponen las cotas.

const PASO = 5;
const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

export interface ColoresFrente { lona: string; saco: string; rejilla: boolean; /** Saco negro con las diagonales amarillas impresas. */ diagonales: boolean }

/** Diagonales del saco amarillo y negro, con el paso y la inclinación que ya usa el alzado. */
function diagonales(): THREE.CanvasTexture {
  const { ancho, avancePorAlto } = FRANJAS_SANTA_PAU, canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1d1e20'; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#f0bd12';
  for (const x of [-256, 0, 256]) { ctx.beginPath(); ctx.moveTo(x, 256); ctx.lineTo(x + 128, 256); ctx.lineTo(x + 384, 0); ctx.lineTo(x + 256, 0); ctx.fill(); }
  const t = new THREE.CanvasTexture(canvas), paso = 2 * ancho;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(LADO_TRAMA / paso, LADO_TRAMA * avancePorAlto / paso);
  return t;
}

/** Ondas de la lona colgada: suaves en el centro, más marcadas en los bordes y casi nada junto a los tubos, que la tensan. */
function ondas({ F, lona, entradas, saco }: PanelFrente) {
  // El saco también tira de la lona, y por detrás de él queda plana.
  const colgado = saco && !saco.plano ? saco.y : Infinity, tensa = [0, colgado, ...entradas.map(e => e.eje)];
  return (x: number, y: number) => {
    if (y >= colgado) return -0.4 * suave((y - colgado) / 3);
    const libre = suave(Math.min(...tensa.map(t => Math.abs(y - t))) / 34), borde = 1 - suave(Math.min(x, F - x) / 38);
    const fondo = Math.sin(x / 31 + 0.7) * 0.5 + Math.sin(x / 17 + y / 90 + 2.1) * 0.28 + Math.sin(y / 23 + x / 120) * 0.3;
    const arruga = Math.sin(y / 7.5 + x / 26) * 0.32 + Math.sin(y / 12.5 - x / 19 + 1) * 0.3;
    return libre * (1.3 * fondo + 0.9 * borde * arruga) * Math.min(1, lona / 200);
  };
}

const cortes = (desde: number, hasta: number, paso: number, fijos: number[] = []) => {
  const n = Math.max(1, Math.ceil((hasta - desde) / paso)), todos = Array.from({ length: n + 1 }, (_, i) => desde + (hasta - desde) * i / n);
  return [...new Set([...todos, ...fijos.filter(v => v > desde && v < hasta)])].sort((a, b) => a - b);
};

/** Malla sobre la cara de la puerta. `z` da el relieve; `tono`, lo que se oscurece la lona en ese punto. */
function malla(xs: number[], ys: number[], z: (x: number, y: number) => number, hueco: (x: number, y: number) => boolean = () => false, tono: (y: number) => number = () => 1) {
  const n = xs.length, pos: number[] = [], uv: number[] = [], color: number[] = [], indice: number[] = [];
  for (const y of ys) for (const x of xs) {
    pos.push(x, -y, z(x, y)); uv.push(x / LADO_TRAMA, -y / LADO_TRAMA);
    const k = tono(y); color.push(k, k, k);
  }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    if (hueco((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)) continue;
    const a = j * n + i, b = a + n;
    indice.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
}

const dentro = ({ x, y, ancho, alto }: CajaFrente) => (u: number, v: number) => u > x && u < x + ancho && v > y && v < y + alto;

export interface EscenaFrente { grupo: THREE.Group; liberar(): void }

/** Un panel de la puerta, con su borde de arriba en `y0`. */
export function crearEscenaFrente(p: PanelFrente, colores: ColoresFrente): EscenaFrente {
  const { F, H, lona, entradas, saco, cristales, huecos, desnivel } = p;
  const grupo = new THREE.Group(), m = crearMateriales(colores.lona, colores.rejilla, colores.lona), delSaco = crearMateriales(colores.saco, false);
  delSaco.lona.clearcoat = 0.2; delSaco.lona.clearcoatRoughness = 0.5; delSaco.lona.roughness = 0.6;
  if (colores.rejilla) { m.lona.transparent = true; m.lona.opacity = 0.88; }
  const vidrio = new THREE.MeshPhysicalMaterial({ color: '#dfeaf0', roughness: 0.08, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  const soldado = vidrio.clone(); soldado.opacity = 0.34;
  if (colores.diagonales) { delSaco.lona.map = diagonales(); delSaco.lona.color.set('#ffffff'); }
  const varilla = new THREE.MeshStandardMaterial({ color: '#2a2d31', roughness: 0.45 }), varillaBlanca = new THREE.MeshStandardMaterial({ color: '#eceeef', roughness: 0.45 });
  // Con el suelo inclinado, la lona se va recortando por debajo del último tubo y el saco sigue el suelo.
  const recto = Math.max(0, ...entradas.map(e => e.y + e.alto));
  const inclinar = (g: THREE.BufferGeometry, seguido: boolean) => {
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const y = -pos.getY(i), sube = desnivel * pos.getX(i) / F;
      if (seguido) pos.setY(i, sube - y); else if (y > recto) pos.setY(i, sube * (y - recto) / (H - recto) - y);
    }
    g.computeVertexNormals();
  };
  const poner = (g: THREE.BufferGeometry, material: THREE.Material, sombra = true, delSuelo = false) => {
    if (desnivel) inclinar(g, delSuelo);
    const o = new THREE.Mesh(g, material);
    o.castShadow = sombra; o.receiveShadow = true;
    grupo.add(o);
    return o;
  };
  const z = ondas(p), xs = cortes(0, F, PASO, cristales.flatMap(c => [c.visto.x, c.visto.x + c.visto.ancho]));
  const vistos = cristales.map(c => dentro(c.visto)), hueco = (x: number, y: number) => vistos.some(v => v(x, y));
  const finLona = saco?.deLona ? saco.y : saco && !saco.plano ? Math.min(lona, saco.y + saco.alto - 0.6) : lona;
  poner(malla(xs, cortes(0, finLona, PASO, [...cristales.flatMap(c => [c.visto.y, c.visto.y + c.visto.alto]), ...entradas.map(e => e.eje)]), z, hueco), m.lona);

  // Cada E.T. por delante, soldada en los dos bordes y con el bulto de su tubo.
  const encima = (y0: number, y1: number, relieve: (y: number) => number, material: THREE.Material, paso: number, tono?: (y: number) => number, x0 = 0, x1 = F, calados: CajaFrente[] = []) => {
    const abiertos = calados.map(dentro);
    return poner(malla(cortes(x0, x1, PASO, calados.flatMap(h => [h.x, h.x + h.ancho])), cortes(y0, y1, paso, calados.flatMap(h => [h.y, h.y + h.alto])),
      (x, y) => z(Math.max(0, Math.min(F, x)), y) + relieve(y), (x, y) => abiertos.some(a => a(x, y)), tono), material);
  };
  for (const e of entradas) {
    const x0 = e.x ?? 0, x1 = x0 + (e.ancho ?? F), suyos = huecos.filter(h => h.y < e.y + e.alto && h.y + h.alto > e.y);
    encima(e.y, e.y + e.alto, y => 0.2 + relieveEntrada(e, y - e.eje), m.et, 0.4, y => {
      const borde = Math.min(y - e.y, e.y + e.alto - y), soldada = Math.min(e.eje - e.y, e.y + e.alto - e.eje) - e.bulto;
      return borde < 0.75 ? 0.68 : borde < soldada ? 0.88 : 1;
    }, x0, x1, suyos);
    // Refuerzo en cada punta: otra capa pisando la E.T.
    if (p.refuerzo) for (const x of [x0, x1 - p.refuerzo])
      encima(e.y, e.y + e.alto, y => 0.3 + relieveEntrada(e, y - e.eje), m.et, 0.4, () => 0.86, x, x + p.refuerzo);
    if (suyos.length) {
      const tubo = e.grueso ? new THREE.BoxGeometry(x1 - x0 - 1, e.diametro / 10, e.grueso / 10) : new THREE.CylinderGeometry(e.diametro / 20, e.diametro / 20, x1 - x0 - 1, 24).rotateZ(Math.PI / 2);
      tubo.translate((x0 + x1) / 2, -e.eje, 0.15);
      poner(tubo, m.acero);
    }
  }
  // Tira de PVC o dobladillo a cada lado: una capa más y su soldadura.
  const lateral = p.tira || p.dobladillo;
  if (lateral) {
    const y1 = saco && !saco.plano && !saco.deLona ? Math.min(finLona, saco.y) : finLona, tapado = (y: number) => entradas.some(e => y > e.y && y < e.y + e.alto);
    for (const x0 of [0, F - lateral]) {
      const g = malla(cortes(x0, x0 + lateral, 2.5), cortes(0, y1, PASO, entradas.flatMap(e => [e.y, e.y + e.alto])), (x, y) => z(x, y) + 0.08, (x, y) => tapado(y) || hueco(x, y));
      poner(g, p.tira ? m.et : m.lona);
      const raya = x0 === 0 ? lateral : F - lateral;
      poner(malla([raya - 0.4, raya + 0.4], cortes(0, y1, PASO), (x, y) => z(x, y) + 0.16, (_, y) => tapado(y) || hueco(raya, y), () => 0.68), m.et, false);
    }
  }
  // La unión de dos paños: 2 cm pisados, con el borde marcado.
  for (const y of p.empates) if (!entradas.some(e => y > e.y && y < e.y + e.alto))
    encima(y - 1, y + 1, () => 0.07, m.et, 0.25, v => Math.abs(v - y) > 0.75 ? 0.5 : 0.8);

  for (const { corte, visto } of cristales) {
    const onda = (x: number, y: number) => z(x, y) * 0.6 + 0.1 + 0.12 * Math.sin(x / 9 + y / 14) + 0.08 * Math.sin(y / 5 - x / 21);
    const g = malla(cortes(corte.x, corte.x + corte.ancho, 3, [visto.x, visto.x + visto.ancho]), cortes(corte.y, corte.y + corte.alto, 3, [visto.y, visto.y + visto.alto]), onda, (x, y) => !dentro(visto)(x, y));
    poner(g, vidrio, false);
    if (corte.ancho > visto.ancho || corte.alto > visto.alto)
      poner(malla(cortes(corte.x, corte.x + corte.ancho, 3, [visto.x, visto.x + visto.ancho]), cortes(corte.y, corte.y + corte.alto, 3, [visto.y, visto.y + visto.alto]), (x, y) => z(x, y) + 0.14, dentro(visto)), soldado, false);
  }

  // Esquinas redondeadas de las ventanas: la lona que queda entre el hueco recto y la curva.
  for (const { visto: v, radio } of cristales) if (radio > 0) for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x = v.x + sx * v.ancho, y = v.y + sy * v.alto, dx = sx ? -1 : 1, dy = sy ? 1 : -1, arco: number[] = [x, -y, z(x, y)], indice: number[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = i / 8 * Math.PI / 2;
      arco.push(x + dx * radio * (1 - Math.sin(a)), -y + dy * radio * (1 - Math.cos(a)), z(x, y));
      if (i) indice.push(0, i, i + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arco, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(arco.map((_, i) => i % 3 === 2 ? 1 : 0), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: arco.length / 3 }, (_, i) => [arco[3 * i] / LADO_TRAMA, arco[3 * i + 1] / LADO_TRAMA]).flat(), 2));
    g.setIndex(dx * dy > 0 ? indice : indice.reverse());
    poner(g, m.lona, false);
  }
  // Autorreparable: la cremallera de los lados y las soldaduras de los espaciadores.
  const recta = (x: number, medio: number, y0: number, y1: number, alto: number, material: THREE.Material, oscuro: number) =>
    poner(malla([x - medio, x + medio], cortes(y0, y1, PASO), (u, y) => z(Math.max(0, Math.min(F, u)), y) + alto, (_, y) => hueco(x, y), () => oscuro), material, false);
  if (p.cremallera) for (const x of [-0.4, F + 0.4]) recta(x, 0.8, 0, finLona, 0.3, varilla, 1);
  for (const x of p.espaciadores) recta(x, 0.4, recto, saco ? saco.y : lona, 0.12, m.et, 0.68);

  if (saco) {
    const ancho = Math.min(saco.alto * 0.3, 3.2), material = saco.deLona ? m.et : delSaco.lona;
    const barriga = (y: number) => {
      const v = (y - saco.y) / saco.alto;
      return saco.plano ? 0.15 + 0.25 * v : 0.12 + ancho * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.pow(Math.min(1, v), 1.5))));
    };
    poner(malla(cortes(saco.x, saco.x + saco.ancho, PASO), cortes(saco.y, saco.y + saco.alto, 0.5), (x, y) => barriga(y) + (saco.plano ? 0.2 : 0.12) * Math.sin(x / 11 + 1) * (y - saco.y) / saco.alto), material, true, true);
  }
  for (const { y, diametro, negra } of p.varillas) {
    const g = new THREE.CylinderGeometry(diametro / 2 + 0.08, diametro / 2 + 0.08, F, 16);
    g.rotateZ(Math.PI / 2); g.translate(F / 2, -y, 0.1);
    poner(g, negra ? varilla : varillaBlanca);
  }
  grupo.position.y = -p.y0;
  return {
    grupo,
    liberar() {
      grupo.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      liberarMateriales(m); liberarMateriales(delSaco);
      for (const material of [vidrio, soldado, varilla, varillaBlanca]) material.dispose();
    },
  };
}
