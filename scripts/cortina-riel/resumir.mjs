import fs from 'node:fs/promises';
import { bordes } from './lectura.mjs';

const valor = d => d?.valor;
const observadas = v => Array.isArray(v) ? v : [];
const fiable = v => observadas(v).filter(d => d.confianza !== 'baja');
const pedido = c => valor(c.pedido);
const cuentaPedidos = c => new Set(c.map(pedido)).size;
const es = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
const presentar = v => typeof v === 'number' ? es.format(v) : v;
function celda(casos) {
  const ids = [...new Set(casos.map(pedido))];
  return ids.length ? `${ids.length} · ${ids.slice(0, 3).join(', ')}` : '—';
}

function tablaPorBorde(casos, medir) {
  const matriz = bordes.map(lado => {
    const datos = new Map();
    for (const c of casos) {
      for (const v of medir(c.bordes[lado])) {
        if (v === undefined) continue;
        if (!datos.has(v)) datos.set(v, []);
        datos.get(v).push(c);
      }
    }
    return datos;
  });
  const opciones = [...new Set(matriz.flatMap(c => [...c.keys()]))];
  opciones.sort((a, b) => matriz.reduce((n, c) => n + cuentaPedidos(c.get(b) ?? []) - cuentaPedidos(c.get(a) ?? []), 0)
    || String(a).localeCompare(String(b), 'es'));
  return [
    '| Variante | Arriba | Abajo | Izquierda | Derecha |',
    '| --- | --- | --- | --- | --- |',
    ...opciones.map(opcion => `| ${presentar(opcion)} | ${matriz.map(c => celda(c.get(opcion) ?? [])).join(' | ')} |`),
  ].join('\n');
}

function frecuencia(casos, fn) {
  const grupos = new Map();
  for (const c of casos) {
    for (const v of fn(c)) {
      if (v === undefined || v === 'desconocido') continue;
      if (!grupos.has(v)) grupos.set(v, []);
      grupos.get(v).push(c);
    }
  }
  return [...grupos].sort((a, b) => cuentaPedidos(b[1]) - cuentaPedidos(a[1]))
    .map(([k, v]) => `| ${presentar(k)} | ${celda(v)} |`).join('\n');
}
const lecturas = (c, campo, fn = d => d) => fiable(c[campo]).flatMap(d => fn(d.valor));
const bordesCon = (c, fn) => Object.values(c.bordes).flatMap(b => fiable(b.fijaciones).flatMap(d => fn(d.valor)));
const tiposBastilla = b => [valor(b.bastilla.tipo)];
const margenBastilla = b => [valor(b.bastilla.medida)];
const tiposFijacion = b => fiable(b.fijaciones).map(d => d.valor.tipo);
const descuento = c => valor(c.descuentoCaida);
const ruedas = (c, k) => lecturas(c, 'ruedas', r => r[k]);
const combinacion = (c, v) => descuento(c) === undefined || !v ? [] : [`${v} · ${presentar(descuento(c))} cm`];

export function resumir(estudio) {
  const familias = [true, false].map(conRiel => estudio.casos.filter(c => valor(c.conRiel) === conRiel));
  const salida = [];
  const fila = (nombre, predicado) => {
    const celdas = familias.map(c => {
      const subconjunto = c.filter(predicado);
      return `${subconjunto.length} / ${cuentaPedidos(subconjunto)}`;
    });
    salida.push(`| ${nombre} | ${celdas.join(' | ')} |`);
  };
  salida.push('| Cobertura | Con riel, filas / pedidos | Sin riel, filas / pedidos |', '| --- | ---: | ---: |');
  fila('Total', () => true);
  fila('DXF asociado', c => c.documentos.dxf !== 'desconocido');
  fila('PDF asociado con texto', c => c.documentos.pdfConTexto.length > 0);
  fila('Con DXF y PDF con texto', c => c.documentos.dxf !== 'desconocido' && c.documentos.pdfConTexto.length > 0);
  fila('Solo RPS aprovechable', c => c.documentos.dxf === 'desconocido' && !c.documentos.pdfConTexto.length);
  fila('Medida pedida por lona identificada', c => !!valor(c.medidaPedidaLona));
  fila('Medida terminada de DXF', c => c.medidaTerminada.fuente === 'dxf-geometría');
  fila('Medida terminada recuperada de PDF', c => c.medidaTerminada.fuente === 'pdf');
  fila('Medida de corte de la lona', c => !!valor(c.medidaCortada));
  fila('Sin enlace de planta o medidas de PDF', c => !valor(c.medidaTerminada));
  fila('Técnico del cajetín', c => !!valor(c.tecnico));
  fila('Planta repetida de referencia para un lote', c => c.documentos.representanteDeLaLinea === true);
  for (const [i, casos] of familias.entries()) {
    salida.push('', `### ${i ? 'Sin riel' : 'Con riel'} · ${cuentaPedidos(casos)} pedidos`, '', '**Tipo de bastilla**', '',
      tablaPorBorde(casos, tiposBastilla), '', '**Medida de bastilla o margen compatible (cm)**', '', tablaPorBorde(casos, margenBastilla),
      '', '**Fijaciones y remates que se pudieron situar**', '', tablaPorBorde(casos, tiposFijacion), '');
    const tablas = [
      ['Modelo de ollao', c => bordesCon(c, f => f.tipo === 'ollaos' ? [f.modelo] : [])],
      ['Paso nominal de ollao (cm)', c => bordesCon(c, f => f.tipo === 'ollaos' ? [f.paso] : [])],
      ['Separación del centro del ollao al borde terminado (cm)', c => bordesCon(c, f => f.tipo === 'ollaos' ? f.distanciaAlBorde ?? [] : [])],
      ['Marcas de ruedas', c => ruedas(c, 'marca')],
      ['Ruedas simples o dobles indicadas', c => ruedas(c, 'clase')],
      ['Distancia de la rueda extrema a cada lado (cm)', c => {
        const a = fiable(c.ruedas).flatMap(d => d.valor.posiciones ?? []);
        const ancho = valor(c.medidaTerminada)?.ancho;
        return [...(ancho && a.length ? [a[0], Number((ancho - a.at(-1)).toFixed(1))] : []), ...ruedas(c, 'distanciaExtremos')];
      }],
      ['Descuento de caída (cm)', c => [descuento(c)]],
      ['Descuentos con marca registrada (cm)', c => [...new Set(ruedas(c, 'marca'))]
        .flatMap(marca => combinacion(c, marca === 'desconocido' ? undefined : marca))],
      ['Descuentos con tipo de rueda registrado (cm)', c => [...new Set(ruedas(c, 'clase'))].flatMap(clase => combinacion(c, clase))],
      ['Descuentos por técnico (cm)', c => combinacion(c, valor(c.tecnico))],
      ['Descuentos por cliente, combinaciones repetidas (cm)', c => combinacion(c, valor(c.cliente))],
      ['Tramos de lona por unidad comercial, documentados', c => [valor(c.tramosPorUnidad)]],
      ['Medida de solape de borde (cm)', c => bordesCon(c, f => f.tipo === 'solape' ? [f.medida] : [])],
      ['Frente de rollo documentado (cm)', c => lecturas(c, 'anchoRollo')],
      ['Medida de empate documentada (cm)', c => lecturas(c, 'empate', e => e.lleva ? e.medida : 'sin empate explícito')],
    ];
    for (const [titulo, fn] of tablas) {
      const filas = frecuencia(casos, fn).split('\n')
        .filter(l => !titulo.startsWith('Descuentos por cliente') || /^\| .* \| (?:[2-9]|\d{2,}) ·/.test(l));
      salida.push(`**${titulo}**`, '', ...(
        filas[0] ? ['| Valor | Pedidos y ejemplos |', '| --- | --- |', ...filas] : ['Sin observación con ese detalle.']
      ), '');
    }
    salida.push('**Otras características (mención localizada o general)**', '', '| Característica | Pedidos y ejemplos |', '| --- | --- |',
      frecuencia(casos, c => [
        ...(fiable(c.ventanas).some(v => v.valor.configuracion === 'ventana o tramo') ? ['ventana o tramo de cristal'] : []),
        ...(fiable(c.ventanas).some(v => v.valor.configuracion === 'cristal sin división indicada') ? ['cristal sin división indicada'] : []),
        ...(fiable(c.ventanas).some(v => v.valor.etapa) ? ['cristal con medidas contrastadas en plano'] : []),
        ...(fiable(c.rotulacion).length ? ['rotulación o impresión'] : []),
        ...(fiable(c.ruedas).length ? ['ruedas en cualquier fuente o posición'] : []),
        ...lecturas(c, 'refuerzos', v => v.map(f => f.tipo)),
        ...lecturas(c, 'accesorios', v => [v].flat().map(f => f.tipo)),
        ...lecturas(c, 'extrasSinBorde', v => v.map(f => f.tipo)),
      ]), '');
  }
  return salida.join('\n');
}

if (process.argv[2]) console.log(resumir(JSON.parse(await fs.readFile(process.argv[2], 'utf8'))));
