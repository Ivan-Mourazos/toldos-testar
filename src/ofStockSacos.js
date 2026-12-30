import fs from 'node:fs/promises';
import path from 'node:path';

export const OF_STOCK_POR_DEFECTO = '0230811';

/**
 * Recuerda en memoria la OF leída, junto con la fecha y el tamaño del DWG. También recuerda que ese mismo DWG no la trae:
 * convertirlo tarda más de un segundo en el servidor y se repetía en cada corte (30/12/2026). Un fallo de ODA o de la
 * carpeta no se recuerda, porque puede arreglarse solo.
 */
export function crearOfStockSacos({ oficinaTecnicaDirectory = '', oda }) {
  let ultimoBueno = null, sinOf = null, pendiente = null;
  async function cargar() {
    try {
      if (!oficinaTecnicaDirectory) throw new Error('falta configurar OFICINA_TECNICA_DIRECTORY');
      const fichero = path.join(oficinaTecnicaDirectory, 'AUTOCAD', 'MATERIAL PARA STOCK.dwg');
      const stat = await fs.stat(fichero);
      if (ultimoBueno?.fecha === stat.mtimeMs && ultimoBueno?.tamano === stat.size) return { of: ultimoBueno.of, origen: 'dwg', avisos: [] };
      if (sinOf?.fecha === stat.mtimeMs && sinOf?.tamano === stat.size) throw sinOf.error;
      const contenido = await oda.convertir(await fs.readFile(fichero), { desde: 'dwg', hasta: 'dxf' });
      let of;
      try { of = extraerOfStock(contenido); }
      catch (error) {
        sinOf = { error: Object.assign(error, { sinOf: true }), fecha: stat.mtimeMs, tamano: stat.size };
        throw error;
      }
      ultimoBueno = { of, fecha: stat.mtimeMs, tamano: stat.size };
      return { of, origen: 'dwg', avisos: [] };
    } catch (error) {
      const motivo = error.sinOf ? 'el dibujo de stock no la trae junto al rótulo SACO, su medida y STOCK' : error.message.includes('ODA') ? 'no se pudo convertir el dibujo con ODA' : 'el dibujo de stock no está disponible';
      return { of: ultimoBueno?.of || OF_STOCK_POR_DEFECTO, origen: ultimoBueno ? 'ultimoBueno' : 'defecto',
        avisos: [`No se pudo leer la OF de los sacos: ${motivo}. Se usa ${ultimoBueno ? 'la última OF leída' : 'la OF por defecto'}: ${ultimoBueno?.of || OF_STOCK_POR_DEFECTO}.`] };
    }
  }
  return () => {
    pendiente ??= cargar().finally(() => { pendiente = null; });
    return pendiente;
  };
}

// La medida del saco cambia (120X80 hasta el 17/11/2026, después 130X85): vale cualquiera.
const MEDIDA = String.raw`\d{2,3}(?:[.,]\d+)?\s*[X×]\s*\d{2,3}(?:[.,]\d+)?`;
const ROTULO_SACO = new RegExp(String.raw`\bSACO\s+${MEDIDA}\s+STOCK\b`);
const SOLO_MEDIDA = new RegExp(`^${MEDIDA}$`);
// El dibujo, en metros, tiene otras OF (la más cercana, a 14 m): la del saco va pegada a su rótulo. Si no hay
// ninguna cerca, mejor avisar y usar la de siempre que rotular los sacos con la OF de otra cosa.
const CERCA_M = 3;

/** Lee pares DXF, sin depender de espacios, CRLF ni del orden de los códigos. */
export function extraerOfStock(contenido) {
  const lineas = contenido.toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  const textos = [];
  let entidad = null;
  const guardar = () => {
    if (entidad && Number.isFinite(entidad.x) && Number.isFinite(entidad.y)) {
      entidad.valor = entidad.valor.replace(/\\P/g, ' ').replace(/\\[^;]+;/g, '').replace(/[{}]/g, '').trim().toUpperCase();
      textos.push(entidad);
    }
  };
  for (let i = 0; i + 1 < lineas.length; i += 2) {
    const codigo = Number(lineas[i].trim()), valor = lineas[i + 1].trim();
    if (codigo === 0) {
      guardar();
      entidad = ['TEXT', 'MTEXT'].includes(valor) ? { valor: '', x: NaN, y: NaN } : null;
    } else if (entidad) {
      if (codigo === 10) entidad.x = Number(valor);
      if (codigo === 20) entidad.y = Number(valor);
      if (codigo === 1 || codigo === 3) entidad.valor += valor;
    }
  }
  guardar();
  let sacos = textos.filter((t) => ROTULO_SACO.test(t.valor));
  // Algunos DWG antiguos llevan cada línea en un TEXT separado.
  if (!sacos.length) {
    const cercaDe = (t, prueba) => textos.some((otro) => prueba(otro.valor) && distancia(t, otro) <= CERCA_M);
    sacos = textos.filter((t) => t.valor === 'SACO' && cercaDe(t, (v) => SOLO_MEDIDA.test(v)) && cercaDe(t, (v) => v === 'STOCK'));
  }
  const parejas = textos.filter((t) => /^\d{7}$/.test(t.valor))
    .flatMap((of) => sacos.map((saco) => ({ of: of.valor, metros: distancia(of, saco) })))
    .filter(({ metros }) => metros <= CERCA_M)
    .sort((a, b) => a.metros - b.metros);
  if (!parejas.length) throw new Error('No encuentro la OF junto a SACO / medida / STOCK.');
  return parejas[0].of;
}
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
