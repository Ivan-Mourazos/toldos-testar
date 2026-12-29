import { mediaBolsa, radioMedioTubo, type Punto } from '../../puertas/enrolle/geometria.ts';
import { colasSoldadas, fotograma, type Trayectoria } from './trayectoriaEnrolle';

// La puerta vista de canto en un momento del enrolle: la lona entera, cada E.T. y cada tubo. Cada tubo va entre dos
// lonas, la de la puerta y la de la E.T., que salen juntas de una soldadura, lo abrazan por los dos lados y se
// juntan en la otra. En mm y en los ejes del rollo; la lona sin enrollar sigue recta desde donde se despega.

export interface PerfilEnrolle {
  lona: Punto[];
  /** Cada E.T. entera: soldadura, cara que abraza el tubo y la otra soldadura. */
  tiras: Punto[][];
  /** Lo que va soldado a la puerta en cada borde de la E.T. */
  soldaduras: number[];
  tubos: Punto[];
  /** Lo que hay que girar los ejes del rollo para que la lona sin enrollar cuelgue hacia abajo. */
  giro: number;
  /** Donde la lona se despega del rollo. */
  salida: Punto;
}

const TAU = 2 * Math.PI;
const PASO_ARCO = Math.PI / 24;
const PASO_ENROLLADA = 3;
const RADIO_DOBLEZ = 10;
// Con las entradas holgadas, el cálculo pone el tubo apoyado a un lado de la lona. Colgando va centrado, como en las
// demás, y se aparta antes de los últimos mm, donde ya puede rozar con otro y tiene que verse lo que se ha calculado.
const APARTAR = { desde: 420, hasta: 140 };

const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const distancia = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y);
export const largoDe = (puntos: Punto[]) => puntos.reduce((s, p, i) => i ? s + distancia(p, puntos[i - 1]) : 0, 0);

/** Una cara de la entrada: tangente desde una soldadura, arco pegado al tubo y tangente a la otra soldadura. */
function cara(desde: Punto, hasta: Punto, c: Punto, radio: number, sentido: 1 | -1): Punto[] | null {
  const angulo = (p: Punto) => Math.atan2(p.y - c.y, p.x - c.x);
  const abre = (p: Punto) => Math.acos(Math.min(1, radio / distancia(p, c)));
  const a = angulo(desde) + sentido * abre(desde), b = angulo(hasta) - sentido * abre(hasta);
  const giro = ((b - a) * sentido % TAU + TAU) % TAU;
  // Casi una vuelta entera quiere decir que las tangentes se cruzan: por ese lado la lona no llega a tocar el tubo.
  if (giro > 1.4 * Math.PI) return null;
  const pasos = Math.max(2, Math.ceil(giro / PASO_ARCO));
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const t = a + sentido * giro * i / pasos;
    return { x: c.x + radio * Math.cos(t), y: c.y + radio * Math.sin(t) };
  });
}

/** Aparta la E.T. un grosor hacia su lado en las soldaduras, donde va encima de la lona, y nada donde abraza el tubo. */
function encima(puntos: Punto[], grosor: number, soldadura: number, lado: Punto): Punto[] {
  const total = largoDe(puntos);
  let s = 0;
  return puntos.map((p, i) => {
    if (i) s += distancia(p, puntos[i - 1]);
    const q = puntos[Math.max(0, i - 1)], r = puntos[Math.min(puntos.length - 1, i + 1)], l = distancia(q, r) || 1;
    let nx = (r.y - q.y) / l, ny = (q.x - r.x) / l;
    if (nx * lado.x + ny * lado.y < 0) { nx = -nx; ny = -ny; }
    const h = grosor * (1 - suave((Math.min(s, total - s) - soldadura) / 8));
    return { x: p.x + nx * h, y: p.y + ny * h };
  });
}

function repartir(puntos: Punto[], paso: number): Punto[] {
  return puntos.flatMap((b, i) => {
    if (!i) return [b];
    const a = puntos[i - 1], n = Math.max(1, Math.ceil(distancia(a, b) / paso));
    return Array.from({ length: n }, (_, k) => ({ x: a.x + (b.x - a.x) * (k + 1) / n, y: a.y + (b.y - a.y) * (k + 1) / n }));
  });
}

/** `anchos`: mm de corte de cada E.T. `grosor`: el de la lona, que con el rollo flojo es menos de lo que engorda. */
export function perfilEnrolle(trayectoria: Trayectoria, avance: number, { anchos, grosor }: { anchos: number[]; grosor: number }): PerfilEnrolle {
  const { cfg, marcas } = trayectoria.modelo, fin = trayectoria.modelo.largo + trayectoria.extension;
  const { apoyo, tubos: puestos, punto, lados } = fotograma(trayectoria, avance);
  const radio = radioMedioTubo(cfg);
  const muestras = (desde: number, hasta: number) => {
    const n = Math.max(1, Math.ceil(Math.abs(hasta - desde) / PASO_ENROLLADA));
    return Array.from({ length: n + 1 }, (_, k) => punto(desde + (hasta - desde) * k / n));
  };
  const perfil: PerfilEnrolle = { lona: puestos.length ? [] : muestras(0, fin), tiras: [], soldaduras: [], tubos: [], giro: Math.PI - apoyo.a, salida: apoyo };

  puestos.forEach((puesto, i) => {
    const n = { x: Math.cos(puesto.a), y: Math.sin(puesto.a) }, marca = marcas[i];
    let c: Punto = puesto, ida: Punto[], vuelta: Punto[], debajo: Punto[] = [];
    if (cfg.conFunda) {
      // La lona se recorre desde el costado del tubo hacia fuera; la soldadura empieza donde acaba lo que está suelto.
      const suelto = Math.max(mediaBolsa(cfg).avance - radio, 0.35 * radio);
      [ida, vuelta] = lados[i].map(lado => {
        const pasos = repartir(lado, PASO_ENROLLADA), junto = colasSoldadas(pasos, suelto);
        return [junto.at(-1)!, ...pasos.slice(junto.length)];
      });
    } else {
      const lateral = radio * suave((marca - avance - APARTAR.hasta) / (APARTAR.desde - APARTAR.hasta));
      c = { x: puesto.x - n.x * lateral, y: puesto.y - n.y * lateral };
      const d = 1.15 * radio + 0.7 * lateral;
      const medio = (k: number) => (marca + marcas[k]) / 2;
      ida = muestras(marca - d, Math.min(marca - d, i ? medio(i - 1) : 0));
      vuelta = muestras(marca + d, Math.max(marca + d, i + 1 < marcas.length ? medio(i + 1) : fin));
      debajo = muestras(marca - d, marca + d);
    }
    // En el sentido en que corre la lona, la puerta pasa entre el tubo y el rollo y la E.T., por fuera.
    const [w0, w1] = [ida[0], vuelta[0]];
    const puerta = cara(w0, w1, c, radio, -1) ?? debajo, et = cara(w0, w1, c, radio, 1) ?? [];
    perfil.lona.push(...doblar([...[...ida].reverse(), ...repartir([w0, ...puerta, w1], PASO_ENROLLADA).slice(1), ...vuelta.slice(1)], [w0, w1]));
    const soldadura = Math.max(6, (anchos[i] - largoDe([ida[0], ...et, vuelta[0]])) / 2);
    const cola = (lado: Punto[]) => {
      const puntos = colasSoldadas(lado, soldadura), falta = soldadura - largoDe(puntos), p = puntos.at(-1)!, q = puntos.at(-2);
      if (falta < 0.5 || !q) return puntos;
      const l = distancia(p, q) || 1;
      return [...puntos, { x: p.x + (p.x - q.x) * falta / l, y: p.y + (p.y - q.y) * falta / l }];
    };
    perfil.tiras.push(encima(doblar(sinRepetir([...cola(ida).reverse(), ...repartir([w0, ...et, w1], PASO_ENROLLADA).slice(1), ...cola(vuelta).slice(1)]), [w0, w1]), grosor, soldadura, n));
    perfil.soldaduras.push(soldadura);
    perfil.tubos.push({ x: c.x, y: c.y });
  });
  perfil.lona = sinRepetir(perfil.lona);
  return perfil;
}

/** La lona no hace esquina en la soldadura: se dobla en unos mm. */
function doblar(puntos: Punto[], esquinas: Punto[]): Punto[] {
  let p = puntos;
  for (let n = 0; n < 4; n++) p = p.map((q, i) => {
    const a = p[i - 1], b = p[i + 1];
    return a && b && esquinas.some(e => distancia(e, q) < RADIO_DOBLEZ) ? { x: (a.x + 2 * q.x + b.x) / 4, y: (a.y + 2 * q.y + b.y) / 4 } : q;
  });
  return p;
}

/** Sin longitud entre dos puntos no hay dirección con la que dar grosor a la lona. */
function sinRepetir(puntos: Punto[]): Punto[] {
  return puntos.filter((p, i) => !i || distancia(p, puntos[i - 1]) > 1e-3);
}
