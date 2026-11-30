// Contrasta las dos versiones de prepararLote leyendo solo las copias locales del estudio.
import { execFileSync } from 'node:child_process';
import { prepararLote } from '../../src/assa/lote.js';
import { codigoAssa } from '../../src/assa/leerCorte.js';
import { red, suma, unico } from './geometria.mjs';

function paletPara(l, foto, panos) {
  const deOficina = foto.paletsOficina?.[l.IDOrderLine];
  if (deOficina?.length) return deOficina.length === 1 ? deOficina[0] : undefined;
  if (l.palet) return l.palet;
  const atribuibles = panos.filter(p => p.codigo === codigoAssa(l.CodArticle) &&
    p.pedidoPorMedida === l.CodOrder && p.candidatos.some(([pedido, linea]) => pedido === l.CodOrder && linea === l.NumLine));
  const zonas = unico(atribuibles.map(p => p.paletDxf));
  return zonas.length === 1 ? zonas[0] : undefined;
}

const metros = mm => (mm / 1000).toLocaleString('es-ES', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const consumo = ps => red(suma(ps.map(p => p.largoMm * p.repeticiones)));
const cuerpos = lote => lote.programas.filter(p => !p.tipo && p.codigo.startsWith('4') && !p.codigo.startsWith('410'));

export async function resultadoWeb(archivos, fotos, revision, raiz, tabla) {
  if (!/^[a-f0-9]{7,40}$/.test(revision)) throw new Error('Indica el hash de la revisión anterior.');
  const ruta = new URL('../../src/assa/lote.js', import.meta.url);
  const anterior = execFileSync('git', ['show', `${revision}:src/assa/lote.js`], { cwd: raiz, encoding: 'utf8' })
    .replace(/from '(\.\.?\/[^']+)'/g, (_m, relativa) => `from '${new URL(relativa, ruta).href}'`);
  const { prepararLote: prepararAntes } = await import('data:text/javascript;base64,' + Buffer.from(anterior).toString('base64'));
  const porFecha = Map.groupBy(archivos.filter(a => a.consumo?.contadas), a => a.fecha);
  const resultados = Object.entries(fotos).flatMap(([fecha, foto]) => {
    if (!foto?.lineas?.length) return [];
    const archivosFecha = porFecha.get(fecha) ?? [];
    const archivosPrincipales = archivosFecha.filter(a => /^LOTE\s*\d{1,2}[-_]\d{1,2}\.dxf$/i.test(a.nombre));
    const archivo = archivosPrincipales.length === 1 ? archivosPrincipales[0] : archivosFecha.length === 1 ? archivosFecha[0] : null;
    const franjas = archivo?.franjas.filter(f => f.contable) ?? [];
    const panos = franjas.flatMap(f => f.panos);
    const palets = Object.fromEntries(foto.lineas.map(l => [l.IDOrderLine, paletPara(l, foto, panos)]));
    const antes = cuerpos(prepararAntes(fecha, foto.lineas, {}, undefined, { palets }));
    const lote = prepararLote(fecha, foto.lineas, {}, undefined, { palets });
    const despues = cuerpos(lote);
    if (consumo(despues) > consumo(antes) || lote.cortador.some(r => !r.cuadra)) {
      throw new Error(`El lote ${fecha} gasta más rollo o descuadra las cantidades del cortador.`);
    }
    const unidades = ps => suma(ps.map(p => p.panos * p.repeticiones));
    return [{ fecha, archivo: archivo?.nombre, antes: consumo(antes), despues: consumo(despues),
      tamara: archivo?.consumo.conMezclas, webPanos: unidades(despues),
      tamaraPanos: suma(panos.map(p => p.unidades * p.repet)), sinPalet: unidades(despues.filter(p => !p.palet)),
      mixtas: despues.filter(p => p.calles).map(p => p.codigo),
    }];
  });
  const ahorro = r => red(r.antes - r.despues);
  const muestra = [2025, 2026].flatMap(anio => resultados.filter(r => r.archivo && r.webPanos && r.fecha.startsWith(String(anio)) &&
    !['2026-11-28', '2026-11-07'].includes(r.fecha)).toSorted((a, b) => ahorro(b) - ahorro(a)).slice(0, 5));
  const seleccion = [...muestra, ...resultados.filter(r => ['2026-11-28', '2026-11-07'].includes(r.fecha))];
  const lote2811 = resultados.find(r => r.fecha === '2026-11-28');
  return ['## Resultado de la web',
    `Se ejecutó \`prepararLote\` sobre ${resultados.length} vistas de RPS con líneas, con las mismas entradas en la versión \`${revision}\` y en la nueva. ` +
    `Hubo ahorro en ${resultados.filter(r => ahorro(r) > 0).length}, con ${metros(suma(resultados.map(ahorro)))} m ahorrados en total. ` +
    'En todos los lotes el papel del cortador cuadró con RPS para las líneas automáticas y el consumo nuevo fue igual o menor.',
    'Web antes y después suman largo por repetición en los cuerpos automáticos del alcance. ' +
    'Tamara suma las tiradas reconocidas del DXF principal. Las columnas de paños indican la cobertura de cada fuente. ' +
    'Un total de paños igual tampoco prueba que coincidan todas las referencias y medidas.',
    'El ensayo toma los palets de oficina cuando están disponibles. Para el resto, se aproxima el palet por la zona del DXF si ' +
    'el código, el pedido y la medida permiten vincular la línea y todas sus calles atribuibles apuntan a una sola zona. ' +
    'Los paños sin palet inferible se mantienen separados por referencia. En producción sigue siendo necesario indicar el palet de cada línea.',
    'La tabla recoge los cinco mayores ahorros con DXF principal de cada año, el lote del 07-11 y el del 28-11.',
    tabla(['Fecha', 'DXF de Tamara', 'Web antes (m)', 'Web después (m)', 'Tamara (m)', 'Ahorro web (m)', 'Paños web / Tamara', 'Paños web sin palet'],
      seleccion.map(r => [r.fecha, r.archivo ?? '—', metros(r.antes), metros(r.despues), r.tamara === undefined ? '—' : metros(r.tamara),
        metros(ahorro(r)), `${r.webPanos} / ${r.archivo ? r.tamaraPanos : '—'}`, r.sinPalet])),
    ...(lote2811 ? [
      'En el 28-11, RPS pide cuatro techos 430127-0014 y las tiradas reconocidas del DXF muestran uno. ' +
      'Tamara usó dos laterales 420102-0021 sueltos con ese techo. La web conserva esos dos laterales unidos en una calle de 7220 mm, ' +
      'fuera del margen de 1000 mm frente al techo. Si se colocan sueltos junto a ese techo, 666 + 666 + 691 suman 2023 mm.',
      `La web combina en esa fecha ${lote2811.mixtas.map(c => '`' + c + '`').join(', ')}.`,
    ] : []),
    'La búsqueda junta pasadas completas, por ahorro inmediato, con sus repeticiones disponibles. El estudio de Tamara incluye ' +
    'tiradas escalonadas y piezas en serie, además de las alineadas. Las diferencias frente a su DXF pueden reflejar stock, ' +
    'líneas a mano, medidas o repartos de palet distintos y formas que el lector omite.',
    `Para repetir el contraste con las copias locales: \`node scripts/assa-investigacion/mezclas-rollo.mjs --informe --resultado-web=${revision}\`.`,
  ].join('\n\n');
}
