import * as THREE from 'three';
import { DIAMETRO_GOMA } from '../../../remolques/escena/constantes.ts';
import type { EscenaRemolque, Vec3 } from '../../../remolques/escena/tipos.ts';
import { piezasCajon } from './cajon';
import { piezasChasis, piezasChasisDetallado, type PiezaDetallada } from './chasis';
import { piezasCierres } from './cierres';
import { DESFASE_BASTILLA, piezasCuerpo, soldaduraBastilla } from './cuerpo';
import { geometriaGancho, geometriaGoma, geometriaHueco, geometriaOllao, tuboPoligonal } from './herrajes';
import type { ClaveMaterial, Materiales, MaterialesExtra } from './materiales';
import { sobreCara } from './piezas';
import { piezasVentana } from './ventana';

/** Separación del aro de latón y del hueco de un ollao respecto de la lona, en cm. */
const SEPARACION_ARO = 0.25;
const SEPARACION_HUECO = 0.2;

/** Aristas de la hoja impresa: el contorno de la lona, las costuras, la bastilla y las piezas de los
 *  cierres en línea oscura; el cajón y el chasis, en gris, que no compitan con la lona (Iván, 15/12/2026).
 *  Se dibuja el borde de cada pieza y los pliegues de más de `ANGULO_ARISTA` grados. */
export const COLOR_ARISTA = '#111111';
export const COLOR_ARISTA_CHASIS = '#9a9a9a';
const ANGULO_ARISTA = 30;
const CON_ARISTAS = new Set<ClaveMaterial>(['lona', 'lonaOscura', 'chapa', 'guardabarros']);
const DE_LONA = new Set<ClaveMaterial>(['lona', 'lonaOscura']);

function instancias(geometria: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) {
  const malla = new THREE.InstancedMesh(geometria, material, matrices.length);
  matrices.forEach((m, i) => malla.setMatrixAt(i, m));
  malla.castShadow = true;
  return malla;
}

export function construirMallas(
  escena: EscenaRemolque,
  materiales: Materiales,
  { aristas = false, extra }: { aristas?: boolean; extra?: MaterialesExtra } = {},
): THREE.Group {
  const grupo = new THREE.Group();
  const lineaArista = aristas ? new THREE.LineBasicMaterial({ color: COLOR_ARISTA }) : null;
  const lineaChasis = aristas ? new THREE.LineBasicMaterial({ color: COLOR_ARISTA_CHASIS }) : null;
  const resolverMaterial = (clave: PiezaDetallada['material']): THREE.Material => {
    if (extra && clave in extra) return extra[clave as keyof MaterialesExtra];
    return materiales[clave as ClaveMaterial];
  };
  /** `cierre`: pieza de la recogida, con su arista oscura sea del material que sea (cincha, herraje…). */
  const anadir = ({ geometria, material }: PiezaDetallada, cierre = false) => {
    const malla = new THREE.Mesh(geometria, resolverMaterial(material));
    malla.castShadow = true;
    malla.receiveShadow = true;
    const linea = cierre || DE_LONA.has(material as ClaveMaterial) ? lineaArista : lineaChasis;
    if (linea && (cierre || CON_ARISTAS.has(material as ClaveMaterial))) {
      malla.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometria, ANGULO_ARISTA), linea));
    }
    grupo.add(malla);
  };
  const detallado = Boolean(extra && !aristas);
  // En la hoja impresa, sin arrugas: sus sombras solo ensucian el gris.
  piezasCuerpo(escena.cuerpo, { arrugas: !aristas }).forEach((p) => anadir(p));
  if (detallado && escena.cuerpo.tipo === 'lona') soldaduraBastilla(escena.cuerpo).forEach((p) => anadir(p));
  piezasCajon(escena.cajon, escena.cuerpo.tipo === 'lona', { uvEnCm: detallado }).forEach((p) => anadir(p));
  (detallado ? piezasChasisDetallado(escena.chasis) : piezasChasis(escena.chasis)).forEach((p) => anadir(p));
  const cierres = piezasCierres(escena.cierres);
  cierres.piezas.forEach((p) => anadir(p, true));
  if (escena.ventana) piezasVentana(escena.ventana).forEach((p) => anadir(p));
  if (escena.puertaLateral) {
    const { lado, puntos } = escena.puertaLateral;
    const fuera = lado === 'derecho' ? 0.4 : -0.4;
    const jambasYDintel = puntos.map(([x, y, z]) => new THREE.Vector3(x + fuera, y, z));
    anadir({ geometria: tuboPoligonal(jambasYDintel, 0.45), material: 'oscuro' });
  }

  // Con bastilla, el dobladillo cubre los ollaos del borde de abajo: el aro va encima y el hueco delante.
  const bastilla = escena.cuerpo.tipo === 'lona' ? escena.cuerpo.bastilla : 0;
  const diametro = escena.cuerpo.tipo === 'lona' ? escena.cuerpo.diametroOllao : undefined;
  const ollaos: Array<{ punto: Vec3; normal: Vec3; extra: number }> = [
    ...escena.ollaos.map(({ punto, normal }) => ({ punto, normal, extra: bastilla > 0 && punto[1] <= bastilla ? DESFASE_BASTILLA : 0 })),
    ...cierres.ollaos.map(({ punto, normal }) => ({ punto, normal, extra: 0 })),
  ];
  // Las orejas mantienen sus aros normales.
  const grupos = diametro ? [ollaos.slice(0, escena.ollaos.length), ollaos.slice(escena.ollaos.length)] : [ollaos];
  grupos.forEach((grupoOllaos, k) => {
    if (!grupoOllaos.length) return;
    const medida = k === 0 ? diametro : undefined;
    grupo.add(instancias(geometriaOllao(medida), materiales.laton, grupoOllaos.map((o) => sobreCara(o.punto, o.normal, SEPARACION_ARO + o.extra))));
    grupo.add(instancias(geometriaHueco(medida), materiales.hueco, grupoOllaos.map((o) => sobreCara(o.punto, o.normal, SEPARACION_HUECO + o.extra))));
  });
  const ganchos = [...escena.ganchos, ...cierres.ganchos];
  if (ganchos.length > 0) {
    grupo.add(instancias(geometriaGancho(), materiales.herraje, ganchos.map((g) => sobreCara(g.punto, g.normal, 0.15))));
  }
  escena.gomas.forEach((goma) => anadir({ geometria: geometriaGoma(goma), material: 'goma' }));
  // En la hoja, la goma de la recogida el doble de gruesa que la de abajo: se distingue de ella y sigue
  // pasando por fuera de la lona y del gancho (va 0,8 cm por fuera).
  cierres.gomas.forEach((puntos) => anadir({ geometria: tuboPoligonal(puntos, (aristas ? 2 : 1) * DIAMETRO_GOMA / 2), material: 'goma' }));
  return grupo;
}

export function liberarGrupo(grupo: THREE.Group) {
  grupo.traverse((objeto) => {
    if (objeto instanceof THREE.Mesh) objeto.geometry.dispose();
    // El InstancedMesh guarda además su búfer de matrices en la GPU, que solo suelta él mismo.
    if (objeto instanceof THREE.InstancedMesh) objeto.dispose();
    // Las aristas de la hoja: su geometría y su material son solo suyos.
    if (objeto instanceof THREE.LineSegments) {
      objeto.geometry.dispose();
      (objeto.material as THREE.Material).dispose();
    }
  });
}
