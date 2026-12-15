import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { escenaDePrueba } from './casos-prueba';
import { piezasCierres } from './cierres';
import { piezasCuerpo } from './cuerpo';
import { construirMallas } from './mallas';
import { crearMateriales } from './materiales';
import { piezasVentana } from './ventana';
import { ganchosDeCara, gomaDiagonal } from '../../../remolques/escena/cierres.ts';
import { CORAZON_A_BORDE } from '../../../remolques/escena/constantes.ts';
import type { CierreEsquina, EscenaRemolque } from '../../../remolques/escena/tipos.ts';

const cierre = (recogida: string) =>
  escenaDePrueba({ recogeDelante: recogida }).cierres.filter((c) => c.esquina === 'delante-derecha');
const maxY = (geo: THREE.BufferGeometry) => { geo.computeBoundingBox(); return geo.boundingBox!.max.y; };

describe('cierres en 3D', () => {
  /** Las gomas de las esquinas de una cara como si el cajón no tuviera ganchos perimetrales: cada esquina pone los suyos. */
  const sinPerimetrales = (escena: EscenaRemolque, cara: 'delante' | 'atras') => {
    const elegir = ganchosDeCara([]);
    const z = cara === 'delante' ? escena.cajon.zHasta : escena.cajon.zDesde;
    return escena.cierres.filter((c) => c.esquina.startsWith(cara)).map((c) => ({
      ...c,
      gomaDiagonal: gomaDiagonal(c.base, c.alto, c.haciaLateral, c.base[0] > 0 ? 1 : -1, c.oreja, escena.cajon, z, elegir),
    }));
  };

  it('goma en pared baja: la oreja, un ollao en su borde por par y una goma que dobla la esquina hasta un gancho de abajo', () => {
    const c = escenaDePrueba({ recogeDelante: 'GOMA', altoDelante: 90 }).cierres.find((x) => x.esquina === 'delante-derecha')!;
    const r = piezasCierres([c]);
    expect(r.piezas).toHaveLength(1);
    expect(r.ollaos).toHaveLength(3);
    // Las tres acaban en el gancho de la goma perimetral de su mitad (x = 49): no se pone otro.
    expect(c.gomaDiagonal.map((g) => g.ganchoNuevo)).toEqual([false, false, false]);
    expect(r.ganchos).toEqual([]);
    expect(r.gomas).toHaveLength(3);
    r.ollaos.forEach((o) => expect(o.normal).toEqual(c.normal));
    r.gomas.forEach((tramo, i) => {
      expect(tramo).toHaveLength(3);
      // Del ollao a la arista de la esquina y de ahí al gancho, algo por fuera de las caras:
      // nunca atraviesa la lona.
      const { ollao, esquina, gancho } = c.gomaDiagonal[i];
      expect(tramo[0].x).toBeGreaterThan(ollao[0]);
      expect(tramo[0].y).toBeCloseTo(ollao[1], 5);
      expect(tramo[1].x).toBeGreaterThan(esquina[0]);
      expect(tramo[1].z).toBeGreaterThan(esquina[2]);
      expect(tramo[1].y).toBeCloseTo(esquina[1], 5);
      expect(tramo[2].z).toBeGreaterThan(gancho[2]);
      expect(tramo[2].y).toBeCloseTo(gancho[1], 5);
    });
  });

  it('sin ganchos perimetrales y pared alta: las dos esquinas de la cara comparten el gancho del centro, dibujado una vez', () => {
    const escena = escenaDePrueba({ recogeDelante: 'GOMA', recogeAtras: 'GOMA', altoDelante: 120 });
    const r = piezasCierres([...sinPerimetrales(escena, 'delante'), ...sinPerimetrales(escena, 'atras')]);
    expect(r.ollaos).toHaveLength(12);
    expect(r.gomas).toHaveLength(12);
    expect(r.ganchos.map((g) => g.punto)).toEqual([[0, -8, escena.cajon.zHasta], [0, -8, escena.cajon.zDesde]]);
    r.gomas.forEach((tramo) => expect(tramo[2].x).toBeCloseTo(0, 5));
  });

  it('un gancho que ya está (ganchoNuevo false) no se dibuja, pero la goma sigue acabando en él', () => {
    const base = escenaDePrueba({ recogeDelante: 'GOMA', altoDelante: 90 }).cierres.find((x) => x.esquina === 'delante-derecha')!;
    const c: CierreEsquina = { ...base, gomaDiagonal: base.gomaDiagonal.map((g, i) => ({ ...g, ganchoNuevo: i === 0 })) };
    const r = piezasCierres([c]);
    expect(r.ganchos).toEqual([{ punto: c.gomaDiagonal[0].gancho, normal: [0, 0, 1] }]);
    expect(r.gomas).toHaveLength(3);
    r.gomas.forEach((tramo, i) => {
      expect(tramo[2].x).toBeCloseTo(c.gomaDiagonal[i].gancho[0], 5);
      expect(tramo[2].y).toBeCloseTo(c.gomaDiagonal[i].gancho[1], 5);
    });
  });

  it('goma en una esquina de atrás: el gancho mira hacia atrás', () => {
    const c = sinPerimetrales(escenaDePrueba({ recogeAtras: 'GOMA', altoDelante: 90 }), 'atras').find((x) => x.esquina === 'atras-derecha')!;
    const r = piezasCierres([c]);
    expect(r.ganchos).toHaveLength(c.gomaDiagonal.filter((g) => g.ganchoNuevo).length);
    expect(r.ganchos.length).toBeGreaterThan(0);
    r.ganchos.forEach((g) => expect(g.normal).toEqual([0, 0, -1]));
    r.gomas.forEach((tramo, i) => {
      expect(tramo[1].z).toBeLessThan(c.gomaDiagonal[i].esquina[2]);
      expect(tramo[2].z).toBeLessThan(c.gomaDiagonal[i].gancho[2]);
    });
  });

  // Iván, 01/10/2026: la tira de 1 cm casi no se veía en la hoja. Ahora es una banda oscura más ancha
  // con los dientes claros encima (se lee como cremallera también en gris) y un tirador claro arriba.
  it('cremallera en el paño, a 5 cm de la esquina, de abajo hasta 4 cm por debajo de la cima: banda, dientes y tirador', () => {
    const r = piezasCierres(cierre('CREMALLERA'));
    expect(r.piezas.map((p) => p.material)).toEqual(['oscuro', 'tirador', 'tirador']);
    const caja = (i: number) => { const g = r.piezas[i].geometria; g.computeBoundingBox(); return g.boundingBox!; };
    const tira = caja(0);
    expect(tira.min.y).toBeCloseTo(0, 1);
    expect(tira.max.y).toBeCloseTo(96, 1);
    // Sobre el paño de delante (z = 301, algo por fuera), no sobre el lateral (x = 100,5).
    expect((tira.min.x + tira.max.x) / 2).toBeCloseTo(95.5, 1);
    expect(tira.max.x - tira.min.x).toBeCloseTo(3, 1);
    expect(tira.min.z).toBeGreaterThan(301);
    expect(tira.max.z).toBeLessThan(302);
    // Los dientes: dentro de la banda, a todo lo alto, por fuera de ella.
    const dientes = caja(1);
    expect(dientes.min.x).toBeGreaterThanOrEqual(tira.min.x);
    expect(dientes.max.x).toBeLessThanOrEqual(tira.max.x);
    expect(dientes.min.y).toBeLessThan(3);
    expect(dientes.max.y).toBeGreaterThan(88);
    expect(dientes.max.z).toBeGreaterThan(tira.max.z);
    expect(r.piezas[1].geometria.getAttribute('position').count).toBeGreaterThan(24 * 20);
    // El tirador: el cursor arriba, sin pasar de la cremallera, con la lengüeta colgando, en el mismo paño.
    const tirador = caja(2);
    expect(tirador.max.y).toBeLessThanOrEqual(96.5);
    expect(tirador.max.y - tirador.min.y).toBeGreaterThan(6);
    expect(tirador.max.x - tirador.min.x).toBeGreaterThan(3);
    expect(tirador.max.z).toBeGreaterThan(dientes.max.z);
    expect(tirador.min.z).toBeGreaterThan(301);
    expect(Math.abs((tirador.min.x + tirador.max.x) / 2 - 95.5)).toBeLessThan(0.1);
  });

  it('velcro: la oreja y la tira de 3 cm en su borde', () => {
    expect(piezasCierres(cierre('VELCRO')).piezas.map((p) => p.material)).toEqual(['lona', 'oscuro']);
  });

  it('puentes: solapa, una placa y una anilla por altura y la cincha blanca', () => {
    const r = piezasCierres(cierre('PUENTES HIJOS DE PEDRO LOPEZ'));
    // Pared de 100 con el paso de los ollaos (35): puentes a 10, 50 y 90.
    expect(r.piezas).toHaveLength(1 + 3 * 2 + 1);
    expect(r.piezas.at(-1)!.material).toBe('cincha');
  });

  // Iván, 14/12/2026: «los puentes Esva son atrás, y los laterales sí van de lado».
  const caja = (geo: THREE.BufferGeometry) => { geo.computeBoundingBox(); return geo.boundingBox!; };
  it('puentes Esva: la solapa del lateral dobla sobre el paño y los puentes y la cincha van en esa cara', () => {
    const [c] = cierre('PUENTES ESVA');
    const [semi, , z] = c.base;
    const r = piezasCierres([c]);
    for (const p of r.piezas) {
      const b = caja(p.geometria);
      // Por fuera del paño de delante, de la esquina hacia el centro: nada en el lateral.
      expect(b.min.z).toBeGreaterThan(z);
      expect(b.max.x).toBeLessThanOrEqual(semi + 1e-6);
    }
    const solapa = caja(r.piezas[0].geometria);
    expect(solapa.min.x).toBeCloseTo(semi - c.oreja, 5);
  });

  it('Esva: en las cuatro esquinas el centro del cierre queda a 4 cm de la arista', () => {
    const { cierres } = escenaDePrueba({ recogeDelante: 'PUENTES ESVA', recogeAtras: 'PUENTES ESVA' });
    expect(cierres).toHaveLength(4);
    for (const c of cierres) {
      for (const p of piezasCierres([c]).piezas.filter((p) => p.material !== 'lona')) {
        const centro = caja(p.geometria).getCenter(new THREE.Vector3());
        expect((c.base[0] - centro.x) * c.normal[0]).toBeCloseTo(4);
      }
    }
  });

  it('Esva: en cada altura se ve el hueco a los lados de la cinta y la hebilla la cruza por fuera', () => {
    const [c] = cierre('PUENTES ESVA');
    const { piezas } = piezasCierres([c]);
    const cajas = (material: string) => piezas.filter((p) => p.material === material).map((p) => caja(p.geometria));
    const [cinta] = cajas('cincha');
    const huecos = piezas
      .filter((p) => p.material === 'oscuro' && p.geometria instanceof THREE.CircleGeometry)
      .map((p) => caja(p.geometria));
    const hebillas = cajas('chapa');
    expect(huecos).toHaveLength(c.alturas.length);
    expect(hebillas).toHaveLength(c.alturas.length);
    c.alturas.forEach((y, i) => {
      const hueco = huecos[i];
      const hebilla = hebillas[i];
      for (const b of [hueco, hebilla]) {
        expect((b.min.y + b.max.y) / 2).toBeCloseTo(y);
        expect(b.min.x).toBeLessThan(cinta.min.x);
        expect(b.max.x).toBeGreaterThan(cinta.max.x);
      }
      expect(hueco.max.z).toBeLessThan(cinta.min.z);
      expect(hebilla.max.z).toBeGreaterThan(cinta.max.z);
      expect(cinta.min.y).toBeLessThan(y);
      expect(cinta.max.y).toBeGreaterThan(y);
      expect(hebilla.max.y).toBeLessThan(hueco.max.y);
    });
  });

  it('Esva: en una solapa estrecha caben también los bordes del cierre', () => {
    const [c] = cierre('PUENTES ESVA');
    const { piezas } = piezasCierres([{ ...c, oreja: 3 }]);
    expect(piezas.some((p) => p.material === 'cincha')).toBe(true);
    for (const p of piezas) {
      const b = caja(p.geometria);
      expect(b.min.x).toBeGreaterThanOrEqual(c.base[0] - 3);
      expect(b.max.x).toBeLessThanOrEqual(c.base[0]);
    }
  });

  // Iván, 14/12/2026: la cinta no baja más que la lona (antes colgaba 12 cm sobre el cajón).
  for (const recogida of ['PUENTES ESVA', 'PUENTES LATERALES', 'PUENTES HIJOS DE PEDRO LOPEZ']) {
    it(`${recogida}: la cinta va de abajo a arriba de la pared, sin pasar del borde de la lona`, () => {
      const [c] = cierre(recogida);
      const cintas = piezasCierres([c]).piezas.filter((p) => p.material === 'cincha');
      expect(cintas.length).toBeGreaterThan(0);
      for (const p of cintas) {
        const b = caja(p.geometria);
        expect(b.min.y).toBeCloseTo(c.base[1], 5);
        expect(b.max.y).toBeCloseTo(c.base[1] + c.alto, 5);
      }
    });
  }

  it('puentes laterales: la oreja del paño dobla sobre el lateral y los puentes van de lado', () => {
    const [c] = cierre('PUENTES LATERALES');
    const [semi, , z] = c.base;
    const { piezas } = piezasCierres([c]);
    const huecos = piezas.filter((p) => p.material === 'oscuro' && p.geometria instanceof THREE.CircleGeometry);
    const hebillas = piezas.filter((p) => p.material === 'chapa');
    const cinta = caja(piezas.find((p) => p.material === 'cincha')!.geometria);
    expect(huecos).toHaveLength(c.alturas.length);
    expect(hebillas).toHaveLength(c.alturas.length);
    for (const p of huecos) expect(caja(p.geometria).max.x).toBeLessThan(cinta.min.x);
    for (const p of hebillas) expect(caja(p.geometria).max.x).toBeGreaterThan(cinta.max.x);
    for (const p of piezas) {
      if (p.material !== 'lona') expect(caja(p.geometria).getCenter(new THREE.Vector3()).z).toBeCloseTo(z - c.oreja + 4);
      const b = caja(p.geometria);
      expect(b.min.x).toBeGreaterThan(semi);
      expect(b.max.z).toBeLessThanOrEqual(z + 1e-6);
    }
  });

  it('ganchos corazón: la oreja, una placa con sus remaches por gancho y un cordón en zigzag anudado abajo', () => {
    const [c] = cierre('GANCHOS CORAZON');
    const { ganchos, nudo } = c.corazon!;
    const r = piezasCierres([c]);
    expect(r.piezas[0].material).toBe('lona');
    expect(r.piezas.filter((p) => p.material === 'chapa')).toHaveLength(ganchos.length);
    expect(r.piezas.filter((p) => p.material === 'oscuro')).toHaveLength(ganchos.length);
    expect(r.ollaos).toEqual([]);
    expect(r.ganchos).toEqual([]);
    // El cordón y el lazo que cuelga del nudo.
    expect(r.gomas).toHaveLength(2);
    const [cordon, lazo] = r.gomas;
    expect(cordon).toHaveLength(ganchos.length + 1);
    expect(cordon[0].y).toBeCloseTo(nudo[1], 5);
    cordon.slice(1).forEach((p, i) => {
      // Por fuera de la lona, en la lengüeta de cada gancho, subiendo en zigzag.
      expect(p.x).toBeGreaterThan(ganchos[i].punto[0]);
      expect(p.y).toBeCloseTo(ganchos[i].punto[1], 5);
      expect(p.z).toBeCloseTo(ganchos[i].punto[2], 5);
    });
    expect(Math.min(...lazo.map((p) => p.y))).toBeLessThan(nudo[1]);
  });

  it('sin recogida no se dibuja nada', () => {
    expect(piezasCierres(cierre('NO'))).toEqual({ piezas: [], ollaos: [], ganchos: [], gomas: [] });
  });
});

describe('ventana y acabados', () => {
  it('ventana: marco, malla, persiana enrollada y dos cintas', () => {
    const escena = escenaDePrueba({ ventana: true, ventanaAncho: 50, ventanaAlto: 35 });
    const piezas = piezasVentana(escena.ventana!);
    expect(piezas.map((p) => p.material)).toEqual(['oscuro', 'malla', 'lona', 'oscuro', 'oscuro']);
    // La persiana va encima de la ventana (su borde de arriba está en 95).
    expect(maxY(piezas[2].geometria)).toBeGreaterThan(95);
  });

  it('ventana: cada cinta rodea el rollo de la persiana y la trama de la lona no se estira', () => {
    const escena = escenaDePrueba({ ventana: true, ventanaAncho: 50, ventanaAlto: 35 });
    const piezas = piezasVentana(escena.ventana!);
    const caja = (geo: THREE.BufferGeometry) => { geo.computeBoundingBox(); return geo.boundingBox!; };
    const rollo = caja(piezas[2].geometria);
    for (const cinta of piezas.slice(3)) {
      const c = caja(cinta.geometria);
      // Envuelve el rollo en y y en z, y solo ocupa su ancho de cinta en x.
      expect(c.max.y).toBeGreaterThan(rollo.max.y);
      expect(c.min.y).toBeLessThan(rollo.min.y);
      expect(c.max.z).toBeGreaterThan(rollo.max.z);
      expect(c.min.z).toBeLessThan(rollo.min.z);
      expect(c.max.x - c.min.x).toBeCloseTo(2.5, 5);
    }
    // UV en cm: el contorno del rollo (2πr) por su largo (ancho + marcos).
    const uv = piezas[2].geometria.getAttribute('uv');
    let maxU = 0;
    let maxV = 0;
    for (let i = 0; i < uv.count; i += 1) { maxU = Math.max(maxU, uv.getX(i)); maxV = Math.max(maxV, uv.getY(i)); }
    expect(maxU).toBeCloseTo(2 * Math.PI * 1.8, 5);
    expect(maxV).toBeCloseTo(50 + 2 * 2, 5);
  });

  it('bastilla: cuatro franjas de 5 cm en el borde de abajo; costuras en las dos caras', () => {
    const sin = piezasCuerpo(escenaDePrueba().cuerpo);
    const con = piezasCuerpo(escenaDePrueba({ bastillaEnfundar: true }).cuerpo);
    expect(con.length - sin.length).toBe(4);
    expect(maxY(con.at(-1)!.geometria)).toBeCloseTo(5, 5);
    expect(sin.filter((p) => p.material === 'lonaOscura')).toHaveLength(2);
  });
});

const centro = (geo: THREE.BufferGeometry) => {
  geo.computeBoundingBox();
  return geo.boundingBox!.getCenter(new THREE.Vector3());
};
const semiancho = (escena: EscenaRemolque, z: number) => {
  const c = escena.cuerpo;
  if (c.tipo !== 'lona') throw new Error('no es lona');
  const t = z / c.largo;
  const a = c.perfilAtras.at(-1)![0];
  const d = c.perfilDelante.at(-1)![0];
  return a + (d - a) * t;
};
/** Distancia de un punto a la esquina a lo largo del lateral (`haciaLateral`). */
const alLargo = (c: CierreEsquina, p: THREE.Vector3) =>
  p.clone().sub(new THREE.Vector3(...c.base)).dot(new THREE.Vector3(...c.haciaLateral));
const esquinaDerecha = (recogida: string) =>
  escenaDePrueba({ recogeDelante: recogida }).cierres.find((c) => c.esquina === 'delante-derecha')!;

describe('colocación de los cierres sobre la lona', () => {
  for (const [recogida, alto] of [['GOMA', 90], ['GOMA', 120], ['PUENTES HIJOS DE PEDRO LOPEZ', 100]] as const) {
    it(`${recogida} (pared de ${alto}): en las cuatro esquinas todo queda en el lateral, dentro de la oreja`, () => {
      const escena = escenaDePrueba({ recogeDelante: recogida, recogeAtras: recogida, altoDelante: alto });
      expect(escena.cierres).toHaveLength(4);
      for (const c of escena.cierres) {
        const r = piezasCierres([c]);
        const lado = c.normal[0];
        const enFlap = (p: THREE.Vector3) => {
          expect(lado * p.x).toBeGreaterThanOrEqual(semiancho(escena, p.z) - 1e-6);
          expect(lado * p.x).toBeLessThanOrEqual(semiancho(escena, p.z) + 2);
          const a = alLargo(c, p);
          expect(a).toBeGreaterThanOrEqual(-1e-6);
          expect(a).toBeLessThanOrEqual(c.oreja + 1e-6);
        };
        r.piezas.forEach((p) => enFlap(centro(p.geometria)));
        // Todos los ollaos del cierre van en la oreja: ya no hay ollaos sueltos en el lateral.
        r.ollaos.forEach((o) => enFlap(new THREE.Vector3(...o.punto)));
        // Los ganchos de la goma, en la cara del paño del cajón, entre la esquina y el centro.
        const zCara = c.esquina.startsWith('delante') ? escena.cajon.zHasta : escena.cajon.zDesde;
        r.ganchos.forEach((g) => {
          expect(g.punto[2]).toBe(zCara);
          expect(lado * g.punto[0]).toBeGreaterThanOrEqual(0);
          expect(lado * g.punto[0]).toBeLessThan(lado * c.base[0]);
        });
        if (recogida === 'GOMA') expect(r.ganchos).toHaveLength(c.gomaDiagonal.filter((g) => g.ganchoNuevo).length);
        // La goma va por fuera: ningún punto de sus tramos cae dentro de la lona ni del cajón.
        const largo = escena.cuerpo.tipo === 'lona' ? escena.cuerpo.largo : 0;
        for (const tramo of r.gomas) {
          for (let i = 1; i < tramo.length; i += 1) {
            for (let t = 0; t <= 1; t += 0.05) {
              const p = tramo[i - 1].clone().lerp(tramo[i], t);
              const dentro = Math.abs(p.x) < semiancho(escena, Math.min(Math.max(p.z, 0), largo)) && p.z > 0 && p.z < largo && p.y < c.alto;
              expect(dentro).toBe(false);
            }
          }
        }
      }
    });
  }

  it('ganchos corazón en las cuatro esquinas: sobre el lateral, a un lado y otro del borde de la oreja, y el cordón por fuera', () => {
    const escena = escenaDePrueba({ recogeDelante: 'GANCHOS CORAZON', recogeAtras: 'GANCHOS CORAZON' });
    for (const c of escena.cierres) {
      const r = piezasCierres([c]);
      const lado = c.normal[0];
      for (const p of r.piezas) {
        const m = centro(p.geometria);
        expect(lado * m.x).toBeGreaterThanOrEqual(semiancho(escena, m.z) - 1e-6);
        expect(lado * m.x).toBeLessThanOrEqual(semiancho(escena, m.z) + 3);
        const a = alLargo(c, m);
        expect(a).toBeGreaterThanOrEqual(-1e-6);
        expect(a).toBeLessThanOrEqual(c.oreja + CORAZON_A_BORDE + 1e-6);
      }
      for (const tramo of r.gomas) for (const p of tramo) expect(lado * p.x).toBeGreaterThan(semiancho(escena, p.z));
    }
  });

  it('con una solapa estrecha los puentes y la cincha siguen sobre la solapa', () => {
    const c: CierreEsquina = { ...esquinaDerecha('PUENTES HIJOS DE PEDRO LOPEZ'), oreja: 3 };
    const r = piezasCierres([c]);
    expect(r.piezas.length).toBeGreaterThan(1);
    for (const p of r.piezas) {
      const a = alLargo(c, centro(p.geometria));
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(3);
    }
  });

  it('sin oreja no se dibuja nada que dependa de ella', () => {
    for (const recogida of ['GOMA', 'VELCRO', 'PUENTES HIJOS DE PEDRO LOPEZ']) {
      const r = piezasCierres([{ ...esquinaDerecha(recogida), oreja: 0 }]);
      expect(r).toEqual({ piezas: [], ollaos: [], ganchos: [], gomas: [] });
    }
  });
});

describe('bastilla y ollaos', () => {
  const instanciada = (grupo: THREE.Group, material: THREE.Material) => {
    let inst: THREE.InstancedMesh | undefined;
    grupo.traverse((o) => { if (o instanceof THREE.InstancedMesh && o.material === material) inst = o; });
    return inst!;
  };
  /** Cuánto se separa de su ollao (hacia fuera) la instancia `i` de una malla instanciada. */
  const separacion = (inst: THREE.InstancedMesh, o: { punto: number[]; normal: number[] }, i: number) => {
    const m = new THREE.Matrix4();
    inst.getMatrixAt(i, m);
    return new THREE.Vector3().setFromMatrixPosition(m)
      .sub(new THREE.Vector3(...(o.punto as [number, number, number])))
      .dot(new THREE.Vector3(...(o.normal as [number, number, number])));
  };

  it('con bastilla los aros y los huecos quedan por fuera del dobladillo', () => {
    const escena = escenaDePrueba({ bastillaEnfundar: true });
    const franja = piezasCuerpo(escena.cuerpo).slice(-4)[0].geometria;
    franja.computeBoundingBox();
    // La franja de atrás está en z = −desfase.
    const desfase = -franja.boundingBox!.max.z;
    expect(desfase).toBeGreaterThan(0);
    const materiales = crearMateriales(escena.color, { texturas: false });
    const grupo = construirMallas(escena, materiales);
    for (const m of [materiales.laton, materiales.hueco]) {
      const inst = instanciada(grupo, m);
      escena.ollaos.forEach((o, i) => expect(separacion(inst, o, i)).toBeGreaterThan(desfase));
    }
  });

  it('sin bastilla los ollaos no se mueven', () => {
    const escena = escenaDePrueba();
    const materiales = crearMateriales(escena.color, { texturas: false });
    const grupo = construirMallas(escena, materiales);
    expect(separacion(instanciada(grupo, materiales.laton), escena.ollaos[0], 0)).toBeCloseTo(0.25, 5);
  });
});
