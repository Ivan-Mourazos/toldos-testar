import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { carpetaCorte } from '../../corteLonaArchivos.js';
import { writeFileAtomic } from '../../workflow.js';
import { generarCorteRemolques } from './index.js';
import { elementosSinOf, exigirOfsCorte } from './of.js';
import { OF_STOCK_POR_DEFECTO } from '../../ofStockSacos.js';
import { recordarResultados } from '../../recordarResultados.js';
import { cortesDelDxf } from '../../cadPaginas/cortesDxf.ts';
import { renderizarPaginasDxf } from '../../cadPaginas/renderDxfSvg.ts';

// El plano se guarda para revisar. El DXF se prepara aparte para descargarlo o enviarlo con su botón.
// `aprovecharStock`: llenar los huecos del corte con sacos y tiras de refuerzo de stock. Apagado de entrada
// (Iván, 11/11/2026: «de principio en los cortes de remolques no vamos a aprovechar con cosas de stock»); el
// cálculo se conserva (sacos.js, refuerzos.js) por si la situación cambia: basta con pasar `true`.
// 23/11/2026: el servidor lo vuelve a pasar a `true` (Iván, a raíz del AR2605686). Las tiras de refuerzo, «siempre
// como último recurso y siempre con un mínimo de 1,5 m»: van después de los sacos, en lo que sobra, y de 1500 mm o más.
export const LARGO_MINIMO_TIRA_STOCK_MM = 1500;
export function crearCorteRemolques({ ajustes, oda, aprovecharStock = false, ofStockSacos = async () => ({ of: OF_STOCK_POR_DEFECTO, avisos: [] }) }) {
  // Generar un pedido lee el mismo DWG dos o tres veces (comprobar el corte, sacar el dibujo de la hoja) y ODA tarda un
  // segundo en cada una. Se recuerda por el contenido: si alguien lo guarda en ZWCAD, se vuelve a convertir.
  /** @type {(clave: string, hacer: () => Promise<string>) => Promise<string>} */
  const recordarDxf = recordarResultados(6);
  const dxfDelDwg = (contenido) => recordarDxf(createHash('sha256').update(contenido).digest('hex'),
    async () => Buffer.from(await oda.convertir(contenido, { desde: 'dwg', hasta: 'dxf' })).toString('utf8'));

  async function generar(pedido) {
    // Sin stock no hace falta su OF ni sus avisos.
    if (!aprovecharStock) return { ...generarCorteRemolques(pedido), avisosStock: [] };
    const stock = await ofStockSacos();
    return { ...generarCorteRemolques(pedido, { ofStockSacos: stock.of, largoMinimoRefuerzoMm: LARGO_MINIMO_TIRA_STOCK_MM }), avisosStock: stock.avisos ?? [] };
  }
  // Con `carpetaBorradores`, el borrador del flujo del DWG: en esa carpeta, sin año ni técnico.
  async function preparar(pedido, carpetaBorradores) {
    exigirOfsCorte(pedido);
    const resultado = await generar(pedido);
    const avisos = [...resultado.avisosStock, ...resultado.aMano.map((a) => `${a.nombre}: esta lona se corta a mano (${a.motivo}).`)];
    if (!resultado.cortes.length) return { ficheros: [], avisos };
    const settings = carpetaBorradores ? {} : await ajustes();
    if (!carpetaBorradores && !settings.corteLonaPlanoDirectory) {
      return { ficheros: [], avisos: [...avisos, 'Faltan las carpetas del corte de lona en Configuración: no se ha escrito el corte.'] };
    }
    const order = { orderCode: pedido.orderCode, technician: pedido.summary?.technician };
    const planos = carpetaBorradores ?? carpetaCorte(settings.corteLonaPlanoDirectory, order);
    // Siempre un DXF y un plano por pedido (Iván, 20/10/2026), con todas sus lonas.
    for (const c of resultado.cortes) avisos.push(...c.avisos);
    const { archivo } = resultado;
    const material = resultado.cortes.map((c) => c.materialCorto).join(' / ');
    /** @type {import('../flujo/servicio.ts').ArchivoCorte[]} */
    const ficheros = [];
    let contenido = Buffer.from(archivo.plano.dxf, archivo.plano.codificacion);
    let extension = 'dxf';
    if (oda.disponible) {
      try { contenido = await oda.convertir(contenido); extension = 'dwg'; }
      catch (error) { if (!['ENOENT', 'EACCES'].includes(error.cause?.code)) throw error; }
    }
    if (extension === 'dxf') avisos.push(`ODA no disponible: el plano de ${archivo.nombre} se ha guardado en DXF.`);
    // Con el nombre del pedido, como los DWG de Oficina Tecnica/<año> (AR2605132.dwg junto a AR2605132.pdf).
    const plano = `${archivo.nombre}.${extension}`;
    ficheros.push({ type: 'plano-corte-lona', material, filename: plano, savedPath: path.join(planos, plano), contenido });
    return { ficheros, avisos };
  }

  // Flujo del DWG: el plano tal como está en su carpeta (quizá cambiado en ZWCAD), en DXF para leer su corte.
  async function leer(ruta) {
    const contenido = await fs.readFile(ruta);
    if (!ruta.toLowerCase().endsWith('.dwg')) return contenido.toString('utf8');
    if (!oda.disponible) throw new Error('ODA no está disponible: no se puede leer el DWG del corte.');
    return dxfDelDwg(contenido);
  }

  async function escribir(ficheros) {
    for (const { type, savedPath, contenido } of ficheros) {
      // La del plano se crea si falta (p. ej. la del año); la del bot, nunca.
      if (type !== 'corte-lona') await fs.mkdir(path.dirname(savedPath), { recursive: true });
      await writeFileAtomic(savedPath, contenido, { conservarAnterior: type !== 'corte-lona' });
    }
  }

  // El dibujo de cada remolque para su hoja de taller (Iván, 10/12/2026): la presentación de cada lona o baquetón
  // (una por remolque, con su OF al final del nombre), recortada a su ventana. Del DWG revisado si lo hay, con lo
  // que se haya cambiado a mano en ZWCAD; si no se puede leer o no trae presentaciones por remolque (los planos de
  // antes), del plano que escribe la web. Por OF.
  async function dibujos(pedido, rutaRevisada) {
    const porOf = (dxf, origen) => {
      /** @type {Record<string, import('../hoja/tipos.ts').DibujoCadHoja>} */
      const salida = {};
      for (const p of renderizarPaginasDxf(dxf, { soloVentana: true })) {
        const of = /(\d{7})\s*$/.exec(p.nombre)?.[1];
        if (of) salida[of] = { svg: p.svg, anchoMm: p.anchoMm, altoMm: p.altoMm, origen };
      }
      return salida;
    };
    if (rutaRevisada) {
      try {
        const revisado = porOf(await leer(rutaRevisada), 'dwg');
        if (Object.keys(revisado).length) return revisado;
      } catch { /* sin el DWG, el de la web */ }
    }
    const { archivo } = await generar(pedido);
    return archivo?.plano?.dxf ? porOf(archivo.plano.dxf, 'web') : {};
  }

  // Para la pantalla: lo que se va a cortar, sin los archivos (las entidades en mm, para dibujarlo).
  async function vista(pedido) {
    const { cortes, aMano, avisosStock, archivo } = await generar(pedido);
    // Iván, 26/11/2026: el panel Corte enseña el recuadro CORTE del plano que escribiría la web, con sus cotas y
    // en su orden. El plano ya se escribe en memoria al generar; aquí solo se lee, sin guardarlo ni pisar el DWG.
    const cortesPlano = archivo?.plano?.dxf ? cortesDelDxf(archivo.plano.dxf) : [];
    return {
      cortesPlano,
      sinOf: elementosSinOf(pedido),
      avisos: [...avisosStock, ...elementosSinOf(pedido).map((letra) => `Elemento ${letra}: sin OF, es solo una vista previa; escribe la OF antes de guardarlo.`)],
      cortes: cortes.map((c) => ({
        nombre: c.nombre, material: c.materialCorto, materialOriginal: c.material, largo: c.largo, anchoRollo: c.anchoRollo, refuerzos: c.refuerzos, ...(c.opcion ? { opcion: c.opcion } : {}),
        elementos: c.elementos, versiones: c.versiones, avisos: c.avisos, entidades: c.entidades,
        sacos: c.sacos, apartes: (c.apartes ?? []).map(({ w, h, nombre }) => ({ w, h, nombre })),
          refuerzosStock: c.refuerzosStock,
      })),
      aMano: aMano.map(({ nombre, material, motivo, elementos, versiones }) => ({ nombre, material, motivo, elementos, versiones })),
    };
  }

  async function prepararDxf(pedido) {
    exigirOfsCorte(pedido);
    const resultado = await generar(pedido);
    if (!resultado.cortes.length || !resultado.archivo) throw Object.assign(new Error('Este pedido no tiene corte disponible.'), { statusCode: 409 });
    return [{ filename: `${resultado.archivo.nombre}.dxf`, contents: Buffer.from(resultado.archivo.dxf, 'latin1') }];
  }

  async function leerContenido({ filename, contenido }) {
    if (!filename.toLowerCase().endsWith('.dwg')) return Buffer.from(contenido).toString('utf8');
    return dxfDelDwg(contenido);
  }

  /** El plano que escribiría la web, con los mismos sacos de stock que al generar; sin escribirlo. */
  async function planoDxf(pedido) {
    return (await generar(pedido)).archivo?.plano?.dxf ?? null;
  }

  return { preparar, prepararDxf, escribir, vista, leer, leerContenido, planoDxf, dibujos };
}
