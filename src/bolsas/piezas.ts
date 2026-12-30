import type { EntidadesPuertas } from '../puertas/tipos.ts';
import patrones from './patrones.json' with { type: 'json' };
import { altoDeRegla, enBiblioteca } from './catalogo.ts';
import { nombreReferencia } from './referencia.ts';
import type { Bolsa, Patron, PiezaBolsa, Referencia } from './tipos.ts';

type Recta = number[];
type Contorno = { w: number; h: number; corte: Recta[]; marcas: Recta[] };
type Br2 = { cuerpo: Contorno; funda: Contorno; cordura: { w: number; h: number }; cintas: (number | null)[] };
type Curva = { w: number; h: number; lineas: Recta[]; arcos: number[][] };
type Redonda = Extract<Referencia, { diametro: number }>;
type Rectangular = Extract<Referencia, { largo: number }>;

const BR2 = patrones.br2 as Record<string, Br2>;
const CORDURA = patrones.cordura as Record<string, Curva>;

const vacias = (): EntidadesPuertas => ({ lineas: [], textos: [], arcos: [], circulos: [] });
const recta = (capa: string, [x1, y1, x2, y2]: Recta) => ({ capa, x1, y1, x2, y2 });
const rectangulo = (w: number, h: number): Recta[] => [[0, 0, w, 0], [w, 0, w, h], [w, h, 0, h], [0, h, 0, 0]];

/** Por diámetro, medido en los ficheros de la máquina y en los cortes de 2024 a 2026 (docs/modelos/bolsas.md).
 * `cintas`: dónde arrancan las cuatro en el bajo. `punta`: cuánto pasan del alto si se alargan hasta juntarse, porque van
 * inclinadas hacia el asa. `baja`: lo que se quedan por debajo del alto. `extra`: lo que suma cada lado de la cinta al
 * alto, en cm. `asa`: tramo del centro, en cm, en CAC y en BN. */
const DIAMETROS: Record<number, { ancho: number; cintas: number[]; punta: number; baja: number; extra: { CAC: number; BN: number }; asa: { CAC: number; BN: number } }> = {
  20: { ancho: 660, cintas: [83.7, 291.2, 398.7, 606.2], punta: 254, baja: 40, extra: { CAC: .5, BN: .5 }, asa: { CAC: 80, BN: 92 } },
  25: { ancho: 816, cintas: [105.3, 347.8, 498.3, 740.8], punta: 308, baja: 30, extra: { CAC: 4, BN: 4 }, asa: { CAC: 87, BN: 101 } },
  30: { ancho: 973, cintas: [125.4, 406.3, 596.7, 877.6], punta: 298, baja: 0, extra: { CAC: 10, BN: 10 }, asa: { CAC: 85, BN: 98 } },
  35: { ancho: 1130, cintas: [144.7, 465.5, 694.7, 1015.5], punta: 350, baja: 0, extra: { CAC: 12, BN: 12 }, asa: { CAC: 94, BN: 109 } },
  40: { ancho: 1287, cintas: [164.1, 523.6, 793.1, 1152.6], punta: 402, baja: 0, extra: { CAC: 14.5, BN: 18 }, asa: { CAC: 105, BN: 120 } },
  45: { ancho: 1441, cintas: [185, 585, 895, 1295], punta: 445, baja: 0, extra: { CAC: 17, BN: 17 }, asa: { CAC: 115, BN: 115 } },
  50: { ancho: 1601, cintas: [203.9, 641.6, 989.4, 1427.1], punta: 501, baja: 0, extra: { CAC: 19.5, BN: 19.5 }, asa: { CAC: 126, BN: 126 } },
};
const MEDIA_CINTA = 23;
/** Tramos de cinta, en cm, que la plantilla de la oficina (DIBUJOS, BOLSAS CAD) da distintos de la regla de su diámetro.
 * BN20H100 y BN40H100 se han fabricado así: AR2502313, y AR2303414, AR2303415 y AR2400285. */
const TRAMOS: Record<string, [number, number, number]> = {
  CAC20H25: [30, 67, 30], CAC20H30: [30, 72, 30],
  CAC25H30: [44, 67, 44], CAC25H35: [44, 75, 44],
  CAC30H30: [42.5, 79, 42.5], CAC30H40: [52.5, 79, 52.5], CAC30H60: [69.5, 85, 69.5],
  CAC35H40: [52, 95, 52], CAC50H50: [70, 126, 70], CAC50H90: [104.5, 136, 104.5],
  BN20H100: [105, 92, 105], BN25H180: [190, 101, 190], BN25H200: [210, 101, 210],
  BN40H100: [138, 120, 138], BN40H120: [158, 120, 158],
};
/** Las rayas de rotulador acaban a 1,5 cm del corte, como en puertas (Iván, 30/12/2026). */
export const MARGEN_ROTULADOR = 15;

/** Aparta del borde del rectángulo las rayas rectas que llegan a él. Una marca corta se corre entera, para no perderla. */
function apartar([x1, y1, x2, y2]: Recta, w: number, h: number): Recta {
  const eje = (a: number, b: number, total: number) => {
    const dentro = (n: number) => Math.min(total - MARGEN_ROTULADOR, Math.max(MARGEN_ROTULADOR, n));
    if (Math.abs(b - a) > 2 * MARGEN_ROTULADOR) return [dentro(a), dentro(b)];
    const corre = Math.max(0, MARGEN_ROTULADOR - Math.min(a, b)) - Math.max(0, Math.max(a, b) - total + MARGEN_ROTULADOR);
    return [a + corre, b + corre];
  };
  const [ax, bx] = eje(x1, x2, w), [ay, by] = eje(y1, y2, h);
  return [ax, ay, bx, by];
}

/** Flecha pequeña sobre la cinta: por qué lado se pone. */
function flecha(x: number, y: number, giro: number): Recta[] {
  const c = Math.cos(giro), s = Math.sin(giro);
  const p = (u: number, v: number) => [x + u * c - v * s, y + u * s + v * c].map(n => Math.round(n * 10) / 10);
  const [cola, base, izq, der, punta] = [p(-20, 0), p(0, 0), p(0, 10), p(0, -10), p(17, 0)];
  return [[...cola, ...base], [...izq, ...der], [...izq, ...punta], [...der, ...punta]];
}

function redonda(r: Redonda, patron: Patron): Bolsa {
  const d = DIAMETROS[r.diametro], nombre = nombreReferencia(r);
  if (!d) throw new Error(`No hay piezas de la bolsa ${nombre}`);
  const reforzada = patron === 'reforzado', H = r.alto * 10, D = r.diametro * 10, sube = reforzada ? 15 : 0;
  // La de 45 lleva 10 mm más de cuerpo en el patrón normal y, en el reforzado, solo en la de 70 de alto.
  const anchoLargo = r.diametro === 45 && (!reforzada || r.alto === 70);
  const w = d.ancho + (anchoLargo ? 10 : 0), h = H + (reforzada ? 160 : 145);
  const cuerpo = vacias();
  cuerpo.lineas.push(...rectangulo(w, h).map(l => recta('DISCO1', l)));
  const bajo = 115 + sube, arriba = H - 5 + sube - d.baja;
  // En las bolsas bajas la reflectante de siempre taparía el cierre: se quedó 4 cm por debajo del alto.
  const reflectante = Math.min(310, H - 20) + sube;
  for (const y of [100, reflectante, H + 55 + sube]) cuerpo.lineas.push(recta('ROTULADOR', [30, y, w - MARGEN_ROTULADOR, y]));
  const alPico = H - 5 + sube + d.punta - bajo;
  d.cintas.forEach((x, i) => {
    const haciaDentro = i % 2 ? -1 : 1, media = (d.cintas[i % 2 ? i : i + 1] - d.cintas[i % 2 ? i - 1 : i]) / 2;
    const corre = (media - MEDIA_CINTA) * (arriba - bajo) / alPico;
    const fin = Math.round((x + haciaDentro * corre) * 10) / 10;
    cuerpo.lineas.push(recta('ROTULADOR', [x, bajo, fin, arriba]));
    const giro = Math.atan2(arriba - bajo, fin - x) - Math.PI / 2;
    cuerpo.lineas.push(...flecha((x + fin) / 2, (bajo + arriba) / 2, haciaDentro > 0 ? giro : giro + Math.PI).map(l => recta('ROTULADOR', l)));
  });
  const disco = (clave: 'fondo' | 'fondo-interior', o: number): PiezaBolsa => ({ clave, tela: 'pvc', forma: 'disco', w: o, h: o,
    entidades: { ...vacias(), circulos: [{ capa: 'DISCO1', x: o / 2, y: o / 2, r: o / 2 }] } });
  const curva = CORDURA[r.diametro === 45 ? `45-${w}` : r.diametro];
  const lado = r.alto + d.extra[r.modelo];
  const tramos = TRAMOS[nombre] ?? [lado, d.asa[r.modelo], lado];
  // La base va 1 cm más pequeña que el aro, salvo en las reforzadas: «pedir los tableros del mismo tamaño que los aros».
  const base = reforzada ? r.diametro : r.diametro - 1;
  return {
    piezas: [
      { clave: 'cuerpo', tela: 'pvc', forma: 'rectangulo', w, h, entidades: cuerpo },
      disco('fondo', D + (r.diametro === 45 && !reforzada ? 10 : 15)),
      ...(reforzada ? [disco('fondo-interior', D + 5)] : []),
      { clave: 'cordura', tela: 'cordura', forma: 'curva', w: curva.w, h: curva.h, entidades: { ...vacias(),
        lineas: curva.lineas.map(l => recta('DISCO1', l)),
        arcos: curva.arcos.map(([x, y, radio, desde, hasta]) => ({ capa: 'DISCO1', x, y, r: radio, desde, hasta })) } },
    ],
    herrajes: { tablero: `Ø${base}`, aro: `Ø${r.diametro}`, ...(reforzada ? { bolsillo: '10 × 12' } : {}),
      cintas: [{ cantidad: 2, medida: tramos[0] + tramos[1] + tramos[2], tramos }] },
    avisos: [],
  };
}

/** Cinta larga, en cm, de las que no tienen fichero en la máquina pero sí plano de la oficina (ESTANDARIZACIONES, 01-BOLSAS).
 * La 50X35H50 la confirma el Excel de reservas: 5,6 m en total. */
const CINTA_LARGA: Record<string, number> = { 'BR2-50X35H50': 415 };
/** Y sus rayas, en mm: lo que se separa del eje en el fondo y lo que se cierra cada rama. La 50X35H50 lleva la cinta 1 cm más abierta que
 * la de 45 de alto: así están la ficha de `BR2.dwg` y el corte de AR2603802. */
const RAYAS_LARGA: Record<string, { separa: number; cierra: number }> = { 'BR2-50X35H50': { separa: 145, cierra: 88.4 } };
/** Largo de la cordura, en mm, donde el fichero de la máquina está mal: el de la 50X40H45 pone 1810, pero en AR2601451 se cortaron siete de
 * 1850, que es la fórmula y lo que lleva la de 50 de alto. */
const LARGO_CORDURA: Record<string, number> = { 'BR2-50X40H45': 1850 };

function abrirCinta(b: Br2, { separa, cierra }: { separa: number; cierra: number }): Br2 {
  const eje = b.cuerpo.h / 2, enFondo = ([x1, y1, x2, y2]: Recta) => y1 === y2 && Math.min(x1, x2) < b.cuerpo.w / 2 && Math.max(x1, x2) > b.cuerpo.w / 2 && Math.abs(x2 - x1) > 200;
  const antes = Math.abs(b.cuerpo.marcas.find(enFondo)![1] - eje), abre = separa - antes;
  return { ...b, cuerpo: { ...b.cuerpo, marcas: b.cuerpo.marcas.map(m => {
    const [x1, y1, x2, y2] = m, lado = Math.sign((y1 + y2) / 2 - eje), rama = Math.abs(x2 - x1) > 200 && y1 !== y2;
    if (rama) { // El extremo del fondo es el más separado del eje.
      const y = (v: number, otro: number) => eje + lado * (Math.abs(v - eje) > Math.abs(otro - eje) ? separa : separa - cierra);
      return [x1, y(y1, y2), x2, y(y2, y1)];
    }
    // La raya del fondo y sus flechas, que van encima.
    const enCentro = [x1, x2].every(x => Math.abs(x - b.cuerpo.w / 2) < 120) && [y1, y2].every(v => Math.abs(Math.abs(v - eje) - antes) < 45);
    return enFondo(m) || enCentro ? [x1, y1 + lado * abre, x2, y2 + lado * abre] : m;
  }) } };
}

/** La misma base con otro alto: los dos faldones crecen o menguan por fuera; el fondo y los fuelles no cambian. */
function cambiarAlto(b: Br2, mm: number): Br2 {
  const { w, corte, marcas, h } = b.cuerpo, centro = w / 2;
  const pliegue = Math.max(...corte.flatMap(l => [l[0], l[2]]).filter(x => x < centro));
  const mover = (x: number, limite: number) => x < limite ? x : x > w - limite ? x + 2 * mm : x + mm;
  // Las marcas cercanas al pliegue van con el fondo; las demás, con la boca de la bolsa.
  const recolocar = (ls: Recta[], limite: number) => ls.map(([x1, y1, x2, y2]) => [mover(x1, limite), y1, mover(x2, limite), y2]);
  return { ...b, cuerpo: { w: w + 2 * mm, h, corte: recolocar(corte, pliegue - 1), marcas: recolocar(marcas, pliegue - 40) } };
}

function rectangular(r: Rectangular): Bolsa {
  const nombre = nombreReferencia(r), avisos: string[] = [];
  let b = BR2[nombre];
  if (!b) {
    const base = `BR2-${r.largo}X${r.ancho}H`;
    const hermana = Object.keys(BR2).filter(k => k.startsWith(base))
      .sort((x, y) => Math.abs(+x.slice(base.length) - r.alto) - Math.abs(+y.slice(base.length) - r.alto))[0];
    if (!hermana) throw new Error(`No hay piezas de la bolsa ${nombre}`);
    b = cambiarAlto(BR2[hermana], (r.alto - +hermana.slice(base.length)) * 10);
    avisos.push(`No hay fichero de ${nombre}: sale de ${hermana} cambiando el alto.`);
    // La cinta larga no sigue una regla con el alto (45X40 no cambia, 65X40 suma 20): sin dato, no se copia la de su hermana.
    const larga = CINTA_LARGA[nombre] ?? null;
    if (larga === null) avisos.push(`Falta confirmar la medida de la cinta larga de ${nombre}.`);
    b = { ...b, cintas: [larga, ...b.cintas.slice(1)] };
    if (RAYAS_LARGA[nombre]) b = abrirCinta(b, RAYAS_LARGA[nombre]);
  }
  const cordura = { ...b.cordura, w: LARGO_CORDURA[nombre] ?? b.cordura.w };
  const pieza = (clave: 'cuerpo' | 'funda', c: Contorno): PiezaBolsa => ({ clave, tela: 'pvc', forma: clave === 'cuerpo' ? 'cruz' : 'rectangulo',
    w: c.w, h: c.h, entidades: { ...vacias(), lineas: [...c.corte.map(l => recta('DISCO1', l)), ...c.marcas.map(l => recta('ROTULADOR', apartar(l, c.w, c.h)))] } });
  return {
    piezas: [pieza('cuerpo', b.cuerpo), pieza('funda', b.funda), { clave: 'cordura', tela: 'cordura', forma: 'rectangulo', ...cordura,
      entidades: { ...vacias(), lineas: rectangulo(cordura.w, cordura.h).map(l => recta('DISCO1', l)) } }],
    herrajes: { tablero: `${r.largo - 1} × ${r.ancho}`, anillas: 2, cintas: b.cintas.map((medida, i) => ({ cantidad: i ? 2 : 1, medida })) },
    avisos,
  };
}

/** BR4 por base, de las fichas de `BR4.dwg`. `cordura`: su ancho, en mm. `larga` y `corta`: en cm, la punta de cada cinta y lo
 * que suma su tramo central a dos altos. En la plantilla, la cordura de 50X25 y 55X27,5 está dibujada como la de 60X30 y
 * solo la cota es buena. */
const BR4: Record<string, { cordura: number; larga: [number, number]; corta: [number, number] }> = {
  '50X25': { cordura: 310, larga: [52, 130], corta: [42, 92] },
  '55X27.5': { cordura: 310, larga: [54, 142], corta: [44, 100] },
  '60X30': { cordura: 330, larga: [58, 148], corta: [45, 104] },
  '65X32.5': { cordura: 350, larga: [62, 166], corta: [52, 106] },
};
/** La cinta, de 5 cm, va centrada: se marca uno de sus bordes. */
const MEDIA_CINTA_BR4 = 25;

function cuatroAsas(r: Rectangular): Bolsa {
  const nombre = nombreReferencia(r), b = BR4[`${r.largo}X${r.ancho}`], avisos: string[] = [];
  if (!b) throw new Error(`No hay piezas de la bolsa ${nombre}`);
  const L = r.largo * 10, A = r.ancho * 10, H = r.alto * 10;
  const pieza = (clave: PiezaBolsa['clave'], tela: PiezaBolsa['tela'], w: number, h: number, marcas: Recta[]): PiezaBolsa => ({
    clave, tela, forma: 'rectangulo', w, h, entidades: { ...vacias(),
      lineas: [...rectangulo(w, h).map(l => recta('DISCO1', l)), ...marcas.map(l => recta('ROTULADOR', l))] } });
  // La banda da la vuelta por debajo: costado, fondo y costado, con 5 cm de bastilla en cada boca.
  const anchoBanda = 2 * H + L + 100, cintaBanda = A / 2 + MEDIA_CINTA_BR4;
  // Donde llega cada canto del frente, que solapa 3 cm por lado.
  const cantos = [H + 20, H + L + 80];
  const banda = pieza('banda', 'pvc', anchoBanda, A, [
    [50, cintaBanda, anchoBanda - 50, cintaBanda],
    ...flecha(anchoBanda / 2, cintaBanda - 20, -Math.PI / 2),
    ...[MARGEN_ROTULADOR, A - MARGEN_ROTULADOR - 10].flatMap(y => cantos.map(x => [x, y, x, y + 10])),
  ]);
  const cintaFrente = L / 2 + 30 + MEDIA_CINTA_BR4;
  const frente = () => pieza('frente', 'pvc', L + 60, H + 80, [
    [cintaFrente, 30, cintaFrente, H + 30], ...flecha(cintaFrente - 20, H / 2 + 30, Math.PI)]);
  const cinta = ([punta, suma]: [number, number], alto: number) => {
    const centro = 2 * alto + suma;
    return { cantidad: 1, medida: centro + 2 * punta, tramos: [punta, centro, punta] as [number, number, number] };
  };
  // AR2501492 se fabricó así, con la cinta corta de la de 60.
  const altoCorta = nombre === 'BR4-65X32,5H65' ? 60 : r.alto;
  if (altoCorta !== r.alto) avisos.push(`La cinta corta de ${nombre} es la de la bolsa de ${altoCorta} de alto: por la serie serían ${cinta(b.corta, r.alto).medida} cm.`);
  return {
    piezas: [banda, frente(), frente(), pieza('cordura', 'cordura', 2 * (L + A) + 50, b.cordura, [])],
    herrajes: { tablero: `${r.largo - 1} × ${String(r.ancho).replace('.', ',')}`, cintas: [cinta(b.larga, r.alto), cinta(b.corta, altoCorta)] },
    avisos,
  };
}

/** Las piezas de una bolsa, tal como se cortan. Lanza un error si la medida no se conoce. */
export function piezasBolsa(r: Referencia, patron: Patron): Bolsa {
  const conocida = enBiblioteca(r);
  if (!conocida && !altoDeRegla(r)) throw new Error(`No hay piezas de la bolsa ${nombreReferencia(r)}`);
  const bolsa = !('largo' in r) ? redonda(r, patron) : r.modelo === 'BR2' ? rectangular(r) : cuatroAsas(r);
  return conocida ? bolsa : { ...bolsa, avisos: [...bolsa.avisos, `${nombreReferencia(r)} no está en la biblioteca: sale de la regla de su diámetro. Compruébala antes de cortar.`] };
}
