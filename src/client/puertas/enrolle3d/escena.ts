import * as THREE from 'three';
import type { Punto } from '../../../puertas/enrolle/geometria.ts';
import type { PerfilEnrolle } from '../perfilEnrolle';
import { crearMateriales, LADO_TRAMA, liberarMateriales, type MaterialesEnrolle } from './materiales';

// El rollo en 3D: el perfil calculado en 2D, extruido a lo ancho de la puerta. En centímetros; el eje del tubo de
// enrolle es Z, el canto que se mira está en z = 0 y la lona cuelga hacia -Y por el lado de -X.

export interface DatosEnrolle3D {
  frente: number; diametroEnrolle: number; diametroTubo: number; altoPerfil: number; anchoPerfil: number;
  /** Alto del saco que cuelga por debajo de la lona, en mm; 0 si no lleva. */
  saco: number;
  grosor: number; nTubos: number; color: string; rejilla: boolean;
  /** Tubos que quedan más cerca del mínimo. */
  riesgo: number[];
  /** De donde se despega la lona al suelo, en mm. */
  alto: number;
}

const CM = 0.1;
// La plancha deja la soldadura algo más oscura, con una raya marcada en cada borde.
const SOLDADURA = { tono: 0.86, raya: 0.5, media: 0.3 };
const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** Una lona con grosor cuyo perfil cambia en cada fotograma: dos caras y los dos cantos. */
class Lona {
  readonly grupo = new THREE.Group();
  private readonly caras = new THREE.BufferGeometry();
  private readonly cantos = new THREE.BufferGeometry();
  private capacidad = 0;
  private readonly frente: number;
  private readonly medio: number;
  private readonly saliente: number;

  constructor(frente: number, grosor: number, saliente: number, cara: THREE.Material, canto: THREE.Material) {
    this.frente = frente; this.medio = grosor / 2; this.saliente = saliente;
    const malla = new THREE.Mesh(this.caras, cara), borde = new THREE.Mesh(this.cantos, canto);
    malla.castShadow = malla.receiveShadow = borde.receiveShadow = true;
    malla.frustumCulled = borde.frustumCulled = false;
    this.grupo.add(malla, borde);
  }

  private reservar(n: number) {
    if (n <= this.capacidad) return;
    this.capacidad = Math.ceil(n * 1.3);
    for (const g of [this.caras, this.cantos]) {
      g.dispose();
      const vertices = this.capacidad * 4;
      for (const [nombre, medida] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) {
        g.setAttribute(nombre, new THREE.BufferAttribute(new Float32Array(vertices * medida), medida).setUsage(THREE.DynamicDrawUsage));
      }
      const indice = new Uint32Array((this.capacidad - 1) * 12);
      for (let i = 0; i < this.capacidad - 1; i++) {
        const v = i * 4, w = v + 4;
        indice.set([v, v + 1, w, w, v + 1, w + 1, v + 2, w + 2, v + 3, v + 3, w + 2, w + 3], i * 12);
      }
      g.setIndex(new THREE.BufferAttribute(indice, 1));
    }
  }

  /** `soldadura`: lo que va pegado en cada borde, para marcarlo; 0 si no lleva. */
  actualizar(puntos: Punto[], soldadura = 0) {
    const n = puntos.length;
    this.reservar(n);
    const { frente, medio, saliente } = this;
    const [pc, nc, uc] = ['position', 'normal', 'uv'].map(k => this.caras.getAttribute(k) as THREE.BufferAttribute);
    const [pb, nb, ub] = ['position', 'normal', 'uv'].map(k => this.cantos.getAttribute(k) as THREE.BufferAttribute);
    const tono = this.caras.getAttribute('color') as THREE.BufferAttribute;
    const total = soldadura ? puntos.reduce((t, p, i) => i ? t + Math.hypot(p.x - puntos[i - 1].x, p.y - puntos[i - 1].y) : 0, 0) : 0;
    let s = 0;
    for (let i = 0; i < n; i++) {
      const p = puntos[i], a = puntos[Math.max(0, i - 1)], b = puntos[Math.min(n - 1, i + 1)];
      if (i) s += Math.hypot(p.x - a.x, p.y - a.y);
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / l, ny = (a.x - b.x) / l, v = i * 4, u = s / LADO_TRAMA;
      const ex = p.x + nx * medio, ey = p.y + ny * medio, ix = p.x - nx * medio, iy = p.y - ny * medio;
      const borde = Math.min(s, total - s), raya = Math.min(Math.abs(borde - 0.15), Math.abs(borde - soldadura));
      const k = !soldadura ? 1 : raya < SOLDADURA.media ? SOLDADURA.raya : borde < soldadura ? SOLDADURA.tono : 1;
      for (let j = 0; j < 4; j++) tono.setXYZ(v + j, k, k, k);
      pc.setXYZ(v, ex, ey, saliente); pc.setXYZ(v + 1, ex, ey, -frente);
      pc.setXYZ(v + 2, ix, iy, saliente); pc.setXYZ(v + 3, ix, iy, -frente);
      nc.setXYZ(v, nx, ny, 0); nc.setXYZ(v + 1, nx, ny, 0); nc.setXYZ(v + 2, -nx, -ny, 0); nc.setXYZ(v + 3, -nx, -ny, 0);
      uc.setXY(v, u, 0); uc.setXY(v + 1, u, frente / LADO_TRAMA); uc.setXY(v + 2, u, 0); uc.setXY(v + 3, u, frente / LADO_TRAMA);
      pb.setXYZ(v, ex, ey, saliente); pb.setXYZ(v + 1, ix, iy, saliente);
      pb.setXYZ(v + 2, ex, ey, -frente); pb.setXYZ(v + 3, ix, iy, -frente);
      nb.setXYZ(v, 0, 0, 1); nb.setXYZ(v + 1, 0, 0, 1); nb.setXYZ(v + 2, 0, 0, -1); nb.setXYZ(v + 3, 0, 0, -1);
      ub.setXY(v, s * 4, 0); ub.setXY(v + 1, s * 4, 1); ub.setXY(v + 2, s * 4, 0); ub.setXY(v + 3, s * 4, 1);
    }
    for (const g of [this.caras, this.cantos]) {
      g.setDrawRange(0, Math.max(0, n - 1) * 12);
      for (const k of ['position', 'normal', 'uv', 'color']) g.getAttribute(k).needsUpdate = true;
    }
  }

  liberar() { this.caras.dispose(); this.cantos.dispose(); }
}

/** Tubo hueco a lo largo de Z, con la pared a la vista en el corte. */
function tubo(radio: number, pared: number, desde: number, hasta: number, m: MaterialesEnrolle) {
  const g = new THREE.Group(), largo = desde - hasta, medio = (desde + hasta) / 2, dentro = radio - pared;
  const poner = (geo: THREE.BufferGeometry, material: THREE.Material, z: number, acostado = true) => {
    if (acostado) geo.rotateX(Math.PI / 2);
    const malla = new THREE.Mesh(geo, material);
    malla.position.z = z;
    malla.castShadow = acostado; malla.receiveShadow = true;
    g.add(malla);
    return malla;
  };
  const chaflan = Math.min(0.06, pared / 3);
  poner(new THREE.CylinderGeometry(radio, radio, largo - 2 * chaflan, 72, 1, true), m.acero, medio);
  poner(new THREE.CylinderGeometry(dentro, dentro, largo, 72, 1, true), m.interior, medio);
  poner(new THREE.RingGeometry(dentro, radio - chaflan, 72), m.aceroCorte, desde, false);
  poner(new THREE.CylinderGeometry(radio, radio - chaflan, chaflan, 72, 1, true), m.aceroCorte, desde - chaflan / 2);
  return g;
}

function ejeDeEnrolle(d: DatosEnrolle3D, frente: number, m: MaterialesEnrolle) {
  const g = new THREE.Group(), r = d.diametroEnrolle * CM / 2, sale = 1.6;
  g.add(tubo(r, 0.3, sale, -frente - 6, m));
  const acostar = (geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    geo.rotateX(Math.PI / 2);
    const malla = new THREE.Mesh(geo, material);
    malla.position.set(x, y, z);
    malla.castShadow = malla.receiveShadow = true;
    g.add(malla);
  };
  // Tapa metida dentro del tubo con su eje macizo: los tornillos dejan ver que el rollo gira.
  acostar(new THREE.CylinderGeometry(r - 0.3, r - 0.3, 0.8, 64), m.fondo, 0, 0, sale - 1.6);
  acostar(new THREE.CylinderGeometry(1.25, 1.25, 1.6, 48), m.aceroCorte, 0, 0, sale - 0.7);
  for (let k = 0; k < 3; k++) {
    const a = k * 2 * Math.PI / 3 + 0.5;
    acostar(new THREE.CylinderGeometry(0.42, 0.42, 0.45, 6), m.aceroCorte, 2.65 * r / 4.5 * Math.cos(a), 2.65 * r / 4.5 * Math.sin(a), sale - 1.05);
  }
  if (d.altoPerfil > 0 && d.anchoPerfil > 0) {
    // Perfil fleco: atornillado al tubo, con la varilla de la lona dentro de su ranura.
    const alto = d.altoPerfil * CM, ancho = d.anchoPerfil * CM, forma = new THREE.Shape(), rc = Math.min(ancho, alto) * 0.42;
    forma.moveTo(-0.08, -ancho * 0.75); forma.lineTo(alto - rc, -ancho / 2);
    forma.absarc(alto - rc, 0, ancho / 2, -Math.PI / 2, Math.PI / 2, false);
    forma.lineTo(-0.08, ancho * 0.75); forma.closePath();
    const hueco = new THREE.Path(); hueco.absarc(alto * 0.52, 0, Math.min(ancho, alto) * 0.3, 0, 2 * Math.PI, true); forma.holes.push(hueco);
    const geo = new THREE.ExtrudeGeometry(forma, { depth: frente + 0.4, bevelEnabled: false, curveSegments: 24 });
    const perfil = new THREE.Mesh(geo, m.aluminio);
    perfil.position.set(r, 0, -frente - 0.1);
    perfil.castShadow = perfil.receiveShadow = true;
    g.add(perfil);
    acostar(new THREE.CylinderGeometry(Math.min(ancho, alto) * 0.24, Math.min(ancho, alto) * 0.24, frente, 20), m.varilla, r + alto * 0.52, 0, 0.2 - frente / 2);
  }
  return g;
}

/** Saco cerrado que cuelga del final de la lona. El origen es la soldadura. */
function sacoColgado(alto: number, frente: number, m: MaterialesEnrolle) {
  const h = alto * CM, w = Math.min(h * 0.3, 3.2), forma = new THREE.Shape();
  forma.moveTo(0.05, 0); forma.bezierCurveTo(0.2, -h * 0.3, w, -h * 0.35, w, -h * 0.68);
  forma.bezierCurveTo(w, -h * 1.1, -w, -h * 1.1, -w, -h * 0.68); forma.bezierCurveTo(-w, -h * 0.35, -0.2, -h * 0.3, -0.05, 0); forma.closePath();
  const malla = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: frente - 0.2, bevelEnabled: false, curveSegments: 24 }), [m.tapaSaco, m.saco]);
  // Un pelo por dentro del canto de la lona, para que no se peleen donde se tocan.
  malla.position.z = -frente + 0.1;
  malla.castShadow = malla.receiveShadow = true;
  const g = new THREE.Group(); g.add(malla);
  return { g, h, w };
}

/** Lo que hay que ladear el saco para que no se meta en el rollo cuando llega arriba. */
function ladeoSaco(fin: Punto, h: number, w: number, lona: Punto[]): number {
  let i = lona.length - 1;
  for (let s = 0; i > 0 && s < h; i--) s += Math.hypot(lona[i].x - lona[i - 1].x, lona[i].y - lona[i - 1].y);
  const cerca = lona.slice(0, i).filter(p => Math.hypot(p.x - fin.x, p.y - fin.y) < h * 1.1 + w);
  for (let a = 0; a < 1.2; a += 0.04) {
    const libre = [[0.35, 0.55], [0.68, 1]].every(([baja, ancho]) => {
      const x = fin.x - h * baja * Math.sin(a), y = fin.y - h * baja * Math.cos(a), r = w * ancho;
      return cerca.every(p => Math.hypot(p.x - x, p.y - y) >= r);
    });
    if (libre) return a;
  }
  return 1.2;
}

/** Guías en U a los lados y los soportes donde se apoya el tubo de enrolle. */
function guiasLaterales(d: DatosEnrolle3D, frente: number, m: MaterialesEnrolle) {
  const g = new THREE.Group(), x = -d.diametroEnrolle * CM / 2, suelo = -d.alto * CM - 1, techo = -16;
  const caja = (ancho: number, alto: number, fondo: number, cx: number, cy: number, cz: number) => {
    const malla = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, fondo), m.guia);
    malla.position.set(cx, cy, cz);
    malla.castShadow = malla.receiveShadow = true;
    g.add(malla);
  };
  for (const lado of [1, -1]) {
    const borde = lado > 0 ? 0 : -frente, alto = techo - suelo, cy = (techo + suelo) / 2;
    for (const cara of [-1, 1]) caja(0.4, alto, 5, x + cara * 3.6, cy, borde + lado * 0.5);
    caja(7.6, alto, 0.4, x, cy, borde + lado * 3.2);
    caja(16, 20, 0.8, 2, 0, borde + lado * 7);
  }
  g.visible = false;
  return g;
}

export interface EscenaEnrolle {
  grupo: THREE.Group;
  /** Guías y soportes, para la vista de la puerta entera: de cerca taparían el canto. */
  guias: THREE.Group;
  /** Centro de la punta de cada tubo, para poner su nombre encima. */
  puntas: THREE.Vector3[];
  actualizar(perfil: PerfilEnrolle): void;
  liberar(): void;
}

export function crearEscenaEnrolle(d: DatosEnrolle3D): EscenaEnrolle {
  const m = crearMateriales(d.color, d.rejilla), grupo = new THREE.Group(), frente = d.frente * CM, grosor = d.grosor * CM;
  const lona = new Lona(frente, grosor, 0, m.lona, m.cantoLona);
  const tiras = Array.from({ length: d.nTubos }, () => new Lona(frente, grosor, 0.03, m.et, m.cantoEt));
  const r = d.diametroTubo * CM / 2, eje = ejeDeEnrolle(d, frente, m);
  const tubos = tiras.map((_, i) => {
    const g = tubo(r, 0.2, 0.7, -frente - 0.7, m);
    if (d.riesgo.includes(i)) {
      const aro = new THREE.Mesh(new THREE.RingGeometry(r - 0.22, r + 0.02, 72), m.aviso);
      aro.position.z = 0.72; aro.userData.sinAO = true;
      g.add(aro);
    }
    return g;
  });
  const saco = d.saco > 0 ? sacoColgado(d.saco, frente, m) : null;
  const guias = guiasLaterales(d, frente, m);
  grupo.add(guias, lona.grupo, ...tiras.map(t => t.grupo), ...tubos, eje, ...(saco ? [saco.g] : []));
  const puntas = tubos.map(() => new THREE.Vector3());

  return {
    grupo, puntas, guias,
    actualizar({ lona: puntos, tiras: ets, soldaduras, tubos: centros, giro, salida }) {
      const c = Math.cos(giro) * CM, s = Math.sin(giro) * CM;
      const x0 = salida.x * c - salida.y * s, y0 = salida.x * s + salida.y * c, guia = -d.diametroEnrolle * CM / 2;
      const colocar = (p: Punto): Punto => {
        const x = p.x * c - p.y * s, y = p.x * s + p.y * c;
        // El rollo engorda y la lona se despega más afuera, pero abajo las guías la mantienen en su sitio.
        return { x: x + (guia - x0) * suave((y0 - y - 20) / 80), y };
      };
      const colgada = puntos.map(colocar);
      lona.actualizar(colgada);
      tiras.forEach((t, i) => { t.grupo.visible = Boolean(ets[i]); if (ets[i]) t.actualizar(ets[i].map(colocar), soldaduras[i] * CM); });
      tubos.forEach((t, i) => {
        // Al añadir un tubo, la escena nueva se pinta una vez con el perfil anterior.
        t.visible = Boolean(centros[i]);
        if (!t.visible) return;
        const p = colocar(centros[i]);
        t.position.set(p.x, p.y, 0);
        t.rotation.z = giro;
        puntas[i].set(p.x, p.y, 0.7);
      });
      eje.rotation.z = giro;
      const fin = colgada.at(-1)!;
      if (saco) {
        saco.g.position.set(fin.x, fin.y + 0.4, 0);
        saco.g.rotation.z = -ladeoSaco(fin, saco.h, saco.w, colgada);
      }
    },
    liberar() {
      lona.liberar(); tiras.forEach(t => t.liberar());
      grupo.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      liberarMateriales(m);
    },
  };
}
