import { curtainEtTube } from '../curtainEtTube.js';
// Plano de confección de la lona de PVC de un pedido de fachada, dibujado como los de la oficina
// (docs/dxf-corte-pvc.md, «Dibujo de confección»): cada toldo con su pieza terminada (rosa), corte
// (DISCO1), rotulador (ROTULADOR), anotaciones y cotas; debajo el corte en el rollo.
// Se escribe en metros sobre la presentación A4. La conversión a DWG se hará en la fase 2.
import { AJUSTES_POR_DEFECTO } from './despiece.js';
import { altoTiraCm, bastillasTira, bordeOndulado, HOLGURA_ONDA_MM, largoTiraCm } from './bambalina.js';
import { PASO_ROTULO_OPCION, rotulosOpcion } from './opcionesArchivo.js';
import { dibujo } from './dibujoCorte.js';
import { anchoArial } from './texto.js';
import { piezasCortina, REGLAS_CORTINA } from './cortina.js';
import { separacionCorte } from './presentacion.js';
import { ENTRADA_CINTA_CM, normalizeEmbudo, etiquetasEmbudo } from '../embudoConfiguration.js';
import { piezasEmbudo } from './embudo.js';
import { cotasLateral, diagonalesLateral, etiquetaRemate, medidasTerminado, tangenteCentroACentro } from '../faldonConfiguration.js';
import { bordeDeLado, geometriaFaldon } from '../faldonGeometria.js';
import { NOMBRE_CRISTAL_FALDON } from './faldon.js';
import { AZUL_VENTANA } from './estiloImpresion.js';

// Corte y rotulador van en las capas del corte (DISCO1, ROTULADOR, texto), que ya trae la plantilla;
// «cortes - lona», «MARCA» o «corte» son antiguas (Iván, 19/10/2026). Se añaden las que no cortan:
const CAPAS = [
  { nombre: 'referencias', color: 6 },                         // pieza terminada (rosa)
  { nombre: 'cotas', color: 3 },
  { nombre: 'vent-pre-noimpr', color: 51, imprimir: false },   // cotas de corte, no se imprimen
  { nombre: 'ejes', color: 23, tipoLinea: 'TRAZOS' }           // líneas del empate
];
const ALTURA_OREJA_CM = 16; // FALDON.dwg: raya a 16 cm del bajo terminado.
const VARILLA_TOLDO = 'VARILLA NEGRA (4,5)';      // guía de la oficina: negra en toldos,
const VARILLA_CAMBIO = 'VARILLA BLANCA (5,5)';     // blanca en cambios de tela
const VARILLA_ABAJO = 'VARILLA BLANCA (5,5)';
const ENTRE_TOLDOS = 150;   // cm
const ORIGEN_M = 100;       // el dibujo empieza a 100 m del origen en X y en Y
const HUECO_TIRA = 45;      // cm entre el cuerpo y la tira: caben las dos «VARILLA BLANCA»
const RADIO_GLOBO = 6.5;     // cm de los globos numerados: impresos, unos 4 mm de diámetro
const HUECO_TIRA_ET = 77;   // en la cortina con E.T.: caben «E.TØ40» y los dos pasos de la soldadura
const HUECO_CRISTAL = 165;  // cm entre el rollo de la lona de una cortina y el de su cristal, en el recuadro CORTE
const AIRE_CABECERA = 45;   // cm del rollo a la primera línea de encima del corte de un toldo
const PASO_CABECERA = 55;   // y de cada línea a la siguiente
const TAMANO_HOJA = 585;    // tamaño de dibujo a partir del cual los textos ya no crecen: más, en otra presentación
const ENTRE_HOJAS = 300;    // cm entre toldos de presentaciones distintas, para que no asome uno en la del otro

export function dibujarPlano(datos, corteRollo, trozoSeparado = null, cristales = []) {
  const L = [], P = [], T = [], Q = [], S = [];   // en cm; se pasan a metros al final (Q: cotas; S: sombreados)
  const A = []; // Arcos del corte curvo de embudos, en cm.
  const arcosAlzado = [], circulosAlzado = [], circulosRollo = [];
  const linea = (capa, x1, y1, x2, y2, estilo) => L.push({ capa, x1, y1, x2, y2, ...estilo });
  const rect = (capa, x0, y0, x1, y1, estilo) => P.push({ capa, puntos: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], cerrada: true, ...estilo });
  // Cada texto se ajusta a su hueco: si a su altura no cabe en `max` cm, se reduce (Iván: en los
  // toldos pequeños hay que adaptar los textos).
  // La ventana de la hoja amplía más los toldos pequeños: el tamaño base de los textos va con el del
  // dibujo para que en papel se lean parecidos (referencia: un toldo de unos 6,5 × 3,5 m).
  // Una presentación por toldo; los seguidos van juntos solo si se leen bien, como un toldo grande (Iván, 23/10/2026).
  const tamano = (ts) => Math.max((ts.reduce((s, t) => s + t.frenteTela + 30, 0) + ENTRE_TOLDOS * (ts.length - 1)) / 1.82,
    Math.max(...ts.map((t) => t.caidaTela)) + 150);
  const grupos = [];
  for (const t of datos.toldos) {
    const g = grupos.at(-1);
    if (g && !t.embudo && !t.faldon && !g.some(p => p.embudo || p.faldon) && tamano([...g, t]) <= TAMANO_HOJA) g.push(t); else grupos.push([t]);
  }
  let escalaTexto = 1;
  const ajustar = (valor, h, max) => (max ? Math.min(h * escalaTexto, max / anchoArial(valor, 1)) : h * escalaTexto);
  // `extra.anchoPieza` (cm): la nota se pliega al ancho de su pieza, no al de una nota suelta.
  const texto = (valor, x, y, h = 10, giro = 0, capa = 'texto', max = 0, posicionFija = false, extra = {}) =>
    T.push({ capa, x, y, h: ajustar(valor, h, max), valor, giro, centrado: true, ...(posicionFija ? { posicionFija } : {}), ...extra });
  // Cota de verdad, que se selecciona y se modifica en el CAD (Iván, 20/10/2026), con los estilos de cota
  // de la oficina: XERAL 15 en los toldos grandes y XERAL en el resto. `lado` separa la línea de cota de la
  // pieza; con 0 va sobre los puntos.
  const cota = (capa, x1, y1, x2, y2, valor, lado, estilo = 12 * escalaTexto >= 12.5 ? 'XERAL 15' : 'XERAL', direccion) => {
    const alineada = direccion === 'alineada';
    const vertical = direccion === 'vertical' || (!alineada && x1 === x2);
    Q.push({ capa, estilo, x1, y1, x2, y2, giro: vertical ? 90 : 0, d: (vertical ? x1 : y1) + lado, valor,
      ...(alineada ? { alineada, desvio: lado } : {}) });
    return Q.at(-1);
  };

  // Los mininúmeros del corte, del mismo tamaño y en el mismo sitio de cada pieza en el dibujo (Iván, 22/10/2026).
  // Los dos paños de una unión llevan el mismo número; en el dibujo, solapados, caen en el mismo sitio: va una vez.
  const puestos = new Set();
  const mini = (valor, xm, ym, giro = 0) => {
    const clave = `${valor}|${xm.toFixed(3)}|${ym.toFixed(3)}`;
    if (puestos.has(clave)) return;
    puestos.add(clave);
    T.push({ capa: 'ROTULADOR', x: xm, y: ym, h: 1, valor, giro, centrado: true, literal: true });
  };

  let x = 0;
  const hojas = [];
  const dibujos = [];
  const cerrarDibujo = () => {
    const d = dibujos.at(-1);
    if (d) Object.assign(d, { x1: x - ENTRE_TOLDOS, T: T.slice(d.T), Q: Q.slice(d.Q) });
  };
  const cerrarHoja = () => {
    const h = hojas.at(-1);
    if (h) Object.assign(h, { x1: x - ENTRE_TOLDOS, T: T.slice(h.T), Q: Q.slice(h.Q) });
  };

  for (const [i, t] of datos.toldos.entries()) {
    cerrarDibujo();
    const g = grupos.find((ts) => ts[0] === t);
    if (g) {
      cerrarHoja();
      if (hojas.length) x += ENTRE_HOJAS - ENTRE_TOLDOS;
      escalaTexto = Math.min(1.3, Math.max(0.55, tamano(g) / 450));
      hojas.push({ toldos: g, x0: x, T: T.length, Q: Q.length });
    }
    dibujos.push({ toldos: [t], x0: x, T: T.length, Q: Q.length });
    if (t.faldon) {
      x += alzadoFaldon(t, x, { linea, P, texto, cota, arcosAlzado, circulosAlzado }) + ENTRE_TOLDOS;
      continue;
    }
    if (t.embudo) {
      x += alzadoEmbudo(t, x, { linea, P, texto, cota, S, arcosAlzado }) + ENTRE_TOLDOS;
      continue;
    }
    if (t.solapas) {
      x += alzadoSolapas(t, corteRollo.piezas[i].piezas, x, { linea, rect, P, texto, cota, mini }) + ENTRE_TOLDOS;
      continue;
    }
    if (t.cortina) {
      x += alzadoCortina(t, corteRollo.piezas[i].piezas, x, { linea, rect, texto, cota, mini, S, circulosAlzado }) + ENTRE_TOLDOS;
      continue;
    }
    const A = { ...AJUSTES_POR_DEFECTO, ...t.ajustes };
    const vertical = A.empate === 'vertical' && t.frenteTela > t.anchoRollo;
    const piezas = corteRollo.piezas[i].piezas;
    const cuerpos = piezas.filter((p) => !p.nombre.includes('BAMBA'));
    const b = bastillasTira(A, t.onda);
    const tiraCm = altoTiraCm(t.bamba, b);
    const unidades = t.unidades > 1 ? [[`${t.unidades} UDS`, 15]] : [];
    const F = t.frenteTela;
    // Corte del cuerpo: con empate horizontal, el aumento para escuadrar; con vertical, los laterales.
    const empateH = !vertical && cuerpos.length > 1;
    const anchoCorte = vertical ? F + 2 * A.lateralVerticalCm : F + (empateH ? A.aumentoEscuadrarCm : 0);
    const tiraLargo = largoTiraCm(F, b);
    const ancho = Math.max(anchoCorte, F + 2 * Math.max(b.izq, b.der));
    // Todo el toldo es simétrico respecto a su eje cx.
    const cx = x + ancho / 2;
    const [fx0, fx1] = [cx - F / 2, cx + F / 2];                   // pieza terminada
    const [cx0, cx1] = [cx - anchoCorte / 2, cx + anchoCorte / 2];   // corte del cuerpo
    // Corte de la tira; con bastillas distintas en las puntas, cada una por su lado.
    const [tx0, tx1] = b.izq === b.der ? [cx - tiraLargo / 2, cx + tiraLargo / 2] : [fx0 - b.izq, fx1 + b.der];
    const xDer = Math.max(cx1, tiraCm ? tx1 : cx1) + 35;             // cotas impresas, a la derecha
    const xIzq = Math.min(cx0, tiraCm ? tx0 : cx0) - 35;             // cotas de corte, a la izquierda
    const yc0 = tiraCm ? tiraCm + HUECO_TIRA : 0;                     // corte de abajo del cuerpo
    // El solape ya está incluido en los paños: al soldarlos no aumenta la caída terminada.
    const yc1 = yc0 + t.caidaTela - tiraCm;
    const cy = (yc0 + yc1) / 2;

    if (tiraCm) {
      const tc = tiraCm / 2;
      // Con onda, el borde de abajo con su forma, como en el corte (bambalina.js), y la bamba hecha desde lo más bajo
      // de la onda: sin bastilla, con su remate, que se corta aparte.
      const borde = t.onda ? bordeOndulado(t.onda, tiraLargo * 10, [b.izq * 10, b.der * 10]).map(([u, v]) => [tx0 + u / 10, v / 10]) : null;
      const fondo = borde ? Math.max(...borde.map(([, v]) => v)) : 0;
      // La bambalina suelta, con sus bastillas de abajo y de arriba; la tira del toldo, centrada como siempre.
      const [h0, h1] = borde ? [0, t.bamba] : t.modelo === 'BAMBALINA' ? [b.abajo, b.abajo + t.bamba] : [tc - t.bamba / 2, tc + t.bamba / 2];
      const varilla = b.arriba > 0 ? A.varillaTiraMm / 10 : 0;
      if (borde) P.push({ capa: 'DISCO1', puntos: [...borde, [tx1, tiraCm], [tx0, tiraCm]], cerrada: true });
      else rect('DISCO1', tx0, 0, tx1, tiraCm);
      rect('referencias', fx0, h0, fx1, h1);
      if (varilla) linea('ROTULADOR', fx0, tiraCm - varilla, fx1, tiraCm - varilla);
      // Tira en trozos (empate vertical): la letra en el primero y sus uniones, como las de los paños.
      const trozos = piezas.filter((q) => q.nombre.includes('BAMBA'));
      const franja = Math.max(0.1, tiraCm - varilla - fondo);
      texto(t.letra, trozos.length > 1 ? tx0 + trozos[0].largo / 20 : cx, fondo + franja / 2, Math.min(12, franja * 0.4));
      let xt = tx0;
      trozos.slice(0, -1).forEach((q) => {
        xt += q.largo / 10;
        linea('ejes', xt - A.empateCm, 0, xt - A.empateCm, tiraCm);
        linea('ejes', xt, 0, xt, tiraCm);
        xt -= A.empateCm;
      });
      // Cada borde dice su bastilla o AL CORTE (Iván, 19/11/2026).
      const rotuloBorde = (cm) => (cm > 0 ? `B.N(${String(cm).replace('.', ',')})` : 'AL CORTE');
      texto(b.arriba > 0 ? VARILLA_ABAJO : 'AL CORTE', cx, tiraCm + 10, 10, 0, 'texto', F * 0.9);
      texto(t.onda ? `ONDA ${t.onda} · REMATE ${t.remate || 'COMO TELA'}` : rotuloBorde(b.abajo), cx, -12, 10, 0, 'texto', F * 0.9, false, { anchoPieza: F });
      // Las bastillas de las puntas, tumbadas entre las dos líneas de la cota, como en la cortina: de pie no caben en lo
      // alto de la bamba y saltaban fuera con un enlace (AR2606087).
      for (const [cm, xl] of [[b.izq, tx0 - 22], [b.der, tx1 + 22]]) {
        if (cm > 0) texto(rotuloBorde(cm), xl, (h0 + h1) / 2, 10);
        else texto('AL CORTE', xl, tc, 10, 90, 'texto', tiraCm * 0.9);
      }
      cota('cotas', fx1, h0, fx1, h1, t.bamba, xDer + (b.der > 0 ? 14 : 0) - fx1);
      cota('vent-pre-noimpr', tx0, 0, tx0, tiraCm, tiraCm, xIzq - tx0);
    }

    if (t.soloBamba) {
      texto(t.of, cx, tiraCm + 35, 20, 0, 'texto', F * 0.8);
      if (t.unidades > 1) texto(`${t.unidades} UDS`, cx, tiraCm + 65, 15);
      cota('cotas', tx0, tiraCm, tx1, tiraCm, tiraLargo, 90);
      x += ancho + ENTRE_TOLDOS;
      continue;
    }

    rect('DISCO1', cx0, yc0, cx1, yc1);
    rect('referencias', fx0, yc0 + 3.5, fx1, yc1 - 3.5);
    linea('ROTULADOR', fx0, yc1 - A.varillaArribaMm / 10, fx1, yc1 - A.varillaArribaMm / 10);
    // El cuerpo siempre engancha al tubo de carga con la varilla inferior, incluso sin bamba.
    linea('ROTULADOR', fx0, yc0 + A.varillaArribaMm / 10, fx1, yc0 + A.varillaArribaMm / 10);
    texto(t.ajustes?.varillaArriba || (t.cambioTela ? VARILLA_CAMBIO : VARILLA_TOLDO), cx, yc1 + 10, 10, 0, 'texto', F * 0.9);
    texto(VARILLA_ABAJO, cx, yc0 - 10, 10, 0, 'texto', F * 0.9);
    const lateral = vertical ? 'AUMENTO PARA ESCUADRAR + B.N(3)' : 'AL CORTE';
    texto(lateral, cx0 - 10, cy, 10, 90, 'texto', (yc1 - yc0) * 0.85);
    texto(lateral, cx1 + 10, cy, 10, 90, 'texto', (yc1 - yc0) * 0.85);
    // Dentro del cuerpo: letra (o nombres de los paños), OF y, si hay empate, el aviso de aumento,
    // en un bloque centrado.
    // Las líneas se apilan según su altura ya ajustada al ancho `max`.
    const bloque = (xm, ym, lineas, max) => {
      const alturas = lineas.map(([valor, h]) => ajustar(valor, h, max));
      const total = alturas.reduce((s, h) => s + h * 1.7, 0);
      let y = ym + total / 2;
      lineas.forEach(([valor], k) => {
        y -= alturas[k] * 0.85;
        T.push({ capa: 'texto', x: xm, y, h: alturas[k], valor, giro: 0, centrado: true, anchoPieza: max });   // ya ajustada
        y -= alturas[k] * 0.85;
      });
    };
    if (empateH) {
      // Paños de abajo arriba: A1 junto a la bamba; cada unión con sus cm de empate.
      let y = yc0;
      cuerpos.forEach((p, k) => {
        const alto = p.alto / 10;
        const centro = y + alto / 2;
        if (k === 0) bloque(cx, centro, [[p.nombre, 15], [t.of, 30], ...unidades, ['TIENE AUMENTO PARA ESCUADRAR', 12]], F * 0.8);
        else texto(p.nombre, cx, centro, 15);
        if (k < cuerpos.length - 1) {
          const yu = y + alto;
          for (const xm of [cx0 + 1, cx1 - 1]) { mini(`${t.letra.toLowerCase()}${k + 1}`, xm, yu - 1, 0); mini(`${t.letra.toLowerCase()}${k + 1}`, xm, yu - A.empateCm + 1, 0); }
          linea('ejes', fx0, yu - A.empateCm, fx1, yu - A.empateCm);
          linea('ejes', fx0, yu, fx1, yu);
          // Debajo de la unión, en el paño de ancho de rollo: el de arriba puede ser una tira estrecha
          // donde ya va su letra.
          texto(`EMPATE ${A.empateCm} CM`, cx, yu - A.empateCm - 8, 10, 0, 'texto', F * 0.8);
          y = yu - A.empateCm;
        }
      });
    } else if (vertical) {
      let xp = cx0;
      cuerpos.forEach((p, k) => {
        const anchoP = p.largo / 10;
        if (k === 0) bloque(xp + anchoP / 2, cy, [[p.nombre, 15], [t.of, 30], ...unidades, ['TIENE AUMENTO PARA ESCUADRAR', 12]], anchoP * 0.75);
        else texto(p.nombre, xp + anchoP / 2, cy, 15);
        if (k < cuerpos.length - 1) {
          const xu = xp + anchoP;
          for (const ym of [yc0 + 1, yc1 - 1]) { mini(`${t.letra.toLowerCase()}${k + 1}`, xu - 1, ym, 90); mini(`${t.letra.toLowerCase()}${k + 1}`, xu - A.empateCm + 1, ym, 90); }
          linea('ejes', xu - A.empateCm, yc0, xu - A.empateCm, yc1);
          linea('ejes', xu, yc0, xu, yc1);
          texto('EMPATE VERTICAL', xu + 8, cy, 10, 90, 'texto', (yc1 - yc0) * 0.8);
          xp = xu - A.empateCm;
        }
      });
    } else {
      bloque(cx, cy, [[t.letra, 15], [t.of, 30], ...unidades], F * 0.8);
    }
    // Cotas: impresas las de la pieza terminada; las de corte en la capa que no se imprime, solo si
    // cambian (Iván: medidas reales, sin repetir).
    cota('cotas', fx0, yc1 - 3.5, fx1, yc1 - 3.5, F, 33.5);
    if (anchoCorte !== F) cota('vent-pre-noimpr', cx0, yc1, cx1, yc1, anchoCorte, 50);
    cota('cotas', fx1, yc0 + 3.5, fx1, yc1 - 3.5, yc1 - yc0 - 7, xDer + (tiraCm && b.der > 0 ? 14 : 0) - fx1);
    cota('vent-pre-noimpr', cx0, yc0, cx0, yc1, yc1 - yc0, xIzq - cx0);
    x += ancho + ENTRE_TOLDOS;
  }
  cerrarHoja();
  cerrarDibujo();
  const arriba = (ts, qs) => Math.max(...ts.map((t) => t.y), ...qs.filter((q) => !q.giro).map((q) => q.d + 9)) + 20;
  const basePlano = ts => ts.some(t => t.faldon?.tipo === 'LATERAL') ? -60 : -30;
  const toldos = { x0: -60, y0: basePlano(datos.toldos), x1: x - ENTRE_TOLDOS + 60, y1: arriba(T, Q) };
  // El corte, con los textos al tamaño de todo el pedido, como antes de las presentaciones por toldo.
  escalaTexto = Math.min(1.3, Math.max(0.55, tamano(datos.toldos) / 450));

  // Corte en el rollo, debajo, a tamaño real: lo mismo que va al DXF de corte. Sus entidades se dan
  // aparte (`corte`): la hoja puede ponerlo girado si así se ve más grande (Iván).
  const desde = { L: L.length, P: P.length, T: T.length, Q: Q.length };
  const anchoRollo = datos.toldos[0].anchoRollo;
  // Con sacos de stock en la lona que sobra (Iván): van en el corte del plano y en el DXF.
  const colocadas = [...corteRollo.colocadas];
  const sacosStock = colocadas.filter((p) => p.saco);
  // Orillo de abajo del rollo, lejos de los toldos: la ventana del toldo es más alta que su dibujo
  // cuando hay varios toldos, y a 2 m se colaba el corte por abajo.
  let yRollo = -3000 - anchoRollo;
  const metros = mm => (mm / 1000).toLocaleString('es-ES', { maximumFractionDigits: 3 });
  // El cristal de las cortinas, en su rollo, debajo del corte de la lona (como AR2605080).
  const rollos = [corteRollo, trozoSeparado].filter(Boolean).map((opcion) => ({ opcion, anchoRollo }));
  rollos.push(...cristales.map((c) => ({ opcion: c.corte, anchoRollo: c.anchoRollo / 10, titulo: `CRISTAL · ${c.material}` })));
  const conCortina = datos.toldos.some((t) => t.cortina);
  const tramosRollo = [];   // lo de cada rollo en L, T y Q: cada uno va en su ventana de la hoja
  for (const [i, { opcion, anchoRollo, titulo: tituloCristal }] of rollos.entries()) {
    tramosRollo.push({ L: L.length, T: T.length, Q: Q.length, A: A.length });
    // El corte tal cual (flujo del DWG, 25/10/2026): lo que hay en el recuadro CORTE es lo que se manda, con su
    // rótulo de tela y OF, los restos y, si hay dos opciones, el «ELEGIR SOLO UNA». Sin él (pruebas), el de las piezas.
    const corte = opcion.dibujo ?? { ...dibujo(opcion.colocadas, anchoRollo * 10, { of: '', tela: '' }), textos: [] };
    const largoTotal = (opcion.sinAnidar ? opcion.largo : Math.max(...opcion.colocadas.map(p => p.x + p.ancho))) / 10;
    const textosCorte = opcion.dibujo ? [...corte.textos] : [...dibujo(opcion.colocadas, anchoRollo * 10, { of: '', tela: '' }).textos.filter((t) => !t.valor.includes(' · OF ')), ...(opcion.textosExtra || [])];
    let altoTitulo = Math.max(anchoRollo, (opcion.altoTrazado ?? 0) / 10) + 85;
    if (trozoSeparado && !tituloCristal && opcion.dibujo) {
      // Como lo apila el DXF de corte (opcionesArchivo.js): encima de todo lo del rollo.
      const alcance = (t) => t.giro ? anchoArial(t.valor, t.h) : t.h;
      const techo = Math.max(anchoRollo * 10, ...corte.lineas.flatMap(l => [l.y1, l.y2]), ...corte.textos.map(t => t.y + alcance(t)));
      rotulosOpcion(opcion, i).forEach((valor, k) => textosCorte.push({ capa: 'texto', x: 0, y: techo + (k + 1) * PASO_ROTULO_OPCION, h: 150, valor, deOpcion: true }));
      // El título del plano, por encima de ese rótulo.
      altoTitulo = Math.max(altoTitulo, (techo + 2 * PASO_ROTULO_OPCION + 150) / 10 + 30);
    }
    const piezasEnteras = opcion.sinAnidar && !opcion.manual;
    // Lo de encima del corte (tela, OF, «CORTAR DE RESTOS», la opción), en una línea a lo ancho de su lona, en la
    // cortina y en los toldos (Iván, 22/12/2026, AR2606087): en columna estrecha se partía y se montaba.
    // Las solapas sueltas siguen con su plano aprobado: así su dibujo encogía y un velcro no se leía.
    const conCabecera = !opcion.sinAnidar && !datos.toldos.some((t) => t.embudo) && !datos.toldos.every((t) => t.solapas);
    // La cortina con un solo corte conserva su plano aprobado.
    const conAire = conCabecera && (!conCortina || Boolean(trozoSeparado));
    // El cristal puede ser corto y a sus lados no hay nada: su rótulo, a lo ancho de su lona.
    const anchoRotulo = conAire && tituloCristal ? Math.max(largoTotal, corteRollo.largo / 10) : largoTotal;
    const cabecera = (t) => (!conCabecera || t.giro || t.y < anchoRollo * 10 ? {}
      : { anchoPieza: !conAire || !t.centrado || !opcion.largoRestos ? anchoRotulo : (t.x > opcion.largo ? opcion.largoRestos : opcion.largo) / 10 });
    // En el papel la letra es mayor que la del DXF de corte: las líneas de encima del corte se separan para que quepan sin
    // montarse ni meterse en la lona. Mismo orden y mismo texto.
    const altura = new Map();
    if (conAire) {
      const encima = textosCorte.filter((t) => !t.giro && t.y >= anchoRollo * 10);
      for (const deRestos of [false, true]) encima.filter((t) => !t.deOpcion && (Boolean(opcion.largoRestos) && t.x > opcion.largo) === deRestos)
        .sort((a, b) => a.y - b.y).forEach((t, k) => altura.set(t, AIRE_CABECERA + k * PASO_CABECERA));
      const techo = Math.max(...altura.values(), 0);
      encima.filter((t) => t.deOpcion).forEach((t, k) => altura.set(t, techo + (k + 1) * PASO_CABECERA));
      altoTitulo = Math.max(altoTitulo, anchoRollo + Math.max(...altura.values(), 0) + PASO_CABECERA);
    }
    // Lo que sube el título, más hueco con el rollo de encima: el mismo aire hasta su cota que sin rótulo.
    yRollo -= altoTitulo - (anchoRollo + 85);
    for (const l of corte.lineas) linea(l.capa, l.x1 / 10, yRollo + l.y1 / 10, l.x2 / 10, yRollo + l.y2 / 10);
    for (const a of corte.arcos ?? []) A.push({ ...a, x: a.x / 10, y: yRollo + a.y / 10, r: a.r / 10 });
    for (const c of corte.circulos ?? []) circulosRollo.push({ ...c, x: c.x / 10, y: yRollo + c.y / 10, r: c.r / 10 });
    for (const original of textosCorte) {
      const t = { ...original };
      delete t.deOpcion;
      // En faldones, el rótulo común va arriba y dentro de cada pieza queda su letra.
      if (piezasEnteras && [opcion.material, NOMBRE_CRISTAL_FALDON].includes(t.valor)) continue;
      // Los números de unión van en ROTULADOR y de 1 cm, como en el DXF de corte. Los rótulos, del tamaño del DXF de corte,
      // que ya los ajusta a su pieza (Iván, 24/10/2026: más grandes).
      T.push({ ...t, capa: t.capa === 'ROTULADOR' ? 'ROTULADOR' : 'texto', x: t.x / 10,
        y: yRollo + (altura.has(original) ? anchoRollo + altura.get(original) : t.y / 10), h: t.h / 10, ...cabecera(t) });
    }
    // Solo se habla de opciones cuando hay dos; "con sacos" solo si de verdad lleva sacos.
    const conSacos = sacosStock.length ? ' · CON SACOS' : '';
    const titulo = opcion.manual ? 'CORTE A MANO' : piezasEnteras
      ? (tituloCristal ? `CRISTAL · ROLLO ${anchoRollo}` : opcion.material)
      : tituloCristal ? `${tituloCristal} · ${metros(opcion.largo)} M`
      : !trozoSeparado ? `CORTE${conSacos} · ${metros(opcion.largoMaterial ?? opcion.largo)} M${opcion.repeticiones > 1 ? ` · REPETIR X${opcion.repeticiones}` : ''}`
      : opcion.dibujo ? null : rotulosOpcion(opcion, i)[0];
    // En «cotas»: se imprime, pero no va a la máquina. Con dos opciones, el rótulo de arriba ya dice cuál es y sus metros.
    if (titulo) texto(titulo, largoTotal / 2, yRollo + altoTitulo, 14, 0, piezasEnteras ? 'texto' : 'cotas', anchoRotulo * 0.98);
    // Hasta la onda de la bamba, sin el centímetro que se tira por encima.
    const tope = (p) => p.y + p.hueco - (p.onda && p.volteada && !p.girada ? HOLGURA_ONDA_MM : 0);
    const usadoOpcion = (opcion.sinAnidar ? opcion.altoTrazado : Math.max(...opcion.colocadas.map(tope))) / 10;
    // Agarrada a la columna de la pieza que llega más arriba, para medir bordes de verdad.
    const alta = opcion.sinAnidar ? 0 : opcion.colocadas.reduce((p, q) => (tope(q) > tope(p) ? q : p)).x / 10;
    // Cotas del corte grandes, que se lean al imprimir (Iván, 22/10/2026, como en las puertas).
    if (piezasEnteras) {
      for (const p of opcion.posiciones) {
        const x = p.x / 10, largo = p.largo / 10, alto = p.alto / 10;
        cota('cotas', x, yRollo, x + largo, yRollo, largo, -25, 'XERA 20');
        cota('cotas', x, yRollo, x, yRollo + alto, alto, -23, 'XERA 20');
      }
    } else if (!opcion.manual) {
      cota('cotas', alta, yRollo, alta, yRollo + usadoOpcion, usadoOpcion, (conAire ? -45 : -30) - alta, 'XERA 20');
      cota('cotas', 0, yRollo, opcion.largo / 10, yRollo, opcion.largo / 10, conAire ? -45 : -25, 'XERA 20');
    }
    // El cristal de la cortina, cerca de su lona: con 2,8 m el recuadro CORTE quedaba casi vacío y en el panel Corte
    // de la web todo salía pequeño y separado (Iván, 15/12/2026).
    const siguiente = rollos[i + 1];
    // Con dos opciones, cada rollo va en su ventana de la hoja y el cristal necesita el hueco entero.
    yRollo -= siguiente?.titulo && !piezasEnteras && !trozoSeparado ? siguiente.anchoRollo + HUECO_CRISTAL : anchoRollo + 280;
  }
  const largoRollo = corteRollo.largo / 10;
  // Ancho real que ocupan las piezas, no el del rollo (Iván).
  const usado = (corteRollo.sinAnidar ? corteRollo.altoTrazado : Math.max(...colocadas.map((p) => p.y + p.hueco))) / 10;
  const caja = (ls, ts, qs, arcos = []) => {
    const puntos = ls.flatMap(l => [[l.x1, l.y1], [l.x2, l.y2]]);
    for (const a of arcos) {
      for (const angulo of [a.desde, a.hasta, ...[0, 90, 180, 270, 360].filter(v => v >= a.desde && v <= a.hasta)]) {
        const rad = angulo * Math.PI / 180;
        puntos.push([a.x + a.r * Math.cos(rad), a.y + a.r * Math.sin(rad)]);
      }
    }
    for (const t of ts) {
      const mitad = anchoArial(t.valor, t.h) / 2;
      puntos.push([t.x - (t.giro ? t.h : mitad), t.y - (t.giro ? mitad : t.h)], [t.x + (t.giro ? t.h : mitad), t.y + (t.giro ? mitad : t.h)]);
    }
    // Las cotas del corte, con el sitio de su texto a los dos lados de la línea.
    for (const q of qs) puntos.push(...(q.giro ? [[q.d - 16, q.y1], [q.d + 16, q.y2]] : [[q.x1, q.d - 16], [q.x2, q.d + 16]]));
    return { x0: Math.min(...puntos.map(p => p[0])) - 10, x1: Math.max(...puntos.map(p => p[0])) + 10,
      y0: Math.min(...puntos.map(p => p[1])) - 10, y1: Math.max(...puntos.map(p => p[1])) + 10 };
  };
  // El corte del cristal, en azul, como en puertas: el color no va a la máquina, solo cuenta la capa.
  const desdeCristales = cristales.length ? tramosRollo.at(-cristales.length)?.L ?? L.length : L.length;
  for (const l of L.slice(desdeCristales)) if (l.capa === 'DISCO1') l.color = AZUL_VENTANA;
  const zonaCorte = caja(L.slice(desde.L), T.slice(desde.T), Q.slice(desde.Q), A);
  const zonasRollo = tramosRollo.map((a, i) => {
    const b = tramosRollo[i + 1] ?? { L: L.length, T: T.length, Q: Q.length, A: A.length };
    return caja(L.slice(a.L, b.L), T.slice(a.T, b.T), Q.slice(a.Q, b.Q), A.slice(a.A, b.A));
  });

  // A metros y lejos del origen, en diagonal (Iván: no pegado a los ejes X e Y del CAD).
  const m = (v) => v / 100;
  const px = (v) => m(v) + ORIGEN_M, py = (v) => m(v) + ORIGEN_M;
  const zona = (z) => ({ x0: px(z.x0), y0: py(z.y0), x1: px(z.x1), y1: py(z.y1) });
  // El corte, a la derecha del toldo y alineado arriba, con los recuadros pegados: al abrir el DWG está todo ordenado.
  const enM = (z) => ({ x0: z.x0 / 100, x1: z.x1 / 100, y0: z.y0 / 100, y1: z.y1 / 100 });
  const [dx, dy] = [toldos.x1 + separacionCorte(enM(toldos), enM(zonaCorte)) * 100 - zonaCorte.x0, toldos.y1 - zonaCorte.y1];
  const convertir = (ls, ps, ts, qs, ox = 0, oy = 0) => ({
    lineas: ls.map((l) => ({ ...l, x1: px(l.x1 + ox), y1: py(l.y1 + oy), x2: px(l.x2 + ox), y2: py(l.y2 + oy) })),
    polilineas: ps.map((p) => ({ ...p, puntos: p.puntos.map(([a, b]) => [px(a + ox), py(b + oy)]) })),
    textos: ts.map((t) => ({ ...t, valor: t.literal ? String(t.valor) : String(t.valor).toUpperCase(), x: px(t.x + ox), y: py(t.y + oy), h: m(t.h),
      ...(t.anchoPieza ? { anchoPieza: m(t.anchoPieza) } : {}) })),
    cotas: qs.map((q) => ({ ...q, x1: px(q.x1 + ox), y1: py(q.y1 + oy), x2: px(q.x2 + ox), y2: py(q.y2 + oy), d: q.giro ? px(q.d + ox) : py(q.d + oy),
      ...(q.posicionTexto ? { posicionTexto: [px(q.posicionTexto[0] + ox), py(q.posicionTexto[1] + oy)] } : {}),
      ...(q.alineada ? { desvio: m(q.desvio) } : {}) }))
  });
  const curva = (a, ox = 0, oy = 0) => ({ ...a, x: px(a.x + ox), y: py(a.y + oy), r: m(a.r) });
  return {
    capas: CAPAS,
    ...convertir(L.slice(0, desde.L), P.slice(0, desde.P), T.slice(0, desde.T), Q.slice(0, desde.Q)),
    arcos: arcosAlzado.map(a => curva(a)), circulos: circulosAlzado.map(c => curva(c)),
    sombreados: S.map((s) => ({ ...s, puntos: s.puntos.map(([a, b]) => [px(a), py(b)]) })),
    corte: { ...convertir(L.slice(desde.L), P.slice(desde.P), T.slice(desde.T), Q.slice(desde.Q), dx, dy),
      arcos: A.map(a => curva(a, dx, dy)), circulos: circulosRollo.map(c => curva(c, dx, dy)) },
    zonas: { toldos: zona(toldos), corte: zona({ x0: zonaCorte.x0 + dx, x1: zonaCorte.x1 + dx, y0: zonaCorte.y0 + dy, y1: zonaCorte.y1 + dy }),
      cortes: zonasRollo.map((z) => zona({ x0: z.x0 + dx, x1: z.x1 + dx, y0: z.y0 + dy, y1: z.y1 + dy })) },
    // Cada presentación con su nombre («TOLDO A», «TOLDOS C, D + E») y sus OF en el cajetín; el corte, en todas.
    hojas: dibujos.map((h, i) => {
      const letras = [...new Set(h.toldos.map((t) => t.letra))];
      const tipo = h.toldos.every((t) => t.faldon) ? 'FALDÓN' : h.toldos.every((t) => t.embudo) ? 'EMBUDO' : h.toldos.every((t) => t.solapas) ? 'SOLAPA' : h.toldos.every((t) => t.cortina) ? 'CORTINA' : 'TOLDO';
      return {
        nombre: letras.length === 1 ? `${tipo} ${letras[0]}` : `${tipo}S ${letras.slice(0, -1).join(', ')} + ${letras.at(-1)}`,
        // El embudo ya cuenta sus notas y cotas en el ancho: sin tanto margen se ve más grande.
        zona: zona({ x0: h.x0 - (tipo === 'EMBUDO' ? 10 : 60), x1: h.x1 + (tipo === 'EMBUDO' ? 10 : 60), y0: basePlano(h.toldos), y1: arriba(h.T, h.Q) }),
        cajetin: { OF: [...new Set(h.toldos.map((t) => t.of))].join(' / '), HOJA: `${i + 1}/${dibujos.length}` }
      };
    }),
    anchoRollo, usado,
    largoRollo,
    sacos: sacosStock.length
  };
}

/**
 * Alzado de una cortina como los ejemplos base de Iván (22/10/2026): corte (DISCO1), terminado (rosa),
 * rotulador y sus textos; con ventana, las bandas, los laterales y el cristal despiezados; la bamba debajo.
 * Las cotas impresas son las terminadas; las de corte van en la capa que no se imprime. Devuelve su ancho.
 */
function alzadoCortina(t, piezas, x0, { linea, rect, texto, cota, mini, S, circulosAlzado }) {
  const R = REGLAS_CORTINA, c = t.cortina, F = t.frenteTela;
  const W = F + 2 * R.bastillaLado, et = c.abajo === 'ET';
  const [cx0, cx1] = [x0, x0 + W], [fx0, fx1] = [x0 + R.bastillaLado, x0 + W - R.bastillaLado], cx = x0 + W / 2;
  const [xDer, xIzq] = [cx1 + 35, cx0 - 35];
  const n = (v) => Math.round(v * 10) / 10;
  // Globo numerado de plano técnico; con `punta`, su línea de referencia acaba en una flecha rellena.
  const globo = (numero, x, y, punta) => {
    circulosAlzado.push({ capa: 'cotas', x, y, r: RADIO_GLOBO });
    texto(numero, x, y, 7.5, 0, 'texto', 0, true);
    if (!punta) return;
    const d = Math.hypot(punta[0] - x, punta[1] - y), [ux, uy] = [(punta[0] - x) / d, (punta[1] - y) / d];
    const [bx, by] = [punta[0] - ux * 5, punta[1] - uy * 5];
    linea('cotas', x + ux * RADIO_GLOBO, y + uy * RADIO_GLOBO, bx, by);
    S.push({ capa: 'cotas', solido: true, puntos: [[bx - uy * 1.2, by + ux * 1.2], [bx + uy * 1.2, by - ux * 1.2], punta] });
  };
  const bamba = piezas.find((p) => p.nombre.includes('BAMBA'));
  const altoBamba = bamba ? bamba.alto / 10 : 0;
  if (bamba) {
    const union = et ? R.bambaUnionEt : R.bambaUnionVarilla;
    const terminada = altoBamba - union - R.bambaBastilla;
    rect('DISCO1', cx0, 0, cx1, altoBamba);
    rect('referencias', fx0, R.bambaBastilla, fx1, R.bambaBastilla + terminada);
    // Con E.T. la bamba va soldada, sin varilla ni raya (Iván, 22/12/2026).
    if (!et) linea('ROTULADOR', fx0, altoBamba - union - R.marcaVarilla, fx1, altoBamba - union - R.marcaVarilla);
    texto(t.letra, cx, R.bambaBastilla + (terminada - (et ? 0 : R.marcaVarilla)) / 2, 15);
    texto('B.N(3)', cx, -12, 10, 0, 'texto', F * 0.9);
    // Tumbado, entre las dos líneas de la cota: de pie no cabe en lo alto de la bamba y saltaba fuera con un enlace.
    const centroTerminado = R.bambaBastilla + terminada / 2;
    for (const xl of [cx0 - 22, cx1 + 22]) texto('B.N(4)', xl, centroTerminado, 10);
    cota('cotas', fx1, R.bambaBastilla, fx1, R.bambaBastilla + terminada, n(terminada), xDer + 12 - fx1);
    cota('vent-pre-noimpr', cx0, 0, cx0, altoBamba, n(altoBamba), xIzq - cx0);
    if (t.soloBamba) {
      texto(t.of, cx, altoBamba + 35, 20, 0, 'texto', F * 0.8);
      cota('cotas', cx0, altoBamba, cx1, altoBamba, W, 90);
      return W;
    }
    if (!et) texto(VARILLA_ABAJO, cx, altoBamba + 10, 10, 0, 'texto', F * 0.9);
  }

  // Cuerpo: arriba la varilla negra (o blanca / B.N.(4,5) en cambio de tela); abajo la varilla blanca o la E.T.
  const remachado = c.arriba === 'REMACHADO';
  const arriba = remachado ? R.bastillaRemachado : R.varillaArriba;
  const tube = curtainEtTube(c);
  const nombre = tube.name.replace('Ø', '%%C');
  const abajo = et ? tube.increase : R.varillaAbajo;
  const yc0 = altoBamba ? altoBamba + (et ? HUECO_TIRA_ET : HUECO_TIRA) : 0;
  const yc1 = yc0 + t.caidaTela - (t.bamba > 0 ? t.bamba + 5 : 0);
  const [yf0, yf1] = [yc0 + abajo, yc1 - arriba];
  rect('DISCO1', cx0, yc0, cx1, yc1);
  rect('referencias', fx0, yf0, fx1, yf1);
  if (!remachado) linea('ROTULADOR', fx0, yf1 - R.marcaVarilla, fx1, yf1 - R.marcaVarilla);
  const marcaY = et ? yc0 + tube.mark : yf0 + R.marcaVarilla;
  linea('ROTULADOR', fx0, marcaY, fx1, marcaY);
  texto(remachado ? 'REMACHADO · B.N.(4,5)' : c.cambio ? VARILLA_ABAJO : VARILLA_TOLDO, cx, yc1 + 10, 10, 0, 'texto', F * 0.9);
  if (et) {
    linea('ejes', cx0, yc0 + tube.line, cx1, yc0 + tube.line);
    texto('E.T' + (tube.name.startsWith('Ø') ? '' : ' ') + nombre, cx, yc0 - 9, 10, 0, 'texto', F * 0.9);
    // Con bamba, en el orden del taller (Iván, 22/12/2026): primero ella por el derecho, en la raya indicada, y después la
    // E.T. por el revés, en la de rotulador. Un globo numerado señala cada raya con su flecha y encabeza su paso.
    if (bamba || t.bambaAparte) {
      const paso = { anchoPieza: W + 25, centrado: false, ancla: 4 };
      texto(`DERECHO: MARCAR A ${tube.line.toLocaleString('es-ES')} CM DEL CORTE Y SOLDAR LA BAMBA`, cx0 + 17, yc0 - 31, 7.5, 0, 'texto', W, false, paso);
      texto('REVÉS: SOLDAR LA E.T. ' + nombre + ' EN LA MARCA DE ROTULADOR', cx0 + 17, yc0 - 56, 7.5, 0, 'texto', W, false, paso);
      globo('1', cx0 + RADIO_GLOBO, yc0 - 31);
      globo('2', cx0 + RADIO_GLOBO, yc0 - 56);
      globo('1', cx0 - 22, yc0 + tube.line + 18, [cx0, yc0 + tube.line]);
      globo('2', cx1 + 22, marcaY + 18, [fx1, marcaY]);
    } else texto(`MARCAR ${tube.line.toLocaleString('es-ES')} CM POR EL DERECHO (MEDIDA LONA CORTADA) Y SOLDAR`, cx, yc0 - 26, 7.5, 0, 'texto', W, false, { anchoPieza: W });
  } else texto(VARILLA_ABAJO, cx, yc0 - 10, 10, 0, 'texto', F * 0.9);

  const cuerpos = piezas.filter((p) => !p.nombre.includes('BAMBA'));
  const empate = !c.ventana && cuerpos.length > 1;
  const etiquetaVelcro = c.etiquetaVelcro || 'VELCRO SUAVE (5) BLANCO POR DERECHO';
  const lateral = empate ? 'AL CORTE' : c.laterales === 'VELCRO'
    ? `B.N(4) · ${etiquetaVelcro}${c.alturaVelcro ? ` HASTA ${n(c.alturaVelcro)}` : ''}` : 'B.N(4)';
  for (const xl of [cx0 - 10, cx1 + 10]) texto(lateral, xl, (yc0 + yc1) / 2, 10, 90, 'texto', (yc1 - yc0) * 0.85);
  // El velcro dibujado en cada lateral, pegado por dentro a la raya rosa del terminado y desde abajo hasta su alto;
  // rayado el suave y relleno el bravo, como en la plantilla de puertas (Iván, 27/10/2026).
  if (!empate && c.laterales === 'VELCRO') {
    const ancho = c.velcro?.ancho ?? 5;
    const yv1 = Math.min(yf1, c.alturaVelcro ? yf0 + c.alturaVelcro : yf1);
    for (const xv of [fx0, fx1 - ancho]) {
      const puntos = [[xv, yf0], [xv + ancho, yf0], [xv + ancho, yv1], [xv, yv1]];
      rect('referencia-1', xv, yf0, xv + ancho, yv1);
      S.push({ capa: 'referencia-1', puntos, solido: !!c.velcro?.bravo });
    }
  }
  const unidades = t.unidades > 1 ? [`${t.unidades} UDS`] : [];
  // Uniones de una pieza (mm desde su esquina de abajo a la izquierda) puestas en el alzado.
  const uniones = (p, ox, oy) => (p.uniones ?? []).forEach((u) => mini(u.valor, ox + u.u / 10, oy + u.v / 10));
  const rotulos = (lineas, xm, ym, h) => lineas.forEach((v, k) => texto(v, xm, ym + ((lineas.length - 1) / 2 - k) * h * 1.7, h, 0, 'texto', F * 0.8));

  if (c.ventana) {
    const { alto: V, esquina: e, desdeAbajo: D } = c.ventana;
    const [yh0, yh1] = [yf0 + D, yf0 + D + V];
    const s = R.solapeCristal, lado = e + R.bastillaLado;
    // Las bandas se cortan en el borde del hueco; los laterales y el cristal solapan 2 en ellas.
    linea('DISCO1', cx0, yh0, cx1, yh0);
    linea('DISCO1', cx0, yh1, cx1, yh1);
    rect('DISCO1', cx0, yh0 - s, cx0 + lado, yh1 + s);
    rect('DISCO1', cx1 - lado, yh0 - s, cx1, yh1 + s);
    const [gx0, gx1] = [fx0 + e - s, fx1 - e + s];
    const azul = { color: AZUL_VENTANA };
    rect('ejes', gx0, yh0 - s, gx1, yh1 + s, azul);
    const tramos = piezasCortina(t).cristal;
    let xt = gx0;
    tramos.slice(0, -1).forEach((p) => {
      xt += p.largo / 10;
      linea('ejes', xt - R.empate, yh0 - s, xt - R.empate, yh1 + s, azul);
      linea('ejes', xt, yh0 - s, xt, yh1 + s, azul);
      texto(`EMPATE ${R.empate} CM`, xt + 8, (yh0 + yh1) / 2, 10, 90, 'texto', V * 0.85);
      xt -= R.empate;
    });
    const [a1, a2, a3, a4] = cuerpos;
    uniones(a1, cx0, yc0); uniones(a2, cx0, yh1); uniones(a3, cx0, yh0 - s); uniones(a4, cx1 - lado, yh0 - s);
    // Como el alzado a mano de AR2605193 (Iván, 23/10/2026): las bandas solo con su nombre y en el cristal cuántas
    // cortinas iguales son, en grande; la OF va en el cajetín.
    texto(a2.nombre, cx, (yh1 + yf1) / 2, 15);
    texto(a1.nombre, cx, (yf0 + yh0) / 2, 15);
    texto(a3.nombre, cx0 + lado / 2, (yh0 + yh1) / 2, 8, 90);
    texto(a4.nombre, cx1 - lado / 2, (yh0 + yh1) / 2, 8, 90);
    texto(`X${t.unidades ?? 1}`, cx, (yh0 + yh1) / 2, 25, 0, 'texto', (gx1 - gx0) * 0.8);
    // Impresas: frente, alto y cadena de la derecha; los laterales de la ventana.
    cota('cotas', fx1, yh1, fx1, yf1, n(yf1 - yh1), xDer - fx1);
    cota('cotas', fx1 - e, yh0, fx1 - e, yh1, n(V), xDer - fx1 + e);
    cota('cotas', fx1, yf0, fx1, yh0, n(D), xDer - fx1);
    cota('cotas', fx0, yh1, fx0 + e, yh1, n(e), 25);
    cota('cotas', fx1 - e, yh1, fx1, yh1, n(e), 25);
    // De corte: las bandas y el cristal.
    cota('vent-pre-noimpr', cx0, yh1, cx0, yc1, n(yc1 - yh1), xIzq + 15 - cx0);
    cota('vent-pre-noimpr', cx0, yc0, cx0, yh0, n(yh0 - yc0), xIzq + 15 - cx0);
    cota('vent-pre-noimpr', gx0, yh0 - s, gx1, yh0 - s, n(gx1 - gx0), 12 + s);
  } else if (empate) {
    // Paño de abajo del ancho del rollo y el resto arriba (Q-CP02), con el empate y el aumento para escuadrar.
    let y = yc0;
    cuerpos.forEach((p, k) => {
      const alto = p.alto / 10;
      uniones(p, cx0, y);
      if (k === 0) rotulos([p.nombre, t.of, ...unidades, 'TIENE AUMENTO PARA ESCUADRAR'], cx, y + alto / 2, 15);
      else texto(p.nombre, cx, y + alto / 2, 15);
      if (k < cuerpos.length - 1) {
        const yu = y + alto;
        linea('ejes', cx0, yu - R.empate, cx1, yu - R.empate);
        linea('ejes', cx0, yu, cx1, yu);
        texto(`EMPATE EN HORIZONTAL · ${R.empate} CM`, cx, yu - R.empate - 8, 10, 0, 'texto', F * 0.8);
        y = yu - R.empate;
      }
    });
  } else rotulos([t.letra, t.of, ...unidades], cx, (yc0 + yc1) / 2, 15);

  cota('cotas', fx0, yf1, fx1, yf1, n(F), yc1 + 30 - yf1);
  cota('vent-pre-noimpr', cx0, yc1, cx1, yc1, n(W), 50);
  cota('cotas', fx1, yf0, fx1, yf1, n(yf1 - yf0), xDer + 15 - fx1);
  cota('vent-pre-noimpr', cx0, yc0, cx0, yc1, n(yc1 - yc0), xIzq - cx0);
  return W;
}

// En FALDON.dwg la flecha sale del centro de la segunda línea hacia la marca de la tira.
function indicarTira(marcar, [a, b], [c, d], normal) {
  const punto = ([u, v], d, ancho = 0) => [u + normal[0] * d + normal[1] * ancho, v + normal[1] * d - normal[0] * ancho];
  const centro = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2];
  const trazo = (p, q) => marcar('referencia-1', p, q);
  marcar('marca', a, b);
  trazo(c, d);
  const cuello = punto(centro, -1), punta = punto(centro, -3);
  trazo(centro, cuello);
  for (const lado of [-1, 1]) {
    const ala = punto(centro, -1, lado);
    trazo(cuello, ala);
    trazo(ala, punta);
  }
}

// Convenciones de FALDON.dwg para los laterales, en cm del modelo.
function detalleAlzadoLateral(f, g, x, punta, { linea, texto, cota, contorno }) {
  const [pi, pd, sd, si] = g.terminado;
  const derecha = f.mano === 'MFD', sentido = derecha ? -1 : 1;
  const paredBajo = g.recorteAbajo?.[0] ?? (derecha ? pd : pi);
  const paredAlto = [paredBajo[0], g.recorte?.y ?? (derecha ? sd[1] : si[1])];
  const delanteBajo = derecha ? pi : pd, delanteAlto = derecha ? si : sd;
  const superior = derecha ? [si, punta ?? sd] : [punta ?? si, sd];
  const { carga, alcance } = cotasLateral(f);
  const acotar = (a, b, medida, separacion, estilo = 'XERAL', direccion) =>
    cota('cotas', x + a[0], a[1], x + b[0], b[1], medida, separacion, estilo, direccion);
  const marcar = (capa, a, b) => linea(capa, x + a[0], a[1], x + b[0], b[1]);
  const rotulo = (valor, a, b, margen, fraccion = 0.5, posicionFija = false) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], largo = Math.hypot(dx, dy);
    if (!largo) return;
    const angulo = Math.atan2(dy, dx) * 180 / Math.PI;
    const giro = dx === 0 ? 90 : angulo > 90 ? angulo - 180 : angulo < -90 ? angulo + 180 : angulo;
    texto(valor, x + a[0] + dx * fraccion - dy / largo * margen, a[1] + dy * fraccion + dx / largo * margen,
      7, giro, 'texto', largo * 0.88, posicionFija);
  };
  const nombre = (borde) => {
    const remate = f.remates[borde];
    return etiquetaRemate(remate.tipo === 'BN_TIRA' ? { ...remate, tipo: 'BN' } : remate).replace('E.T. FALDÓN', 'E.T.FALDÓN');
  };
  const [a, b] = superior;
  rotulo(nombre('arriba'), a, b, 16);

  // AR2603365: el saliente desplaza el pie de la diagonal respecto a la pared.
  const { tornillo } = g;
  const paredObra = paredBajo[0] - sentido * f.saliente;
  marcar('vent-pre-noimpr', [paredObra, tornillo[1]], tornillo);
  const acotarDiagonal = (d, separacion) => {
    const inicio = [paredBajo[0] + sentido * d.x, delanteBajo[1] + d.y];
    marcar('vent-pre-noimpr', inicio, tornillo);
    // Acotar de izquierda a derecha mantiene legible el número en las dos manos.
    const [p, q] = derecha ? [tornillo, inicio] : [inicio, tornillo];
    acotar(p, q, d.medida, separacion, 'XERAL', 'alineada').deObra = true;
  };
  const tangente = tangenteCentroACentro(f);
  if (tangente) acotarDiagonal(tangente, 32);
  const diagonales = diagonalesLateral(f);
  // Las dos cotas quedan a ambos lados de las rayas, según su origen geométrico.
  const inclinacion = d => Math.atan2(carga - d.y, alcance - d.x);
  const superiorDiagonal = diagonales.toSorted((a, b) => inclinacion(a) - inclinacion(b))[0];
  for (const d of diagonales) acotarDiagonal(d, d === superiorDiagonal && diagonales.length > 1 ? 13 : -13);

  const eje = g.tubo ? [g.tubo.x, g.tubo.y] : paredAlto;
  const aMedida = g.tubo && f.encuentroTubo === 'PEDIDO';
  if (aMedida) acotar(paredBajo, paredAlto, paredAlto[1] - paredBajo[1], -29 * sentido);
  acotar(paredBajo, eje, eje[1] - paredBajo[1], (aMedida ? -46 : -38) * sentido, 'XERAL', 'vertical');
  if (g.tubo) {
    const { x: u, y: v, r } = g.tubo;
    const separacion = Math.abs(u - paredAlto[0]);
    if (separacion > 0) acotar(paredAlto, eje, separacion, v + 18 - paredAlto[1], 'XERAL 5');
    if (f.encuentroTubo === 'ESTANDAR') {
      const borde = u + sentido * r;
      acotar([borde, v], [g.recorte.x, v], Math.abs(g.recorte.x - borde), 18, 'XERAL 5');
      acotar(paredAlto, [u, v - r], v - r - paredAlto[1], -19 * sentido, 'XERAL 5', 'vertical');
    }
  }
  const avance = delanteAlto[0] - delanteBajo[0];
  acotar(delanteBajo, tornillo, carga, avance + 48 * sentido, 'XERAL', 'vertical');
  if (delanteAlto[1] > tornillo[1] + 1e-6) {
    acotar(tornillo, delanteAlto, delanteAlto[1] - tornillo[1], 48 * sentido, 'XERAL 5', 'vertical');
  }
  rotulo(nombre('pared'), ...(derecha ? [paredBajo, paredAlto] : [paredAlto, paredBajo]), -15);
  rotulo(nombre('delante'), ...(derecha ? [tornillo, delanteBajo] : [delanteBajo, tornillo]), -14);
  if (f.remates.pared.tipo === 'BN_TIRA') {
    const dosDiagonales = diagonales.length === 2;
    const nivel = (paredAlto[1] - paredBajo[1]) * (dosDiagonales ? 0.184 : 0.17);
    texto('T.O', x + paredBajo[0] + sentido * (dosDiagonales ? 13 : 16), paredBajo[1] + nivel, 7, 0, 'texto', 0, true);
  }

  const bajo = g.recorteAbajo ? (derecha ? [pi, g.recorteAbajo[2]] : [g.recorteAbajo[2], pd]) : [pi, pd];
  rotulo(nombre('abajo'), ...bajo, -14);
  const nivelAncho = Math.min(paredBajo[1], delanteBajo[1]) - (g.recorteAbajo ? 42 : 30);
  acotar(paredBajo, delanteBajo, g.referenciaDer - g.referenciaIzq, nivelAncho - paredBajo[1]);
  const [pasoPared, pasoAlto, pasoBajo] = g.recorteAbajo ?? [];
  if (pasoPared) {
    acotar(pasoPared, pasoAlto, f.recorteAbajo.ancho, -f.recorteAbajo.alto - 20, 'XERAL 5');
    acotar(pasoBajo, pasoAlto, f.recorteAbajo.alto, -12 * sentido, 'XERAL 5');
  }

  const xFrente = delanteBajo[0], yBajo = delanteBajo[1];
  const cadena = (a, b, valor) => acotar(a, b, valor, delanteAlto[0] + sentido * 23 - a[0], 'XERAL', 'vertical');
  const conOreja = f.remates.abajo.tipo === 'BN_TIRA' && f.remates.abajo.tiraConOreja;
  const pendiente = (pd[1] - pi[1]) / (pd[0] - pi[0]);
  if (conOreja) {
    const factor = Math.hypot(1, pendiente);
    const deltaOreja = ALTURA_OREJA_CM * factor;
    // Intersección de las dos paralelas al bajo con el frente inclinado.
    const paralela = distancia => {
      const subida = distancia * factor;
      const extremos = pasoPared && f.recorteAbajo.alto >= subida ? bajo : [pi, pd];
      const t = subida / (carga - avance * pendiente);
      return extremos.map(([u, v]) => u === xFrente
        ? [u + avance * t, v + carga * t] : [u, v + subida]);
    };
    const raya = paralela(ALTURA_OREJA_CM);
    indicarTira(marcar, raya, paralela(ALTURA_OREJA_CM + 7.5), [-pendiente / factor, 1 / factor]);
    const posicion = diagonales.length === 2 ? 0.79 : derecha && diagonales.length ? 0.72 : 0.66;
    rotulo(`T.ORELLA (${g.ollaosPorTira.abajo} OLLADOS)`, ...raya, derecha && diagonales.length ? 12 : 16, derecha ? 1 - posicion : posicion, true);
    acotar(delanteBajo, [xFrente, yBajo + deltaOreja], deltaOreja, 18 * sentido, 'XERAL 5');
  }
  if (f.remates.abajo.tipo === 'BN_TIRA' && !conOreja) rotulo('T.O', ...bajo, 20);

  if (g.ventana) {
    const [[izq, suelo], [der], [, techo]] = g.ventana;
    const s = (g.cristal.ancho - (der - izq)) / 2;
    contorno('marca', g.ventana, { color: AZUL_VENTANA });
    contorno('ejes', [[izq - s, suelo - s], [der + s, suelo - s], [der + s, techo + s], [izq - s, techo + s]],
      { tipoLinea: 'JIS_02_1.0', escalaLinea: 0.035, color: AZUL_VENTANA });
    // En el frente inclinado el margen horizontal se mide al pie del hueco.
    const nivel = avance ? suelo : techo;
    const margen = avance ? -12 : (Math.abs(techo + 13 - tornillo[1]) < 4 ? 7 : 13);
    acotar([izq - f.ventana.izquierda, nivel], [izq, nivel], f.ventana.izquierda, margen);
    acotar([der, nivel], [der + f.ventana.derecha, nivel], f.ventana.derecha, margen);
    const xVentana = derecha ? izq : der;
    cadena([xVentana, suelo], [xVentana, techo], f.ventana.alto);
    if (suelo > yBajo) cadena(delanteBajo, [xVentana, suelo], suelo - yBajo);
  }
  return Math.max(g.caja.ancho, tornillo[0], paredObra);
}

function alzadoFaldon(t, x, { linea, P, texto, cota, arcosAlzado, circulosAlzado }) {
  const f = t.faldon;
  const g = geometriaFaldon(f, { esPvc: t.esPvc });
  const { ancho, alto } = g.caja;
  const { ancho: frente, izq, der } = medidasTerminado(f);
  const esLateral = f.tipo === 'LATERAL';
  const derecha = f.mano === 'MFD';
  const reservaIzquierda = esLateral && !derecha ? Math.max(0, f.saliente - g.referenciaIzq) : 0;
  x += reservaIzquierda;
  const xDer = x + ancho;
  const [pi, pd, sd, si] = g.terminado;
  const contorno = (capa, puntos, estilo = {}) =>
    P.push({ capa, puntos: puntos.map(([a, b]) => [x + a, b]), cerrada: true, ...estilo });

  const bajoTerminado = !g.recorteAbajo ? [pi, pd] : derecha
    ? [pi, ...g.recorteAbajo.toReversed()] : [...g.recorteAbajo, pd];
  let punta = null;
  const estiloTerminado = esLateral ? {} : { tipoLinea: 'JIS_02_1.0', escalaLinea: 0.06 };
  if (g.recorte) {
    const { x: xr, y: yr } = g.recorte;
    const pared = [derecha ? sd[0] : si[0], yr];
    punta = [xr, si[1] + (sd[1] - si[1]) * (xr - si[0]) / (sd[0] - si[0])];
    // Si cabe el radio en el terminado, la curva del corte cierra ambos contornos.
    const comun = g.arco && g.arco.y <= punta[1];
    const horizontal = [comun ? g.arco.x : xr, yr];
    const vertical = [xr, comun ? g.arco.y : yr];
    const pasoCarga = (derecha ? pi[0] !== si[0] : pd[0] !== sd[0]) ? [g.tornillo] : [];
    const puntos = derecha
      ? [horizontal, pared, ...bajoTerminado.toReversed(), ...pasoCarga, si, punta, vertical]
      : [vertical, punta, sd, ...pasoCarga, ...bajoTerminado.toReversed(), pared, horizontal];
    contorno('referencias', comun ? puntos : puntos.slice(0, -1), { ...estiloTerminado, cerrada: !comun });
  } else contorno('referencias', [...bajoTerminado, sd, si], estiloTerminado);
  if (g.arco) {
    g.corte.forEach(([a, b], i) => {
      if (i === g.saltoArco) return;
      const [c, d] = g.corte[(i + 1) % g.corte.length];
      linea('corte', x + a, b, x + c, d);
    });
    arcosAlzado.push({ ...g.arco, x: x + g.arco.x, capa: 'corte' });
  } else contorno('corte', g.corte);
  if (g.tubo) circulosAlzado.push({ ...g.tubo, x: x + g.tubo.x, capa: esLateral ? 'marca' : 'ROTULADOR' });
  if (f.encuentroTubo === 'PEDIDO' && g.recorte) {
    const pared = f.mano === 'MFD' ? g.referenciaDer : g.referenciaIzq;
    cota('cotas', x + pared, g.recorte.y, x + g.recorte.x, g.recorte.y, f.anchoEncuentro, -14, 'XERAL 5');
    cota('cotas', x + g.recorte.x, g.recorte.y, x + g.recorte.x, g.recorte.eje, f.bajadaEncuentro, derecha ? -13 : 13, 'XERAL 5');
  }
  for (const l of [...g.rayas, ...(g.puerta ?? [])]) linea(esLateral ? 'marca' : 'ROTULADOR', x + l.x1, l.y1, x + l.x2, l.y2);

  const anchoAlzado = esLateral ? detalleAlzadoLateral(f, g, x, punta, { linea, texto, cota, contorno }) : ancho;
  if (!esLateral) {
    // Entre el borde y su cota va el nombre del remate: la cota, a 24 cm para que no lo pise (Iván, 22/12/2026).
    cota('cotas', x + g.referenciaIzq, pi[1], x + g.referenciaDer, pd[1], frente, -24 - pi[1]);
    cota('cotas', x + pi[0], pi[1], x + si[0], pi[1] + izq, izq, -27);
    cota('cotas', x + pd[0], pd[1], x + sd[0], pd[1] + der, der, 27);
    cota('cotas', x, alto, xDer, alto, ancho, 24);
    cota('cotas', x, 0, x, alto, alto, -49);
    const lados = ['abajo', 'derecha', 'arriba', 'izquierda'];
    for (const [i, lado] of lados.entries()) {
      const [a, b] = [g.terminado[i], g.terminado[(i + 1) % lados.length]];
      const horizontal = i % 2 === 0;
      const extremo = horizontal ? i === 0 ? -1 : 1 : i === 1 ? 1 : -1;
      const cx = x + (a[0] + b[0]) / 2 + (horizontal ? 0 : extremo * 12);
      const cy = horizontal ? (i === 0 ? 0 : alto) + extremo * 10 : (a[1] + b[1]) / 2;
      // En un renglón mientras quepa en su lado: partido, el segundo renglón se iba encima de la cota.
      const largoLado = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.9;
      texto(etiquetaRemate(f.remates[bordeDeLado(f, lado)]), cx, cy, 7, horizontal ? 0 : 90,
        'texto', largoLado, false, { anchoPieza: largoLado });
    }
    if (g.ventana) {
      contorno('referencias', g.ventana, { color: AZUL_VENTANA });
      const [[a, y], [b], [, techo]] = g.ventana;
      cota('cotas', x + g.referenciaIzq, y, x + a, y, f.ventana.izquierda, 12);
      cota('cotas', x + b, y, x + g.referenciaDer, y, f.ventana.derecha, 12);
      cota('cotas', x + a, Math.max(pi[1], pd[1]), x + a, y, f.ventana.abajo, 12);
      cota('cotas', x + b, y, x + b, techo, f.ventana.alto, -12);
      cota('cotas', x + a, techo, x + b, techo, b - a, 12);
    }
  }
  if (g.puerta) {
    const [a, b] = g.puerta;
    cota('cotas', x + a.x2, a.y2, x + b.x2, b.y2, f.puerta.ancho, 13);
    if (f.puerta.desdeIzquierda > 0) cota('cotas', x + g.referenciaIzq, a.y2, x + a.x2, a.y2, f.puerta.desdeIzquierda, 13);
    cota('cotas', x + b.x1, b.y1, x + b.x2, b.y2, f.puerta.alto, 10);
  }

  const centro = x + ancho / 2, repeticion = t.unidades > 1 ? ` · ${t.unidades} UDS` : '';
  if (esLateral) {
    const centroVentana = g.ventana && g.ventana[0].map((v, i) => (v + g.ventana[2][i]) / 2);
    texto(t.letra, centroVentana ? x + centroVentana[0] : centro, centroVentana?.[1] ?? alto / 2, 15, 0, 'texto', ancho);
    if (f.cara === 'REVÉS' || repeticion) texto(`${f.cara}${repeticion}`, centro, alto + 32, 8, 0, 'texto', ancho);
  } else {
    texto(`FALDÓN ${t.letra} · FRONTAL`, centro, alto + 65, 12, 0, 'texto', ancho);
    texto(`${f.cara} · ${t.tela} · OF ${t.of}${repeticion}`, centro, alto + 44, 8, 0, 'texto', ancho, false, { anchoPieza: ancho });
  }
  let extremo = ancho;
  const piezaAparte = (nombre, largo, h, estilo) => {
    const inicio = Math.max(extremo + 100, anchoAlzado + 35), fin = inicio + largo;
    contorno('corte', [[inicio, 0], [fin, 0], [fin, h], [inicio, h]], estilo);
    const rotulos = Array.isArray(nombre) ? nombre : [nombre];
    rotulos.forEach((valor, i) => texto(valor, x + (inicio + fin) / 2, h / 2 + (rotulos.length - 1 - 2 * i) * 6,
      Math.min(8, h / 2), 0, 'texto', largo * 0.92));
    cota('cotas', x + inicio, h, x + fin, h, largo, 15);
    cota('cotas', x + fin, 0, x + fin, h, h, 22);
    extremo = fin;
  };
  // En el lateral automático el cristal ya se dibuja y acota en la vista de corte.
  if (g.cristal && (!esLateral || t.manual)) piezaAparte([NOMBRE_CRISTAL_FALDON, `ROLLO ${f.ventana.rolloCristal}`], g.cristal.ancho, g.cristal.alto, { color: AZUL_VENTANA });
  if (t.flejePvc) for (const f of g.flejes) piezaAparte(`FLEJE ${f.borde.toUpperCase()}`, f.largo, f.ancho);
  return reservaIzquierda + Math.max(extremo, anchoAlzado);
}

/**
 * Alzado del embudo como los planos de la oficina (AR2600734, AR2601252, AR2600169): la pieza desarrollada, con cada
 * remate escrito en su banda y el cierre en su lado, y en el cónico, además, el embudo montado con su cinta. Las notas
 * de una parte concreta la señalan con una flecha, sin números: no hay orden (Iván, 22/12/2026).
 */
function alzadoEmbudo(t, x0, { linea, P, texto, cota, S, arcosAlzado }) {
  const e = normalizeEmbudo(t.embudo), etiquetas = etiquetasEmbudo(e), recto = e.forma === 'RECTO';
  const n = v => Number(v).toLocaleString('es-ES');
  const [pieza] = piezasEmbudo({ embudo: t.embudo, letra: t.letra });
  const [W, H] = [pieza.largo / 10, pieza.alto / 10];
  // La pieza se corta con la boca mayor arriba; en el dibujo, cada boca donde la pide el cliente.
  const vuelta = !recto && e.contornoAbajo > e.contornoArriba;
  const flecha = (...puntos) => {
    const [[ax, ay], [bx, by]] = puntos.slice(-2), d = Math.hypot(bx - ax, by - ay), [ux, uy] = [(bx - ax) / d, (by - ay) / d];
    const base = [bx - ux * 3, by - uy * 3], camino = [...puntos.slice(0, -1), base];
    camino.slice(1).forEach(([x, y], i) => linea('cotas', camino[i][0], camino[i][1], x, y));
    S.push({ capa: 'cotas', solido: true, puntos: [[base[0] - uy * .75, base[1] + ux * .75], [base[0] + uy * .75, base[1] - ux * .75], [bx, by]] });
  };
  let [xp, techo] = [x0 + 30, H + 20];
  if (!recto) {
    techo = Math.max(techo, embudoMontado(e, etiquetas, x0, { P, texto, cota, flecha, n }));
    xp = x0 + 132 + Math.max(e.contornoArriba, e.contornoAbajo) / Math.PI;
  }

  // Pieza desarrollada: la misma geometría del corte, con sus rayas de rotulador.
  const sitio = (x, y) => (vuelta ? [xp + W - x / 10, H - y / 10] : [xp + x / 10, y / 10]);
  for (const l of pieza.geometria.lineas) linea(l.capa, ...sitio(l.x1, l.y1), ...sitio(l.x2, l.y2));
  for (const a of pieza.geometria.arcos) {
    const [x, y] = sitio(a.x, a.y), giro = vuelta ? 180 : 0;
    arcosAlzado.push({ ...a, x, y, r: a.r / 10, desde: a.desde + giro, hasta: a.hasta + giro });
  }
  const cierre = pieza.geometria.lineas.find((l) => l.capa === 'ROTULADOR' && l.y1 !== l.y2);
  const bordes = pieza.geometria.arcos.filter((a) => a.capa === 'DISCO1').map((a) => sitio(0, a.y + a.r)[1]);
  const [yArriba, yAbajo] = recto ? [H, 0] : [Math.max(...bordes), Math.min(...bordes)];
  const anade = (boca) => ({ BASTILLA: e[`bastilla${boca}`], 'ENTRADA CINTA': ENTRADA_CINTA_CM, 'REFUERZO 10': recto ? 10 : 0 })[e[`remate${boca}`]] ?? 0;
  // Hasta la raya de rotulador: el refuerzo del cónico, 10; lo que se dobla, el doble de lo que añade.
  const banda = (boca) => (!recto && e[`remate${boca}`] === 'REFUERZO 10' ? 10 : 2 * anade(boca) || 10);
  // Donde se dobla, entre el terminado (rosa) y la raya; en el refuerzo, en medio de su banda.
  const altura = (boca) => (recto && anade(boca) ? 1.5 * anade(boca) : banda(boca) / 2);
  const enBanda = { Arriba: yArriba - altura('Arriba'), Abajo: yAbajo + altura('Abajo') };
  const eje = xp + W / 2 + (vuelta ? -1 : 1) * e.cierre / 2;
  texto(etiquetas.arriba, eje, enBanda.Arriba, 6, 0, 'texto', W * .7);
  texto(etiquetas.abajo, eje, enBanda.Abajo, 6, 0, 'texto', W * .7);
  const [y1, y0] = [yArriba - banda('Arriba'), yAbajo + banda('Abajo')];
  const centro = [[`${t.letra} · X${t.unidades}`, 9], [t.of, 7], ['DERECHO', 6]].filter(([v]) => v);
  const paso = Math.min(13, (y1 - y0) / (centro.length + .4));
  centro.forEach(([v, h], i) => texto(v, eje, (y0 + y1) / 2 + ((centro.length - 1) / 2 - i) * paso, Math.min(h, paso), 0, 'texto', W * .7));

  // El cierre, escrito a lo largo de su lado.
  if (cierre) {
    const [a, b] = [sitio(cierre.x1, cierre.y1), sitio(cierre.x2, cierre.y2)].sort((p, q) => p[1] - q[1]);
    const giro = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, fuera = (vuelta ? 1 : -1) * (e.cierre + 6);
    texto(etiquetas.cierre, (a[0] + b[0]) / 2 + fuera, (a[1] + b[1]) / 2, 6, giro, 'texto', H * .8);
    if (recto) texto('CERRAR', xp + W + 6, H / 2, 6, 90, 'texto', H * .8);
  }
  let ancho = xp - x0 + W + 12;
  if (recto) {
    const [f0, f1] = [anade('Abajo'), H - anade('Arriba')];
    P.push({ capa: 'referencias', puntos: [[xp + e.cierre, f0], [xp + W, f0], [xp + W, f1], [xp + e.cierre, f1]], cerrada: true });
    cota('cotas', xp + e.cierre, H, xp + W, H, e.contornoArriba, 12);
    cota('cotas', xp, f0, xp, f1, e.alto, -22);
    if (etiquetas.cinta.length) {
      const boca = ['Arriba', 'Abajo'].find((b) => e[`remate${b}`] === 'ENTRADA CINTA'), y = boca ? enBanda[boca] : H - 6;
      texto(etiquetas.cinta.join(' '), xp + W + 48, y, 6, 0, 'texto', 0, false, { anchoPieza: 56 });
      if (boca) flecha([xp + W + 17, y], [xp + W - 5, y]);
      ancho += 70;
    }
  }
  const notas = [...(!recto && [e.remateArriba, e.remateAbajo].includes('REFUERZO 10') ? ['REFUERZOS POR EL DERECHO'] : []),
    ...(recto && [e.remateArriba, e.remateAbajo].some((r) => ['BASTILLA', 'REFUERZO 10'].includes(r)) ? ['BASTILLAS HACIA EL DERECHO'] : []),
    ...(vuelta ? ['BOCA MAYOR ABAJO'] : [])];
  notas.forEach((v, i) => texto(v, eje, -10 - i * 10, 6, 0, 'texto', W + 40, false, { anchoPieza: Math.max(W, 80) }));

  // Las observaciones siguen en el CAD cuando este sustituye la hoja de telas.
  const comentarios = [];
  for (const parrafo of String(t.notas || '').split(/\r?\n/).filter(Boolean)) {
    let renglon = '';
    for (const palabra of parrafo.split(/\s+/)) {
      if (renglon && anchoArial(`${renglon} ${palabra}`, 5) > ancho * .9) { comentarios.push(renglon); renglon = ''; }
      renglon = [renglon, palabra].filter(Boolean).join(' ');
    }
    if (renglon) comentarios.push(renglon);
  }
  comentarios.forEach((v, i) => texto(v, x0 + ancho / 2, techo + 4 + (comentarios.length - i) * 10, 6, 0, 'texto', ancho));
  return ancho;
}

/** El cónico montado, a escala (diámetros de sus contornos y alto terminado); la cinta es orientativa. Devuelve su techo. */
function embudoMontado(e, etiquetas, x0, { P, texto, cota, flecha, n }) {
  const [arriba, abajo] = [e.contornoArriba / Math.PI, e.contornoAbajo / Math.PI], w = Math.max(arriba, abajo);
  const cx = x0 + 58 + w / 2, [xi, xd] = [cx - arriba / 2, cx + arriba / 2], y = e.alto;
  const curva = (rx, ry, yc, desde, hasta, pasos = 40) => Array.from({ length: pasos + 1 }, (_, i) => {
    const a = (desde + (hasta - desde) * i / pasos) * Math.PI / 180;
    return [cx + rx * Math.cos(a), yc + ry * Math.sin(a)];
  });
  P.push({ capa: 'referencias', puntos: curva(arriba / 2, arriba * .17, y, 0, 360).slice(0, -1), cerrada: true });
  P.push({ capa: 'referencias', puntos: [[xi, y], ...curva(abajo / 2, abajo * .17, 0, 180, 360), [xd, y]], cerrada: false });
  cota('cotas', cx - w / 2, 0, cx - w / 2, y, y, -14);
  texto(`CONTORNO ${n(e.contornoAbajo)} CM`, cx, -abajo * .17 - 8, 6, 0, 'texto', 90);
  texto(`CONTORNO ${n(e.contornoArriba)} CM`, xd + 34, y - 16, 6, 0, 'texto', 0, false, { anchoPieza: 48 });
  flecha([xd + 12, y - 11], [xd + .4, y - .8]);
  const [cinta, sujecion] = etiquetas.cinta;
  let techo = y + arriba * .17;
  if (!cinta) return techo;
  let punta = [xi, y + .5];
  if (['MORDAZA', 'CARRACA', 'HEBILLA'].includes(e.sujecion)) {
    const a = e.anchoCinta / 10, rx = arriba / 2 + 1, alza = 32, pie = y + 2;
    // La cinta larga sale de la derecha de la boca y su punta queda suelta sobre la corta, que lleva la sujeción.
    P.push({ capa: 'referencias', puntos: [[xd, y - 8], ...curva(rx, alza, pie, 0, 145), ...curva(rx - a, alza - a, pie, 0, 145).toReversed(), [xd - a, y - 8]], cerrada: false });
    P.push({ capa: 'referencias', puntos: [[xi, y - 8], [xi - 2, y + 6], [xi - 2 + a, y + 6], [xi + a, y - 8]], cerrada: false });
    P.push({ capa: 'referencias', puntos: [[xi - 3, y + 6], [xi - 1 + a, y + 6], [xi - 1 + a, y + 10], [xi - 3, y + 10]], cerrada: true });
    punta = [xi - 3.4, y + 8];
    techo = pie + alza;
  }
  texto(cinta, cx, techo + 7, 6, 0, 'texto', 110, false, { anchoPieza: 100 });
  if (sujecion) {
    texto(sujecion, xi - 34, y + 14, 6, 0, 'texto', 0, false, { anchoPieza: 46 });
    flecha([xi - 12, y + 10], punta);
  }
  return techo + 10;
}

function alzadoSolapas(t, piezas, x0, { linea, rect, P, texto, cota }) {
  const GAP = 70;
  const n = (v) => Math.round(v * 10) / 10;
  let sx = x0;
  for (const [k, s] of t.solapas.entries()) {
    const L = n(s.largo);
    const wTop = n(s.anchoIzq);
    const wBot = n(s.anchoDer);
    const wMax = Math.max(wTop, wBot);
    const cx = sx + wMax / 2;
    if (wTop === wBot) {
      rect('DISCO1', sx, 0, sx + wTop, L);
    } else {
      P.push({ capa: 'DISCO1', puntos: [[sx, 0], [sx + wBot, 0], [sx + wTop, L], [sx, L]], cerrada: true });
    }
    texto('AL CORTE', cx, L + 8, 7, 0, 'texto', Math.max(25, wMax * 0.9));
    texto('AL CORTE', cx, -8, 7, 0, 'texto', Math.max(25, wMax * 0.9));
    texto(s.etiquetaIzq, sx - 8, L / 2, 7.5, 90, 'texto', L * 0.85);
    texto(s.etiquetaDer, sx + wMax + 8, L / 2, 7.5, 90, 'texto', L * 0.85);
    if (piezas.filter((p) => p.solapaNombre === s.nombre).length > 1) {
      const yEmp = t.anchoRollo;
      const wAt = (y) => wBot + ((wTop - wBot) * y) / L;
      linea('ejes', sx, yEmp - 2, sx + wAt(yEmp - 2), yEmp - 2);
      linea('ejes', sx, yEmp, sx + wAt(yEmp), yEmp);
      texto('EMPATE 2 CM', sx + wAt(yEmp - 1) / 2, yEmp - 8, 7, 0, 'texto', Math.max(20, wAt(yEmp) * 0.8));
      texto(`${s.nombre}1`, sx + wAt(yEmp / 2) / 2, yEmp / 2, 12, 0, 'texto', Math.max(15, wAt(yEmp / 2) * 0.7));
      texto(`${s.nombre}2`, sx + wAt((yEmp + L) / 2) / 2, (yEmp + L) / 2, 10, 0, 'texto', Math.max(15, wAt((yEmp + L) / 2) * 0.7));
    } else texto(s.nombre, sx + (wTop + wBot) / 4, L / 2, 12, 0, 'texto', Math.max(15, Math.min(wTop, wBot) * 0.7));
    if (k === 0 && t.of) texto(t.of, cx, L + 40, 14, 0, 'texto', Math.max(40, wMax));
    cota('cotas', sx, L, sx + wTop, L, wTop, 22);
    if (wBot !== wTop) cota('cotas', sx, 0, sx + wBot, 0, wBot, -22);
    cota('cotas', sx, 0, sx, L, L, -24);
    sx += wMax + GAP;
  }
  return Math.max(40, sx - x0 - GAP);
}
