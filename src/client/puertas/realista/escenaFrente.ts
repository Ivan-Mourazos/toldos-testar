import * as THREE from 'three';
import { crearMateriales, LADO_TRAMA, liberarMateriales } from '../enrolle3d/materiales';
import { relieveEntrada, type CajaFrente, type PiezasFrente } from './piezasFrente';

// La puerta colgada, vista de frente. En cm: x hacia la derecha, y hacia arriba (el borde de arriba está en 0) y z
// hacia quien mira. La lona está en z = 0, que es el plano donde se ponen las cotas.

const PASO = 5;
const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

export interface ColoresFrente { lona: string; saco: string; rejilla: boolean }

/** Ondas de la lona colgada: suaves en el centro, más marcadas en los bordes y casi nada junto a los tubos, que la tensan. */
function ondas({ F, lona, entradas, saco }: PiezasFrente) {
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

export function crearEscenaFrente(p: PiezasFrente, colores: ColoresFrente): EscenaFrente {
  const { F, lona, entradas, saco, cristales } = p;
  const grupo = new THREE.Group(), m = crearMateriales(colores.lona, colores.rejilla, colores.lona), delSaco = crearMateriales(colores.saco, false);
  delSaco.lona.clearcoat = 0.2; delSaco.lona.clearcoatRoughness = 0.5; delSaco.lona.roughness = 0.6;
  if (colores.rejilla) { m.lona.transparent = true; m.lona.opacity = 0.88; }
  const vidrio = new THREE.MeshPhysicalMaterial({ color: '#dfeaf0', roughness: 0.08, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  const soldado = vidrio.clone(); soldado.opacity = 0.34;
  const varilla = new THREE.MeshStandardMaterial({ color: p.varilla?.negra === false ? '#eceeef' : '#2a2d31', roughness: 0.45 });
  const poner = (g: THREE.BufferGeometry, material: THREE.Material, sombra = true) => {
    const o = new THREE.Mesh(g, material);
    o.castShadow = sombra; o.receiveShadow = true;
    grupo.add(o);
    return o;
  };
  const z = ondas(p), xs = cortes(0, F, PASO, cristales.flatMap(c => [c.visto.x, c.visto.x + c.visto.ancho]));
  const vistos = cristales.map(c => dentro(c.visto)), hueco = (x: number, y: number) => vistos.some(v => v(x, y));
  const finLona = saco?.deLona ? saco.y : lona;
  poner(malla(xs, cortes(0, finLona, PASO, [...cristales.flatMap(c => [c.visto.y, c.visto.y + c.visto.alto]), ...entradas.map(e => e.eje)]), z, hueco), m.lona);

  // Cada E.T. por delante, soldada en los dos bordes y con el bulto de su tubo.
  const encima = (y0: number, y1: number, relieve: (y: number) => number, material: THREE.Material, paso: number, tono?: (y: number) => number, x0 = 0, x1 = F) =>
    poner(malla(cortes(x0, x1, PASO), cortes(y0, y1, paso), (x, y) => z(x, y) + relieve(y), undefined, tono), material);
  for (const e of entradas) {
    encima(e.y, e.y + e.alto, y => 0.2 + relieveEntrada(e, y - e.eje), m.et, 0.4, y => {
      const borde = Math.min(y - e.y, e.y + e.alto - y), soldada = Math.min(e.eje - e.y, e.y + e.alto - e.eje) - e.bulto;
      return borde < 0.75 ? 0.68 : borde < soldada ? 0.88 : 1;
    });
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

  if (saco) {
    const ancho = Math.min(saco.alto * 0.3, 3.2), material = saco.deLona ? m.et : delSaco.lona;
    const barriga = (y: number) => {
      const v = (y - saco.y) / saco.alto;
      return saco.plano ? 0.15 + 0.25 * v : 0.12 + ancho * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.pow(Math.min(1, v), 1.5))));
    };
    poner(malla(cortes(saco.x, saco.x + saco.ancho, PASO), cortes(saco.y, saco.y + saco.alto, 0.5), (x, y) => barriga(y) + (saco.plano ? 0.2 : 0.12) * Math.sin(x / 11 + 1) * (y - saco.y) / saco.alto), material);
  }
  if (p.varilla) {
    const g = new THREE.CylinderGeometry(p.varilla.diametro / 2 + 0.08, p.varilla.diametro / 2 + 0.08, F, 16);
    g.rotateZ(Math.PI / 2); g.translate(F / 2, 0, 0.1);
    poner(g, varilla);
  }
  return {
    grupo,
    liberar() {
      grupo.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      liberarMateriales(m); liberarMateriales(delSaco);
      for (const material of [vidrio, soldado, varilla]) material.dispose();
    },
  };
}
