import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ANCHO_CREMALLERA, ANCHO_VELCRO, CORAZON_LAZO, CORAZON_PLACA } from '../../../remolques/escena/constantes.ts';
import type { CierreEsquina, Vec3 } from '../../../remolques/escena/tipos.ts';
import { plano, sobreCara, v3, type Pieza } from './piezas';

// Cierres de las esquinas como los hace el taller (docs/remolques/cierres-y-acabados.md):
// la oreja o solapa del paño dobla sobre el lateral y encima va el velcro o los puentes con su
// cincha (en los puentes Esva es la solapa del lateral la que dobla sobre el paño, y los puentes
// van en el paño); la cremallera va en el paño de delante o de atrás, cerca de la esquina; con goma, de los ollaos de la oreja bajan gomas en diagonal, cruzando
// la esquina, a ganchos del cajón en la cara del paño; con ganchos corazón, dos filas de ganchos a
// un lado y otro del borde de la oreja y un cordón blanco en zigzag entre ellos, anudado abajo.

export interface CierresEnMallas {
  piezas: Pieza[];
  ollaos: Array<{ punto: Vec3; normal: Vec3 }>;
  ganchos: Array<{ punto: Vec3; normal: Vec3 }>;
  gomas: THREE.Vector3[][];
}

/** La goma pasa algo por fuera del ollao y de la punta del gancho. */
const FUERA_GOMA = 0.8;
/* Cremallera: la banda oscura (ANCHO_CREMALLERA, más ancha que la de verdad para que se vea en la
   hoja), con los dientes claros encima y un tirador claro arriba. */
/** Dientes: a un lado y otro del centro de la banda, alternos, como engranan. */
const DIENTE = { ancho: 0.7, alto: 0.6, paso: 1.5, grueso: 0.25 };
/** El cursor, un poco más ancho que la banda, y la lengüeta que cuelga de él. */
const CURSOR = { ancho: 4.2, alto: 3.6, grueso: 0.8 };
const LENGUETA_CREMALLERA = { ancho: 2.4, alto: 6.5, grueso: 0.4 };
/** Esva: cm de la arista al centro del puente. Referencia de dibujo pendiente de confirmar con Iván. */
const PUENTE_ESVA_A_ESQUINA = 4;
const RADIO_HUECO_PUENTE = 3.8;
/** Laterales e Hijos de Pedro López: distancia al borde libre de la solapa. */
const PUENTE_EN_SOLAPA = 4;
const ANCHO_CINCHA = 2.5;
/** Hebilla de la correa, en el lateral (cm), y lo que sobra de cinta pasada la hebilla. */
const HEBILLA = { ancho: 3, alto: 3.6 };
const CORREA_SOBRANTE = 4;
/** La lengüeta del gancho corazón sale esto de la placa: por ahí pasa el cordón. */
const LENGUETA = 1;

const unir = (partes: THREE.BufferGeometry[]) => mergeGeometries(partes.map((p) => p.toNonIndexed()))!;

/** Placa del gancho corazón en el plano XY (mirando a +Z): de mariposa, con los costados hacia
 *  dentro, y la lengüeta curvada en el centro por la que pasa el cordón a lo alto. */
function geometriaCorazon(): THREE.BufferGeometry {
  const m = CORAZON_PLACA / 2;
  const forma = new THREE.Shape();
  forma.moveTo(-m, -m);
  forma.lineTo(m, -m);
  forma.quadraticCurveTo(m * 0.35, 0, m, m);
  forma.lineTo(-m, m);
  forma.quadraticCurveTo(-m * 0.35, 0, -m, -m);
  const placa = new THREE.ShapeGeometry(forma, 6).translate(0, 0, 0.05);
  // Media vuelta en el plano XZ, abombada hacia fuera: el cordón la cruza de abajo arriba.
  const lengueta = new THREE.TorusGeometry(LENGUETA, 0.3, 6, 12, Math.PI).rotateX(Math.PI / 2);
  return unir([placa, lengueta]);
}

/** Los cuatro remaches de la placa, en sus puntas. */
function geometriaRemaches(): THREE.BufferGeometry {
  const d = CORAZON_PLACA / 2 - 0.7;
  return unir([[-d, -d], [d, -d], [-d, d], [d, d]].map(([x, y]) =>
    new THREE.CylinderGeometry(0.35, 0.35, 0.3, 10).rotateX(Math.PI / 2).translate(x, y, 0.2)));
}

/** Solo se dibujan los ganchos que pone la goma de la esquina (`ganchoNuevo`): si acaba en uno de la
 *  goma perimetral o en el del centro que ya puso otra goma, la escena ya lo ha decidido. */
export function piezasCierres(cierres: CierreEsquina[]): CierresEnMallas {
  const r: CierresEnMallas = { piezas: [], ollaos: [], ganchos: [], gomas: [] };
  for (const c of cierres) {
    if (c.tipo === 'NO') continue;
    const base = v3(c.base);
    // La solapa va sobre el lateral, alejándose del paño; o, con la solapa en el paño (puentes
    // Esva), sobre el paño de la esquina hacia el centro, y su cara mira hacia delante o atrás.
    const enPano = c.solapaEn === 'pano';
    const hacia = enPano ? v3(c.normal).negate() : v3(c.haciaLateral);
    const normal = enPano ? v3(c.haciaLateral).negate() : v3(c.normal);
    /** Punto sobre la cara de la solapa: `a` cm desde la esquina, a `y` de alto y `fuera` cm hacia fuera. */
    const punto = (a: number, y: number, fuera: number) =>
      base.clone().addScaledVector(hacia, a).add(new THREE.Vector3(0, y, 0)).addScaledVector(normal, fuera);
    const colocar = (geometria: THREE.BufferGeometry, centro: THREE.Vector3, material: Pieza['material']) => {
      geometria.applyMatrix4(sobreCara(centro, normal));
      r.piezas.push({ geometria, material });
    };

    // Goma, velcro y puentes van sobre la oreja: sin oreja no hay dónde ponerlos.
    const sobreOreja = c.tipo === 'GOMA' || c.tipo === 'CORAZON' || c.tipo === 'PUENTES' || c.tipo === 'CORREAS' || c.velcro !== null;
    if (c.oreja <= 0 && sobreOreja) continue;
    /** Posición, a lo largo del lateral, de algo que va a `d` cm del borde libre de la oreja: nunca pasa de media oreja. */
    const desdeBorde = (d: number) => c.oreja - Math.min(d, c.oreja / 2);

    if (c.oreja > 0) colocar(plano(c.oreja, c.alto), punto(c.oreja / 2, c.alto / 2, 0.35), 'lona');

    if (c.tipo === 'GOMA') {
      // El gancho mira hacia fuera de la cara del paño: delante +z, detrás −z.
      const cara: Vec3 = [0, 0, -c.haciaLateral[2]];
      for (const { ollao, esquina, gancho, ganchoNuevo } of c.gomaDiagonal) {
        // El ollao va sobre la oreja, que está 0,35 cm por fuera del lateral.
        const o = v3(ollao).addScaledVector(normal, 0.4);
        r.ollaos.push({ punto: [o.x, o.y, o.z], normal: c.normal });
        if (ganchoNuevo) r.ganchos.push({ punto: gancho, normal: cara });
        // Del ollao a la arista, que dobla por fuera de las dos caras, y de ahí al gancho.
        r.gomas.push([
          o.clone().addScaledVector(normal, FUERA_GOMA),
          v3(esquina).addScaledVector(normal, FUERA_GOMA).addScaledVector(v3(cara), FUERA_GOMA),
          v3(gancho).addScaledVector(v3(cara), FUERA_GOMA),
        ]);
      }
    }

    if (c.corazon) {
      const { ganchos, nudo } = c.corazon;
      // La fila de la oreja va sobre ella (0,35 cm por fuera del lateral); la otra, sobre el lateral.
      const cordon: THREE.Vector3[] = [v3(nudo).addScaledVector(normal, 0.8)];
      for (const g of ganchos) {
        const centro = v3(g.punto).addScaledVector(normal, g.enOreja ? 0.45 : 0.1);
        // Galvanizado mate, como en la foto: con el herraje pulido salían casi negros.
        colocar(geometriaCorazon(), centro, 'chapa');
        colocar(geometriaRemaches(), centro, 'oscuro');
        cordon.push(centro.clone().addScaledVector(normal, LENGUETA));
      }
      r.gomas.push(cordon);
      // Del nudo cuelga un lazo, como en la foto.
      const lazo = (a: number, y: number) => v3(nudo).addScaledVector(hacia, a).add(new THREE.Vector3(0, y, 0)).addScaledVector(normal, 0.8);
      r.gomas.push([lazo(0, 0), lazo(-1.5, -CORAZON_LAZO), lazo(1.5, -CORAZON_LAZO), lazo(0, 0)]);
    }

    if (c.velcro) {
      const ancho = Math.min(ANCHO_VELCRO, c.oreja);
      colocar(plano(ancho, c.alto), punto(c.oreja - ancho / 2, c.alto / 2, 0.45), 'oscuro');
    }

    if (c.cremallera) {
      // Va en el paño de delante o de atrás, no en el lateral (Iván, 30/09/2026): una tira oscura
      // fina de abajo hasta 4 cm por debajo de la cima, pegada al paño, con un tirador pequeño arriba.
      const { hasta, pie, normal: normalPano } = c.cremallera;
      const enPano = (y: number, fuera: number) => v3(pie).add(new THREE.Vector3(0, y, 0)).addScaledVector(v3(normalPano), fuera);
      const tira = new THREE.BoxGeometry(ANCHO_CREMALLERA, hasta, 0.3);
      tira.applyMatrix4(sobreCara(enPano(hasta / 2, 0.2), normalPano));
      r.piezas.push({ geometria: tira, material: 'oscuro' });
      // Dientes (todos en una sola malla): de abajo hasta el cursor, alternando a un lado y otro.
      const dientes: THREE.BufferGeometry[] = [];
      const cimaDientes = hasta - CURSOR.alto;
      for (let y = DIENTE.alto, i = 0; y < cimaDientes; y += DIENTE.paso / 2, i += 1) {
        const lado = i % 2 === 0 ? -1 : 1;
        dientes.push(new THREE.BoxGeometry(DIENTE.ancho, DIENTE.alto, DIENTE.grueso)
          .translate(lado * (DIENTE.ancho / 2 - 0.05), 0, 0)
          .applyMatrix4(sobreCara(enPano(y, 0.45), normalPano)));
      }
      r.piezas.push({ geometria: unir(dientes), material: 'tirador' });
      // El cursor, arriba del todo, y la lengüeta colgando por delante de los dientes.
      const cursor = new THREE.BoxGeometry(CURSOR.ancho, CURSOR.alto, CURSOR.grueso)
        .applyMatrix4(sobreCara(enPano(hasta - CURSOR.alto / 2, 0.6), normalPano));
      const lengueta = new THREE.BoxGeometry(LENGUETA_CREMALLERA.ancho, LENGUETA_CREMALLERA.alto, LENGUETA_CREMALLERA.grueso)
        .applyMatrix4(sobreCara(enPano(hasta - CURSOR.alto - LENGUETA_CREMALLERA.alto / 2 + 0.8, 1.2), normalPano));
      r.piezas.push({ geometria: unir([cursor, lengueta]), material: 'tirador' });
    }

    if (c.tipo === 'CORREAS') {
      // Lámina RECOLLER_CON_CORREAS: la cinta sale del paño por la esquina, pasa por encima de la oreja y
      // abrocha en la hebilla del lateral, justo pasada la oreja; la punta sobra un poco.
      const hebilla = c.oreja + HEBILLA.ancho / 2 + 1;
      const largo = hebilla + HEBILLA.ancho / 2 + CORREA_SOBRANTE;
      for (const y of c.correas) {
        const centro = y + ANCHO_CINCHA / 2;
        colocar(plano(largo, ANCHO_CINCHA), punto(largo / 2, centro, 0.6), 'cincha');
        colocar(new THREE.BoxGeometry(HEBILLA.ancho, HEBILLA.alto, 0.4), punto(hebilla, centro, 0.8), 'herraje');
      }
    }

    if (c.tipo === 'PUENTES' && c.puentesConOllao) {
      // Esva se mide desde la esquina y los laterales desde el borde libre.
      const a = enPano ? Math.min(PUENTE_ESVA_A_ESQUINA, c.oreja / 2) : desdeBorde(PUENTE_EN_SOLAPA);
      // Agrandamos el hueco y el arco para que se lean en la hoja, sin salir de la solapa.
      const escala = Math.min(1, Math.min(a, c.oreja - a) / RADIO_HUECO_PUENTE);
      for (const y of c.alturas) {
        const hueco = new THREE.CircleGeometry(RADIO_HUECO_PUENTE, 24).scale(escala, 1.15, 1);
        colocar(hueco, punto(a, y, 0.45), 'oscuro');
        // Las patas salen del ollao a ambos lados de la cinta y el travesaño pasa por encima.
        const arco = unir([
          new THREE.BoxGeometry(6, 1.8, 0.6).translate(0, 0, 1.2),
          ...[-2.6, 2.6].map((x) => new THREE.BoxGeometry(0.8, 1.8, 1).translate(x, 0, 0.5)),
        ]).scale(escala, 1, 1);
        colocar(arco, punto(a, y, 0.45), 'chapa');
      }
      // El borde oscuro separa la cinta clara de la lona gris al imprimir.
      // De abajo a arriba de la pared: la cinta no baja más que la lona (Iván, 14/12/2026).
      const largo = c.alto;
      const centro = c.alto / 2;
      colocar(plano((ANCHO_CINCHA + 1.4) * escala, largo), punto(a, centro, 0.6), 'oscuro');
      colocar(plano(ANCHO_CINCHA * escala, largo), punto(a, centro, 0.7), 'cincha');
      continue;
    }

    if (c.tipo === 'PUENTES') {
      const a = desdeBorde(PUENTE_EN_SOLAPA);
      for (const y of c.alturas) {
        const placa = new THREE.CylinderGeometry(1.6, 1.6, 0.25, 20).rotateX(Math.PI / 2).scale(1, 1.5, 1);
        colocar(placa, punto(a, y, 0.5), 'herraje');
        colocar(new THREE.BoxGeometry(3.2, 1.2, 0.5), punto(a, y, 0.9), 'herraje');
      }
      // La cincha sube por los puentes, de abajo a arriba de la pared: no baja más que la lona
      // (Iván, 14/12/2026).
      colocar(plano(ANCHO_CINCHA, c.alto), punto(a, c.alto / 2, 1.3), 'cincha');
    }
  }
  return r;
}
