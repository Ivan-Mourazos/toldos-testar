import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dibujoFaldones, piezasFaldon } from '../../src/domain/corteLona/faldon.js';
import { faldonCortaConDisco } from '../../src/domain/corteReadiness.js';
import { calculateFaldon, CRISTAL_FALDON } from '../../src/domain/faldonRules.js';
import { resolveFabric } from '../../src/domain/fabricCatalog.js';

const raiz = fileURLToPath(new URL('../..', import.meta.url));
const carpetaDxf = process.argv[2] ?? path.join(raiz, 'tmp/auditoria-faldones/corte-extraido');
const leer = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const casos = leer(new URL('./casos.json', import.meta.url));
const { piezas: auditadas } = leer(path.join(raiz, 'docs/modelos/faldones-auditoria-2026-12.json'));
const tolerancia = 1;
const mm = (v) => (Number(v.toFixed(2)) + 0).toLocaleString('es-ES', { useGrouping: false });

function girar([x, y], { giro, espejo }) {
  const [a, b] = giro === -90 ? [y, -x] : giro === 90 ? [-y, x] : [x, y];
  return [espejo ? -a : a, b];
}

function caja(puntos) {
  const x = puntos.map(p => p[0]), y = puntos.map(p => p[1]);
  return { x: Math.min(...x), y: Math.min(...y), ancho: Math.max(...x) - Math.min(...x), alto: Math.max(...y) - Math.min(...y) };
}

function segmentos(entidad, puntos) {
  if (entidad.tipo === 'LINE') return [{ capa: entidad.capa, id: entidad.id, puntos }];
  if (entidad.tipo === 'LWPOLYLINE') {
    const vertices = entidad.cerrada ? [...puntos, puntos[0]] : puntos;
    return vertices.slice(1).map((p, i) => ({ capa: entidad.capa, id: `${entidad.id}.${i + 1}`, puntos: [vertices[i], p] }));
  }
  return [];
}

function coinciden(a, b) {
  const cerca = ([x, y], [u, v]) => Math.hypot(x - u, y - v) <= tolerancia;
  return (cerca(a[0], b[0]) && cerca(a[1], b[1])) || (cerca(a[0], b[1]) && cerca(a[1], b[0]));
}

function cotejar(geometria, seleccion, pieza) {
  const entidades = geometria.filter(e => seleccion.entidades.includes(e.id));
  const borde = entidades.filter(e => seleccion.contorno.includes(e.id));
  if (borde.length !== seleccion.contorno.length) throw Error(`Faltan identificadores de contorno: ${seleccion.contorno.join(', ')}`);
  const coordenadas = (e) => e.puntos.map(p => girar(p, seleccion));
  const envolvente = caja(borde.flatMap(coordenadas));
  const origenX = envolvente.x + (seleccion.anclarDerecha ? envolvente.ancho - pieza.largo : 0);
  const alinear = (e) => coordenadas(e).map(([x, y]) => [x - origenX, y - envolvente.y]);
  const reales = entidades.flatMap(e => segmentos(e, alinear(e)));
  const otras = entidades.filter(e => !['LINE', 'LWPOLYLINE'].includes(e.tipo)).map(e => ({ ...e, centro: alinear(e)[0] }));
  const webCurvas = [...(pieza.geometria.arcos ?? []).map(a => ({ ...a, tipo: 'ARC' })),
    ...(pieza.geometria.circulos ?? []).map(c => ({ ...c, tipo: 'CIRCLE' }))];
  const web = pieza.geometria.lineas.map((l, i) => ({
    capa: l.capa, id: `web ${i + 1}`, puntos: [[l.x1, l.y1], [l.x2, l.y2]]
  }));
  const capas = [...new Set([...web, ...reales, ...otras, ...webCurvas].map(l => l.capa))].sort();
  return capas.map(capa => {
    const previstas = web.filter(l => l.capa === capa);
    const lineasReales = reales.filter(l => l.capa === capa);
    const sobrantes = [...lineasReales], faltantes = [];
    for (const l of previstas) {
      const i = sobrantes.findIndex(real => coinciden(real.puntos, l.puntos));
      if (i < 0) faltantes.push(l);
      else sobrantes.splice(i, 1);
    }
    const curvas = otras.filter(e => e.capa === capa);
    const pendientes = [...curvas], curvasWeb = webCurvas.filter(e => e.capa === capa), curvasFaltantes = [];
    for (const w of curvasWeb) {
      const i = pendientes.findIndex(r => r.tipo === w.tipo && Math.abs(r.r - w.r) <= tolerancia
        && Math.hypot(r.centro[0] - w.x, r.centro[1] - w.y) <= tolerancia);
      if (i < 0) curvasFaltantes.push(w);
      else pendientes.splice(i, 1);
    }
    return { capa, web: previstas.length, real: lineasReales.length, coincide: previstas.length - faltantes.length,
      sobrantes, faltantes, curvas: pendientes, curvasFaltantes, coincideCurvas: curvas.length - pendientes.length,
      causa: seleccion.causa, envolvente };
  });
}

const tabla = [], detalles = [], cajas = [], reservas = new Map(), fuentes = [];
const extraidos = new Map();
const segmentosMd = (lineas) => lineas.map(l => `${l.id} [${l.puntos.map(p => p.map(mm).join('; ')).join(' → ')}]`).join(', ');
for (const caso of casos) {
  const pedido = caso.dxf.match(/AR\d+/)[0];
  const { pieza: letra, faldon, tela } = caso;
  const evidencia = auditadas.find(p => p.pedido === pedido && p.pieza === letra);
  if (!evidencia) throw Error(`Falta la ficha auditada de ${pedido} ${letra}`);
  const id = `${pedido} ${letra}`;
  const fabric = resolveFabric(tela);
  if (!fabric) throw Error(`Falta la referencia de tela ${tela}`);
  if (!extraidos.has(caso.dxf)) {
    const entidades = leer(path.join(carpetaDxf, caso.dxf + '.json')).geometria.filter(e => e.layout === 'Model');
    extraidos.set(caso.dxf, { entidades, cotejadas: new Set() });
  }
  const { entidades: real, cotejadas } = extraidos.get(caso.dxf);
  const esPvc = faldonCortaConDisco(fabric);
  const datos = { faldon, letra, esPvc, flejePvc: esPvc && !/^SOLTIS\b/i.test(fabric.material) };
  const piezas = piezasFaldon(datos);
  const cristales = piezas.filter(p => p.cristal);
  const cristal = cristales.length > 1
    ? { geometria: dibujoFaldones([{ ...datos, soloCristal: true, unidades: 1 }]) } : cristales[0];
  const fleje = piezas.find(p => p.nombre.includes(' FLEJE '));
  fuentes.push(`- **${id}.** ${caso.fuente}`);
  for (const [i, seleccion] of [caso.cuerpo, caso.cristal, caso.fleje].entries()) {
    if (!seleccion) continue;
    seleccion.entidades.forEach(id => cotejadas.add(id));
    const parte = i === 0 ? id : `${id} · ${i === 1 ? 'cristal' : 'fleje'}`;
    const filas = cotejar(real, seleccion, [piezas[0], cristal, fleje][i]);
    for (const r of filas) {
      const { capa, web, real, coincide, faltantes, sobrantes, curvas, curvasFaltantes, coincideCurvas, causa } = r;
      const conDiferencias = faltantes.length || sobrantes.length || curvas.length || curvasFaltantes.length;
      const clasificacion = conDiferencias ? causa : 'Coincide';
      tabla.push(`| ${parte} | ${capa} | ${web} | ${real} | ${coincide} | ${coincideCurvas}/${coincideCurvas + curvas.length} | ${clasificacion} |`);
      if (conDiferencias) {
        detalles.push(`- **${parte} · ${capa}.** ${clasificacion}`);
        if (faltantes.length) detalles.push(`  - Líneas web sin pareja en máquina · ${segmentosMd(faltantes)}.`);
        if (sobrantes.length) detalles.push(`  - Líneas de máquina sin pareja en la web · ${segmentosMd(sobrantes)}.`);
        if (curvas.length) detalles.push(`  - Curvas de máquina sin equivalente · ${curvas.map(e => `${e.id} ${e.tipo} (R ${mm(e.r)} mm)`).join(', ')}.`);
        if (curvasFaltantes.length) detalles.push(`  - Curvas web sin pareja · ${curvasFaltantes.map(e => `${e.tipo} (R ${mm(e.r)} mm)`).join(', ')}.`);
      }
    }
    if (i === 0) {
      const webCm = [piezas[0].largo / 10, piezas[0].alto / 10], realMm = filas[0].envolvente;
      const formato = (medidas) => medidas?.map(mm).join(' × ') ?? '—';
      const delta = evidencia.corteCm?.map((v, j) => webCm[j] - v);
      cajas.push(`| ${id} | ${formato(caso.antesCm)} | ${formato(webCm)} | ${formato(evidencia.corteCm)} | ${formato(delta)} | ${formato([realMm.ancho / 10, realMm.alto / 10])} |`);
    }
  }

  if (caso.extras) {
    caso.extras.ids.forEach(id => cotejadas.add(id));
    const grupo = real.filter(e => caso.extras.ids.includes(e.id));
    const capas = [...new Set(grupo.map(e => e.capa))].sort();
    for (const capa of capas) {
      const entidades = grupo.filter(e => e.capa === capa);
      const lineas = entidades.flatMap(e => segmentos(e, e.puntos));
      const otras = entidades.length - lineas.length;
      tabla.push(`| ${pedido} · piezas auxiliares compartidas | ${capa} | 0 | ${lineas.length} | 0 | 0/${otras} | ${caso.extras.causa} |`);
      detalles.push(`- **${pedido} · auxiliares · ${capa}.** ${caso.extras.causa} Coordenadas originales del DXF · ${segmentosMd(lineas)}.`);
    }
  }

  const of = evidencia.of;
  const resultado = calculateFaldon({ order: { fabric: tela },
    awning: { of, units: 1, model: `FALDON ${faldon.tipo}`, faldon } });
  if (!reservas.has(of)) reservas.set(of, { pedido, tela, reserva: 0, cristal: 0, piezas: [], bloqueadas: [], rps: evidencia.rps });
  const reserva = reservas.get(of);
  reserva.piezas.push(letra);
  if (!resultado.calculation.valid) reserva.bloqueadas.push(letra);
  reserva.reserva += resultado.calculation.reservedFabricMl;
  reserva.cristal += resultado.materials.find((m) => m.code === CRISTAL_FALDON.code)?.quantity ?? 0;
}

for (const [dxf, { entidades, cotejadas }] of extraidos) {
  // La leyenda del bot está alrededor del origen. En estos cinco DXF, los cuerpos
  // y accesorios seleccionados comienzan más allá de X = 500 mm.
  const restantes = entidades.filter(e => !cotejadas.has(e.id)
    && /^(ROTULADOR|DISCO[12]|CUTTER|taladro)$/.test(e.capa)
    && e.puntos.some(p => p[0] > 500));
  if (!restantes.length) continue;
  const pedido = dxf.match(/AR\d+/)[0];
  for (const capa of [...new Set(restantes.map(e => e.capa))]) {
    const grupo = restantes.filter(e => e.capa === capa);
    const lineas = grupo.flatMap(e => segmentos(e, e.puntos));
    const clasificacion = 'Evidencia insuficiente para asignar a una pieza';
    tabla.push(`| ${pedido} · sin asignar | ${capa} | 0 | ${lineas.length} | 0 | 0/${grupo.length - lineas.length} | ${clasificacion} |`);
    detalles.push(`- **${pedido} · sin asignar · ${capa}.** ${clasificacion} · ${grupo.map(e => e.id).join(', ')}.`);
  }
}

const lineasReserva = [...reservas].map(([of, r]) => {
  const previsto = r.rps.listaMaterial.find(m => m.codigo === r.tela)?.cantidad;
  const imputado = r.rps.consumo.filter(m => m.codigo === r.tela || /RECACRIL|RESTOACRILICO/.test(m.codigo))
    .reduce((n, m) => n + m.cantidad, 0);
  const cristal = r.rps.consumo.find(m => m.codigo === CRISTAL_FALDON.code)?.cantidad;
  const diferencia = previsto == null || r.bloqueadas.length ? '—' : mm(r.reserva - previsto);
  const ajuste = r.bloqueadas.length ? ` (falta ${r.bloqueadas.join(', ')})` : '';
  return `| ${r.pedido} ${r.piezas.join(' / ')} | ${of} | ${mm(r.reserva)}${ajuste} | ${previsto == null ? '—' : mm(previsto)} | ${diferencia} | ${mm(imputado)} | ${mm(r.cristal)} / ${cristal == null ? '—' : mm(cristal)} |`;
});

console.log([
  '# Faldones de fachada · validación contra máquina',
  '',
  'La geometría procede de los extractos locales de los DXF de taller en milímetros. Las cotas del plano y los datos de RPS proceden de la [auditoría de diciembre](faldones-auditoria-2026-12.md). La lista prevista y la imputación de cada OF se cuentan una vez, aunque incluya varias piezas.',
  '',
  'Se seleccionan el cuerpo y los auxiliares por identificador, fuera de la leyenda. El giro o espejo refleja la orientación del DXF de taller. Las cajas se alinean abajo a la izquierda, salvo AR2603365 A, que se ancla a la pared a la derecha para conservar la referencia del tubo. Se emparejan extremos en ambos sentidos en la misma capa, con 1 mm de tolerancia. En las curvas se cotejan centro y radio porque el extracto carece de ángulos. Algunas cajas de máquina son parciales cuando falta un flanco del contorno o se comparte con otra pieza. El recuento excluye los rótulos.',
  '',
  'El siguiente comando regenera el informe con los extractos de la auditoría.',
  '',
  '\x60\x60\x60bash',
  'node scripts/estudio-faldones/comparar-dxf.mjs > docs/modelos/faldones-validacion-2026-12.md',
  '\x60\x60\x60',
  '',
  '## Líneas por pieza y capa',
  '',
  '| Pedido y pieza | Capa | Líneas web | Líneas reales | Líneas coincidentes | Curvas coincidentes/reales | Clasificación |',
  '| --- | --- | ---: | ---: | ---: | ---: | --- |',
  ...tabla,
  '',
  '## Entidades sin pareja',
  '',
  ...detalles,
  '',
  '## Cajas de corte (cm)',
  '',
  '| Pedido y pieza | Web antes | Web después | Plano de oficina | Diferencia web − plano | Caja leída en máquina |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...cajas,
  '',
  '## Reserva por OF (ML)',
  '',
  '| Pedido y piezas | OF | Tela web | Tela prevista RPS | Diferencia | Tela imputada, incluidos restos | Cristal web / imputado |',
  '| --- | --- | ---: | ---: | ---: | ---: | ---: |',
  ...lineasReserva,
  '',
  '## Fichas y procedencia',
  '',
  ...fuentes,
  '',
  'El N14 `OLLAOLPN14` se verifica con la imputación de AR2602384 A. El extracto por SELECT contiene referencias distintas para el velcro por color y fijación. La ficha de faldones recoge tipo, ancho y cara. La referencia de velcro queda pendiente de elegir el color y el sistema de fijación.',
  '',
  'La ficha escaneada de AR2603365 A produce un cristal de 337 × 144 cm. La web saca tres tramos verticales con empate de 2 cm y reserva 4,5 ML. El alto visible de 133 del CAD posterior deja 137 cm con el solape y esa revisión sí cabe entera.',
  '',
  'La ventana inclinada de AR2601308 es un fallo de la web frente al diseño. El generador de geometría devuelve un hueco rectangular y, por su comprobación de altura, la ficha rechaza las dos piezas con las alturas observadas. Las líneas de esas dos piezas son un contraste en memoria de la geometría, sin afirmar que la web autorice sus archivos o su reserva.',
  '',
  'En AR2603365 A el remate de pared se divide en E.T. con fleje y BN4 inferior. La unión delantera añade los 8 cm del CAD y conserva la referencia de la ventana. La pendiente se prolonga hasta el nuevo corte y el CAD tiene un escalón en esa esquina. El plano de AR2603626 ofrece una caja para el trazado compartido. Las cajas de máquina en esta tabla son parciales por mano.'
].join('\n'));
