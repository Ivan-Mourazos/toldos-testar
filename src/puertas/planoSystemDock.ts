import { escribirPlanoImpreso } from '../domain/corteLona/planoImpreso.js';
import { anchoArial, textoSeguro } from '../domain/corteLona/texto.js';
import { hojasPuertas, lienzoAMetros, origenCorte, sumarLienzo, type LienzoEnrollable } from './planoEnrollable.ts';
import {
  ALTO_CABECERA_CORTE_PAPEL_MM,
  ALTO_COTA_PAPEL_MM,
  MARGEN_CABECERA_CORTE_H,
  PASO_CABECERA_CORTE_H,
  REGLAS_SYSTEM_DOCK,
  anchoAnadidoSystemDock,
  medidaSystemDock,
  varillaSystemDock,
} from './systemDock.ts';
import type { CortePuertas, PedidoPuertas, Puerta } from './tipos.ts';

// Separaciones en mm de papel A4 alrededor de las piezas para que las cotas grandes (ALTO_COTA_PAPEL_MM)
// y los rótulos perimetrales (VARILLA, AL CORTE, UNIDADES TOTALES) no se pisen ni crucen líneas.
const SEPARA_COTA_ALZADO_MM = 10.5;
const AUXILIAR_COTA_DERECHA_MM = 3.2;
const SEPARA_COTA_CORTE_MM = 7.0;
const SEPARA_VARILLA_MM = 2.6;
const SEPARA_AL_CORTE_MM = 2.6;
const SEPARA_UNIDADES_ALZADO_MM = 16.0;

// Planteamiento de SYSTEM DOCK como los de la oficina (AR.26.04615; Iván, 23/10/2026): un alzado por medida, con el
// corte (DISCO1) y la lona terminada en rosa (referencias), sin rotulador; la varilla («VARILLA NEGRA 4,5 mm» o «MACARRÓN DE 8 mm») arriba y abajo,
// «AL CORTE» en los extremos, la medida, cuántas y la OF; debajo, el corte del rollo con sus cotas.
type Lienzo = LienzoEnrollable;
type Zona = { x0: number; y0: number; x1: number; y1: number };
const vacio = (): Lienzo => ({ lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [] });
type TextoPlanoDock = Lienzo['textos'][number] & {
  alturaPapel?: number;
  sinPlegar?: boolean;
  posicionFija?: boolean;
  encimaDe?: number;
  desplazamientoH?: number;
  anclaBorde?: { eje: 'x' | 'y'; base: number; desplazamientoPapel: number };
};
type CotaPlanoDock = Lienzo['cotas'][number] & {
  alturaPapel?: number;
  separacionPapel?: number;
  fijaPapel?: number;
};

const texto = (l: Lienzo, valor: string, x: number, y: number, h: number, giro = 0, extra: Partial<TextoPlanoDock> = {}) =>
  l.textos.push({ capa: 'texto', valor: textoSeguro(valor), x, y, h, centrado: true, giro, ...extra } as TextoPlanoDock);
const rect = (l: Lienzo, capa: string, x: number, y: number, w: number, h: number) =>
  l.polilineas.push({ capa, puntos: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], cerrada: true });
const cota = (l: Lienzo, x1: number, y1: number, x2: number, y2: number, d: number, estilo = 'XERAL 15', extra: Partial<CotaPlanoDock> = {}) =>
  l.cotas.push({ capa: 'cotas', estilo, x1, y1, x2, y2, d, giro: x1 === x2 ? 90 : 0, valor: Math.hypot(x2 - x1, y2 - y1), ...extra } as CotaPlanoDock);

function dibujarAlzado(l: Lienzo, p: Puerta, y: number) {
  const L = p.frente, A = p.alto, R = REGLAS_SYSTEM_DOCK, varilla = varillaSystemDock(p);
  const w = L + R.largo, h = A + anchoAnadidoSystemDock(p), dx = R.largo / 2, dy = varilla.porLado;
  rect(l, 'DISCO1', 0, y, w, h);
  rect(l, 'referencias', dx, y + dy, L, A);
  cota(l, dx, y + h, dx + L, y + h, y + h + 48, 'XERAL 15', { alturaPapel: ALTO_COTA_PAPEL_MM, separacionPapel: SEPARA_COTA_ALZADO_MM });
  cota(l, w, y + dy, w, y + dy + A, w + 48, 'XERAL 15', { alturaPapel: ALTO_COTA_PAPEL_MM, separacionPapel: SEPARA_COTA_ALZADO_MM, fijaPapel: AUXILIAR_COTA_DERECHA_MM });
  texto(l, varilla.rotulo, w / 2, y + h + 12, 9, 0, { posicionFija: true, anclaBorde: { eje: 'y', base: y + h, desplazamientoPapel: SEPARA_VARILLA_MM } });
  texto(l, varilla.rotulo, w / 2, y - 12, 9, 0, { posicionFija: true, anclaBorde: { eje: 'y', base: y, desplazamientoPapel: -SEPARA_VARILLA_MM } });
  texto(l, 'AL CORTE', -12, y + h / 2, 8, 90, { posicionFija: true, anclaBorde: { eje: 'x', base: 0, desplazamientoPapel: -SEPARA_AL_CORTE_MM } });
  texto(l, 'AL CORTE', w + 12, y + h / 2, 8, 90, { posicionFija: true, anclaBorde: { eje: 'x', base: w, desplazamientoPapel: SEPARA_AL_CORTE_MM } });
  const lineas = [medidaSystemDock(p), ...(p.cantidad > 1 ? [`x${p.cantidad}`] : []), p.of.trim() || 'SIN OF'];
  const alto = Math.min(14, A * .35, ...lineas.map(v => (w / lineas.length) * .7 / anchoArial(v, 1)));
  lineas.forEach((v, i) => texto(l, v, (w * (i + .5)) / lineas.length, y + h / 2, alto));
  return h;
}

/** El corte recibido de corte.ts (en mm), en cm, con sus cotas de largo y ancho ocupado. */
function dibujarCorte(cortes: CortePuertas[]): { lienzo: Lienzo; zona: Zona } {
  const l = vacio(); let techo = 0, anchoMax = 250, techoZona = 60;
  for (const c of cortes) {
    const ocupado = Math.max(...c.colocadas.map(t => t.y / 10 + t.pieza.alto)), yc = techo - ocupado;
    const hayRepetida = c.entidades.textos.some(t => !t.centrado && t.valor.startsWith('TANDA '));
    l.lineas.push(...c.entidades.lineas.map(a => ({ ...a, x1: a.x1 / 10, x2: a.x2 / 10, y1: yc + a.y1 / 10, y2: yc + a.y2 / 10 })));
    for (const t of c.entidades.textos) {
      if (t.centrado) {
        texto(l, t.valor, t.x / 10, yc + t.y / 10, t.h / 10);
      } else {
        const valor = textoSeguro(t.valor);
        const fila = valor.startsWith('TANDA ') ? 0 : valor.startsWith('UNIDADES TOTALES:') ? (hayRepetida ? 2 : 1) : (hayRepetida ? 1 : 0);
        const cabecera: TextoPlanoDock = {
          capa: 'texto',
          valor,
          x: t.x / 10,
          y: yc + t.y / 10,
          h: t.h / 10,
          centrado: false,
          ancla: 7,
          giro: 0,
          alturaPapel: ALTO_CABECERA_CORTE_PAPEL_MM,
          sinPlegar: true,
          posicionFija: true,
          encimaDe: yc + ocupado,
          desplazamientoH: MARGEN_CABECERA_CORTE_H + fila * PASO_CABECERA_CORTE_H,
        };
        l.textos.push(cabecera);
        techoZona = Math.max(techoZona, yc + t.y / 10 + t.h / 10 + 15);
        anchoMax = Math.max(anchoMax, t.x / 10 + anchoArial(valor, t.h / 10));
      }
    }
    cota(l, 0, yc, c.largo / 10, yc, yc - 55, 'XERA 20', { alturaPapel: ALTO_COTA_PAPEL_MM, separacionPapel: SEPARA_COTA_CORTE_MM });
    cota(l, 0, yc, 0, yc + ocupado, -60, 'XERA 20', { alturaPapel: ALTO_COTA_PAPEL_MM, separacionPapel: SEPARA_COTA_CORTE_MM });
    anchoMax = Math.max(anchoMax, c.largo / 10);
    techo = yc - 240;
  }
  return { lienzo: l, zona: { x0: -95, y0: techo + 145, x1: anchoMax + 30, y1: techoZona } };
}

export function escribirPlanoSystemDock(pedido: PedidoPuertas, cortes: CortePuertas[], cabecera: { cliente: string; tecnico: string; revisor: string; fecha: string }) {
  const l = vacio(); let y = 0, ancho = 0;
  const zonasPuertas: Zona[] = [];
  for (const e of pedido.elementos) {
    const h = dibujarAlzado(l, e.input, y - (e.input.alto + anchoAnadidoSystemDock(e.input)));
    zonasPuertas.push({ x0: -50, x1: e.input.frente + REGLAS_SYSTEM_DOCK.largo + 80, y0: y - h - 35, y1: y + (zonasPuertas.length ? 75 : 105) });
    y -= h + 130; ancho = Math.max(ancho, e.input.frente + REGLAS_SYSTEM_DOCK.largo);
  }
  // Arriba del todo, las unidades totales del pedido (Iván, 23/10/2026), centradas sobre la primera lona y encima de su cota.
  const unidades = pedido.elementos.reduce((s, e) => s + e.input.cantidad, 0);
  const anchoPrimera = pedido.elementos[0] ? pedido.elementos[0].input.frente + REGLAS_SYSTEM_DOCK.largo : ancho;
  texto(l, `UNIDADES TOTALES: ${unidades}`, anchoPrimera / 2, 76, 16, 0, { posicionFija: true, anclaBorde: { eje: 'y', base: 0, desplazamientoPapel: SEPARA_UNIDADES_ALZADO_MM } });
  const alzados = vacio(); sumarLienzo(alzados, l);
  const zonaM = (z: Zona, x: number, yy: number): Zona => ({ x0: x + z.x0 / 100, x1: x + z.x1 / 100, y0: yy + z.y0 / 100, y1: yy + z.y1 / 100 });
  const za = zonaM({ x0: -50, x1: ancho + 80, y0: y + 90, y1: 105 }, 100, 100);
  const corte = dibujarCorte(cortes), [ox, oy] = origenCorte(za, corte.zona), zc = zonaM(corte.zona, ox, oy);
  const anclarMetros = (ts: TextoPlanoDock[], x0: number, y0: number) => ts.map(t => ({
    ...t,
    ...(t.encimaDe == null ? {} : { encimaDe: y0 + t.encimaDe / 100 }),
    ...(t.anclaBorde == null ? {} : { anclaBorde: { ...t.anclaBorde, base: (t.anclaBorde.eje === 'x' ? x0 : y0) + t.anclaBorde.base / 100 } }),
  }));
  const alzadosMetros = lienzoAMetros(alzados, 100, 100);
  alzadosMetros.textos = anclarMetros(alzadosMetros.textos as TextoPlanoDock[], 100, 100);
  const corteMetros = lienzoAMetros(corte.lienzo, ox, oy);
  corteMetros.textos = anclarMetros(corteMetros.textos as TextoPlanoDock[], ox, oy);
  const ofs = [...new Set(pedido.elementos.map(e => e.input.of.trim()).filter(Boolean))];
  const material = [...new Set(pedido.elementos.map(e => `${e.input.material} ${e.input.color}`.trim()))].join(' / ');
  return escribirPlanoImpreso({ ...alzadosMetros, corte: corteMetros, zonas: { toldos: za, corte: zc },
    hojas: hojasPuertas(pedido, zonasPuertas.map(z => zonaM(z, 100, 100)), cortes) },
    { pedido: pedido.orderCode, of: ofs.length > 1 ? 'VARIAS' : ofs[0] ?? '', cliente: textoSeguro(cabecera.cliente), tecnico: textoSeguro(cabecera.tecnico),
      revisor: textoSeguro(cabecera.revisor), fecha: cabecera.fecha.split('-').reverse().map((v, i) => i === 2 ? v.slice(2) : v).join('/'), pagina: '1/1',
      material: textoSeguro(material), subtitulo: 'MEDIDAS EN CM · LONA PERIMETRAL' }, { familia: 'puertas', usarHojaCompleta: true }).dxf;
}
