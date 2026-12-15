import * as THREE from 'three';
import { RADIO_LLANTA } from '../../../remolques/escena/constantes.ts';
import type { ChasisEscena, RuedaEscena, TuboEscena, Vec3 } from '../../../remolques/escena/tipos.ts';
import type { ClaveMaterialExtra } from './materiales';
import { v3, type Pieza } from './piezas';

export interface PiezaDetallada {
  geometria: THREE.BufferGeometry;
  material: Pieza['material'] | ClaveMaterialExtra;
}

// Remolque genérico bajo el cajón, para que se vea dónde está delante y detrás: lanza en V con el
// enganche de bola y la rueda jockey, eje con dos ruedas (neumático y llanta galvanizada) y sus
// guardabarros, y dos pilotos rojos con su parte ámbar en la cara de atrás (como en IMG_3930).

const EJE_Z = new THREE.Vector3(0, 0, 1);
const EJE_Y = new THREE.Vector3(0, 1, 0);

/** Tubo cuadrado de `seccion` de `desde` a `hasta`. */
function barra({ desde, hasta }: TuboEscena, seccion: number): THREE.BufferGeometry {
  const a = v3(desde);
  const d = v3(hasta).sub(a);
  const largo = d.length();
  const geo = new THREE.BoxGeometry(seccion, seccion, largo);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(EJE_Z, d.normalize()));
  return geo.translate(...a.add(v3(hasta)).multiplyScalar(0.5).toArray());
}

/** Tubo redondo de `desde` a `hasta`. */
function cilindro({ desde, hasta }: TuboEscena, radio: number): THREE.BufferGeometry {
  const a = v3(desde);
  const d = v3(hasta).sub(a);
  const geo = new THREE.CylinderGeometry(radio, radio, d.length(), 16);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(EJE_Y, d.clone().normalize()));
  return geo.translate(...a.add(v3(hasta)).multiplyScalar(0.5).toArray());
}

/** Disco de `radio` y `ancho` con el eje a lo ancho del remolque (x), centrado en `centro`. */
const disco = (centro: Vec3, radio: number, ancho: number, lados = 32) =>
  new THREE.CylinderGeometry(radio, radio, ancho, lados).rotateZ(Math.PI / 2).translate(...centro);

function rueda(r: RuedaEscena, radioLlanta: number): Pieza[] {
  return [
    { geometria: disco(r.centro, r.radio, r.ancho), material: 'neumatico' },
    // La llanta asoma un poco por las dos caras del neumático, y el buje algo más.
    { geometria: disco(r.centro, radioLlanta, r.ancho + 0.6), material: 'chapa' },
    { geometria: disco(r.centro, radioLlanta * 0.3, r.ancho + 1.6, 16), material: 'chapa' },
  ];
}

/** Chapa curvada por encima de la rueda, de atrás adelante, abierta por abajo. */
function guardabarros(g: RuedaEscena): THREE.BufferGeometry {
  // En el cilindro de three.js el ángulo va de +z hacia +x; al girarlo al eje x, ese +x pasa a ser +y.
  return new THREE.CylinderGeometry(g.radio, g.radio, g.ancho, 32, 1, true, 0.1 * Math.PI, 0.8 * Math.PI)
    .rotateZ(Math.PI / 2).translate(...g.centro);
}

export function piezasChasis(ch: ChasisEscena): Pieza[] {
  const piezas: Pieza[] = [];
  const poner = (geometria: THREE.BufferGeometry, material: Pieza['material']) => piezas.push({ geometria, material });

  ch.lanza.forEach((tubo) => poner(barra(tubo, ch.seccionLanza), 'chapa'));
  poner(barra(ch.eje, ch.seccionLanza * 0.8), 'chapa');

  // Cabeza del enganche: caja con el morro redondo sobre la bola, y la palanca encima.
  const { cabeza, bola, radioBola } = ch.enganche;
  const [cx, cy, cz] = cabeza.centro;
  const morro = cabeza.ancho / 2;
  const largoCaja = cabeza.largo - morro;
  poner(new THREE.BoxGeometry(cabeza.ancho, cabeza.alto, largoCaja).translate(cx, cy, cz - cabeza.largo / 2 + largoCaja / 2), 'chapa');
  poner(new THREE.CylinderGeometry(morro, morro, cabeza.alto, 24).translate(cx, cy, cz + cabeza.largo / 2 - morro), 'chapa');
  poner(new THREE.BoxGeometry(2, 1.5, cabeza.largo * 0.6).translate(cx, cy + cabeza.alto / 2 + 0.75, cz - 2), 'oscuro');
  poner(new THREE.SphereGeometry(radioBola, 16, 12).translate(...bola), 'oscuro');

  // Rueda jockey: tubo vertical con la rueda pequeña en el suelo.
  const { rueda: jockey, tubo } = ch.ruedaJockey;
  poner(cilindro(tubo, 2.4), 'chapa');
  poner(disco(jockey.centro, jockey.radio, jockey.ancho), 'neumatico');
  poner(disco(jockey.centro, jockey.radio * 0.5, jockey.ancho + 0.6), 'chapa');

  ch.ruedas.forEach((r) => rueda(r, RADIO_LLANTA).forEach((p) => piezas.push(p)));
  ch.guardabarros.forEach((g) => poner(guardabarros(g), 'guardabarros'));

  // Pilotos: la parte roja hacia dentro y la ámbar hacia la esquina, como los de las fotos.
  for (const p of ch.pilotos) {
    const [x, y, z] = p.centro;
    const fuera = Math.sign(x) || 1;
    const ambar = p.ancho * 0.3;
    const rojo = p.ancho - ambar;
    poner(new THREE.BoxGeometry(rojo, p.alto, p.fondo).translate(x - fuera * (ambar / 2), y, z), 'piloto');
    poner(new THREE.BoxGeometry(ambar, p.alto, p.fondo).translate(x + fuera * (rojo / 2), y, z), 'ambar');
  }
  return piezas;
}

/**
 * Perfil de revolución con V explícita para que la banda de rodadura y los flancos caigan
 * exactamente en la zona dibujada de `texturasNeumatico()`.
 */
function latheConV(perfil: Array<[number, number, number]>, segmentos: number): THREE.BufferGeometry {
  const puntos = perfil.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(puntos, segmentos);
  const uv = geo.getAttribute('uv');
  const filas = perfil.length;
  for (let s = 0; s <= segmentos; s += 1) {
    for (let j = 0; j < filas; j += 1) {
      uv.setY(s * filas + j, perfil[j][2]);
    }
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rueda detallada para el render de pantalla: neumático con hombros redondeados y UV de banda,
 * llanta metálica cóncava con orificios de ventilación, buje biselado y cuatro tornillos.
 * Conserva exactamente el radio exterior y apoyo en suelo de `r`.
 */
function ruedaDetallada(r: RuedaEscena, radioLlanta: number): PiezaDetallada[] {
  const piezas: PiezaDetallada[] = [];
  const half = r.ancho / 2;
  const rTalon = radioLlanta * 0.94;
  const rFlanco = radioLlanta + (r.radio - radioLlanta) * 0.55;
  const rHombro = r.radio * 0.975;

  // Perfil transversal del neumático: talón -> flanco abombado -> hombro -> banda -> hombro -> flanco -> talón.
  const perfilGoma: Array<[number, number, number]> = [
    [rTalon, -half * 0.8, 0.0],
    [rFlanco, -half * 0.97, 0.12],
    [r.radio * 0.92, -half, 0.2],
    [rHombro, -half * 0.88, 0.26],
    [r.radio, -half * 0.72, 0.3],
    [r.radio, -half * 0.36, 0.4],
    [r.radio, 0, 0.5],
    [r.radio, half * 0.36, 0.6],
    [r.radio, half * 0.72, 0.7],
    [rHombro, half * 0.88, 0.74],
    [r.radio * 0.92, half, 0.8],
    [rFlanco, half * 0.97, 0.88],
    [rTalon, half * 0.8, 1.0],
  ];
  const geoGoma = latheConV(perfilGoma, 44).rotateZ(Math.PI / 2).translate(...r.centro);
  piezas.push({ geometria: geoGoma, material: 'neumatico' });

  // Llanta metálica con labio exterior y plato embutido por ambos lados (da profundidad real al AO).
  const rLabio = radioLlanta * 1.03;
  const rInterior = radioLlanta * 0.86;
  const rPlato = radioLlanta * 0.56;
  const borde = half * 0.86;
  const hundido = half * 0.56;
  const centroPlato = half * 0.72;
  const perfilLlanta: Array<[number, number]> = [
    [0.01, -centroPlato],
    [rPlato, -centroPlato],
    [rInterior, -hundido],
    [rLabio, -borde],
    [rLabio, -borde + 0.6],
    [rInterior * 0.98, -borde + 0.6],
    [rInterior * 0.98, borde - 0.6],
    [rLabio, borde - 0.6],
    [rLabio, borde],
    [rInterior, hundido],
    [rPlato, centroPlato],
    [0.01, centroPlato],
  ];
  const geoLlanta = new THREE.LatheGeometry(perfilLlanta.map(([rad, y]) => new THREE.Vector2(rad, y)), 32)
    .rotateZ(Math.PI / 2)
    .translate(...r.centro);
  piezas.push({ geometria: geoLlanta, material: 'llanta' });

  // Buje central troncocónico (más visible que un cilindro plano, en acero más oscuro).
  const rBuje = radioLlanta * 0.28;
  const largoBuje = r.ancho * 0.86;
  const perfilBuje: Array<[number, number]> = [
    [0.01, -largoBuje / 2 - 1.1],
    [rBuje * 0.82, -largoBuje / 2 - 1.1],
    [rBuje, -largoBuje / 2 - 0.2],
    [rBuje, largoBuje / 2 + 0.2],
    [rBuje * 0.82, largoBuje / 2 + 1.1],
    [0.01, largoBuje / 2 + 1.1],
  ];
  const geoBuje = new THREE.LatheGeometry(perfilBuje.map(([rad, y]) => new THREE.Vector2(rad, y)), 20)
    .rotateZ(Math.PI / 2)
    .translate(...r.centro);
  piezas.push({ geometria: geoBuje, material: 'buje' });

  // Cuatro tuercas hexagonales y cuatro orificios de ventilación en ambas caras de la llanta.
  const [cx, cy, cz] = r.centro;
  const rTornillos = radioLlanta * 0.44;
  const rVent = radioLlanta * 0.72;
  for (let i = 0; i < 4; i += 1) {
    const angT = (i * Math.PI) / 2 + Math.PI / 4;
    const ty = cy + Math.sin(angT) * rTornillos;
    const tz = cz + Math.cos(angT) * rTornillos;
    piezas.push({
      geometria: new THREE.CylinderGeometry(1.15, 1.25, centroPlato * 2 + 1.4, 6)
        .rotateZ(Math.PI / 2)
        .translate(cx, ty, tz),
      material: 'buje',
    });

    const angV = (i * Math.PI) / 2;
    const vy = cy + Math.sin(angV) * rVent;
    const vz = cz + Math.cos(angV) * rVent;
    for (const signo of [-1, 1]) {
      piezas.push({
        geometria: new THREE.CylinderGeometry(1.9, 1.9, 0.4, 12)
          .rotateZ(Math.PI / 2)
          .translate(cx + signo * (hundido + 0.35), vy, vz),
        material: 'oscuro',
      });
    }
  }

  return piezas;
}

/** Rueda jockey más perfilada con llanta y buje metálicos. */
function ruedaJockeyDetallada(r: RuedaEscena): PiezaDetallada[] {
  const half = r.ancho / 2;
  const rLlanta = r.radio * 0.52;
  const perfil: Array<[number, number, number]> = [
    [rLlanta * 0.92, -half * 0.85, 0.05],
    [r.radio * 0.94, -half, 0.25],
    [r.radio, -half * 0.7, 0.35],
    [r.radio, half * 0.7, 0.65],
    [r.radio * 0.94, half, 0.75],
    [rLlanta * 0.92, half * 0.85, 0.95],
  ];
  return [
    { geometria: latheConV(perfil, 28).rotateZ(Math.PI / 2).translate(...r.centro), material: 'neumatico' },
    { geometria: disco(r.centro, rLlanta, r.ancho + 0.5, 24), material: 'llanta' },
    { geometria: disco(r.centro, rLlanta * 0.35, r.ancho + 1.2, 14), material: 'buje' },
  ];
}

/** Guardabarros de acero con labio lateral para que el canto coja reflejo metálico. */
function guardabarrosDetallado(g: RuedaEscena): PiezaDetallada[] {
  const piezas: PiezaDetallada[] = [
    { geometria: guardabarros(g), material: 'guardabarros' },
  ];
  // Pestaña lateral exterior e interior de 2,2 cm hacia dentro del arco.
  const [cx, cy, cz] = g.centro;
  const ladoExterior = Math.sign(cx) || 1;
  const anillo = new THREE.RingGeometry(g.radio - 2.2, g.radio, 32, 1, 0.1 * Math.PI, 0.8 * Math.PI);
  // RingGeometry está en XY con ángulo desde +X hacia +Y; rotamos +π/2 en Y para llevarlo al plano YZ.
  anillo.rotateY(Math.PI / 2);
  // Al rotar +π/2 en Y, +X pasa a −Z y +Y sigue en +Y; simétrico respecto a Z.
  anillo.translate(cx + ladoExterior * (g.ancho / 2), cy, cz);
  piezas.push({ geometria: anillo, material: 'guardabarros' });
  return piezas;
}

/**
 * Chasis detallado para el render de pantalla: acero en lanza/eje/enganche/guardabarros,
 * ruedas con banda y llanta/buje reales, y pilotos con carcasa negra y lentes destacadas.
 */
export function piezasChasisDetallado(ch: ChasisEscena): PiezaDetallada[] {
  const piezas: PiezaDetallada[] = [];
  const poner = (geometria: THREE.BufferGeometry, material: PiezaDetallada['material']) => piezas.push({ geometria, material });

  ch.lanza.forEach((tubo) => poner(barra(tubo, ch.seccionLanza), 'acero'));
  poner(barra(ch.eje, ch.seccionLanza * 0.8), 'acero');

  // Cabeza del enganche en acero con palanca y bola oscuras.
  const { cabeza, bola, radioBola } = ch.enganche;
  const [cx, cy, cz] = cabeza.centro;
  const morro = cabeza.ancho / 2;
  const largoCaja = cabeza.largo - morro;
  poner(new THREE.BoxGeometry(cabeza.ancho, cabeza.alto, largoCaja).translate(cx, cy, cz - cabeza.largo / 2 + largoCaja / 2), 'acero');
  poner(new THREE.CylinderGeometry(morro, morro, cabeza.alto, 24).translate(cx, cy, cz + cabeza.largo / 2 - morro), 'acero');
  poner(new THREE.BoxGeometry(2, 1.5, cabeza.largo * 0.6).translate(cx, cy + cabeza.alto / 2 + 0.75, cz - 2), 'oscuro');
  poner(new THREE.SphereGeometry(radioBola, 16, 12).translate(...bola), 'buje');

  // Rueda jockey.
  const { rueda: jockey, tubo } = ch.ruedaJockey;
  poner(cilindro(tubo, 2.4), 'acero');
  ruedaJockeyDetallada(jockey).forEach((p) => piezas.push(p));

  ch.ruedas.forEach((r) => ruedaDetallada(r, RADIO_LLANTA).forEach((p) => piezas.push(p)));
  ch.guardabarros.forEach((g) => guardabarrosDetallado(g).forEach((p) => piezas.push(p)));

  // Pilotos traseros con carcasa negra pegada al cajón y lentes rojo y ámbar con marco.
  for (const p of ch.pilotos) {
    const [x, y, z] = p.centro;
    const fuera = Math.sign(x) || 1;
    const margen = 0.6;
    const fondoBase = p.fondo * 0.55;
    const fondoLente = p.fondo * 0.55;
    const zBase = z + (p.fondo - fondoBase) / 2;
    const zLente = z - (p.fondo - fondoLente) / 2;
    poner(new THREE.BoxGeometry(p.ancho, p.alto, fondoBase).translate(x, y, zBase), 'oscuro');

    const anchoUtil = Math.max(2, p.ancho - margen * 2);
    const altoUtil = Math.max(2, p.alto - margen * 2);
    const sep = 0.35;
    const ambar = anchoUtil * 0.3;
    const rojo = anchoUtil - ambar - sep;
    poner(new THREE.BoxGeometry(rojo, altoUtil, fondoLente).translate(x - fuera * ((ambar + sep) / 2), y, zLente), 'piloto');
    poner(new THREE.BoxGeometry(ambar, altoUtil, fondoLente).translate(x + fuera * ((rojo + sep) / 2), y, zLente), 'ambar');
  }

  return piezas;
}
