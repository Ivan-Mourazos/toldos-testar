import { letraToldo } from './awningCompleteness.js';
import { planteamientoConEmbudoCad } from './embudoPlanteamientoCad.js';
import { createReviewPackage } from '../workflow.js';
import { normalizeFabricImage } from './fabricImage.js';
import { configuredEtTube, configuredCurtainVelcroHeight, curtainWindowDrawingHeight, formatCurtainVelcroLabel, isConfiguredCurtain, normalizeCurtainConfiguration } from './curtainConfiguration.js';
import { formatSolapaVelcroLabels, normalizeSolapas } from './solapasRules.js';
import { normalizeEmbudo, etiquetasEmbudo } from './embudoConfiguration.js';
import PDFDocument from 'pdfkit';
import { lacadoPrintName } from './lacados.js';
import pdfLib from 'pdf-lib';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formatNumber } from './math.js';
import { fabricDropAdjustmentCm } from './fabricDropAdjustment.js';
import { structureNotes } from './structureNotes.js';
import { resolveFabric } from './fabricCatalog.js';
import { getFabricPatternDiagram, getAwningDiagram, isFabricOnlyModel, isVerticalAwningModel, normalizeFabricDiagramOverride } from './modelBehavior.js';
import { normalizeAnticaVariant, resolveAnticaRoundEntry } from './anticaRules.js';
import { anticaDropParts, anticaHasCounterweight, anticaLoadTubeLabel, anticaSeparateValanceDrop, isLegacyAnticaConfig } from './anticaConfig.js';
import { irisHasCassette, normalizeIrisGuideType, normalizeIrisParameters } from './irisParameters.js';
import { buildIrisSquaringView } from './irisSquaringView.js';
import { resolverDelanteEnrollable, textoDelanteEnrollable } from './enrollableOpciones.js';
import { getIrisWindow } from './irisWindow.js';
import { pañosVentanaCortina } from './corteLona/cortina.js';
import { formaBambalina, normalizarBastillasBamba } from './corteLona/bambalina.js';
import { resolveConfiguredDrawing } from './drawingParameters.js';
import { shortFabricName } from './fabricShortName.js';
import { crearLienzoSvg, superficiePlanoTecnico } from './dibujoSvg.js';
import { cambioIrisOpeningAwning } from './cambioIrisRules.js';

// El Cambio Iris dibuja su ventana como el Iris, sobre un hueco de frente × caída del pedido.
const isCambioIris = (awning) => String(awning?.model || '').trim().toUpperCase() === 'CAMBIO IRIS';
const irisWindowSource = (awning) => (isCambioIris(awning) ? cambioIrisOpeningAwning(awning) : awning);

const { PDFDocument: PDFLibDocument } = pdfLib;

const tgmLogoPath = fileURLToPath(new URL('./assets/tgm-logo.png', import.meta.url));
// Hojas fijas que acompañan al despiece de un modelo, en A5 vertical detrás de todas sus páginas de estructura
// (Iván, 05/11/2026: «cuando haya un pedido de Cuarzo Box, este PDF se debe imprimir siempre con el pedido»). Es la de
// oficina: DIBUJOS/TOLDOS/MK MANUALES TECNICOS LLAZA…/1.8_STORBOX_250_COFRE_CASSETTE_TECH/Recorte tapas con piezas especiales.pdf
const HOJAS_DEL_MODELO = { 'CUARZO BOX': new URL('./data/hojas/cuarzo-recorte-tapas.pdf', import.meta.url) };
let hojasCargadas;
const hojaDelModelo = (model) => {
  const url = HOJAS_DEL_MODELO[String(model || '').trim().toUpperCase()];
  if (!url) return null;
  hojasCargadas ??= new Map();
  if (!hojasCargadas.has(url.href)) hojasCargadas.set(url.href, readFileSync(url));
  return hojasCargadas.get(url.href);
};
/** Dibuja cada hoja fija en su página A5 reservada (la que deja pdfkit en blanco detrás del despiece). */
async function ponerHojasDelModelo(out, paginas) {
  for (const { page, hoja } of paginas) {
    const [embebida] = await out.embedPdf(hoja);
    page.drawPage(embebida, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  }
}

const colors = {
  ink: '#10282d',
  inkSoft: '#29474d',
  yellow: '#f7bd19',
  yellowSoft: '#fff8df',
  gray: '#dce4e2',
  grayDark: '#56635f',
  line: '#9aaba8',
  paper: '#ffffff',
  soft: '#f5f7f6',
  green: '#d9f3df',
  greenText: '#0a4a1f',
  amber: '#b45309',
  red: '#7a1d16'
};

const windowsFonts = {
  regular: 'C:/Windows/Fonts/segoeui.ttf',
  semibold: 'C:/Windows/Fonts/seguisb.ttf',
  bold: 'C:/Windows/Fonts/segoeuib.ttf',
  italic: 'C:/Windows/Fonts/segoeuii.ttf'
};
const hasEmbeddedFonts = Object.values(windowsFonts).every(existsSync);
const fonts = hasEmbeddedFonts
  ? { regular: 'ToldosRegular', semibold: 'ToldosSemibold', bold: 'ToldosBold', italic: 'ToldosItalic' }
  : { regular: 'Helvetica', semibold: 'Helvetica-Bold', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique' };

// Con `onlyAwningId` sale solo ese toldo (el panel «Despiece y dibujo»), pero con su letra
// de siempre: el plan se hace con el pedido entero y se filtra después.
//
// Con `renderSheets(hojas)` las páginas de estructura A5 de cada toldo y las de telas A4 (con
// sus continuaciones de observaciones) se cambian por las hojas que imprime Chromium; en el
// recuadro de telas y en la estructura del IRIS se encaja el dibujo de pdfkit. Chromium imprime todas de
// una vez (primero las de estructura, luego las de telas), que es mucho más rápido que una a
// una, y devuelve `{ pdf, pageCounts }`: cuántas páginas ocupa cada hoja, en el mismo orden.
// `htmlStructure` y `htmlFabric` en falso dejan ese tipo de página con pdfkit.
// Si algo falla se avisa con `onSheetError(error, hoja)` (hoja null si no es de una sola hoja)
// y esas páginas salen con pdfkit como siempre: el PDF no se queda nunca sin hacer.
export async function buildOrderPlanteamientoPdf(opciones) {
  // Los llamadores antiguos de exportación también deben dejar un pedido recuperable dentro.
  let review = opciones.review;
  if (!review && opciones.adjuntarRevision !== false) {
    const codigo = String(opciones.order.orderCode ?? '').replace(/[^A-Z0-9_-]+/gi, '') || 'SIN-PEDIDO';
    review = createReviewPackage({ order: { ...opciones.order, orderCode: codigo },
      calculation: { ofs: opciones.calculation?.ofs ?? [], diagnostics: opciones.calculation?.diagnostics ?? [] } });
    // La vista previa puede no tener número todavía; se recuperan exactamente sus datos de entrada.
    review.order = structuredClone(opciones.order);
  }
  return planteamientoConEmbudoCad({ ...opciones, review }, buildWebPlanteamientoPdf);
}

async function buildWebPlanteamientoPdf({ order, calculation, review = null, onlyAwningId = null, renderSheets = null, htmlStructure = true, htmlFabric = true, htmlDiagrams = false, onSheetError = null, sinHojaTelas = null }) {
  const withPdfkit = async () => {
    const { pdf, modelSheets } = await buildPdfkitPlanteamiento({ order, calculation, review, onlyAwningId, attachReview: true, sinHojaTelas });
    if (!modelSheets.length) return pdf;
    const doc = await PDFLibDocument.load(pdf);
    await ponerHojasDelModelo(doc, modelSheets.map(({ index, hoja }) => ({ page: doc.getPage(index), hoja })));
    return Buffer.from(await doc.save());
  };
  if (!renderSheets || (!htmlStructure && !htmlFabric)) return withPdfkit();
  let structureSheets;
  let fabricSheets;
  try {
    structureSheets = htmlStructure ? buildStructureSheetPages({ order, calculation, onlyAwningId }) : [];
    fabricSheets = htmlFabric ? buildFabricSheetPages({ order, calculation, onlyAwningId, sinHojaTelas }) : [];
  } catch (error) {
    notifySheetError(onSheetError, error, null);
    return withPdfkit();
  }
  const sheets = [...structureSheets, ...fabricSheets];
  if (sheets.length === 0) return withPdfkit();

  const { pdf: base, structureRanges, fabricRanges, modelSheets } = await buildPdfkitPlanteamiento({ order, calculation, review, onlyAwningId, attachReview: false, sinHojaTelas });
  const plan = buildPlanteamientoPlan(order, calculation, { onlyAwningId, sinHojaTelas });
  // Los dibujos se hacen mientras Chromium imprime; el que falle deja su hoja con pdfkit.
  const structureDrawings = structureSheets.map((sheet) => {
    if (!sheet.diagramBox) return Promise.resolve({ drawing: null });
    const { awning, ofBlock } = plan.structureEntries[sheet.structureIndex];
    return buildStructureDiagramBoxPdf({ awning, calculation: ofBlock?.calculation, box: sheet.diagramBox, parameters: order?.parameters?.iris })
      .then((drawing) => ({ drawing }), (error) => ({ error }));
  });
  const drawings = fabricSheets.map((sheet) => {
    const { diagram, diagramAwning, diagramCalculation } = plan.fabricPages[sheet.planIndex];
    if (htmlDiagrams) {
      try {
        const svg = buildFabricDiagramSvg({ diagram, awning: diagramAwning, calculation: diagramCalculation });
        if (svg) {
          sheet.diagramSvg = svg;
          return Promise.resolve({ drawing: null });
        }
      } catch (error) {
        // El resto de la hoja sigue en HTML; solo este dibujo vuelve a pdfkit.
        notifySheetError(onSheetError, error, sheet);
      }
    }
    return buildFabricDiagramBoxPdf({ diagram, awning: diagramAwning, calculation: diagramCalculation })
      .then((drawing) => ({ drawing }), (error) => ({ error }));
  });
  let printed = null;
  try {
    printed = await loadPrintedSheets(await renderSheets(sheets), sheets.length);
  } catch (error) {
    notifySheetError(onSheetError, error, null);
  }
  const [structureDrawn, drawn] = await Promise.all([Promise.all(structureDrawings), Promise.all(drawings)]);
  if (!printed) return withPdfkit();

  // Cada hoja impresa con el tramo de páginas de pdfkit que sustituye.
  const replacements = [];
  structureSheets.forEach((sheet, index) => {
    if (structureDrawn[index].error) {
      notifySheetError(onSheetError, structureDrawn[index].error, sheet);
      return;
    }
    // El dibujo acompaña a cada página de despiece, nunca a las continuaciones de notas.
    const drawingPages = Math.max(1, Math.ceil(sheet.despiece.length / sheet.rowsPerPage));
    replacements.push({ range: structureRanges[sheet.structureIndex], indices: printed.indices[index],
      drawing: structureDrawn[index].drawing, box: sheet.diagramBox, drawingPages });
  });
  fabricSheets.forEach((sheet, index) => {
    if (drawn[index].error) {
      notifySheetError(onSheetError, drawn[index].error, sheet);
      return;
    }
    replacements.push({ range: fabricRanges[sheet.planIndex], indices: printed.indices[structureSheets.length + index], drawing: drawn[index].drawing });
  });
  // Si la unión falla por lo que sea, el PDF entero sale con pdfkit como siempre.
  try {
    return await mergeSheets({ order, review, base, printed: printed.sheet, replacements, modelSheets });
  } catch (error) {
    notifySheetError(onSheetError, error, null);
    return withPdfkit();
  }
}

// Abre el PDF de Chromium y dice qué páginas son de cada hoja. Si no cuadra, no se usa nada:
// mejor todo con pdfkit que una hoja con las páginas de otra.
async function loadPrintedSheets({ pdf, pageCounts } = {}, expected) {
  const sheet = await PDFLibDocument.load(pdf);
  const counts = Array.isArray(pageCounts) ? pageCounts : [];
  const valid = counts.length === expected && counts.every((count) => Number.isInteger(count) && count > 0);
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (!valid || total !== sheet.getPageCount()) {
    throw new Error(`Las páginas de las hojas impresas no cuadran (${sheet.getPageCount()} en el PDF, ${counts.join(',') || 'ninguna'} según la hoja).`);
  }
  let start = 0;
  const indices = counts.map((count) => {
    const range = Array.from({ length: count }, (_, offset) => start + offset);
    start += count;
    return range;
  });
  return { sheet, indices };
}

// Un aviso que falla no puede romper el PDF.
function notifySheetError(callback, error, sheet) {
  try {
    callback?.(error, sheet);
  } catch (callbackError) {
    console.error('Falló el aviso de error de la hoja en HTML:', callbackError);
  }
}

// Recorre las páginas de pdfkit y, donde empieza un tramo sustituido, pone las páginas impresas
// de esa hoja y se salta el tramo. `replacements`: { range: { start, end }, indices, drawing }
// (indices = sus páginas en `printed`; drawing = el dibujo de telas o del escuadrado IRIS).
async function mergeSheets({ order, review, base, printed, replacements, modelSheets = [] }) {
  const out = await PDFLibDocument.create();
  out.setTitle(`${order.orderCode || 'Pedido'}-1`);
  out.setSubject('Planteamiento de estructuras y telas');
  out.setCreator('toldos-testar');
  const source = await PDFLibDocument.load(base);
  // Primera página de pdfkit de cada hoja sustituida → lo que va en su lugar.
  const replaced = new Map(replacements.map((replacement) => {
    const { range } = replacement;
    if (!range || !(range.end > range.start)) throw new Error('Una hoja impresa no tiene páginas de pdfkit que sustituir.');
    return [range.start, replacement];
  }));
  // Qué va en cada sitio, en orden: una página de pdfkit o las impresas de una hoja.
  const slots = [];
  for (let index = 0; index < source.getPageCount(); index += 1) {
    if (replaced.has(index)) {
      const replacement = replaced.get(index);
      slots.push({ replacement });
      // Se saltan también las continuaciones de pdfkit de esa hoja (`end` es exclusivo).
      index = replacement.range.end - 1;
    } else {
      slots.push({ index });
    }
  }
  // Las páginas de cada origen se copian de una sola vez. De una en una, cada copia volvía a
  // meter las letras incrustadas: el PDF engordaba y la unión tardaba más de un segundo con
  // siete páginas (medido el 03/10/2026).
  const kept = slots.filter((slot) => !slot.replacement).map((slot) => slot.index);
  const keptPages = new Map((await out.copyPages(source, kept)).map((page, position) => [kept[position], page]));
  const printedIndices = slots.flatMap((slot) => slot.replacement?.indices ?? []);
  const printedPages = new Map((await out.copyPages(printed, printedIndices)).map((page, position) => [printedIndices[position], page]));
  for (const slot of slots) {
    if (!slot.replacement) {
      out.addPage(keptPages.get(slot.index));
      const hoja = modelSheets.find((sheet) => sheet.index === slot.index)?.hoja;
      if (hoja) await ponerHojasDelModelo(out, [{ page: keptPages.get(slot.index), hoja }]);
      continue;
    }
    const { indices, drawing, box = FABRIC_SHEET_DIAGRAM_BOX, drawingPages = 1 } = slot.replacement;
    const pages = indices.map((index) => printedPages.get(index));
    pages.forEach((page) => out.addPage(page));
    if (drawing) {
      const [embedded] = await out.embedPdf(drawing);
      // El recuadro se mide desde arriba; pdf-lib dibuja desde abajo.
      pages.slice(0, drawingPages).forEach((page) => {
        page.drawPage(embedded, { x: box.x, y: page.getHeight() - box.y - box.height, width: box.width, height: box.height });
      });
    }
  }
  if (review) {
    const code = String(review.orderCode || order.orderCode || 'PEDIDO').replace(/[^A-Z0-9_-]+/gi, '') || 'PEDIDO';
    await out.attach(Buffer.from(`${JSON.stringify(review, null, 2)}\n`, 'utf8'), `${code}.toldos.json`, {
      mimeType: 'application/json',
      description: 'Datos editables del pedido para toldos-testar'
    });
  }
  return Buffer.from(await out.save());
}

// El PDF entero con pdfkit. `fabricRanges[planIndex] = { start, end }` dice qué páginas
// (desde 0, `end` exclusivo) ocupa cada página de telas A4 con sus continuaciones, y
// `structureRanges[structureIndex]` las de estructura de cada toldo (todas sus páginas de
// despiece y sus continuaciones de observaciones).
function buildPdfkitPlanteamiento({ order: fullOrder, calculation, review, onlyAwningId, attachReview, sinHojaTelas = null }) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({
      autoFirstPage: false,
      margin: 0,
      info: {
        Title: `${fullOrder.orderCode || 'Pedido'}-1`,
        Subject: 'Planteamiento de estructuras y telas',
        Creator: 'toldos-testar'
      }
    });
    registerFonts(doc);
    // Se cuentan todas las páginas que se añaden (también las de continuación).
    let pageCount = 0;
    const structureRanges = [];
    const fabricRanges = [];
    // Páginas A5 que se rellenan después con la hoja fija de su modelo (pdfkit no incrusta PDF).
    const modelSheets = [];
    doc.on('pageAdded', () => { pageCount += 1; });
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve({ pdf: Buffer.concat(chunks), structureRanges, fabricRanges, modelSheets }));
    doc.on('error', reject);

    const plan = buildPlanteamientoPlan(fullOrder, calculation, { onlyAwningId, sinHojaTelas });
    // Las cabeceras (OF del pedido, observaciones…) hablan solo del toldo que sale.
    const order = onlyAwningId
      ? { ...fullOrder, awnings: fullOrder.awnings.filter((awning) => awning.id === onlyAwningId) }
      : fullOrder;
    plan.structureEntries.forEach(({ awning, index, ofBlock }, structureIndex) => {
      const start = pageCount;
      const split = splitDespiece(ofBlock?.despiece?.rows || []);
      // Hasta DESPIECE_ROWS_PER_PAGE filas por hoja: drawDespieceTable estrecha las filas
      // para que quepan. Por encima, la hoja sigue en otra.
      const pages = Math.max(1, Math.ceil(split.main.length / DESPIECE_ROWS_PER_PAGE), Math.ceil(split.accessories.length / 3));
      for (let page = 0; page < pages; page += 1) {
        doc.addPage({ size: 'A5', layout: 'landscape', margin: 0 });
        const pageBlock = pages === 1 ? ofBlock : {
          ...ofBlock,
          despiece: { ...ofBlock.despiece, rows: [...split.main.slice(page * DESPIECE_ROWS_PER_PAGE, (page + 1) * DESPIECE_ROWS_PER_PAGE), ...split.accessories.slice(page * 3, (page + 1) * 3)] }
        };
        let remaining = drawStructurePage(doc, {
          order, awning, ofBlock: pageBlock, index,
          // Iván, 05/11/2026: que se vea que el despiece sigue en la hoja siguiente.
          continuation: pages > 1 ? ' · ' + (page + 1) + '/' + pages + (page < pages - 1 ? ' · EL DESPIECE SIGUE EN LA HOJA SIGUIENTE' : '') : '',
          showNotes: page === pages - 1
        });
        while (remaining) {
          doc.addPage({ size: 'A5', layout: 'landscape', margin: 0 });
          drawStructureHeader(doc, { order, awning, index, margin: 14, pageW: doc.page.width });
          remaining = drawNotesBox(doc, 14, 88, doc.page.width - 28, doc.page.height - 24, remaining, true);
          drawPageFooter(doc, 14, doc.page.width, doc.page.height, `Toldo ${letraToldo(awning, index)} · Observaciones (continuación)`);
        }
      }
      structureRanges[structureIndex] = { start, end: pageCount };
      // Detrás de la última página del despiece y de sus continuaciones, aunque ocupe varias hojas.
      const hoja = hojaDelModelo(awning.model);
      if (hoja) {
        doc.addPage({ size: 'A5', layout: 'portrait', margin: 0 });
        modelSheets.push({ index: pageCount - 1, hoja });
      }
    });

    const fabricTotals = summarizeFabricPage(plan.fabricPages.flatMap(({ entries }) => entries.map(toFabricLine)));
    plan.fabricPages.forEach(({ entries, diagram, diagramAwning, diagramCalculation }, planIndex) => {
      const start = pageCount;
      doc.addPage({ size: 'A4', layout: 'landscape', margin: 0 });
      let remaining = drawFabricPage(doc, { order, entries, diagram, diagramAwning, diagramCalculation, fabricTotals });
      while (remaining) {
        doc.addPage({ size: 'A4', layout: 'landscape', margin: 0 });
        drawFabricHeader(doc, { order, lines: entries.map(toFabricLine), margin: 24, pageW: doc.page.width });
        remaining = drawFabricNotesBox(doc, 24, 114, doc.page.width - 48, doc.page.height - 32, remaining, true);
        drawPageFooter(doc, 24, doc.page.width, doc.page.height, 'Planteamiento de telas · Observaciones (continuación)');
      }
      fabricRanges[planIndex] = { start, end: pageCount };
    });

    // Tras producir el pedido, este mismo documento se guarda también en la
    // carpeta anual. El adjunto mantiene la revisión reabrible desde la web.
    if (review && attachReview) {
      const code = String(review.orderCode || order.orderCode || 'PEDIDO')
        .replace(/[^A-Z0-9_-]+/gi, '') || 'PEDIDO';
      doc.file(Buffer.from(`${JSON.stringify(review, null, 2)}\n`, 'utf8'), {
        name: `${code}.toldos.json`,
        type: 'application/json',
        relationship: 'Data',
        description: 'Datos editables del pedido para toldos-testar'
      });
    }

    doc.end();
  });
}

export function buildPlanteamientoPlan(order, calculation, { onlyAwningId = null, sinHojaTelas = null } = {}) {
  // Se filtra tras numerar: cada toldo conserva su índice y, con él, su letra.
  const entries = order.awnings
    .map((awning, index) => ({ awning, index, ofBlock: findAwningBlock(calculation, awning, index) }))
    .filter((entry) => entry.ofBlock && (!onlyAwningId || entry.awning.id === onlyAwningId));
  // El HERA entra como cualquier modelo completo (Iván, 03/10/2026).
  const structureEntries = entries.filter(({ awning }) => !isFabricOnlyModel(awning.model));
  const grouped = new Map();
  // `sinHojaTelas(toldo, índice)`: toldos sin hoja de telas, porque sus telas van en los CAD del corte (PVC con el corte
  // confirmado, Iván, 25/10/2026). Su estructura sí sale.
  entries.filter(({ awning, index }) => !sinHojaTelas?.(awning, index)).forEach((originalEntry) => {
    const configuredDrawing = resolveConfiguredDrawing(originalEntry.awning, order.parameters?.drawings);
    const entry = configuredDrawing
      ? { ...originalEntry, awning: { ...originalEntry.awning, fabricImage: configuredDrawing.image } }
      : originalEntry;
    const cadDiagram = isHeraAwning(entry.awning) ? 'HERA' : getAwningDiagram(entry.awning);
    const diagram = getFabricPatternDiagram(entry.awning, cadDiagram);
    const groupKey = JSON.stringify([
      fabricDiagramGroupKey(diagram, entry.awning),
      diagram === 'EMBUDO' ? normalizeEmbudo(entry.awning.embudo) : null,
      normalizeFabricImage(entry.awning.fabricImage),
      measuredDiagramKey(diagram, entry.ofBlock?.calculation)
    ]);
    const group = grouped.get(groupKey) || { diagram, diagramAwning: entry.awning, entries: [] };
    group.entries.push(entry);
    grouped.set(groupKey, group);
  });
  const fabricPages = Array.from(grouped.values(), (group) => (
    chunkItems(group.entries, 4).map((pageEntries) => ({
      diagram: group.diagram,
      diagramAwning: pageEntries[0].awning,
      diagramCalculation: resolveDiagramCalculation(pageEntries[0]),
      entries: pageEntries
    }))
  )).flat();
  return { structureEntries, fabricPages };
}

export { getFabricPatternDiagram } from './modelBehavior.js';

// Los dibujos que rotulan medidas no pueden agrupar entradas de distinto corte:
// el rótulo sería correcto solo para la primera. Cada uno declara aquí qué medidas
// muestra, así que añadir un dibujo con cotas obliga a decidirlo.
const measuredDiagrams = {
  BAMBALINA: (calculation) => [calculation?.fabricDrop ?? null],
  ENROLLABLE: (calculation) => [calculation?.fabricWidth ?? null, calculation?.fabricDrop ?? null],
  'CAMBIO ENROLLABLE': (calculation) => [calculation?.fabricWidth ?? null, calculation?.fabricDrop ?? null]
};

function measuredDiagramKey(diagram, calculation) {
  const measures = measuredDiagrams[diagram];
  return measures ? measures(calculation) : null;
}

function fabricDiagramGroupKey(diagram, awning) {
  if (diagram === 'IRIS' && getIrisWindow(irisWindowSource(awning)).enabled) {
    const source = irisWindowSource(awning);
    const window = getIrisWindow(source);
    return [diagram, isCambioIris(awning) ? 'CAMBIO' : '', 'VENTANA', window.toTop, window.reference, window.measure, window.height, window.drop,
      source.irisFrontTop, source.irisFrontBottom, source.irisExitLeft, source.irisExitRight,
      source.irisDiagonal1, source.irisDiagonal2].join('|');
  }
  // El dibujo del HERA es el de su cara interior y el título, su variante: solo comparten
  // hoja los que coinciden en las dos.
  if (diagram === 'HERA') return ['HERA', heraVariantName(awning), heraInteriorFace(awning)].join('|');
  // Lo de delante (pletina o varilla) cambia el rótulo de abajo.
  if (diagram === 'ENROLLABLE' || diagram === 'CAMBIO ENROLLABLE') return [diagram, resolverDelanteEnrollable(awning)].join('|');
  const isCurtain = diagram.startsWith('CORTINA');
  const tube = isCurtain ? configuredEtTube(awning) : null;
  const tubeKey = tube ? JSON.stringify([tube.name, tube.increase, tube.mark]) : '';
  const hasWindow = isCurtain && diagram.includes('VENTANA') && !diagram.includes('SIN-VENTANA');
  const isAntica = diagram === 'ANTICA';
  const valance = fabricValanceGroupKey(awning);
  const valanceState = fabricValanceState(awning);
  if (!hasWindow) {
    return [
      diagram,
      diagram === 'GENERAL' ? awning.sideFinish || 'BASTILLA' : '',
      isCurtain ? normalizeCurtainConfiguration(awning).curtainBottomFinish : '', tubeKey,
      ['SELENA', 'ELECTRA'].includes(awning.model) ? awning.model : '',
      isCurtain || ['GENERAL', 'TOLDO-VELCRO', 'BAMBALINA', 'SUPLEMENTO'].includes(diagram) ? valance : '',
      diagram === 'CORTINA-VELCRO' ? resolveCurtainVelcroHeight(awning) ?? '' : '',
      isAntica ? (isLegacyAnticaConfig(awning) ? normalizeAnticaVariant(awning?.anticaVariant) : anticaDiagramKey(awning)) : '',
      isAntica ? valanceState : ''
    ].join('|');
  }
  return [
    diagram,
    isConfiguredCurtain(awning) ? normalizeCurtainConfiguration(awning).curtainBottomFinish : '', tubeKey,
    isConfiguredCurtain(awning) ? normalizeCurtainConfiguration(awning).curtainWindowReference : '',
    isConfiguredCurtain(awning) ? awning.projection : '',
    awning.curtainWindowExit,
    awning.curtainWindowCorner,
    awning.curtainWindowFloorHeight,
    awning.curtainWindowHeight,
    valance
  ].join('|');
}

function fabricValanceState(awning = {}) {
  if (!(Number(awning.valanceHeight) > 0) && awning.model !== 'BAMBALINA') return 'SIN_BAMBA';
  return String(awning.valanceFabric || '').trim() ? 'BAMBA_SEPARADA' : 'BAMBALINA_INCLUIDA';
}

function fabricValanceGroupKey(awning = {}) {
  const state = fabricValanceState(awning);
  if (state === 'SIN_BAMBA') return state;
  const height = Math.max(0, Number(awning.valanceHeight) || 0);
  const curve = String(awning.valanceCurve || 'RECTA').trim().toUpperCase();
  return `${state}|${height}|${curve}`;
}

function resolveDiagramCalculation(entry) {
  const calculation = entry.ofBlock?.calculation || {};
  const tubeRow = entry.ofBlock?.despiece?.rows?.find((row) => /^TUBO DE CARGA\b/i.test(row.name || ''));
  return {
    ...calculation,
    tubeLoad: tubeRow?.name || calculation.tubeLoad || entry.awning?.tubeLoad || ''
  };
}

// 28 filas caben a unos 8 pt de alto con el texto de 6,3-6,6 pt: el Ágata con cofre, motor
// y tres brazos llega a 27.
const DESPIECE_ROWS_PER_PAGE = 28;

function drawStructurePage(doc, { order, awning, ofBlock, index, continuation = '', showNotes = true }) {
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  const margin = 14;
  drawStructureHeader(doc, { order, awning, index, margin, pageW });

  const top = 86;
  const gap = 8;
  const rightW = 164;
  const leftW = pageW - margin * 2 - gap - rightW;
  const rightX = margin + leftW + gap;
  const split = splitDespiece(ofBlock?.despiece?.rows || []);

  // Todos los modelos reservan las filas reales de observaciones antes de repartir el despiece.
  // Con dibujo (Iris y cortina con ventana) la columna derecha se compacta y el dibujo va al pie.
  const iris = Boolean(structureDiagramKind(awning));
  const anchoring = ofBlock?.despiece?.anchoring;
  const conAnclaje = anchoringIndicated(anchoring);
  const notas = structureNotes(awning, ofBlock?.calculation);
  const dinamicas = showNotes && Boolean(notas.trim());
  const notesBottom = pageH - 24;
  const altoNotas = measureStructureNotes(doc, notas, leftW);
  const accesoriosFilas = dinamicas ? Math.max(1, split.accessories.length) : 3;
  const barras = 13 + (conAnclaje ? 9 + 13 : 0);
  const filas = Math.max(6, split.main.length) + accesoriosFilas + Number(conAnclaje);
  const rowH = dinamicas ? Math.max(8, Math.min(17, Math.floor((notesBottom - top - 14 - barras - 6 - altoNotas) / filas * 100) / 100)) : null;
  const accesoriosH = 13 + accesoriosFilas * (rowH ?? 10);
  const anclajeH = conAnclaje ? 9 + 13 + (rowH ?? 11) : 0;
  const despieceMaxBottom = pageH - 20 - accesoriosH - anclajeH;
  const despieceBottom = drawDespieceTable(doc, margin, top, leftW, split.main, despieceMaxBottom, rowH);
  if (iris) {
    drawDiagramStructureSide(doc, { order, awning, ofBlock });
  } else drawStructureSide(doc, rightX, top, rightW, { order, awning, calc: ofBlock?.calculation });

  const accessoriesY = despieceBottom;
  // El hueco de 9 pt solo se reserva cuando hay anclaje.
  const anchoringY = accessoriesY + accesoriosH + 9;
  drawAccessories(doc, margin + 28, accessoriesY, leftW - 28, split.accessories, accesoriosFilas, rowH ?? 10);
  drawAnchoring(doc, margin + 28, anchoringY, leftW - 28, anchoring, rowH ?? 11);

  // La derecha solo se usa si ni una fila cabe bajo el despiece. IRIS conserva su dibujo.
  const notesTop = accessoriesY + accesoriosH + anclajeH + 6;
  let remaining = '';
  if (showNotes) {
    remaining = notesBottom - notesTop >= (dinamicas ? 36 : 54)
      ? drawNotesBox(doc, margin, notesTop, leftW, dinamicas ? Math.min(notesBottom, notesTop + altoNotas) : notesBottom, notas)
      : iris ? notas : drawNotesBox(doc, rightX, 336, rightW, notesBottom, notas);
  }
  drawPageFooter(doc, margin, pageW, pageH, `Toldo ${letraToldo(awning, index)} · Estructura${continuation}`);
  return remaining;
}

function drawStructureHeader(doc, { order, awning, index, margin, pageW }) {
  const logoW = 58;
  const orderW = 164;
  const bodyX = margin + logoW;
  const bodyW = pageW - margin - bodyX;
  const valueX = bodyX + 64;
  const orderX = pageW - margin - orderW;

  roundedBox(doc, margin, 12, pageW - margin * 2, 68, 3, colors.paper, colors.ink);
  roundedBox(doc, margin, 12, logoW, 68, 3, colors.paper, colors.line);
  drawTgmMark(doc, margin, 12, logoW, 68);

  drawCell(doc, bodyX, 12, 64, 20, 'OF:', { bold: true, align: 'right', fill: colors.paper });
  drawCell(doc, valueX, 12, 92, 20, value(awning.of), { bold: true, size: 13, align: 'center', fill: colors.yellow });
  drawCell(doc, valueX + 92, 12, orderX - valueX - 92, 20, 'Nº PEDIDO:', { bold: true, size: 7, align: 'right', fill: colors.paper });
  drawCell(doc, orderX, 12, orderW, 20, value(order.orderCode), { bold: true, size: 13, align: 'center', fill: colors.yellow });

  const detailW = pageW - margin - bodyX;
  drawCell(doc, bodyX, 32, 64, 12, 'CLIENTE:', { italic: true, size: 7.2 });
  drawCell(doc, valueX, 32, pageW - margin - valueX, 12, value(order.customer), { semibold: true, size: 7.2 });
  drawAuthorReviewerRow(doc, bodyX, 44, detailW, 12, order, 64, 7.2);
  drawCell(doc, bodyX, 56, 64, 11, 'FECHA:', { italic: true, size: 7 });
  drawCell(doc, valueX, 56, pageW - margin - valueX, 11, formatDate(order.orderDate), { semibold: true, size: 7 });

  doc.rect(bodyX, 67, bodyW, 13).fill(colors.ink);
  doc.fillColor(colors.paper).font(fonts.bold).fontSize(9)
    .text(value(awning.model === 'ELECTRA' ? 'ELECTRA / ELIT VERTICAL' : awning.model === 'MAXISCREEM' ? 'DIANA VERTICAL / MAXISCREEN' : isHeraAwning(awning) ? heraHeading(awning) : awning.model), bodyX + 52, 69, { width: bodyW - orderW - 52, align: 'center' });
  doc.fontSize(8).text(value(isHeraAwning(awning) ? heraDevice(awning) : awning.device), orderX, 69, { width: orderW, align: 'center' });
  doc.fillColor(colors.yellow).font(fonts.bold).fontSize(6.5)
    .text(`TOLDO ${letraToldo(awning, index)}`, bodyX + 7, 69.5, { width: 50 });
}

function drawDespieceTable(doc, x, y, w, rows, maxBottom = Infinity, measuredRowH = null) {
  const verticalW = 28;
  const tableX = x + verticalW;
  const tableW = w - verticalW;
  const headerH = 14;
  const rowCountForHeight = Math.max(6, rows.length);
  // 9,7 pt de alto de fila; si no caben todas, se estrechan (el texto es de 6,3-6,6 pt).
  const rowH = measuredRowH ?? Math.min(9.7, (maxBottom - y - 14) / rowCountForHeight);
  // La tabla imprimía siempre veinte filas y rellenaba de rayas las que sobraban.
  // Ese relleno no lo lee nadie y es el hueco que necesitan las observaciones, así
  // que se dibujan las piezas que hay. El mínimo evita una tabla ridícula cuando
  // un modelo trae muy pocas.
  // El máximo real hoy son 21 filas (ÁGATA BOX COFRE/MOTOR con colocación TECHO).
  // El bloque de anclaje deja hueco hasta unas 23 filas antes de que el ancla
  // llegue al texto del pie de página: hay margen, pero no mucho.
  const rowCount = Math.max(6, rows.length);
  const columns = [24, tableW - 24 - 91 - 34 - 38, 91, 34, 38];
  const labels = ['NUM', 'NOMBRE PIEZA', 'REFERENCIA', 'UNID.', 'LONGIT.'];

  roundedBox(doc, x, y + headerH, verticalW, rowH * rowCount, 2, colors.grayDark, colors.ink);
  const labelCenterX = x + verticalW / 2;
  const labelCenterY = y + headerH + (rowH * rowCount) / 2;
  doc.save();
  doc.rotate(-90, { origin: [labelCenterX, labelCenterY] });
  doc.fillColor(colors.ink).font(fonts.bold).fontSize(10)
    .text('DESPIECE', labelCenterX - 55, labelCenterY - 5, { width: 110, align: 'center', lineBreak: false });
  doc.restore();

  let cellX = tableX;
  labels.forEach((label, columnIndex) => {
    drawCell(doc, cellX, y, columns[columnIndex], headerH, label, { fill: colors.inkSoft, color: colors.paper, bold: true, size: 7.2, align: 'center' });
    cellX += columns[columnIndex];
  });

  for (let index = 0; index < rowCount; index += 1) {
    const row = rows[index];
    const rowY = y + headerH + index * rowH;
    const fill = index % 2 ? colors.paper : colors.soft;
    const values = [row?.num || index + 1, row?.name || '', row?.reference || '', row?.units || '', row?.length ?? ''];
    cellX = tableX;
    values.forEach((cellValue, columnIndex) => {
      drawCell(doc, cellX, rowY, columns[columnIndex], rowH, cellValue, {
        fill,
        size: measuredRowH === null ? (columnIndex === 1 ? 6.6 : 6.3) : Math.min(columnIndex === 1 ? 6.6 : 6.3, rowH * 0.68),
        align: columnIndex === 1 ? 'center' : columnIndex === 0 || columnIndex > 2 ? 'center' : 'left',
        bold: columnIndex === 1 && /TUBO|BRAZO|MOTOR|MAQUINA/.test(String(cellValue).toUpperCase())
      });
      cellX += columns[columnIndex];
    });
  }

  return y + headerH + rowCount * rowH;
}

// La medida de partida del toldo; si no la tiene (el Iris se mide por el hueco y se guarda con
// frente y caída a 0), la del cálculo.
function partingMeasure(value, fromCalculation) {
  return Number(value) > 0 ? value : fromCalculation ?? value;
}

function drawStructureSide(doc, x, y, w, { order, awning, calc }) {
  // IRIS no recibe width/projection: los deriva del escuadrado del hueco y
  // los deja en calc.width/calc.projection. Para el resto de modelos
  // calculation.width/projection son una copia literal de awning.width/
  // projection, así que el fallback no cambia nada fuera de IRIS.
  const partingWidth = partingMeasure(awning.width, calc?.width);
  const partingProjection = partingMeasure(awning.projection, calc?.projection);
  const hera = isHeraAwning(awning) ? heraStructureData(awning, calc) : null;
  drawMiniTable(doc, x, y, w, 'DATOS DE PARTIDA', [
    ['FRENTE', formatNumber(partingWidth)],
    [isVerticalAwningModel(awning.model) ? 'CAÍDA TOLDO' : 'SALIDA TOLDO', formatNumber(partingProjection)],
    ['UNIDADES', formatNumber(awning.units)],
    ...(hera?.chain ? [['ALTURA', formatNumber(hera.height)]] : [])
  ]);

  const valid = calc?.valid !== false;
  roundedBox(doc, x, y + 69, w, 43, 3, valid ? colors.green : '#fae0dc', colors.ink);
  doc.fillColor(valid ? colors.greenText : colors.red).font(fonts.bold).fontSize(15)
    // Antes "VERDADERO", copiado del Excel; ahora la misma palabra que la tarjeta (Iván, 23/09/2026).
    .text(valid ? 'VÁLIDO' : 'REVISAR', x + 5, y + 84, { width: w - 10, align: 'center' });

  // El HERA no pide lacado de estructura: va el color de la cadena o de los mecanismos, y el
  // lado del mando y la colocación solo si el toldo los trae.
  if (hera) {
    drawMiniTable(doc, x, y + 123, w, 'DETALLES', [
      [hera.chain ? 'COLOR CADENA' : 'COLOR MEC.', hera.color],
      ['DISPOSIT.', hera.device],
      ...(hera.side ? [['LADO MANDO', hera.side]] : []),
      ...(hera.placement ? [['COLOC. TOLD.', hera.placement]] : [])
    ], 11);
  } else drawMiniTable(doc, x, y + 123, w, 'DETALLES', [
      ['LACADO', lacadoPrintName(awning.structureColor || order.structureColor)],
    ['DISPOSIT.', awning.device],
    [String(awning.device || '').toUpperCase() === 'MOTOR' ? 'POS. MOTOR' : 'COLOC. MAQ.', awning.machineSide],
    ['COLOC. TOLD.', awning.placement],
    ...(awning.model === 'ELECTRA' ? [['VARIANTE', awning.submodel]] : []),
    ...(awning.model === 'ELECTRA' ? [['SOPORTE', awning.electraSupport]] : []),
    ...(calc?.dropArmMode === 'VERTICAL_170' ? [['TRABAJO', 'BAJADA VERTICAL 170°']] : [])
  ], awning.model === 'ELECTRA' ? 9.5 : 11);

  drawMiniTable(doc, x, y + 197, w, 'DIMENSIONES TELA', [
    ['TELA', calc ? formatNumber(calc.fabricWidth) : '-'],
    [isVerticalAwningModel(awning.model) ? 'CAÍDA PAÑO' : 'SALIDA PAÑO', calc ? formatNumber(calc.fabricDrop) : '-'],
    ['PAÑO', calc ? glassPiecesLabel(calc) || `${formatNumber(calc.fabricMl)} ML${rotatedFabricSuffix(calc)}` : '-']
  ]);
}

// Los números de este bloque son huecos fijos del formulario (21 el mando, 22
// el sensor, 23 el currón), no posiciones correlativas: no se pueden derivar de
// cuántas filas trajo el despiece. Cuando el despiece de un modelo ya imprime
// una fila numerada 21 o más (ÁGATA BOX COFRE/MOTOR con colocación TECHO,
// que llega a 21), esa hoja repite un número entre la tabla de despiece y este
// bloque; es un defecto conocido y no lo arregla esta función.
//
// Arreglarlo bien no es tocar este número de arranque: es que splitDespiece
// (más abajo) reparta las filas por su `num` de formulario en vez de por el
// regex /MANDO|SENSOR|RECEPTOR/i sobre el nombre, que ya no reconoce las
// descripciones reales de Somfy (EOLIS 3D WIREFREE IO, SUNIS II IO, CURRON
// MONOBLOCK 350) y deja esas filas con hueco de accesorio dentro de
// split.main. Eso cambia qué imprime el despiece y queda fuera de esta tarea.
function drawAccessories(doc, x, y, w, rows, count = 3, rowH = 10) {
  drawBar(doc, x, y, w, 13, 'ELEMENTOS ACCESORIOS');
  for (let index = 0; index < count; index += 1) {
    const row = rows[index];
    const rowY = y + 13 + index * rowH;
    const size = (original) => Math.min(original, rowH * 0.68);
    drawCell(doc, x, rowY, 24, rowH, 21 + index, { size: size(6), align: 'center' });
    drawCell(doc, x + 24, rowY, w - 24 - 91 - 34, rowH, row?.name || '', { size: size(5.8), align: 'center' });
    drawCell(doc, x + w - 125, rowY, 91, rowH, row?.reference || '', { size: size(5.6) });
    drawCell(doc, x + w - 34, rowY, 34, rowH, row?.units || '', { size: size(6), align: 'center' });
  }
}

function anchoringIndicated(anchoring) {
  return Boolean(anchoring && String(anchoring.name ?? '').trim().toUpperCase() !== 'NO INDICADO'
    && /[^\s—-]/.test(String(anchoring.reference ?? '')));
}

function drawAnchoring(doc, x, y, w, anchoring, rowH = 11) {
  if (!anchoringIndicated(anchoring)) return;
  drawBar(doc, x, y, w, 13, 'SISTEMA DE ANCLAJE');
  const size = (original) => Math.min(original, rowH * 0.68);
  drawCell(doc, x, y + 13, 24, rowH, '25', { size: size(6), align: 'center' });
  drawCell(doc, x + 24, y + 13, w - 24 - 91 - 34, rowH, anchoring.name, { size: size(5.8), align: 'center' });
  drawCell(doc, x + w - 125, y + 13, 91, rowH, anchoring.reference, { size: size(5.6) });
  drawCell(doc, x + w - 34, y + 13, 34, rowH, anchoring.units || '', { size: size(6), align: 'center' });
}

// Mide el texto con la misma fuente y anchura con las que se imprime. Devuelve
// íntegro el resto para la página siguiente, sin elipsis ni pérdida de palabras.
function splitNotesToFit(doc, notes, width, height, size = 6.5) {
  doc.font(fonts.regular).fontSize(size);
  const fits = (text) => doc.heightOfString(text, { width }) <= height - 1;
  if (fits(notes)) return [notes, ''];
  let low = 1;
  let high = notes.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (fits(notes.slice(0, middle))) low = middle;
    else high = middle - 1;
  }
  const lastSpace = Math.max(notes.lastIndexOf(' ', low), notes.lastIndexOf('\n', low));
  const cut = lastSpace > 0 ? lastSpace : low;
  return [notes.slice(0, cut).trimEnd(), notes.slice(cut).trimStart()];
}

function structureNoteRows(notes) {
  return String(notes ?? '').split(/\r\n?|\n/).map((fila) => fila.trim()).filter(Boolean);
}

function measureStructureNotes(doc, notes, width, size = 9) {
  doc.font(fonts.regular).fontSize(size);
  // Filete y margen de cada comentario, más título y margen inferior.
  return 25.5 + structureNoteRows(notes).reduce((alto, fila) => alto + doc.heightOfString(fila, { width: width - 8 }) + 4.4, 0);
}

function drawNotesBox(doc, x, y, w, bottom, notes, continuation = false, size = 9) {
  const text = String(notes ?? '').trim();
  if (!text) {
    // Sin observaciones conserva la casilla vacía del PDF de reserva.
    roundedBox(doc, x, y, w, bottom - y, 2, colors.paper, colors.ink);
    doc.fillColor(colors.ink).font(fonts.bold).fontSize(6.5).text('OBSERVACIONES', x + 4, y + 4);
    doc.font(fonts.regular).text('-', x + 4, y + 15.75, { width: w - 8 });
    return '';
  }
  const pendientes = structureNoteRows(text);
  const visibles = [];
  let alto = 19.5;
  while (pendientes.length) {
    const fila = pendientes[0];
    const disponible = bottom - y - alto - 8.4;
    doc.font(fonts.regular).fontSize(size);
    if (disponible < doc.heightOfString('Ág', { width: w - 8 }) + 1) break;
    const [visible, resto] = splitNotesToFit(doc, fila, w - 8, disponible, size);
    const h = doc.heightOfString(visible, { width: w - 8 }) + 4.4;
    visibles.push({ texto: visible, h });
    alto += h;
    pendientes.shift();
    if (resto) {
      pendientes.unshift(resto);
      break;
    }
  }
  if (!visibles.length) return text;
  roundedBox(doc, x, y, w, alto + 4, 2, colors.yellowSoft, colors.yellow);
  doc.fillColor(colors.ink).font(fonts.bold).fontSize(size)
    .text(continuation ? 'Observaciones (continuación)' : 'OBSERVACIONES', x + 4, y + 4);
  let arriba = y + 19.5;
  for (const fila of visibles) {
    doc.save().strokeColor('#b6a574').lineWidth(0.4).moveTo(x + 4, arriba).lineTo(x + w - 4, arriba).stroke().restore();
    const partes = /^([A-Z]{1,3}:)\s+([\s\S]*)$/.exec(fila.texto);
    doc.fillColor(colors.ink).font(partes ? fonts.bold : fonts.regular).fontSize(size);
    if (partes) doc.text(`${partes[1]} `, x + 4, arriba + 2, { width: w - 8, continued: true });
    doc.font(fonts.regular).text(partes?.[2] ?? fila.texto, partes ? undefined : x + 4, partes ? undefined : arriba + 2, { width: w - 8 });
    arriba += fila.h;
  }
  return pendientes.join('\n');
}

// Tamaño de letra de las observaciones en la página de telas.
const FABRIC_PAGE_TEXT = 9;

// Solo telas: una fila por comentario, filete fino y letra en negrita.
function drawFabricNotesBox(doc, x, y, w, bottom, notes, continuation = false) {
  const pendientes = String(notes).split('\n').filter(Boolean);
  const filas = [];
  const size = FABRIC_PAGE_TEXT;
  let alto = 19.5;
  while (pendientes.length) {
    const fila = pendientes[0];
    const partes = /^([A-Z]{1,3}:)\s+([\s\S]*)$/.exec(fila);
    const letra = partes?.[1] || '';
    doc.font(fonts.bold).fontSize(size);
    const sangria = letra ? doc.widthOfString(`${letra} `) : 0;
    const ancho = w - 8 - sangria;
    const espacio = bottom - y - alto - 8;
    if (espacio < 12) break;
    const [visible, resto] = splitNotesToFit(doc, partes?.[2] ?? fila, ancho, espacio, size);
    doc.font(fonts.regular).fontSize(size);
    const h = doc.heightOfString(visible, { width: ancho }) + 4;
    filas.push({ letra, sangria, texto: visible, ancho, h });
    alto += h;
    pendientes.shift();
    if (resto) {
      pendientes.unshift(`${letra ? `${letra} ` : ''}${resto}`);
      break;
    }
  }
  roundedBox(doc, x, y, w, alto + 4, 2, colors.yellowSoft, colors.yellow);
  doc.fillColor(colors.ink).font(fonts.bold).fontSize(size)
    .text(continuation ? 'Observaciones (continuación)' : 'OBSERVACIONES', x + 4, y + 4);
  let arriba = y + 19.5;
  for (const fila of filas) {
    doc.save().strokeColor('#b6a574').lineWidth(0.4).moveTo(x + 4, arriba).lineTo(x + w - 4, arriba).stroke().restore();
    if (fila.letra) doc.fillColor(colors.ink).font(fonts.bold).fontSize(size).text(fila.letra, x + 4, arriba + 2, { lineBreak: false });
    doc.fillColor(colors.ink).font(fonts.regular).fontSize(size)
      .text(fila.texto, x + 4 + fila.sangria, arriba + 2, { width: fila.ancho });
    arriba += fila.h;
  }
  return pendientes.join('\n');
}

// Recuadro del dibujo de confección en la página de telas A4 apaisada (puntos desde arriba a la
// izquierda). La página HTML lo deja libre y el servidor encaja ahí el dibujo de pdfkit.
export const FABRIC_SHEET_DIAGRAM_BOX = Object.freeze({ x: 36, y: 149, width: 242, height: 300 });

// IRIS conserva la hoja A5: los datos se compactan y el escuadrado ocupa el pie derecho.
export const IRIS_STRUCTURE_DIAGRAM_BOX = Object.freeze({ x: 417.28, y: 245, width: 164, height: 150.53 });

// Iván, 18/11/2026: la cortina con ventana lleva su dibujo en la estructura, como el Iris. Por
// ahora solo los modelos de cortina con despiece (Cambio de cortina no tiene hoja de estructura).
const CURTAIN_STRUCTURE_MODELS = new Set(['CORTINA', 'SELENA', 'ELECTRA']);

/** Qué dibujo lleva la hoja de estructura de un toldo: 'IRIS', 'CORTINA-VENTANA' o null. */
export function structureDiagramKind(awning = {}) {
  const model = String(awning.model || '').trim().toUpperCase();
  if (model === 'IRIS') return 'IRIS';
  if (CURTAIN_STRUCTURE_MODELS.has(model) && awning.curtainHasWindow === true) return 'CORTINA-VENTANA';
  return null;
}

// Columna derecha compacta: DETALLES empieza en 147 con filas de 10 y una barra de 11; la tela va
// detrás y el dibujo debajo, hasta el mismo pie que el escuadrado del Iris.
export const COMPACT_DETAILS_Y = 147;
export function compactFabricY(detailsCount) {
  return COMPACT_DETAILS_Y + 11 + detailsCount * 10 + 3;
}
function compactDiagramBox(detailsCount) {
  const box = IRIS_STRUCTURE_DIAGRAM_BOX;
  const y = compactFabricY(detailsCount) + 44;
  if (y === box.y) return box;
  return { x: box.x, y, width: box.width, height: Math.round((box.y + box.height - y) * 100) / 100 };
}

function drawDiagramStructureSide(doc, { order, awning, ofBlock }) {
  const x = IRIS_STRUCTURE_DIAGRAM_BOX.x;
  const w = IRIS_STRUCTURE_DIAGRAM_BOX.width;
  // Los mismos textos que HTML, para que las medidas y las piezas de cristal coincidan.
  const [sheet] = buildStructureSheetPages({ order: { ...order, awnings: [awning] },
    calculation: { ofs: [{ ...ofBlock, awningIndex: 0 }] } });
  drawMiniTable(doc, x, 86, w, 'DATOS DE PARTIDA', sheet.partida, 10, { barH: 11, size: 6.5 });
  roundedBox(doc, x, 130, w, 14, 2, sheet.valid ? colors.green : '#fae0dc', colors.ink);
  doc.fillColor(sheet.valid ? colors.greenText : colors.red).font(fonts.bold).fontSize(8)
    .text(sheet.valid ? 'VÁLIDO' : 'REVISAR', x, 131, { width: w, align: 'center', lineBreak: false });
  drawMiniTable(doc, x, COMPACT_DETAILS_Y, w, 'DETALLES', sheet.detalles, 10, { barH: 11, size: 6.5 });
  drawMiniTable(doc, x, compactFabricY(sheet.detalles.length), w, 'DIMENSIONES TELA', sheet.tela, 10, { barH: 11, size: 6.5 });
  drawStructureDiagram(doc, sheet.diagramBox, awning, ofBlock?.calculation, order?.parameters?.iris);
}

function drawStructureDiagram(doc, box, awning, calculation, parameters) {
  if (structureDiagramKind(awning) === 'CORTINA-VENTANA') {
    drawCurtainWindowStructureDiagram(doc, box.x, box.y, box.width, box.height, awning, calculation);
  } else drawIrisDiagram(doc, box.x, box.y, box.width, box.height, awning, calculation, parameters);
}

// «—» en lo que no aplica (Iván, 03/10/2026): vacío o el «-» de siempre.
function dash(text) {
  const clean = String(text ?? '').trim();
  return clean && clean !== '-' ? clean : '—';
}

// Datos de cada página de telas A4 para la hoja en HTML (fase 1). Salen de las mismas funciones
// que la página de pdfkit, con los cambios que decidió Iván el 03/10/2026.
export function buildFabricSheetPages({ order: fullOrder, calculation, onlyAwningId = null, sinHojaTelas = null }) {
  const plan = buildPlanteamientoPlan(fullOrder, calculation, { onlyAwningId, sinHojaTelas });
  const order = onlyAwningId
    ? { ...fullOrder, awnings: fullOrder.awnings.filter((awning) => awning.id === onlyAwningId) }
    : fullOrder;
  const fabricTotals = summarizeFabricPage(plan.fabricPages.flatMap(({ entries }) => entries.map(toFabricLine)));
  const header = {
    orderCode: dash(order.orderCode),
    customer: dash(order.customer),
    technician: dash(order.technician),
    reviewer: dash(order.reviewer),
    date: dash(formatDate(order.orderDate)),
    title: 'PLANTEAMIENTO DE TELAS'
  };
  return plan.fabricPages.flatMap(({ entries, diagram }, planIndex) => {
    const lines = entries.map(toFabricLine);
    const works = new Set(lines.map(({ awning }) => fabricWorkLabel(String(awning.model || '').trim().toUpperCase())));
    const pageOf = fabricPageOf(lines);
    const pageCodes = new Set(lines.flatMap(({ calc }) => [calc?.fabricCode, calc?.valanceFabricCode]).filter(Boolean));
    const visible = fabricTotals.filter(({ code }) => pageCodes.has(code));
    const totals = visible.length > 0 ? visible : fabricTotals;
    // summarizeFabricPage solo da código y metros: el nombre sale del cálculo de cada línea.
    const descriptions = new Map(lines.flatMap(({ calc }) => [
      [calc?.fabricCode, calc?.fabricDescription],
      [calc?.valanceFabricCode, calc?.valanceFabricDescription]
    ]).filter(([code, text]) => code && text));
    // Con varias telas no cabe el nombre de cada una y ya sale en sus filas: solo códigos.
    const totalLabel = totals.length > 1
      ? totals.map(({ code }) => code).join(' · ')
      : totals.map(({ code }) => {
        const name = shortFabricName(fabricDescription(code, descriptions.get(code)));
        return name && name !== code ? `${code} · ${name}` : code;
      }).join('');
    return [{
      kind: 'telas',
      planIndex,
      header: { of: dash(pageOf.header), ...header },
      diagramTitle: fabricDiagramHeading(diagram, lines.map(({ awning }) => awning)),
      rotulacion: {
        tela: dash(summarizeAwningValue(lines, 'rotFabric', order.rotTela)),
        bamba: dash(summarizeAwningValue(lines, 'rotValance', order.rotBamba))
      },
      datos: {
        material: dash(summarizeFabricMaterial(lines)),
        curva: dash(fabricPageCurve(lines)),
        remate: dash(summarizeRemate(lines, order))
      },
      rows: lines.map((line) => {
        const detail = buildFabricLineDetail(line.awning, line.calc, order);
        const work = works.size > 1 ? detail.workLabel : '';
        return {
          letter: letraToldo(line.awning, line.index),
          fabricWidth: dash(detail.fabricWidth),
          dropLabel: isVerticalAwningModel(line.awning.model) ? 'CAÍDA' : 'SALIDA',
          fabricDrop: dash(detail.fabricDrop),
          units: dash(detail.units),
          line: [work, pageOf.inRows ? `OF ${dash(line.awning.of)}` : '', buildFabricRowInstruction(line, lines, order)]
            .filter(Boolean).join(' · ')
        };
      }),
      total: {
        label: glassCurtainLabel(lines) || totalLabel || 'TELA SIN DEFINIR',
        amount: glassCurtainTotal(lines)
          || `${formatFabricTotal(totals, lines)} ML`
      },
      notes: fabricPageNotes(order, lines),
      footer: 'Planteamiento de telas'
    }];
  });
}

// Datos de cada página de estructura A5 para la hoja en HTML (fase 2). Salen de lo mismo que
// drawStructurePage (cabecera, despiece, columna derecha, accesorios y anclaje), con los cambios
// que decidió Iván el 03/10/2026: coma decimal, «—» en lo vacío, el modelo con tilde, palabras
// enteras en DETALLES, el paño con un decimal y accesorios y anclaje sin número de fila.
export function buildStructureSheetPages({ order: fullOrder, calculation, onlyAwningId = null }) {
  const plan = buildPlanteamientoPlan(fullOrder, calculation, { onlyAwningId });
  const order = onlyAwningId
    ? { ...fullOrder, awnings: fullOrder.awnings.filter((awning) => awning.id === onlyAwningId) }
    : fullOrder;
  return plan.structureEntries.map(({ awning, index, ofBlock }, structureIndex) => {
    const calc = ofBlock?.calculation;
    const split = splitDespiece(ofBlock?.despiece?.rows || []);
    const anchoring = ofBlock?.despiece?.anchoring;
    const vertical = isVerticalAwningModel(awning.model);
    const letter = letraToldo(awning, index);
    const modelName = String(awning.model ?? '').trim().toUpperCase();
    const model = awning.model === 'ELECTRA'
      ? 'ELECTRA / ELIT VERTICAL'
      : awning.model === 'MAXISCREEM'
        ? 'DIANA VERTICAL / MAXISCREEN'
        : dash(isHeraAwning(awning) ? heraHeading(awning) : generalHeadingNames[modelName] || modelName);
    const motor = String(awning.device || '').toUpperCase() === 'MOTOR';
    const hera = isHeraAwning(awning) ? heraStructureData(awning, calc) : null;
    // El HERA no pide lacado de estructura: va el color de la cadena o de los mecanismos.
    const detalles = hera ? [
      [hera.chain ? 'COLOR CADENA' : 'COLOR MECANISMOS', dash(hera.color)],
      ['DISPOSITIVO', dash(hera.device)],
      ...(hera.side ? [['LADO MANDO', hera.side]] : []),
      ...(hera.placement ? [['COLOCACIÓN TOLDO', hera.placement]] : [])
    ] : [
      ['LACADO', dash(lacadoPrintName(awning.structureColor || order.structureColor))],
      ['DISPOSITIVO', dash(awning.device)],
      [motor ? 'POSICIÓN MOTOR' : 'COLOCACIÓN MÁQUINA', dash(awning.machineSide)],
      ['COLOCACIÓN TOLDO', dash(awning.placement)],
      ...(awning.model === 'ELECTRA' ? [['VARIANTE', dash(awning.submodel)], ['SOPORTE', dash(awning.electraSupport)]] : []),
      ...(calc?.dropArmMode === 'VERTICAL_170' ? [['TRABAJO', 'BAJADA VERTICAL 170°']] : [])
    ];
    return {
      kind: 'estructura',
      structureIndex,
      ...(structureDiagramKind(awning) ? { diagramBox: compactDiagramBox(detalles.length) } : {}),
      header: {
        of: dash(awning.of),
        orderCode: dash(order.orderCode),
        customer: dash(order.customer),
        technician: dash(order.technician),
        reviewer: dash(order.reviewer),
        date: dash(formatDate(order.orderDate)),
        letter,
        model,
        device: dash(hera ? hera.device : awning.device)
      },
      despiece: split.main.map((row, position) => ({
        num: String(row.num || position + 1),
        name: dash(row.name),
        reference: dash(row.reference),
        units: dash(row.units),
        length: structureLength(row.length),
        bold: /TUBO|BRAZO|MOTOR|MAQUINA/.test(String(row.name ?? '').toUpperCase())
      })),
      rowsPerPage: DESPIECE_ROWS_PER_PAGE,
      accessories: split.accessories.map((row) => ({
        name: dash(row.name),
        reference: dash(row.reference),
        units: dash(row.units)
      })),
      anchoring: anchoringIndicated(anchoring) ? {
        name: anchoring?.name || 'NO INDICADO',
        reference: dash(anchoring?.reference),
        units: dash(anchoring?.units)
      } : null,
      // IRIS no recibe frente ni caída: los deja el cálculo, como en drawStructureSide.
      partida: [
        ['FRENTE', dash(formatNumber(partingMeasure(awning.width, calc?.width)))],
        [vertical ? 'CAÍDA TOLDO' : 'SALIDA TOLDO', dash(formatNumber(partingMeasure(awning.projection, calc?.projection)))],
        ['UNIDADES', dash(formatNumber(awning.units))],
        ...(hera?.chain ? [['ALTURA', dash(formatNumber(hera.height))]] : [])
      ],
      valid: calc?.valid !== false,
      detalles,
      tela: [
        ['TELA', calc ? dash(formatNumber(calc.fabricWidth)) : '—'],
        [vertical ? 'CAÍDA PAÑO' : 'SALIDA PAÑO', calc ? dash(formatNumber(calc.fabricDrop)) : '—'],
        ['PAÑO', calc ? glassPiecesLabel(calc) || `${calc.fabricRotated ? formatFabricLength(calc.fabricMl) : formatFabricMeasure(calc.fabricMl)} ML${rotatedFabricSuffix(calc)}` : '—']
      ],
      notes: String(structureNotes(awning, calc) ?? '').trim(),
      footer: `Toldo ${letter} · Estructura`
    };
  });
}

// La longitud de una pieza llega como número o como texto: siempre con coma decimal.
function structureLength(length) {
  if (typeof length === 'number') return dash(formatNumber(length));
  const text = String(length ?? '').trim();
  return /^\d+\.\d+$/.test(text) ? text.replace('.', ',') : dash(text);
}


function drawFabricPage(doc, { order, entries, diagram, diagramAwning, diagramCalculation, fabricTotals }) {
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  const margin = 24;
  const lines = entries.map(toFabricLine);
  drawFabricHeader(doc, { order, lines, margin, pageW });
  const remaining = drawExcelFabricBody(doc, { order, lines, diagram, diagramAwning, diagramCalculation, fabricTotals, margin, pageW, pageH });
  drawPageFooter(doc, margin, pageW, pageH, 'Planteamiento de telas');
  return remaining;
}

// Todos los modelos comparten la lectura del Excel histórico: cajas rectas,
// pocos rellenos, cotas arriba y el total de metros lineales grande al pie.
// Solo cambia el dibujo de la izquierda, que es el propio de cada modelo.
function drawExcelFabricBody(doc, { order, lines, diagram, diagramAwning, diagramCalculation, fabricTotals, margin, pageW, pageH }) {
  const outerY = 114;
  const outerBottom = pageH - 32;
  doc.rect(margin, outerY, pageW - margin * 2, outerBottom - outerY)
    .fillAndStroke(colors.paper, '#202020');

  const diagramX = margin + 12;
  const diagramW = 242;
  // El título ocupa el mismo ancho que el dibujo.
  drawCell(doc, diagramX, 123, diagramW, 21, fabricDiagramHeading(diagram, lines.map(({ awning }) => awning)), {
    bold: true, size: 12, minSize: 9, fit: true, align: 'center', fill: colors.paper
  });
  drawFabricDiagram(doc, diagramX, 149, diagramW, 300, diagram, diagramAwning, diagramCalculation);
  const pageNotes = fabricPageNotes(order, lines);
  const remainingNotes = pageNotes
    // Con letra de 9 pt, el recuadro sube para que quepan unas siete líneas.
    ? drawFabricNotesBox(doc, diagramX, 456, diagramW, outerBottom - 10, pageNotes)
    : '';

  const contentX = margin + 270;
  const contentW = pageW - margin - 12 - contentX;
  const gap = 14;
  // Rotulación pegada a la izquierda, en línea con las letras A, B…, y solo con el ancho que
  // pide un SÍ/NO: el hueco que dejaba va a DATOS BÁSICOS, para que la tela se lea con letra
  // grande (Iván, 02/10/2026).
  const rotW = 170;
  drawMiniTable(doc, contentX, 123, rotW, 'ROTULACIÓN', [
    ['TELA', summarizeAwningValue(lines, 'rotFabric', order.rotTela)],
    ['BAMBA', summarizeAwningValue(lines, 'rotValance', order.rotBamba)]
  ], 20, { preserveBlank: true, neutral: true, size: 9.5, barH: 17, barSize: 9.5 });
  drawMiniTable(doc, contentX + rotW + gap, 123, contentW - rotW - gap, 'DATOS BÁSICOS', [
    ['MATERIAL', summarizeFabricMaterial(lines)],
    ['CURVA', fabricPageCurve(lines)],
    ['REMATE', summarizeRemate(lines, order)]
  ], 20, { preserveBlank: true, neutral: true, size: 9.5, valueSize: 11.5, barH: 17, barSize: 9.5 });

  const rowY = 214;
  const rowH = 62;
  const rowGap = 9;
  const letterW = 54;
  const showOfInRows = fabricPageOf(lines).inRows;
  lines.forEach((line, localIndex) => {
    const y = rowY + localIndex * (rowH + rowGap);
    const detail = buildFabricLineDetail(line.awning, line.calc, order);
    drawCell(doc, contentX, y, letterW, rowH, letraToldo(line.awning, line.index), {
      bold: true, size: 26, align: 'center', fill: colors.yellow
    });

    const metricsX = contentX + letterW + 10;
    const available = contentW - letterW - 10;
    const unitsW = 66;
    const metricGap = 13;
    const metricW = (available - unitsW - metricGap * 2) / 2;
    drawFabricMetric(doc, metricsX, y, metricW, 'TELA', detail.fabricWidth, 29, { neutral: true });
    drawFabricMetric(doc, metricsX + metricW + metricGap, y, metricW, isVerticalAwningModel(line.awning.model) ? 'CAÍDA' : 'SALIDA', detail.fabricDrop, 29, { neutral: true });
    drawFabricMetric(doc, metricsX + metricW * 2 + metricGap * 2, y, unitsW, 'UN.', detail.units, 29, { neutral: true });
    drawCell(doc, metricsX, y + 29, metricW, 29, detail.workLabel, {
      size: 11.5, minSize: 8, fit: true, align: 'center', fill: colors.paper
    });
    const instruction = [showOfInRows ? `OF ${value(line.awning.of)}` : '', buildFabricRowInstruction(line, lines, order)]
      .filter(Boolean).join(' · ');
    drawFittedText(doc, instruction, metricsX + metricW + 12, y + 32, available - metricW - 12, 28, {
      font: fonts.semibold, maxSize: 10.5, minSize: 6, align: 'center',
      overflowLabel: '[NOTA COMPLETA EN EL PEDIDO]'
    });
  });

  const pageCodes = new Set(lines.flatMap(({ calc }) => [calc?.fabricCode, calc?.valanceFabricCode]).filter(Boolean));
  const visibleTotals = fabricTotals.filter(({ code }) => pageCodes.has(code));
  const totals = visibleTotals.length > 0 ? visibleTotals : fabricTotals;
  const totalY = outerBottom - 51;
  const labelW = 250;
  doc.rect(contentX, totalY, labelW, 42).fillAndStroke(colors.paper, '#202020');
  drawFittedText(doc, totals.map(({ code }) => code).join(' · ') || 'TELA SIN DEFINIR', contentX + 8, totalY + 5, labelW - 16, 15, {
    font: fonts.semibold, maxSize: 11, minSize: 7, align: 'center', color: '#202020'
  });
  doc.fillColor('#202020').font(fonts.bold).fontSize(11.5)
    .text('PAÑO TOTAL NECESARIO', contentX + 8, totalY + 23, { width: labelW - 16, align: 'center' });
  drawCell(doc, contentX + labelW, totalY, contentW - labelW, 42,
    // Con varias telas el taller quiere la cifra ya sumada; los códigos van al lado.
    `${formatFabricTotal(totals, lines)} ML`, {
      bold: true, size: 23, align: 'right', fill: '#dedede'
    });
  return remainingNotes;
}

// El dibujo de la hoja de telas del HERA: la tela vista de canto junto a la ventana, con la cara
// que queda hacia dentro. Sin letra de toldo, porque la hoja puede llevar varios.
function drawSolapasDiagram(doc, x, y, w, h, awning = {}) {
  drawDiagramShell(doc, x, y, w, h);
  const solapas = normalizeSolapas(awning.solapas);
  const primera = solapas[0] || {};
  const [izquierda, derecha] = formatSolapaVelcroLabels(primera, !awning.bastilla);
  const panelX = x + w * 0.25;
  const panelY = y + h * 0.14;
  const panelW = w * 0.50;
  const panelH = h * 0.70;
  doc.rect(panelX, panelY, panelW, panelH).fillAndStroke('#fbfcfc', '#4f6e63');
  for (const bandX of [panelX, panelX + panelW - 7]) {
    doc.rect(bandX, panelY, 7, panelH).fillAndStroke('#f7eeee', '#8a4f48');
  }
  drawDiagramText(doc, awning.bastilla ? 'CON BASTILLA' : 'AL CORTE', panelX, panelY - 12, panelW);
  drawDiagramText(doc, awning.bastilla ? 'CON BASTILLA' : 'AL CORTE', panelX, panelY + panelH + 4, panelW);
  drawRotatedDiagramText(doc, izquierda, panelX - 11, panelY + panelH / 2, panelH - 12, { fit: true, size: diagramText(5.6) });
  drawRotatedDiagramText(doc, derecha, panelX + panelW + 11, panelY + panelH / 2, panelH - 12, { fit: true, size: diagramText(5.6) });
  doc.fillColor(colors.inkSoft).font(fonts.bold).fontSize(diagramText(7))
    .text(`${solapas.length} ${solapas.length === 1 ? 'SOLAPA' : 'SOLAPAS'}`, panelX + 10, panelY + panelH / 2 - 6, { width: panelW - 20, align: 'center' });
}

function drawEmbudoDiagram(doc, x, y, w, h, awning = {}) {
  drawDiagramShell(doc, x, y, w, h);
  const e = normalizeEmbudo(awning.embudo), etiquetas = etiquetasEmbudo(e);
  const superior = Number(e.contornoArriba) || 1;
  const inferior = e.forma === 'RECTO' ? superior : Number(e.contornoAbajo) || superior;
  const max = Math.max(superior, inferior), cx = x + w / 2;
  const arriba = w * 0.50 * superior / max, abajo = w * 0.50 * inferior / max;
  const y0 = y + h * 0.24, y1 = y + h * 0.72;
  doc.save().lineWidth(1).moveTo(cx - arriba / 2, y0).lineTo(cx + arriba / 2, y0)
    .lineTo(cx + abajo / 2, y1).lineTo(cx - abajo / 2, y1).closePath().fillAndStroke('#fbfcfc', '#4f6e63').restore();
  drawDiagramText(doc, `${etiquetas.arriba} · C ${formatNumber(e.contornoArriba)} CM`, x + 4, y0 - 15, w - 8);
  drawDiagramText(doc, `${etiquetas.abajo} · C ${formatNumber(inferior)} CM`, x + 4, y1 + 5, w - 8);
  drawDiagramText(doc, `ALTO ${formatNumber(e.alto)} CM · X${awning.units || 1}`, x + 4, y0 + (y1 - y0) / 2 - 10, w - 8);
  drawDiagramText(doc, 'DERECHO', x + 4, y0 + (y1 - y0) / 2 + 4, w - 8);
  if (inferior > superior) drawDiagramText(doc, 'BOCA MAYOR ABAJO', x + 4, y1 + 20, w - 8);
}

function drawHeraDiagram(doc, x, y, w, h, awning = {}) {
  const green = '#0b5a26';
  const face = heraInteriorFace(awning);
  drawDiagramShell(doc, x, y, w, h);
  const windowX = x + w * 0.14;
  const fabricX = x + w * 0.34;
  const farX = x + w * 0.84;
  const top = y + h * 0.16;
  const bottom = y + h * 0.78;
  const slant = h * 0.045;
  doc.save();
  doc.strokeColor(colors.grayDark).lineWidth(2).moveTo(windowX, top).lineTo(windowX, bottom).stroke();
  doc.fillColor(colors.grayDark).font(fonts.regular).fontSize(diagramText(6))
    .text('VENTANA', x + 4, y + h * 0.07, { width: (windowX - x) * 2 - 8, align: 'center', lineBreak: false });
  doc.strokeColor(green).lineWidth(2)
    .moveTo(fabricX, top + slant).lineTo(farX, top).lineTo(farX, bottom - slant).lineTo(fabricX, bottom).stroke();
  doc.strokeColor('#a3241c').lineWidth(1.2).moveTo(fabricX, top + slant).lineTo(fabricX, bottom).stroke();
  doc.fillColor(green).font(fonts.bold).fontSize(diagramText(9.5))
    .text(face ? `${face} DENTRO` : 'CARA INTERIOR POR DEFINIR', x + 8, y + h * 0.85, { width: w - 16, align: 'center' });
  doc.restore();
}

function drawFabricHeader(doc, { order, lines, margin, pageW, title = 'PLANTEAMIENTO DE TELAS' }) {
  const logoW = 96;
  const orderW = 166;
  const bodyX = margin + logoW;
  const orderX = pageW - margin - orderW;
  roundedBox(doc, margin, 18, pageW - margin * 2, 88, 4, colors.paper, colors.ink);
  roundedBox(doc, margin, 18, logoW, 88, 4, colors.paper, colors.line);
  drawTgmMark(doc, margin, 18, logoW, 88);

  drawCell(doc, bodyX, 18, orderX - bodyX, 18, 'PEDIDO', { size: 10.5, align: 'right' });
  drawCell(doc, orderX, 18, orderW, 32, value(order.orderCode), { fill: colors.yellow, bold: true, size: 17, minSize: 11, fit: true, align: 'center' });
  drawCell(doc, bodyX, 36, 76, 17, 'CLIENTE:', { italic: true, size: 10 });
  drawCell(doc, bodyX + 76, 36, orderX - bodyX - 76, 17, value(order.customer), { semibold: true, size: 11, minSize: 7, fit: true });
  drawAuthorReviewerRow(doc, bodyX, 53, orderX - bodyX, 17, order, 76, 10.5, { fit: true, minSize: 7 });
  drawCell(doc, bodyX, 70, 76, 17, 'FECHA:', { italic: true, size: 10 });
  drawCell(doc, bodyX + 76, 70, orderX - bodyX - 76, 17, formatDate(order.orderDate), { semibold: true, size: 11, minSize: 7, fit: true });
  const headerOfText = fabricPageOf(lines).header;
  drawCell(doc, orderX, 50, 32, 37, headerOfText ? 'OF' : '', {
    bold: true, size: 10.5, align: 'right', preserveBlank: true
  });
  drawCell(doc, orderX + 32, 50, orderW - 32, 37, headerOfText, {
    bold: true, size: 13, minSize: 7, fit: true, align: 'center', preserveBlank: true
  });
  doc.rect(bodyX, 87, pageW - margin - bodyX, 19).fill(colors.ink);
  drawFittedText(doc, title, bodyX + 4, 90, pageW - margin - bodyX - 8, 16, {
    font: fonts.bold, maxSize: 14, minSize: 10, align: 'center', color: colors.paper
  });
}

// Cuando la página mezcla toldos con distinta tela, curva, remate o rotulación,
// la cabecera dice "SEGÚN TOLDO" y cada fila tiene que decir el suyo.
// Una línea por comentario, solo de los toldos de esta página.
export function fabricPageNotes(order = {}, lines = []) {
  const comentarios = (value) => String(value || '').split(/\r\n?|\n/).map((text) => text.trim()).filter(Boolean);
  const awningNotes = lines.flatMap(({ awning, index }) => {
      const special = String(awning?.model || '').trim().toUpperCase() === 'BAMBALINA' || isHeraAwning(awning);
      // Con imagen sustituta no se ve el dibujo: la varilla y las bastillas van aquí.
      const hiddenDrawing = special && awning.fabricImage && normalizeFabricDiagramOverride('BAMBALINA', awning.fabricDiagramOverride) !== 'SUPLEMENTO';
      const parts = [
        hiddenDrawing && 'VARILLA BLANCA · BASTILLAS LATERALES',
        hiddenDrawing && String(awning.model || '').trim().toUpperCase() === 'BAMBALINA' && notaBastillasBamba(awning),
        ...comentarios(awning.fabricNotes),
        ...(special ? comentarios(awning.structureNotes).map((text) => `ACLARACIONES: ${text}`) : [])
      ].filter(Boolean);
      return parts.map((text) => lines.length > 1 ? `${letraToldo(awning, index)}: ${text}` : text);
    });
  return [...comentarios(order.notes), ...awningNotes].join('\n');
}

// Iris con telón todo de cristal (AR2604748): el paño son piezas de cristal, no metros de lona.
function glassPiecesLabel(calc) {
  const pieces = calc?.irisGlassCurtain ? Number(calc.glassPieces) || 0 : 0;
  return pieces ? `${pieces} ${pieces === 1 ? 'PIEZA' : 'PIEZAS'} CRISTAL` : '';
}

// Iris con telón todo de cristal (AR2604748): el total son piezas de cristal, no metros de lona.
function glassCurtainTotal(lines) {
  if (!lines.length || !lines.every(({ calc }) => calc?.irisGlassCurtain)) return '';
  const pieces = lines.reduce((sum, { awning, calc }) => sum + (Number(calc.glassPieces) || 0) * Math.max(1, Number(awning.units) || 1), 0);
  return `${pieces} ${pieces === 1 ? 'PIEZA' : 'PIEZAS'}`;
}

function glassCurtainLabel(lines) {
  if (!glassCurtainTotal(lines)) return '';
  return `${[...new Set(lines.map(({ calc }) => calc.glassCode).filter(Boolean))].join(' · ')} · CRISTAL ESTABILIZADO`;
}

function buildFabricRowInstruction(line, lines, order) {
  const detail = buildFabricLineDetail(line.awning, line.calc, order);
  const parts = [];
  if (line.calc?.irisGlassCurtain && line.calc.glassPieces) {
    parts.push(`TELÓN DE CRISTAL: ${line.calc.glassPieces} ${line.calc.glassPieces === 1 ? 'PIEZA' : 'PIEZAS'} DE 140 × ${formatNumber(line.calc.glassSize)}`);
  }
  if (summarizeFabricMaterial(lines) === 'VARIAS TELAS') {
    const description = shortFabricName(fabricDescription(line.calc?.fabricCode, line.calc?.fabricDescription)) || 'SIN DEFINIR';
    const code = String(line.calc?.fabricCode || '').trim();
    parts.push(`TELA ${description}${code ? ` · ${code}` : ''}`);
  }
  parts.push(detail.instruction);
  // El ajuste que el técnico puso en la tarjeta ya va dentro de la caída: se dice para que se vea.
  const dropAdjustment = fabricDropAdjustmentCm(line.awning);
  if (dropAdjustment) parts.push(`CAÍDA CON ${dropAdjustment > 0 ? '+' : '−'}${formatNumber(Math.abs(dropAdjustment))} CM DE AJUSTE`);
  if (summarizeValanceCurve(lines) === 'SEGÚN TOLDO' && line.awning.valanceCurve) parts.push(`CURVA ${line.awning.valanceCurve}`);
  if (summarizeRemate(lines, order) === 'SEGÚN TOLDO' && remateValue(line.awning, order)) parts.push(`REMATE ${remateValue(line.awning, order)}`);
  if (summarizeAwningValue(lines, 'rotFabric', order.rotTela) === 'SEGÚN TOLDO') parts.push(`ROT. TELA ${line.awning.rotFabric || order.rotTela || '-'}`);
  if (summarizeAwningValue(lines, 'rotValance', order.rotBamba) === 'SEGÚN TOLDO') parts.push(`ROT. BAMBA ${line.awning.rotValance || order.rotBamba || '-'}`);
  return parts.filter(Boolean).join(' · ');
}

// El dibujo de la hoja de tela: el general de siempre (sin imagen) o el de su tipo. Lo usan la hoja
// del planteamiento y las miniaturas de Parámetros («Lo que sale hoy»): se ve lo mismo en los dos.
function drawFabricDiagram(doc, x, y, w, h, diagram, awning, calculation) {
  // Las imágenes del taller mantienen su encaje propio, sin girarlas ni redibujarlas.
  if (awning?.fabricImage) return drawCustomFabricImage(doc, x, y, w, h, awning.fabricImage);
  // Los identificadores del catálogo o de versiones antiguas sin trazado propio usan la tela GENERAL.
  diagram = SVG_FABRIC_DIAGRAMS.includes(diagram) ? diagram : 'GENERAL';
  doc = superficiePlanoTecnico(doc);
  // Coordenadas normalizadas: el dibujo, las letras y las cotas escalan juntos con el recuadro.
  // Así las mismas proporciones sirven en la hoja de telas y en cualquier miniatura.
  const scale = Math.min(w / 242, h / 300);
  doc.save().translate(x + (w - 242 * scale) / 2, y + (h - 300 * scale) / 2).scale(scale);
  try {
    if (diagram === 'GENERAL') return drawGeneralDiagram(doc, 0, 0, 242, 300, awning);
    return drawAwningDiagram(doc, 0, 0, 242, 300, diagram, awning, calculation);
  } finally { doc.restore(); }
}

/** Medidas del toldo de ejemplo de las miniaturas (frente de tela y caída, en cm). */
export const PREVIEW_CALCULATION = Object.freeze({ fabricWidth: 400, fabricDrop: 275 });

// Trazados propios de confección; cualquier otro identificador se representa con GENERAL.
export const SVG_FABRIC_DIAGRAMS = Object.freeze([
  'GENERAL', 'TOLDO-VELCRO', 'CAMBIO ENROLLABLE', 'SUPLEMENTO', 'SOLAPAS', 'EMBUDO',
  'ENROLLABLE', 'BAMBALINA', 'ANTICA', 'IRIS', 'HERA',
  'CORTINA-SIN-VENTANA', 'CORTINA-VENTANA', 'CORTINA-VELCRO', 'CORTINA-VENTANA-VELCRO',
  'CORTINA-TUBO', 'CORTINA-TUBO-VENTANA'
]);

/** Geometría compartida con el respaldo, sin generar ni incrustar un PDF de dibujo. */
export function buildFabricDiagramSvg({ diagram, awning = {}, calculation = PREVIEW_CALCULATION }) {
  if (awning.fabricImage) return null;
  const medidor = new PDFDocument({ autoFirstPage: false, margin: 0 });
  registerFonts(medidor);
  medidor.addPage({ size: [242, 500], margin: 0 });
  const fuentes = Object.fromEntries(Object.entries(fonts).map(([tipo, nombre]) => [nombre, {
    family: hasEmbeddedFonts ? 'Segoe UI' : 'ToldosHelvetica',
    weight: tipo === 'bold' || (!hasEmbeddedFonts && tipo === 'semibold') ? 700 : tipo === 'semibold' ? 600 : 400,
    style: tipo === 'italic' ? 'italic' : 'normal'
  }]));
  const lienzo = crearLienzoSvg(medidor, fuentes);
  drawFabricDiagram(lienzo, 0, 0, 242, 300, diagram, awning, calculation);
  return lienzo.resultado();
}

/**
 * Una hoja pequeña con el título y el dibujo de la web de un toldo de ejemplo, como en la hoja de
 * tela. Sin la imagen del toldo ni dibujos del taller: es lo que sale «de la web».
 */
export async function buildFabricDiagramPreviewPdf({ awning, calculation = PREVIEW_CALCULATION, width = 242, height = 300 }) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({ autoFirstPage: false, margin: 0, info: { Title: 'Dibujo de la web', Creator: 'toldos-testar' } });
    registerFonts(doc);
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const web = { ...awning, fabricImage: null };
    const diagram = getFabricPatternDiagram(web);
    doc.addPage({ size: [width + 16, height + 85], margin: 0 });
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(colors.paper);
    drawCell(superficiePlanoTecnico(doc), 8, 8, width, 21, fabricDiagramHeading(diagram, [web]), {
      bold: true, size: 12, minSize: 9, fit: true, align: 'center', fill: colors.paper
    });
    drawFabricDiagram(doc, 8, 35, width, height, diagram, web, calculation);
    doc.end();
  });
}

// El dibujo de confección solo, del tamaño exacto de su recuadro: el servidor lo encaja en la
// página de telas impresa desde HTML (fase 1). Mismo código de dibujo que la página de pdfkit.
export async function buildFabricDiagramBoxPdf({ diagram, awning, calculation }) {
  return buildDiagramBoxPdf(FABRIC_SHEET_DIAGRAM_BOX, (doc, width, height) => {
    drawFabricDiagram(doc, 0, 0, width, height, diagram, awning, calculation);
  });
}

export async function buildStructureDiagramBoxPdf({ awning, calculation, box = IRIS_STRUCTURE_DIAGRAM_BOX, parameters }) {
  return buildDiagramBoxPdf(box, (doc, width, height) => {
    drawStructureDiagram(doc, { x: 0, y: 0, width, height }, awning, calculation, parameters);
  });
}

async function buildDiagramBoxPdf({ width, height }, draw) {
  // pdfkit añade una página si un texto cae cerca del borde inferior; se dibuja en una página más
  // alta y luego se recorta a la caja exacta con pdf-lib.
  const tallHeight = height + 200;
  const tall = await new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({ autoFirstPage: false, margin: 0, info: { Title: 'Dibujo de confección', Creator: 'toldos-testar' } });
    registerFonts(doc);
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.addPage({ size: [width, tallHeight], margin: 0 });
    draw(doc, width, height);
    doc.end();
  });
  const source = await PDFLibDocument.load(tall);
  const out = await PDFLibDocument.create();
  const [embeddedPage] = await out.embedPages([source.getPage(0)], [{ left: 0, right: width, top: tallHeight, bottom: tallHeight - height }]);
  const page = out.addPage([width, height]);
  page.drawPage(embeddedPage, { x: 0, y: 0, width, height });
  return Buffer.from(await out.save());
}

function drawAwningDiagram(doc, x, y, w, h, diagram = 'GENERAL', awning = {}, calculation = {}) {
  if (awning.fabricImage) return drawCustomFabricImage(doc, x, y, w, h, awning.fabricImage);
  if (diagram.startsWith('CORTINA')) return drawCurtainDiagram(doc, x, y, w, h, diagram, awning);
  if (diagram === 'TOLDO-VELCRO') return drawToldoVelcroDiagram(doc, x, y, w, h, awning);
  if (diagram === 'CAMBIO ENROLLABLE') return drawChangeRollerDiagram(doc, x, y, w, h, calculation, awning);
  if (diagram === 'SUPLEMENTO') return drawSupplementDiagram(doc, x, y, w, h, awning);
  if (diagram === 'SOLAPAS') return drawSolapasDiagram(doc, x, y, w, h, awning);
  if (diagram === 'EMBUDO') return drawEmbudoDiagram(doc, x, y, w, h, awning);
  if (diagram === 'ENROLLABLE') return drawRollerDiagram(doc, x, y, w, h, calculation, awning);
  if (diagram === 'BAMBALINA') return drawValanceDiagram(doc, x, y, w, h, awning, calculation);
  if (diagram === 'ANTICA') {
    return isLegacyAnticaConfig(awning) ? drawAnticaDiagram(doc, x, y, w, h, awning) : drawNewAnticaDiagram(doc, x, y, w, h, awning, calculation);
  }
  if (diagram === 'IRIS') return drawIrisDiagram(doc, x, y, w, h, awning, calculation);
  if (diagram === 'HERA') return drawHeraDiagram(doc, x, y, w, h, awning);
  return drawGeneralDiagram(doc, x, y, w, h, awning);
}

function irisSlackColor(value, params) {
  if (value > params.compensatorMaxCm) return colors.red;
  if (value > params.compensatorNeededCm) return colors.amber;
  return colors.grayDark;
}

// Dibuja 1 o 2 líneas giradas −90° centradas en (centerX, centerY), ajustadas a `maxLen`.
function drawRotatedGuideLines(doc, lines, centerX, centerY, maxLen, compact) {
  const usable = Math.max(12, maxLen - 2);
  let size = compact ? 6.0 : diagramText(6.0);
  doc.fillColor('#24513b').font(fonts.semibold).fontSize(size);
  if (compact) {
    while (size > 4.5 && lines.some((line) => doc.widthOfString(line) > usable)) {
      size = Math.max(4.5, Math.round((size - 0.2) * 100) / 100);
      doc.fontSize(size);
    }
  }
  const actualSize = doc._fontSize || (compact ? size : 7.2);
  const ascender = Number(doc._font?.ascender) || 1000;
  const capHeight = Number(doc._font?.capHeight) || 700;
  const capCenterOffset = ((ascender - capHeight / 2) / 1000) * actualSize;
  const lineStep = lines.length > 1 ? actualSize * 1.25 : 0;
  const blockW = Math.max(usable, ...lines.map((line) => doc.widthOfString(line))) + 1;
  doc.save();
  doc.rotate(-90, { origin: [centerX, centerY] });
  lines.forEach((line, index) => {
    const lineMidY = centerY + (index - (lines.length - 1) / 2) * lineStep;
    doc.text(line, centerX - blockW / 2, lineMidY - capCenterOffset, { width: blockW, align: 'center', lineBreak: false });
  });
  doc.restore();
}

function drawIrisDiagram(doc, x, y, w, h, rawAwning, calculation = {}, parameters = {}) {
  const awning = irisWindowSource(rawAwning);
  if (getIrisWindow(awning).enabled) {
    drawIrisWindowDiagram(doc, x, y, w, h, awning, calculation);
    return;
  }
  // Dibujo del escuadrado (Iván, 08/10/2026): el mismo que la tarjeta (irisSquaringView.js),
  // para que el taller vea cómo queda el toldo en el hueco sin dibujarlo en CAD. El criterio del
  // cofre y la compensadora es el del despiece: si divergieran, el croquis contradiría la lista.
  const irisParams = normalizeIrisParameters(parameters);
  const hasCompensator = normalizeIrisGuideType(awning.irisGuideType) === 'COMPENSADORA';
  const hasBox = irisHasCassette(awning.submodel, awning.irisGuideType);
  drawDiagramShell(doc, x, y, w, h);
  const view = buildIrisSquaringView(awning, irisParams) || buildIrisSquaringView({
    irisAssumeSquare: true,
    irisFrontTop: calculation.width || 400,
    irisExitLeft: calculation.projection || 250
  }, irisParams);
  const { topLeft, topRight, bottomLeft, bottomRight } = view.drawCorners;
  // En estructura se reserva solo el alto de las líneas que lleva el pie, sin dejar huecos vacíos.
  // El hueco y el toldo siguen escalando juntos, con la misma proporción y las mismas cotas.
  const compact = h < 220;
  const exaggerated = view.exaggeration > 1;
  const withSlack = view.slack.left > 0 || view.slack.right > 0;
  const minX = Math.min(0, bottomLeft.x);
  const maxX = Math.max(topRight.x, bottomRight.x);
  const maxY = Math.max(bottomLeft.y, bottomRight.y);
  const sideMargin = compact ? Math.max(26, w * 0.16) : w * 0.16;
  const areaX = x + sideMargin;
  const areaW = w - sideMargin * 2;
  const areaY = compact ? y + (hasBox ? 25 : 14) : y + h * 0.15;

  const measures = formatNumber(view.toldo.width) + ' × ' + formatNumber(view.toldo.drop);
  const singleTitle = 'TOLDO ' + measures;
  const titleFontSize = compact ? 6.8 : diagramText(6.8);
  const diagFontSize = compact ? 6.5 : diagramText(6);
  const diagonalTexts = ['D2 ' + formatNumber(view.measures.diagonal2), 'D1 ' + formatNumber(view.measures.diagonal1)];

  const computeLayout = (externalDiagonals) => {
    const exagY = compact ? y + h - 11.5 : y + h - 18;
    const footerY = compact
      ? y + h - (exaggerated ? 19.5 : 11.5)
      : y + h - (exaggerated ? 30 : 20);
    const extDiagY = externalDiagonals ? footerY - (compact ? 9 : 12) : null;
    const lowerFrontY = (externalDiagonals ? extDiagY : footerY) - (compact ? 10 : 13);
    const areaBottom = lowerFrontY - (withSlack ? (compact ? 10.5 : 15) : (compact ? 3.5 : 8));
    const areaH = Math.max(20, areaBottom - areaY);
    const scale = Math.min(areaW / (maxX - minX), areaH / maxY);
    const offsetX = areaX + (areaW - (maxX - minX) * scale) / 2 - minX * scale;
    const offsetY = areaY + (areaH - maxY * scale) / 2;
    const at = (point) => [offsetX + point.x * scale, offsetY + point.y * scale];
    const [tlx, tly] = at(topLeft);
    const [trx] = at(topRight);
    const [blx, bly] = at(bottomLeft);
    const [brx, bry] = at(bottomRight);
    const toldo = view.drawToldo;
    const [toldoLeft] = at({ x: toldo.left, y: 0 });
    const [toldoRight, toldoBottom] = at({ x: toldo.right, y: toldo.drop });
    const panelW = toldoRight - toldoLeft;
    const panelH = toldoBottom - tly;

    // Rótulo «TOLDO ancho × caída»: horizontal (1 o 2 líneas) si cabe; si no, girado −90° en una línea.
    doc.font(fonts.bold).fontSize(titleFontSize);
    const singleW = doc.widthOfString(singleTitle);
    const twoLineW = Math.max(doc.widthOfString('TOLDO'), doc.widthOfString(measures));
    const titleMode = singleW <= panelW - 8
      ? 'single'
      : twoLineW <= panelW - 8 ? 'two-line' : 'vertical';
    // Con Helvetica (sin las letras de Windows) la línea mide menos que la letra: nunca se juntan más que su tamaño.
    const titleLineH = Math.max(doc.currentLineHeight(), titleFontSize);
    const titleH = titleMode === 'two-line' ? titleLineH * 2 : titleLineH;
    const titleTop = (tly + toldoBottom - titleH) / 2;
    const titleBottom = titleTop + titleH;

    // Diagonales D1/D2: dentro del paño solo si caben sin pisar bordes ni el rótulo TOLDO.
    doc.font(fonts.semibold).fontSize(diagFontSize);
    const diagWidths = diagonalTexts.map((text) => doc.widthOfString(text));
    const diagH = doc.currentLineHeight();
    const topSlotH = (titleTop - 2) - (tly + 3.5);
    const bottomSlotH = (toldoBottom - 3.5) - (titleBottom + 2);
    let diagMode = 'external';
    if (titleMode !== 'vertical') {
      if (diagWidths[0] + diagWidths[1] + 14 <= panelW && topSlotH >= diagH) {
        diagMode = 'side-by-side';
      } else if (Math.max(diagWidths[0], diagWidths[1]) + 10 <= panelW && topSlotH >= diagH && bottomSlotH >= diagH) {
        diagMode = 'stacked';
      }
    }

    return {
      externalDiagonals, exagY, footerY, extDiagY, lowerFrontY,
      tlx, tly, trx, blx, bly, brx, bry,
      toldoLeft, toldoRight, toldoBottom, panelW, panelH,
      titleMode, titleLineH, titleH, titleTop, titleBottom,
      diagMode, diagWidths, diagH
    };
  };

  let layout = computeLayout(false);
  if (layout.diagMode === 'external') layout = computeLayout(true);

  const {
    exagY, footerY, extDiagY, lowerFrontY,
    tlx, tly, trx, blx, bly, brx, bry,
    toldoLeft, toldoRight, toldoBottom, panelW, panelH,
    titleMode, titleLineH, titleH, titleTop, titleBottom,
    diagMode, diagWidths, diagH
  } = layout;

  if (hasBox) doc.roundedRect(tlx - 6, tly - 11.5, trx - tlx + 12, 8.5, 2.5).fillAndStroke('#e7eeec', '#466e64');
  doc.rect(toldoLeft, tly, panelW, panelH).fillAndStroke(colors.yellowSoft, colors.yellow);
  doc.polygon([tlx, tly], [trx, tly], [brx, bry], [blx, bly]).lineWidth(1).strokeColor(colors.ink).stroke();
  doc.moveTo(trx, tly).lineTo(blx, bly).moveTo(tlx, tly).lineTo(brx, bry)
    .strokeColor(colors.line).lineWidth(0.5).dash(2, { space: 2 }).stroke().undash();

  // Cota de cada guía por fuera del hueco: dos líneas cortas ceñidas al alto real del hueco.
  const dimLeft = Math.min(tlx, blx) - 5.5;
  const dimRight = Math.max(trx, brx) + 5.5;
  for (const [dx, bottom] of [[dimLeft, bly], [dimRight, bry]]) {
    doc.moveTo(dx, tly).lineTo(dx, bottom).moveTo(dx - 2, tly).lineTo(dx + 2, tly).moveTo(dx - 2, bottom).lineTo(dx + 2, bottom)
      .strokeColor(colors.inkSoft).lineWidth(0.6).stroke();
  }
  const guideLines = (side, cut, height) => (Number(cut) > 0
    ? [`${side} · CORTE ${formatNumber(cut)}`, `HUECO ${formatNumber(height)}`]
    : [`${side} · HUECO ${formatNumber(height)}`]);
  const guideOffset = compact ? 10.5 : 12.5;
  drawRotatedGuideLines(doc, guideLines('MFI', calculation.guideLeftLength, view.guides.left), dimLeft - guideOffset, (tly + bly) / 2, bly - tly, compact);
  drawRotatedGuideLines(doc, guideLines('MFD', calculation.guideRightLength, view.guides.right), dimRight + guideOffset, (tly + bry) / 2, bry - tly, compact);

  const frontSize = compact ? 6.8 : diagramText(6.5);
  drawDiagramText(doc, 'FRENTE SUPERIOR ' + formatNumber(view.measures.frontTop), x, tly - (hasBox ? 22 : 11), w, frontSize);
  drawDiagramText(doc, 'FRENTE INFERIOR ' + formatNumber(view.measures.frontBottom), x, lowerFrontY, w, frontSize);

  const middle = (toldoLeft + toldoRight) / 2;
  if (diagMode !== 'external') {
    const topSlotMidY = (tly + 3.5 + titleTop - 2) / 2;
    const bottomSlotMidY = (titleBottom + 2 + toldoBottom - 3.5) / 2;
    diagonalTexts.forEach((text, index) => {
      doc.font(fonts.semibold).fontSize(diagFontSize);
      const textW = diagWidths[index];
      const textH = diagH;
      const centerX = diagMode === 'side-by-side'
        ? middle + (index === 0 ? -1 : 1) * panelW * 0.25
        : middle;
      const labelX = Math.max(toldoLeft + 4, Math.min(centerX - textW / 2, toldoRight - textW - 4));
      const labelY = (diagMode === 'side-by-side' || index === 0 ? topSlotMidY : bottomSlotMidY) - textH / 2;
      doc.roundedRect(labelX - 2, labelY - 1, textW + 4.5, textH + 2, 1).fill(colors.yellowSoft);
      doc.fillColor(colors.inkSoft).text(text, labelX, labelY, { width: textW + 0.5, lineBreak: false });
    });
  } else {
    const extText = `D1 ${formatNumber(view.measures.diagonal1)} · D2 ${formatNumber(view.measures.diagonal2)}`;
    doc.fillColor(colors.inkSoft).font(fonts.semibold).fontSize(compact ? 6 : diagramText(5.8))
      .text(extText, x + 3, extDiagY, { width: w - 6, align: 'center', lineBreak: false });
  }

  // Rótulo del toldo en el centro del paño.
  if (titleMode === 'vertical') {
    let vSize = compact ? 6.5 : titleFontSize;
    doc.font(fonts.bold).fontSize(vSize);
    const usableH = Math.max(16, panelH - 8);
    if (compact) {
      while (vSize > 4.8 && doc.widthOfString(singleTitle) > usableH) {
        vSize = Math.max(4.8, Math.round((vSize - 0.2) * 100) / 100);
        doc.fontSize(vSize);
      }
    }
    const actualSize = doc._fontSize || (compact ? vSize : 7.2);
    const textW = doc.widthOfString(singleTitle);
    const maskW = Math.min(panelW - 4, actualSize + 3);
    const maskH = Math.min(panelH - 4, textW + 4);
    const centerY = (tly + toldoBottom) / 2;
    doc.rect(middle - maskW / 2, centerY - maskH / 2, maskW, maskH).fill(colors.yellowSoft);
    const ascender = Number(doc._font?.ascender) || 1000;
    const capHeight = Number(doc._font?.capHeight) || 700;
    const capCenterOffset = ((ascender - capHeight / 2) / 1000) * actualSize;
    const boxW = textW + 1;
    doc.save();
    doc.rotate(-90, { origin: [middle, centerY] });
    doc.fillColor(colors.ink).font(fonts.bold).fontSize(vSize)
      .text(singleTitle, middle - boxW / 2, centerY - capCenterOffset, { width: boxW, align: 'center', lineBreak: false });
    doc.restore();
  } else if (titleMode === 'two-line') {
    doc.rect(toldoLeft + 3, titleTop - 1, panelW - 6, titleH + 2).fill(colors.yellowSoft);
    doc.fillColor(colors.ink).font(fonts.bold).fontSize(titleFontSize)
      .text('TOLDO', toldoLeft, titleTop, { width: panelW, align: 'center', lineBreak: false })
      .text(measures, toldoLeft, titleTop + titleLineH, { width: panelW, align: 'center', lineBreak: false });
  } else {
    doc.rect(toldoLeft + 3, titleTop - 1, panelW - 6, titleH + 2).fill(colors.yellowSoft);
    doc.fillColor(colors.ink).font(fonts.bold).fontSize(titleFontSize)
      .text(singleTitle, toldoLeft, titleTop, { width: panelW, align: 'center', lineBreak: false });
  }

  // Desfases abajo: anclados hacia fuera de cada esquina y coloreados por umbral.
  const slackFontSize = compact ? 5.8 : diagramText(5.6);
  doc.font(fonts.semibold).fontSize(slackFontSize);
  if (view.slack.left > 0) {
    const text = formatNumber(view.slack.left) + ' CM';
    const textW = doc.widthOfString(text) + 0.5;
    const leftX = Math.max(x + 3, blx - 1 - textW);
    doc.fillColor(irisSlackColor(view.slack.left, irisParams))
      .text(text, leftX, bly + 1.5, { width: textW, lineBreak: false });
  }
  if (view.slack.right > 0) {
    const text = formatNumber(view.slack.right) + ' CM';
    const textW = doc.widthOfString(text) + 0.5;
    const rightX = Math.min(x + w - 3 - textW, brx + 1);
    doc.fillColor(irisSlackColor(view.slack.right, irisParams))
      .text(text, rightX, bry + 1.5, { width: textW, lineBreak: false });
  }

  drawDiagramText(doc, hasCompensator ? 'CON GUÍA COMPENSADORA' : 'GUÍAS ZIP', x, footerY, w, compact ? 6.5 : diagramText(6.5));
  if (exaggerated) {
    const text = 'DESFASES EXAGERADOS ×' + view.exaggeration + ' · LAS COTAS SON LAS REALES';
    if (compact) {
      drawFittedText(doc, text, x + 3, exagY, w - 6, 8, { font: fonts.italic, maxSize: 5.8, minSize: 4.8, align: 'center', color: colors.grayDark });
    } else {
      doc.fillColor(colors.grayDark).font(fonts.italic).fontSize(diagramText(5.6))
        .text(text, x + w * 0.05, exagY, { width: w * 0.9, align: 'center' });
    }
  }
}

/**
 * Paños de la cortina con ventana para la hoja de estructura, con las mismas reglas que el corte
 * (pañosVentanaCortina). Cada medida en cm, terminada; 0 si falta un dato.
 */
export function curtainWindowStructureMeasures(awning = {}, calculation = {}) {
  const spec = buildCurtainDiagramSpec(getAwningDiagram(awning), awning);
  const alto = Number(awning.curtainWindowHeight) || 0;
  const corner = Number(awning.curtainWindowCorner) || 0;
  const fabricWidth = Number(calculation.fabricWidth) || 0;
  const fabricDrop = Number(calculation.fabricDrop) || 0;
  // La misma cota de abajo que el dibujo de la hoja de telas.
  const desdeAbajo = isConfiguredCurtain(awning) ? curtainWindowDrawingHeight(awning)
    : (Number(awning.curtainWindowFloorHeight) || 0) - curtainBottomDeduction(awning);
  // La bamba cuenta como en el corte: solo si es de la misma tela.
  const bamba = awning.hasValance && !awning.valanceFabric ? Number(awning.valanceHeight) || 0 : 0;
  const ventana = { alto, desdeAbajo: Math.max(0, desdeAbajo) };
  const paños = fabricDrop > 0 && alto > 0 && ventana.desdeAbajo > 0
    ? pañosVentanaCortina({ ...normalizeCurtainConfiguration(awning), caidaTela: fabricDrop, bamba, abajo: spec.bottomFinish === 'ET' ? 'ET' : 'VARILLA', ventana })
    : null;
  const top = paños && paños.arriba > 0 ? paños.arriba : 0;
  return {
    top, window: alto, bottom: ventana.desdeAbajo, corner, fabricWidth, bamba,
    windowWidth: fabricWidth > 2 * corner && corner > 0 ? fabricWidth - 2 * corner : 0,
    bottomFinish: spec.bottomFinish, valid: top > 0 && alto > 0 && ventana.desdeAbajo > 0
  };
}

// Iván, 18/11/2026: como el del Iris, para que en la estructura se vea dónde va la ventana:
// paño de arriba, ventana y paño de abajo. Solo esas medidas (Iván, 18/11).
function drawCurtainWindowStructureDiagram(doc, x, y, w, h, awning, calculation = {}) {
  const m = curtainWindowStructureMeasures(awning, calculation);
  const model = String(awning.model || '').trim().toUpperCase();
  const size = h < 220 ? 6.3 : diagramText(6.5);
  const small = h < 220 ? 5.8 : diagramText(6);
  const measure = (value) => value > 0 ? formatNumber(value) : 'POR INDICAR';
  drawDiagramShell(doc, x, y, w, h);
  drawDiagramText(doc, `${model === 'ELECTRA' ? 'ELECTRA' : model} CON VENTANA`, x + 3, y + h * 0.04, w - 6, size);

  const frameX = x + w * 0.07;
  const frameW = w * 0.45;
  const frameY = y + h * 0.14;
  const frameH = h * 0.78;
  // Alto de cada banda a escala; si falta una medida, un reparto fijo que no engañe con cotas.
  const total = m.top + m.window + m.bottom;
  const minBand = 12;
  const parts = m.valid ? [m.top, m.window, m.bottom].map((v) => v / total * frameH) : [frameH * 0.3, frameH * 0.4, frameH * 0.3];
  const [topH, windowH] = parts.map((v) => Math.max(minBand, v));
  const windowY = frameY + Math.min(topH, frameH - 2 * minBand);
  const windowBottom = Math.min(windowY + windowH, frameY + frameH - minBand);
  const bottomY = frameY + frameH;
  const sideW = m.corner > 0 && m.fabricWidth > 0 ? Math.max(5, Math.min(frameW * 0.3, m.corner / m.fabricWidth * frameW)) : frameW * 0.12;

  doc.rect(frameX, frameY, frameW, frameH).fillAndStroke(colors.yellowSoft, colors.inkSoft);
  doc.rect(frameX + sideW, windowY, frameW - 2 * sideW, windowBottom - windowY).fillAndStroke('#e7f1f6', colors.inkSoft);
  drawDiagramText(doc, 'CRISTAL', frameX + sideW, (windowY + windowBottom) / 2 - 3, frameW - 2 * sideW, small);
  if (windowY - frameY > 10) drawDiagramText(doc, 'LONA', frameX, (frameY + windowY) / 2 - 3, frameW, small);
  if (bottomY - windowBottom > 10) drawDiagramText(doc, 'LONA', frameX, (windowBottom + bottomY) / 2 - 3, frameW, small);

  // Cadena de cotas a la derecha, con el nombre de cada paño al lado.
  const dimX = frameX + frameW + 6;
  const labelX = dimX + 5;
  const labelW = x + w - 3 - labelX;
  for (const [from, to, label] of [
    [frameY, windowY, ['PAÑO ARRIBA', measure(m.top)]],
    [windowY, windowBottom, ['VENTANA', measure(m.window)]],
    [windowBottom, bottomY, ['PAÑO ABAJO', measure(m.bottom)]]
  ]) {
    doc.moveTo(dimX, from).lineTo(dimX, to)
      .moveTo(dimX - 2, from).lineTo(dimX + 2, from)
      .moveTo(dimX - 2, to).lineTo(dimX + 2, to).strokeColor(colors.inkSoft).lineWidth(0.6).stroke();
    // Nombre arriba y medida debajo, para que «POR INDICAR» también quepa.
    const [name, value] = label;
    doc.fillColor(colors.ink).font(fonts.semibold).fontSize(small)
      .text(name, labelX, (from + to) / 2 - small - 0.5, { width: labelW, lineBreak: false })
      .font(fonts.bold)
      .text(value, labelX, (from + to) / 2 + 0.5, { width: labelW, lineBreak: false });
  }
}

function drawIrisWindowDiagram(doc, x, y, w, h, awning, calculation) {
  const window = getIrisWindow(awning);
  const compact = h < 220;
  drawDiagramShell(doc, x, y, w, h);
  const frameX = x + w * 0.23;
  const frameY = y + h * 0.19;
  const frameW = w * 0.54;
  const frameH = h * 0.55;
  const top = window.toTop ? 0 : window.valid ? window.top / window.drop * frameH : frameH * 0.25;
  const height = window.valid ? window.height / window.drop * frameH : frameH * 0.45;
  const windowY = frameY + top;
  const windowBottom = windowY + height;
  const floorY = frameY + frameH;
  const size = compact ? 6.3 : diagramText(6.5);
  drawDiagramText(doc, 'VENTANA DE BORDE A BORDE', x + 3, y + h * 0.04, w - 6, size);
  // En el Cambio Iris la medida es la caída del pedido, no un hueco medido.
  drawDiagramText(doc, `TELÓN ${formatNumber(calculation.fabricWidth || calculation.width)} · ${isCambioIris(awning) ? 'CAÍDA' : 'HUECO'} ${formatNumber(window.drop)}`, x + 3, y + h * 0.11, w - 6, compact ? 6 : diagramText(6));
  doc.rect(frameX, frameY, frameW, frameH).fillAndStroke(colors.yellowSoft, colors.inkSoft);
  // Sin bandas laterales: el cristal alcanza ambos bordes del telón.
  doc.rect(frameX, windowY, frameW, height).fillAndStroke('#e7f1f6', colors.inkSoft);
  if (window.valid && window.height > 140) {
    for (let part = 1; part < Math.min(20, Math.ceil(window.height / 140)); part++) {
      const seamY = windowY + part * 140 / window.height * height;
      doc.moveTo(frameX, seamY).lineTo(frameX + frameW, seamY).dash(2, { space: 2 }).stroke().undash();
    }
  }
  drawDiagramText(doc, 'CRISTAL', frameX, windowY + height / 2 - 3, frameW, size);
  if (top > 11) drawDiagramText(doc, 'LONA', frameX, frameY + top / 2 - 3, frameW, size);
  if (floorY - windowBottom > 11) drawDiagramText(doc, 'LONA', frameX, windowBottom + (floorY - windowBottom) / 2 - 3, frameW, size);
  for (const [dimX, from, to, measure] of [
    [frameX + frameW + 7, windowY, windowBottom, window.height],
    [frameX - 7, windowBottom, floorY, window.floor]
  ]) {
    doc.moveTo(dimX, from).lineTo(dimX, to)
      .moveTo(dimX - 2, from).lineTo(dimX + 2, from)
      .moveTo(dimX - 2, to).lineTo(dimX + 2, to).strokeColor(colors.inkSoft).lineWidth(0.6).stroke();
    drawRotatedDiagramText(doc, measure ? formatNumber(measure) : '?', dimX + (dimX < frameX ? -6 : 6), (from + to) / 2, frameH, { fit: true, size });
  }
  doc.moveTo(frameX - 5, floorY + 3).lineTo(frameX + frameW + 5, floorY + 3)
    .dash(2, { space: 2 }).strokeColor(colors.inkSoft).stroke().undash();
  drawDiagramText(doc, 'TUBO DE CARGA', frameX, floorY + 5, frameW, compact ? 5.5 : diagramText(5.8));
  drawDiagramText(doc, `ALTO VENTANA ${window.height ? formatNumber(window.height) : 'POR INDICAR'}${window.toTop ? ' · HASTA ARRIBA' : ''}`, x + 3, y + h * 0.87, w - 6, size);
  drawDiagramText(doc, `${window.reference === 'SUELO' ? 'SUELO' : 'TUBO'}-VENTANA ${window.measure ? formatNumber(window.measure) : 'POR INDICAR'}`, x + 3, y + h * 0.94, w - 6, size);
}

function drawGeneralDiagram(doc, x, y, w, h, awning = {}) {
  const rollLabel = 'PARA ENROLLAR EN TUBO';
  const loadLabel = 'VARILLA BLANCA';
  const valance = buildValanceDiagramSpec(awning);
  const hems = buildGeneralFabricDiagramSpec(awning);
  drawHorizontalDimension(doc, x + w * 0.1, x + w * 0.9, y + h * 0.075, 'FRENTE TELA');

  const frameX = x + w * 0.145;
  const frameY = y + h * 0.13;
  const frameW = w * 0.71;
  const valanceGap = h * 0.10;
  const valanceH = h * 0.11;
  // La bamba conserva su canto inferior: se reserva su sitio antes de ampliar el cuerpo.
  const frameH = h * 0.965 - (frameY - y) - (valance.hasValance ? valanceGap + valanceH : h * 0.045);
  doc.rect(frameX, frameY, frameW, frameH).strokeColor('#202020').lineWidth(1).stroke();
  const topFoldY = frameY + 40;
  const topSeamY = frameY + 5;
  const bottomSeamY = frameY + frameH - 7;
  const sideSeamInset = 5;
  doc.moveTo(frameX, topFoldY).lineTo(frameX + 48, topFoldY)
    .moveTo(frameX + frameW - 48, topFoldY).lineTo(frameX + frameW, topFoldY)
    .moveTo(frameX, bottomSeamY).lineTo(frameX + 48, bottomSeamY)
    .moveTo(frameX + frameW - 48, bottomSeamY).lineTo(frameX + frameW, bottomSeamY)
    .strokeColor('#a3241c').lineWidth(0.85).stroke();
  doc.moveTo(frameX + sideSeamInset, frameY).lineTo(frameX + sideSeamInset, topFoldY + 18)
    .moveTo(frameX + frameW - sideSeamInset, frameY).lineTo(frameX + frameW - sideSeamInset, topFoldY + 18)
    .moveTo(frameX + sideSeamInset, frameY + frameH - 54).lineTo(frameX + sideSeamInset, frameY + frameH)
    .moveTo(frameX + frameW - sideSeamInset, frameY + frameH - 54).lineTo(frameX + frameW - sideSeamInset, frameY + frameH)
    .strokeColor('#a3241c').lineWidth(0.75).dash(2, { space: 1 }).stroke().undash();
  doc.moveTo(frameX + sideSeamInset, topSeamY).lineTo(frameX + frameW - sideSeamInset, topSeamY)
    .strokeColor('#a3241c').lineWidth(0.75).stroke();
  doc.fillColor('#24513b').fontSize(diagramText(6.4))
    .text('VARILLA NEGRA O BLANCA', frameX, frameY - 13, { width: frameW, align: 'center' })
    .text(rollLabel, frameX, frameY + 13, { width: frameW, align: 'center' });
  drawVerticalArrow(doc, frameX + frameW / 2, frameY - 4, frameY + 1, 'down');
  drawBastillaCallout(doc, frameX + sideSeamInset, frameY + frameH * 0.6, 'left', awning.sideFinish);
  drawBastillaCallout(doc, frameX + frameW - sideSeamInset, frameY + frameH * 0.6, 'right', awning.sideFinish);
  drawRotatedDiagramText(doc, 'CAÍDA', frameX + frameW + 15, frameY + frameH / 2, Math.max(56, frameH - 70));
  drawFabricDimension(doc, frameX - 10, frameY, topSeamY, formatInstructionMeasure(hems.topHemCm), 'left');
  drawFabricDimension(doc, frameX + frameW + 10, frameY, topFoldY, formatInstructionMeasure(hems.topBastillaCm), 'right');
  drawHorizontalFabricDimension(doc, frameX, frameX + sideSeamInset, frameY + frameH + 7, formatInstructionMeasure(hems.sideBastillaCm));
  drawFabricDimension(doc, frameX + frameW + 10, bottomSeamY, frameY + frameH, formatInstructionMeasure(hems.bottomHemCm), 'right');
  if (valance.hasValance) {
    doc.rect(frameX, frameY + frameH - 4, frameW, 4).fillAndStroke(colors.paper, '#4f6e63');
  } else {
    // Sin bamba, la varilla sigue en el paño (AR2603932-2 y AR2604955-10).
    drawDiagramText(doc, loadLabel, frameX + 18, frameY + frameH - 22, frameW - 36);
  }

  if (valance.hasValance) {
    const valanceY = frameY + frameH + valanceGap;
    doc.moveTo(frameX, frameY + frameH).lineTo(frameX, valanceY)
      .moveTo(frameX + frameW, frameY + frameH).lineTo(frameX + frameW, valanceY)
      .strokeColor('#4f6e63').lineWidth(0.7).stroke();
    drawValancePanel(doc, frameX, valanceY, frameW, valanceH, valance, {
      bodyLabel: bambaDiagramLabel(valance), curveLabel: true,
      measurement: '',
      topSeamColor: '#a3241c'
    });
    drawDiagramText(doc, loadLabel, frameX + 18, frameY + frameH + 4, frameW - 36);
    drawVerticalArrow(doc, frameX + 9, frameY + frameH + 14, frameY + frameH + 2, 'up');
    drawDiagramText(doc, loadLabel, frameX + 18, valanceY - 12, frameW - 36);
    drawVerticalArrow(doc, frameX + frameW - 9, valanceY - 10, valanceY - 2, 'down');
    drawFabricDimension(doc, frameX - 10, valanceY + 5, valanceY + valanceH, formatInstructionMeasure(valance.height), 'left');
    drawFabricDimension(doc, frameX + frameW + 10, valanceY, valanceY + 5, formatInstructionMeasure(hems.valanceTopHemCm), 'right');
  }
}

export function buildGeneralFabricDiagramSpec(awning = {}) {
  return {
    topHemCm: 2.5,
    topBastillaCm: 33.5,
    sideBastillaCm: 3.3,
    bottomHemCm: 4,
    valanceTopHemCm: 4,
    valance: buildValanceDiagramSpec(awning)
  };
}

function drawHorizontalDimension(doc, startX, endX, y, label) {
  const center = (startX + endX) / 2;
  const labelW = Math.min(80, endX - startX - 40);
  const gap = labelW / 2 + 5;
  doc.strokeColor('#0a4f22').lineWidth(0.75)
    .moveTo(startX, y).lineTo(center - gap, y)
    .moveTo(center + gap, y).lineTo(endX, y)
    .moveTo(startX, y - 4).lineTo(startX, y + 4)
    .moveTo(endX, y - 4).lineTo(endX, y + 4)
    .stroke();
  drawArrowHead(doc, startX, y, 'left');
  drawArrowHead(doc, endX, y, 'right');
  doc.fillColor('#0a4f22').font(fonts.semibold).fontSize(diagramText(6.5))
    .text(label, center - labelW / 2, y - 8.5, { width: labelW, align: 'center' });
}

function drawBastillaCallout(doc, seamX, y, side, finish = 'BASTILLA') {
  const pointingLeft = side === 'left';
  // El texto va debajo de la flecha, en dos líneas, para no pisarla.
  const textX = pointingLeft ? seamX + 3 : seamX - 75;
  const arrowStart = pointingLeft ? seamX + 24 : seamX - 24;
  const arrowEnd = pointingLeft ? seamX + 2 : seamX - 2;
  doc.strokeColor('#0a4f22').lineWidth(0.7).moveTo(arrowStart, y).lineTo(arrowEnd, y).stroke();
  drawArrowHead(doc, arrowEnd, y, pointingLeft ? 'left' : 'right');
  doc.fillColor('#0a4f22').font(fonts.semibold).fontSize(diagramText(5.4))
    .text(finish === 'AL CORTE' ? 'AL CORTE' : 'BASTILLA\nCOSIDA O SOLDADA', textX, y + 4, { width: 72, align: pointingLeft ? 'left' : 'right' });
}

function drawVerticalArrow(doc, x, startY, endY, direction) {
  doc.strokeColor('#0a4f22').lineWidth(0.75).moveTo(x, startY).lineTo(x, endY).stroke();
  drawArrowHead(doc, x, endY, direction);
}

function drawArrowHead(doc, x, y, direction) {
  const size = 3.5;
  const points = direction === 'up'
    ? [[x, y], [x - size, y + size], [x + size, y + size]]
    : direction === 'down'
      ? [[x, y], [x - size, y - size], [x + size, y - size]]
      : direction === 'left'
        ? [[x, y], [x + size, y - size], [x + size, y + size]]
        : [[x, y], [x - size, y - size], [x - size, y + size]];
  doc.polygon(...points).fill('#0a4f22');
}

function drawHorizontalFabricDimension(doc, startX, endX, y, label) {
  doc.moveTo(startX, y).lineTo(endX, y)
    .moveTo(startX, y - 4).lineTo(startX, y + 4)
    .moveTo(endX, y - 4).lineTo(endX, y + 4)
    .strokeColor('#24513b').lineWidth(0.75).stroke();
  doc.fillColor('#0a4f22').font(fonts.semibold).fontSize(diagramText(6.2))
    .text(label, startX - 27, y + 2, { width: 24, align: 'right' });
}

function drawFabricDimension(doc, x, startY, endY, label, side) {
  doc.moveTo(x, startY).lineTo(x, endY)
    .moveTo(x - 4, startY).lineTo(x + 4, startY)
    .moveTo(x - 4, endY).lineTo(x + 4, endY)
    .strokeColor('#24513b').lineWidth(0.75).stroke();
  const textX = side === 'left' ? x - 23 : x + 5;
  doc.fillColor('#0a4f22').font(fonts.semibold).fontSize(diagramText(6.2))
    .text(label, textX, (startY + endY) / 2 - 4, { width: 20, align: 'center' });
}

function drawCurtainDiagram(doc, x, y, w, h, diagram, awning) {
  const spec = buildCurtainDiagramSpec(diagram, awning);
  const velcroHeight = resolveCurtainVelcroHeight(awning) ?? 0;
  // El nombre completo va en la cabecera de la página (fabricDiagramHeading).
  roundedBox(doc, x, y, w, h, 3, colors.paper, colors.line);

  const frameX = x + w * 0.12;
  const frameY = y + h * 0.14;
  const frameW = w * 0.76;
  // Con ventana, y siempre en Cambio de cortina, abajo van las medidas.
  const withDataRows = spec.hasWindow || String(awning.model || '').toUpperCase() === 'CAMBIO CORTINA';
  // Se reparte toda la altura: marco, rótulos del canto, bamba y filas de datos.
  // La ventana sin bamba ya no hereda el hueco que solo necesita una bamba.
  const dataY = y + h * (spec.hasWindow ? 0.76 : 0.84);
  const valanceGap = h * (spec.curtainPieces ? 0.087 : 0.063);
  const valanceHeight = h / 12;
  const afterFrame = spec.hasValance ? valanceGap + valanceHeight + h * (spec.curtainPieces ? 0.052 : 0.024) : h * 0.055;
  const contentBottom = withDataRows ? dataY - h * 0.012 : y + h * (spec.finish === 'VELCRO' ? 0.91 : 0.96);
  const frameH = contentBottom - afterFrame - frameY;
  doc.rect(frameX, frameY, frameW, frameH).fillAndStroke('#fbfcfc', '#4f6e63');

  const cambioCortina = String(awning.model || '').trim().toUpperCase() === 'CAMBIO CORTINA';
  drawDiagramText(
    doc,
    spec.riveted ? 'REMACHADO · B.N.(4,5)' : cambioCortina ? 'VARILLA BLANCA (5,5)' : spec.generalCurtain ? 'VARILLA NEGRA O BLANCA' : 'VARILLA NEGRA (4,5) EN PVC',
    frameX - 8,
    frameY - 13,
    frameW + 16
  );
  doc.rect(frameX, frameY, frameW, 6).fillAndStroke('#edf3f0', '#4f6e63');
  if (spec.generalCurtain) {
    drawDiagramText(doc, 'PARA ENROLLAR EN TUBO', frameX + 8, frameY + 17, frameW - 16);
  }
  drawCurtainSideFinishes(doc, frameX, frameY, frameW, frameH, spec);

  const bottomY = frameY + frameH;
  if (spec.hasWindow) {
    // Cotas de verdad (Iván, 13/10/2026): la esquina va del canto de la cortina al lado
    // de la ventana, y una cadena vertical da el cristal y el trozo de abajo hasta la varilla.
    const bottomBarH = spec.bottomFinish === 'ET' ? 13 : 6;
    const sideGap = frameW * 0.17;
    const windowX = frameX + sideGap;
    const windowW = frameW - sideGap * 2;
    const windowY = frameY + 24;
    const baseH = Math.max(20, frameH * 0.2);
    const windowH = bottomY - bottomBarH - baseH - windowY;
    drawCurtainWindow(doc, windowX, windowY, windowW, windowH);
    doc.fillColor('#2f4d63').font(fonts.semibold).fontSize(diagramText(6.2))
      .text('CRISTAL', windowX, windowY + windowH / 2 - 4, { width: windowW - 50, align: 'center' });

    const cornerY = windowY - 7;
    // Líneas de referencia de la cota de esquina hasta los lados de la ventana.
    doc.moveTo(windowX, cornerY).lineTo(windowX, windowY)
      .moveTo(windowX + windowW, cornerY).lineTo(windowX + windowW, windowY)
      .strokeColor('#24513b').lineWidth(0.5).stroke();
    drawHorizontalCurtainMeasure(doc, frameX, windowX, cornerY, awning.curtainWindowCorner);
    drawHorizontalCurtainMeasure(doc, windowX + windowW, frameX + frameW, cornerY, awning.curtainWindowCorner);

    // La referencia de esta cota es independiente del ajuste de salida de tela.
    const windowBase = isConfiguredCurtain(awning) ? curtainWindowDrawingHeight(awning)
      : Number(awning.curtainWindowFloorHeight) - curtainBottomDeduction(awning);
    // Fuera de las marcas de las esquinas, que miden 15.
    const chainX = windowX + windowW - 22;
    const windowBottom = windowY + windowH;
    drawVerticalCurtainMeasure(doc, chainX, windowY, windowBottom, awning.curtainWindowHeight);
    drawVerticalCurtainMeasure(doc, chainX, windowBottom, bottomY - bottomBarH, windowBase);
  }

  if (spec.bottomFinish === 'ET') {
    doc.rect(frameX, bottomY - 13, frameW, 13).fillAndStroke('#d9e5e0', '#4f6e63');
    doc.moveTo(frameX + 8, bottomY - 9).lineTo(frameX + frameW - 8, bottomY - 9)
      .moveTo(frameX + 8, bottomY - 4).lineTo(frameX + frameW - 8, bottomY - 4)
      .strokeColor('#5b7f76').lineWidth(0.75).stroke();
    drawDiagramText(doc, 'E.T. ' + (configuredEtTube(awning)?.name || 'Ø40'), frameX, bottomY + 3, frameW);
  } else {
    doc.rect(frameX, bottomY - 6, frameW, 6).fillAndStroke('#edf3f0', '#4f6e63');
    drawDiagramText(doc, 'VARILLA BLANCA (5,5)', frameX, bottomY + 3, frameW);
  }

  if (spec.hasValance) {
    // La bamba continúa el cuerpo: varilla blanca arriba y B.N(3) abajo.
    // Con la letra de la página de telas, las dos varillas necesitan 11 de separación.
    const valanceY = bottomY + valanceGap;
    // Con E.T. va soldada, sin varilla (Iván, 22/12/2026).
    if (spec.curtainPieces && spec.bottomFinish !== 'ET') drawDiagramText(doc, 'VARILLA BLANCA (5,5)', frameX, bottomY + 14, frameW);
    doc.moveTo(frameX + 9, bottomY).lineTo(frameX + 9, valanceY)
      .moveTo(frameX + frameW - 9, bottomY).lineTo(frameX + frameW - 9, valanceY)
      .strokeColor('#4f6e63').lineWidth(0.65).stroke();
    drawCurtainValancePiece(doc, frameX, valanceY, frameW, spec);
    if (spec.curtainPieces) drawDiagramText(doc, 'B.N(3)', frameX, valanceY + 28, frameW);
  }

  if (spec.hasWindow) {
    const rowGap = h * 0.0433;
    drawCurtainDataRow(doc, x + 28, dataY, w - 56, 'SALIDA:', isConfiguredCurtain(awning) ? awning.projection : awning.curtainWindowExit);
    drawCurtainDataRow(doc, x + 28, dataY + rowGap, w - 56, 'ESQ. VENTANA:', awning.curtainWindowCorner);
    drawCurtainDataRow(doc, x + 28, dataY + rowGap * 2, w - 56, isConfiguredCurtain(awning) ? 'H. TUBO-VENT.:' : 'H. SUELO-VENT.:', isConfiguredCurtain(awning) ? curtainWindowDrawingHeight(awning) : awning.curtainWindowFloorHeight);
    drawCurtainDataRow(doc, x + 28, dataY + rowGap * 3, w - 56, 'H. VENTANA:', awning.curtainWindowHeight);
    if (spec.finish === 'VELCRO') {
      drawCurtainDataRow(doc, x + 28, dataY + rowGap * 4, w - 56, 'ALTURA VELCRO:', velcroHeight);
    }
  } else if (String(awning.model || '').toUpperCase() === 'CAMBIO CORTINA') {
    // Sin ventana, el taller sigue necesitando las medidas de la cortina.
    drawCurtainDataRow(doc, x + 28, dataY, w - 56, 'FRENTE:', awning.width);
    drawCurtainDataRow(doc, x + 28, dataY + 16, w - 56, 'SALIDA:', awning.projection);
    if (spec.finish === 'VELCRO') {
      drawCurtainDataRow(doc, x + 28, dataY + 32, w - 56, 'ALTURA VELCRO:', velcroHeight);
    }
  } else if (spec.finish === 'VELCRO') {
    doc.fillColor(colors.grayDark).font(fonts.italic).fontSize(diagramText(5.8))
      .text(`ALTURA VELCRO ${formatInstructionMeasure(velcroHeight)} CM`, x + w * 0.12, y + h * 0.952, { width: w * 0.76, align: 'center' });
  }
}

const generalHeadingNames = {
  'ARZUA PRO': 'ARZÚA PRO',
  'AMBAR BOX': 'ÁMBAR BOX',
  'AGATA BOX': 'ÁGATA BOX',
  MAXISCREEM: 'DIANA VERTICAL',
  'CAMBIO TELA': 'CAMBIO DE TELA',
  'CAMBIO IRIS': 'CAMBIO IRIS',
  'CAMBIO ANTICA': 'CAMBIO ANTICA'
};

// "GENERAL" es el nombre interno del dibujo; en el papel se pone lo que es.
export function fabricDiagramHeading(diagram, awnings = []) {
  const first = awnings[0] || {};
  if (diagram.startsWith('CORTINA')) return buildCurtainDiagramSpec(diagram, first).title;
  if (diagram === 'BAMBALINA') return `BAMBALINA · ${buildValanceDiagramSpec(first).curve}`;
  if (diagram === 'ANTICA') return String(first.model || '').toUpperCase() === 'ANTICA' ? 'ANTICA' : 'CAMBIO ANTICA';
  if (diagram === 'IRIS') return isCambioIris(first) ? 'CAMBIO IRIS' : String(first.submodel || 'IRIS').toUpperCase();
  if (diagram === 'HERA') return heraHeading(first);
  if (diagram === 'SOLAPAS') return 'SOLAPA CON VELCRO';
  if (diagram === 'TOLDO-VELCRO') return 'TOLDO · VELCRO';
  if (diagram !== 'GENERAL') return diagram.replaceAll('-', ' ');
  const names = [...new Set(awnings.map((awning) => {
    const model = String(awning?.model || '').trim().toUpperCase();
    return generalHeadingNames[model] || model;
  }).filter(Boolean))];
  if (names.length === 0) return 'TOLDO';
  return names.length <= 2 ? names.join(' · ') : 'VARIOS MODELOS';
}

export function buildCurtainDiagramSpec(diagram = '', awning = {}) {
  const hasWindow = diagram.includes('VENTANA') && !diagram.includes('SIN-VENTANA');
  const finish = isConfiguredCurtain(awning) && awning.curtainFinish
    ? awning.curtainFinish === 'VELCRO' ? 'VELCRO' : 'NORMAL'
    : diagram.includes('VELCRO') ? 'VELCRO' : diagram.includes('TUBO') ? 'TUBO' : 'NORMAL';
  const bottomFinish = isConfiguredCurtain(awning) ? normalizeCurtainConfiguration(awning).curtainBottomFinish
    : finish === 'TUBO' ? 'ET' : 'TUBO DE CARGA';
  const valance = buildValanceDiagramSpec(awning);
  const model = String(awning.model || '').trim().toUpperCase();
  const titleParts = [model === 'SELENA' ? 'SELENA' : model === 'ELECTRA' ? 'ELECTRA / ELIT VERTICAL' : 'CORTINA'];
  if (hasWindow) titleParts.push('VENTANA');
  else if (model === 'CAMBIO CORTINA') titleParts.push('SIN VENTANA');
  if (finish !== 'NORMAL') titleParts.push(finish);
  if (isConfiguredCurtain(awning) && bottomFinish === 'ET') titleParts.push('ET ABAJO');
  return {
    finish,
    bottomFinish,
    hasWindow,
    // Cortina y Cambio de cortina siguen los dibujos CORTINA-* del maestro.
    curtainPieces: model === 'CORTINA' || model === 'CAMBIO CORTINA',
    // Una cortina sin ventana ni velcro ni tubo usaba el dibujo general del toldo.
    // En Cambio de cortina lleva lo de toda cortina: varilla arriba, o remachado
    // con bastilla si el técnico lo elige (Iván, 22/09/2026).
    generalCurtain: finish === 'NORMAL' && !hasWindow && model !== 'CAMBIO CORTINA',
    riveted: model === 'CAMBIO CORTINA' && String(awning.curtainTopFinish || '').toUpperCase() === 'REMACHADO',
    hasValance: valance.hasValance,
    separateValance: valance.separate,
    title: titleParts.join(' · '),
    valance,
    valanceCurve: valance.curve,
    valanceHeight: valance.height
  };
}

function drawCurtainSideFinishes(doc, x, y, w, h, spec) {
  const bandW = 7;
  if (spec.finish === 'VELCRO') {
    for (const bandX of [x, x + w - bandW]) {
      doc.rect(bandX, y + 6, bandW, h - 12).fillAndStroke('#f7eeee', '#8a4f48');
      for (let offset = 2; offset < h - 12; offset += 8) {
        doc.moveTo(bandX + 1, y + 6 + offset).lineTo(bandX + bandW - 1, y + 10 + offset)
          .strokeColor('#b07a73').lineWidth(0.45).stroke();
      }
    }
  } else {
    doc.moveTo(x + 6, y + 7).lineTo(x + 6, y + h - 7)
      .moveTo(x + w - 6, y + 7).lineTo(x + w - 6, y + h - 7)
      .strokeColor('#c6d5d0').lineWidth(0.65).stroke();
  }
  const label = spec.finish === 'VELCRO'
    ? 'B.N(4)'
    : spec.generalCurtain ? 'BASTILLA' : 'B.N(4)';
  drawRotatedDiagramText(doc, label, x - 11, y + h / 2, Math.max(48, h - 36));
  drawRotatedDiagramText(doc, label, x + w + 11, y + h / 2, Math.max(48, h - 36));
}

function drawRotatedDiagramText(doc, text, centerX, centerY, width, options = {}) {
  doc.save();
  doc.rotate(-90, { origin: [centerX, centerY] });
  let size = options.size || diagramText(6.5);
  doc.fillColor('#24513b').font(fonts.semibold).fontSize(size);
  if (options.fit) {
    while (doc.widthOfString(text) > width && size > 6) doc.fontSize(size = Math.max(6, size - 0.1));
  }
  doc.text(text, centerX - width / 2, centerY - 4, { width, align: 'center', lineBreak: false });
  doc.restore();
}

function drawCurtainWindow(doc, x, y, w, h) {
  const corner = Math.min(15, w / 4, h / 4);
  doc.rect(x, y, w, h).fill('#eef5f9');
  doc.strokeColor('#b0453c').lineWidth(0.85)
    .moveTo(x, y + corner).lineTo(x, y).lineTo(x + corner, y)
    .moveTo(x + w - corner, y).lineTo(x + w, y).lineTo(x + w, y + corner)
    .moveTo(x + w, y + h - corner).lineTo(x + w, y + h).lineTo(x + w - corner, y + h)
    .moveTo(x + corner, y + h).lineTo(x, y + h).lineTo(x, y + h - corner)
    .stroke();
}

// Cota horizontal con topes y la medida encima de la línea.
function drawHorizontalCurtainMeasure(doc, startX, endX, y, measure) {
  doc.moveTo(startX, y).lineTo(endX, y)
    .moveTo(startX, y - 3).lineTo(startX, y + 3)
    .moveTo(endX, y - 3).lineTo(endX, y + 3)
    .strokeColor('#24513b').lineWidth(0.75).stroke();
  doc.fillColor(colors.ink).font(fonts.semibold).fontSize(diagramText(6.5))
    .text(formatNumber(measure), startX, y - 10, { width: endX - startX, align: 'center', lineBreak: false });
}

// Cota vertical con topes y la medida en una caja a su izquierda, centrada en el tramo.
function drawVerticalCurtainMeasure(doc, x, startY, endY, measure) {
  doc.moveTo(x, startY).lineTo(x, endY)
    .moveTo(x - 3, startY).lineTo(x + 3, startY)
    .moveTo(x - 3, endY).lineTo(x + 3, endY)
    .strokeColor('#24513b').lineWidth(0.75).stroke();
  drawSmallMeasure(doc, x - 29, (startY + endY) / 2 - 7, 25, measure);
}

function drawCurtainValancePiece(doc, x, y, w, spec) {
  drawValancePanel(doc, x, y, w, 25, spec.valance, {
    bodyLabel: bambaDiagramLabel(spec.valance)
  });
}

export function buildValanceDiagramSpec(awning = {}) {
  const height = Math.max(0, Number(awning.valanceHeight) || 0);
  const standalone = String(awning.model || '').trim().toUpperCase() === 'BAMBALINA';
  const hasValance = standalone || height > 0;
  return {
    curve: String(awning.valanceCurve || 'RECTA').trim().toUpperCase(),
    hasValance,
    height,
    separate: hasValance && !standalone && Boolean(String(awning.valanceFabric || '').trim()),
    standalone,
    otherFabric: Boolean(String(awning.valanceFabric || '').trim())
  };
}

function bambaDiagramLabel(spec) {
  return `BAMBA · ${formatInstructionMeasure(spec.height)} CM${spec.otherFabric ? ' · OTRA TELA' : ''}`;
}

function drawValancePanel(doc, x, y, w, h, spec, options = {}) {
  const curve = String(spec?.curve || 'RECTA').trim().toUpperCase();
  const isStraight = curve === 'RECTA';
  const bottomInset = isStraight ? 0 : curve === 'NORMAL' ? 8 : curve === 'SUAVE' ? 6 : 4;
  const baselineY = y + h - bottomInset;
  const waves = curve === 'NORMAL' ? 6 : curve === 'SUAVE' ? 5 : 4;

  doc.rect(x, y, w, h).fill('#fbfcfc');
  doc.strokeColor('#4f6e63').lineWidth(0.8)
    .moveTo(x, baselineY).lineTo(x, y).lineTo(x + w, y).lineTo(x + w, baselineY);
  if (isStraight) {
    doc.lineTo(x, y + h);
  } else {
    const waveW = w / waves;
    for (let index = waves - 1; index >= 0; index -= 1) {
      const rightX = x + (index + 1) * waveW;
      const leftX = x + index * waveW;
      doc.bezierCurveTo(
        rightX - waveW * 0.22,
        y + h - 1,
        leftX + waveW * 0.22,
        y + h - 1,
        leftX,
        baselineY
      );
    }
  }
  doc.stroke();
  if (!options.sinBandaArriba) doc.rect(x, y, w, Math.min(5, h / 4)).fillAndStroke('#edf3f0', '#4f6e63');
  if (options.topSeamColor) {
    doc.moveTo(x + 5, y + Math.min(5, h / 4)).lineTo(x + w - 5, y + Math.min(5, h / 4))
      .strokeColor(options.topSeamColor).lineWidth(0.6).stroke();
  }

  if (options.topLabel) {
    drawDiagramText(doc, options.topLabel, x, y - 11, w);
  }
  if (!options.bodyLabel || options.bodyLabel.startsWith('BAMBA')) options = { ...options, bodyLabel: options.bodyLabel || bambaDiagramLabel(spec), measurement: options.curveLabel ? ` · ${curve}` : '' };
  const measurement = options.measurement !== undefined
    ? options.measurement
    : spec?.height > 0 ? ` · ${formatInstructionMeasure(spec.height)} CM` : '';
  doc.fillColor(colors.inkSoft).font(fonts.semibold).fontSize(diagramText(h <= 26 ? 5.4 : 6.2))
    .text(`${options.bodyLabel || 'BAMBALINA'}${measurement}`, x + 4, y + Math.max(9, h * 0.36), {
      width: w - 8,
      align: 'center'
    });
}

function drawSmallMeasure(doc, x, y, w, measure) {
  doc.rect(x, y, w, 14).fillAndStroke(colors.paper, '#bcc9c5');
  doc.fillColor(colors.ink).font(fonts.semibold).fontSize(diagramText(6.5))
    .text(formatNumber(measure), x + 2, y + 4, { width: w - 4, align: 'center' });
}

function drawCurtainDataRow(doc, x, y, w, label, measure) {
  const labelW = 91;
  doc.fillColor(colors.ink).font(fonts.bold).fontSize(diagramText(5.7))
    .text(label, x, y + 3, { width: labelW, align: 'right' });
  doc.moveTo(x + labelW + 8, y + 13).lineTo(x + w, y + 13).strokeColor(colors.ink).lineWidth(0.7).stroke();
  doc.font(fonts.semibold).fontSize(diagramText(6.5))
    .text(formatNumber(measure), x + labelW + 8, y + 3, { width: w - labelW - 8, align: 'center' });
}

function drawToldoVelcroDiagram(doc, x, y, w, h, awning = {}) {
  const valance = buildValanceDiagramSpec(awning);
  drawDiagramShell(doc, x, y, w, h);
  // IMAGENES, TOLDO-VELCRO: la imagen original está girada 270° en la plantilla.
  // Varilla negra arriba, velcro a los lados y la pieza A (bamba) bajo el cuerpo.
  const panelX = x + w * 0.12;
  const panelY = y + h * 0.15;
  const panelW = w * 0.76;
  const panelH = h * 0.56;
  doc.rect(panelX, panelY, panelW, panelH).fillAndStroke('#fbfcfc', '#4f6e63');
  doc.rect(panelX, panelY, panelW, h * 0.02).fillAndStroke('#edf3f0', '#4f6e63');
  doc.rect(panelX, panelY + panelH - h * 0.02, panelW, h * 0.02).fillAndStroke('#edf3f0', '#4f6e63');
  drawCurtainSideFinishes(doc, panelX, panelY, panelW, panelH, { finish: 'VELCRO' });
  drawDiagramText(doc, 'VARILLA NEGRA (4,5) EN PVC', panelX, panelY - h * 0.045, panelW);
  drawDiagramText(doc, 'VARILLA BLANCA (5,5)', panelX, panelY + panelH + h * 0.03, panelW);

  if (valance.hasValance) {
    const valanceY = panelY + panelH + h * 0.11;
    const valanceH = h * 0.087;
    drawValancePanel(doc, panelX, valanceY, panelW, valanceH, valance, {
      bodyLabel: bambaDiagramLabel(valance)
    });
    drawDiagramText(doc, 'A', panelX + 4, valanceY + valanceH * 0.35, 18);
    drawDiagramText(doc, 'B.N(3)', panelX, valanceY + valanceH + h * 0.01, panelW);
    doc.moveTo(panelX + 8, panelY + panelH).lineTo(panelX + 8, valanceY)
      .moveTo(panelX + panelW - 8, panelY + panelH).lineTo(panelX + panelW - 8, valanceY)
      .strokeColor('#4f6e63').lineWidth(0.65).stroke();
  }
}

// Cambio de tela de un enrollable, como el dibujo CAMBIO ENROLLABLE del Excel: la varilla
// plana va por el revés, a continuación de la varilla screen redonda que ya tiene la puerta.
function drawChangeRollerDiagram(doc, x, y, w, h, calculation = {}, awning = {}) {
  drawDiagramShell(doc, x, y, w, h);
  drawRollerMeasures(doc, x, y, w, h, calculation);
  const panelW = w * 0.62;
  const panelX = x + (w - panelW) / 2;
  const panelY = y + h * 0.15;
  const panelH = h * 0.78;
  doc.rect(panelX, panelY, panelW, panelH).fillAndStroke(colors.soft, '#4f6e63');
  drawDiagramText(doc, 'VARILLA PLANA POR REVÉS A CONTINUACIÓN DE', panelX + 6, panelY + 8, panelW - 12);
  drawDiagramText(doc, 'VARILLA SCREEN REDONDA', panelX + 6, panelY + 8 + diagramText(6.5) * 2.6, panelW - 12);
  drawRotatedDiagramText(doc, 'AL CORTE', panelX - w * 0.09, panelY + panelH / 2, panelH * 0.8);
  drawRotatedDiagramText(doc, 'AL CORTE', panelX + panelW + w * 0.09, panelY + panelH / 2, panelH * 0.8);
  drawRollerFront(doc, panelX, panelY + panelH, panelW, awning, true);
}

// La sujeción y las bastillas del suplemento se configuran por pedido: un campo
// vacío no se dibuja y no se sustituye por un valor supuesto.
export function buildSupplementSpec(awning = {}) {
  const choice = (value, other) => {
    const selected = String(value || '').trim().toUpperCase();
    if (selected === 'OTRO') return String(other || '').trim().toUpperCase();
    return selected;
  };
  const measure = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  const fastening = choice(awning.supplementFastening, awning.supplementFasteningOther);
  const withStuds = String(awning.supplementFastening || '').trim().toUpperCase() === 'BROCHES';
  return {
    fastening,
    withStuds,
    // El paso es la separación entre broches. Con velcro no hay nada que espaciar.
    pitchCm: withStuds ? measure(awning.supplementFasteningPitchCm) : null,
    waveOverlapCm: measure(awning.supplementWaveOverlapCm),
    joinHemCm: measure(awning.supplementJoinHemCm),
    sideHemCm: measure(awning.supplementSideHemCm),
    bottomHemCm: measure(awning.supplementBottomHemCm),
    bottomFinish: choice(awning.supplementBottomFinish, awning.supplementBottomFinishOther)
  };
}

function hemLabel(value) {
  return value === null ? '' : `BN(${formatInstructionMeasure(value)})`;
}

function drawSupplementDiagram(doc, x, y, w, h, awning = {}) {
  const valance = buildValanceDiagramSpec({ ...awning, model: 'BAMBALINA' });
  const supplement = buildSupplementSpec(awning);
  drawDiagramShell(doc, x, y, w, h);

  const stripX = x + w * 0.14;
  const stripY = y + h * 0.145;
  const stripW = w * 0.72;
  const stripH = h * 0.675;
  const broochY = stripY + 34;
  const joinY = broochY + 22;
  // El suplemento va detrás, así que se dibuja primero y la bambalina lo tapa.
  doc.rect(stripX, stripY, stripW, stripH).fillAndStroke('#fbfcfc', '#4f6e63');
  doc.fillColor(colors.grayDark).font(fonts.semibold).fontSize(diagramText(5.4))
    .text('SUPLEMENTO POR DETRÁS', stripX + 8, stripY + stripH - 16, { width: stripW - 8, align: 'center' });
  drawValanceOverSupplement(doc, stripX, stripY, stripW, joinY, valance.curve);
  doc.fillColor(colors.inkSoft).font(fonts.bold).fontSize(diagramText(6.4))
    .text(`${bambaDiagramLabel(valance)} · ${valance.curve}`, stripX + 4, stripY + 4, { width: stripW - 16, align: 'center' });
  // La línea de sujeción solo existe si hay sujeción: sin ella marcaría un canto
  // sin decir cuál, que es lo que se quiere evitar.
  if (supplement.fastening) {
    doc.moveTo(stripX, broochY).lineTo(stripX + stripW, broochY).strokeColor('#9a2a22').lineWidth(0.75).stroke();
  }
  if (supplement.fastening && supplement.withStuds) {
    for (let broochX = stripX + 9; broochX < stripX + stripW - 5; broochX += 16) {
      doc.circle(broochX, broochY, 1.25).fill('#9a2a22');
    }
  }
  // Bastilla, sujeción y paso van en un solo rótulo, como «BN(3) + BROCHES» del plano.
  const joinParts = [hemLabel(supplement.joinHemCm), supplement.fastening].filter(Boolean);
  if (supplement.pitchCm !== null) joinParts.push(`C/${formatInstructionMeasure(supplement.pitchCm)}`);
  if (joinParts.length > 0) {
    drawDiagramText(doc, joinParts.join(' · '), stripX, broochY - 12, stripW);
  }
  if (supplement.sideHemCm !== null) {
    const sides = hemLabel(supplement.sideHemCm);
    drawRotatedDiagramText(doc, sides, stripX - 10, stripY + stripH / 2, stripH - 18);
    drawRotatedDiagramText(doc, sides, stripX + stripW + 10, stripY + stripH / 2, stripH - 18);
  }
  if (supplement.bottomHemCm || supplement.bottomFinish) {
    const bottom = [hemLabel(supplement.bottomHemCm), supplement.bottomFinish].filter(Boolean).join(' · ');
    drawDiagramText(doc, bottom, stripX, stripY + stripH + 4, stripW);
  }

  if (supplement.waveOverlapCm !== null) {
    doc.fillColor('#9a2a22').font(fonts.bold).fontSize(diagramText(6.2))
      .text(`${formatInstructionMeasure(supplement.waveOverlapCm)} CM`, stripX - 27, broochY + 3, { width: 24, align: 'right' });
    doc.moveTo(stripX - 5, broochY).lineTo(stripX - 5, joinY)
      .moveTo(stripX - 8, broochY).lineTo(stripX - 2, broochY)
      .moveTo(stripX - 8, joinY).lineTo(stripX - 2, joinY)
      .strokeColor('#9a2a22').lineWidth(0.65).stroke();
  }
  doc.fillColor(colors.inkSoft).font(fonts.bold).fontSize(diagramText(9))
    .text('SUPLEMENTO', stripX + 8, joinY + 36, { width: stripW - 16, align: 'center' });
  const notes = [];
  if (supplement.waveOverlapCm !== null) {
    notes.push(`EL SUPLEMENTO SUBE ${formatInstructionMeasure(supplement.waveOverlapCm)} CM POR ENCIMA DE LA ONDA`);
  }
  if (supplement.fastening) notes.push('LOS PUNTOS DE BAMBALINA Y SUPLEMENTO DEBEN COINCIDIR');
  if (notes.length > 0) {
    doc.fillColor(colors.grayDark).font(fonts.semibold).fontSize(diagramText(5.8))
      .text(notes.join(' · '), x + w * 0.06, y + h * 0.90, { width: w * 0.88, align: 'center' });
  }
}

// Traza el canto inferior ondulado de la bambalina, sin pintarlo: quien llama
// decide si lo usa como línea o como borde de una figura rellena.
function traceValanceEdge(doc, x, y, w, curve) {
  const normalized = String(curve || 'RECTA').toUpperCase();
  if (normalized === 'RECTA') {
    doc.moveTo(x, y).lineTo(x + w, y);
    return;
  }
  const amplitude = normalized === 'NORMAL' ? 8 : normalized === 'SUAVE' ? 5 : 3;
  const waves = normalized === 'NORMAL' ? 7 : normalized === 'SUAVE' ? 6 : 5;
  const waveW = w / waves;
  doc.moveTo(x, y);
  for (let index = 0; index < waves; index += 1) {
    const waveX = x + index * waveW;
    doc.bezierCurveTo(waveX + waveW * 0.25, y + amplitude, waveX + waveW * 0.75, y + amplitude, waveX + waveW, y);
  }
}

// La bambalina tapa al suplemento, que es como quedan montados. Se rellena
// opaca y se dibuja después para que se vea cuál va por delante.
function drawValanceOverSupplement(doc, x, top, w, bottom, curve) {
  traceValanceEdge(doc, x, bottom, w, curve);
  doc.lineTo(x + w, top).lineTo(x, top).closePath();
  doc.fillAndStroke('#e3ece7', '#9a2a22');
}

// Rótulo amarillo con el frente y el corte calculados, encima del dibujo.
function drawRollerMeasures(doc, x, y, w, h, calculation = {}) {
  const medidas = [
    calculation.fabricWidth ? `FRENTE ${formatInstructionMeasure(calculation.fabricWidth)} CM` : '',
    calculation.fabricDrop ? `CORTE ${formatInstructionMeasure(calculation.fabricDrop)} CM` : ''
  ].filter(Boolean).join(' · ');
  if (!medidas) return;
  doc.roundedRect(x + w * 0.12, y + h * 0.03, w * 0.76, h * 0.063, 4).fillAndStroke('#fff4cc', '#d2a116');
  doc.fillColor(colors.inkSoft).font(fonts.semibold).fontSize(8.5)
    .text(medidas, x + w * 0.14, y + h * 0.047, { width: w * 0.72, align: 'center' });
}

// Delante del enrollable (Iván, 12/11/2026): pletina 30 × 6 con refuerzo de PVC, o
// solo varilla. Se rotula dentro del paño, pegado al borde de abajo.
function drawRollerFront(doc, panelX, panelBottom, panelW, awning = {}) {
  const lines = textoDelanteEnrollable(resolverDelanteEnrollable(awning));
  const lineH = diagramText(6.5) * 1.35;
  lines.forEach((line, index) => {
    drawDiagramText(doc, line, panelX + 4, panelBottom - 6 - lineH * (lines.length - index), panelW - 8);
  });
}

// Enrollable nuevo, como el dibujo ENROLLABLE del Excel: varilla plana arriba, al corte
// a los lados y delante la pletina o la varilla que se elija en el formulario.
function drawRollerDiagram(doc, x, y, w, h, calculation = {}, awning = {}) {
  drawDiagramShell(doc, x, y, w, h);
  drawRollerMeasures(doc, x, y, w, h, calculation);
  const panelW = w * 0.62;
  const panelX = x + (w - panelW) / 2;
  const panelY = y + h * 0.2;
  const panelH = h * 0.73;
  doc.rect(panelX, panelY, panelW, panelH).fillAndStroke(colors.soft, '#4f6e63');
  drawDiagramText(doc, 'VARILLA PLANA', panelX + 6, panelY + 6, panelW - 12);
  drawRotatedDiagramText(doc, 'AL CORTE', panelX + w * 0.05, panelY + panelH / 2, panelH * 0.8);
  drawRotatedDiagramText(doc, 'AL CORTE', panelX + panelW - w * 0.05, panelY + panelH / 2, panelH * 0.8);
  drawRollerFront(doc, panelX, panelY + panelH, panelW, awning);
}

/**
 * Las bastillas elegidas en el formulario de la bambalina suelta (Iván, 20/11/2026: también en acrílico, sin corte,
 * «se indica en el dibujo»). Solo los bordes cambiados; con onda, abajo no lleva bastilla: el remate va aparte.
 */
function bastillasBambaElegidas(awning = {}) {
  const elegidas = { ...(normalizarBastillasBamba(awning.bambaBastillas) ?? {}) };
  if (formaBambalina(awning.valanceCurve)) delete elegidas.abajo;
  return elegidas;
}

const textoBastilla = (cm) => (cm > 0 ? `BASTILLA ${formatInstructionMeasure(cm)} CM` : 'AL CORTE');

/** Las bastillas elegidas en una línea, para las notas cuando una imagen tapa el dibujo. */
function notaBastillasBamba(awning) {
  const elegidas = bastillasBambaElegidas(awning);
  const nombres = { izq: 'PUNTA IZQ.', der: 'PUNTA DCHA.', abajo: 'ABAJO', arriba: 'ARRIBA' };
  return Object.entries(nombres).filter(([borde]) => borde in elegidas)
    .map(([borde, nombre]) => `${nombre} ${textoBastilla(elegidas[borde])}`).join(' · ');
}

/**
 * La raya discontinua del doblez de cada borde que lleva bastilla (Iván, 23/11/2026: «el dibujo debe adaptarse
 * también»); el que va al corte se queda sin ella. Sin elegir, las de siempre: puntas, varilla arriba y, si es recta,
 * abajo (con onda abajo lleva remate aparte).
 */
function dobladillosBamba(doc, x, y, w, h, elegidas, onda) {
  const lleva = (borde, siempre = true) => (borde in elegidas ? elegidas[borde] > 0 : siempre);
  const d = 6;
  const rayas = [
    lleva('izq') && [[x + d, y], [x + d, y + h]],
    lleva('der') && [[x + w - d, y], [x + w - d, y + h]],
    lleva('arriba') && [[x, y + Math.min(5, h / 4) + 3], [x + w, y + Math.min(5, h / 4) + 3]],
    !onda && lleva('abajo') && [[x, y + h - d], [x + w, y + h - d]]
  ].filter(Boolean);
  doc.save();
  for (const [[x1, y1], [x2, y2]] of rayas) {
    doc.moveTo(x1, y1).lineTo(x2, y2).strokeColor('#4f6e63').lineWidth(0.5).dash(2, { space: 2 }).stroke().undash();
  }
  doc.restore();
}

function drawValanceDiagram(doc, x, y, w, h, awning = {}, calculation = {}) {
  const valance = buildValanceDiagramSpec({ ...awning, model: 'BAMBALINA' });
  const elegidas = bastillasBambaElegidas(awning);
  drawDiagramShell(doc, x, y, w, h);
  const stripX = x + w * 0.10;
  const stripY = y + h * 0.17;
  const stripW = w * 0.80;
  const stripH = h * 0.63;
  const arriba = !('arriba' in elegidas) ? 'VARILLA BLANCA' : elegidas.arriba > 0 ? `VARILLA BLANCA · ${textoBastilla(elegidas.arriba)}` : 'ARRIBA AL CORTE';
  drawValancePanel(doc, stripX, stripY, stripW, stripH, valance, {
    topLabel: arriba,
    sinBandaArriba: elegidas.arriba === 0,
    bodyLabel: `${bambaDiagramLabel(valance)} · CORTE ${formatInstructionMeasure(calculation.fabricDrop)} CM`,
    measurement: ''
  });
  dobladillosBamba(doc, stripX, stripY, stripW, stripH, elegidas, Boolean(formaBambalina(awning.valanceCurve)));
  const punta = (borde) => (borde in elegidas ? textoBastilla(elegidas[borde]) : 'BASTILLA');
  drawRotatedDiagramText(doc, punta('izq'), stripX - 10, stripY + stripH / 2, stripH - 18);
  drawRotatedDiagramText(doc, punta('der'), stripX + stripW + 10, stripY + stripH / 2, stripH - 18);
  const abajo = 'abajo' in elegidas ? ` · ${textoBastilla(elegidas.abajo)}` : '';
  doc.fillColor(colors.grayDark).font(fonts.regular).fontSize(diagramText(6))
    .text(`REMATE ${valance.curve}${abajo}`, stripX, stripY + stripH + 22, { width: stripW, align: 'center' });
}

function drawAnticaDiagram(doc, x, y, w, h, awning = {}) {
  drawDiagramShell(doc, x, y, w, h);
  const variant = normalizeAnticaVariant(awning.anticaVariant) || awning.anticaVariant || 'CONFIGURACIÓN SIN INDICAR';
  const isCounterweight = variant === 'TUBO 50X30 CONTRAPESO';
  const isFixed = variant === 'SOPORTE FIJO 3 AGUJEROS';
  const roundEntry = resolveAnticaRoundEntry(variant);
  const tube = variant.includes('30X10') ? '30x10' : '50x30';
  const wallX = x + w * 0.12;
  const wallY = y + h * 0.14;
  const endX = x + w * 0.88;
  const endY = y + h * 0.70;

  doc.strokeColor(colors.ink).lineWidth(1.2)
    .moveTo(wallX, wallY - h * 0.053).lineTo(wallX, y + h * 0.92).stroke();
  doc.strokeColor('#4f6e63').lineWidth(2)
    .moveTo(wallX, wallY).lineTo(endX, endY).stroke();
  doc.strokeColor('#bfd2ca').lineWidth(0.8)
    .moveTo(wallX + 6, wallY + 12).lineTo(endX - 5, endY + 12).stroke();

  if (isFixed) {
    doc.circle(wallX + 8, wallY + 5, 13).fillAndStroke(colors.paper, colors.ink);
    doc.circle(wallX + 8, wallY + 5, 6).fillAndStroke(colors.soft, '#4f6e63');
    for (const offset of [-9, 0, 9]) doc.circle(wallX - 6, wallY + 5 + offset, 1.4).fill(colors.ink);
    drawSideLabel(doc, 'SOPORTE FIJO · 3 AGUJEROS', wallX + 20, wallY - 10, 118);
    if (Number(awning.anticaSupportHeight) > 0) {
      drawSideLabel(doc, `ALTURA SOPORTE-BRAZO ${formatInstructionMeasure(awning.anticaSupportHeight)} CM`, x + w * 0.10, y + h * 0.84, w * 0.80);
    }
  } else if (roundEntry) {
    const radius = roundEntry.diameterMm === 42 ? 11 : 9;
    const tubeX = endX;
    const tubeY = endY + 3;
    const fabricBottomY = y + h * 0.84;
    doc.strokeColor('#4f6e63').lineWidth(2)
      .moveTo(wallX, wallY).lineTo(tubeX - radius + 1, tubeY - radius + 2)
      .bezierCurveTo(tubeX - radius - 5, tubeY + 5, tubeX - 4, tubeY + radius + 7, tubeX + 5, tubeY + radius + 4)
      .bezierCurveTo(tubeX + radius + 4, tubeY + radius, tubeX + radius + 3, tubeY + 3, tubeX + radius + 3, tubeY + 1)
      .lineTo(tubeX + radius + 3, fabricBottomY)
      .stroke();
    doc.circle(tubeX, tubeY, radius - 2).fillAndStroke(colors.paper, colors.ink);
    drawSideLabel(doc, `ENTRADA TUBO Ø${roundEntry.diameterMm} MM`, endX - 136, endY + 27, 130);
  } else {
    doc.rect(endX - 8, endY - 3, 16, tube === '30x10' ? 8 : 13).fillAndStroke(colors.paper, colors.ink);
    // F-A01: en 50×30 el rótulo cruzaba la lona (PDF de 300 × 200); queda bajo ambas líneas.
    drawSideLabel(doc, `ENTRADA TUBO ${tube}`, endX - 115, tube === '50x30' ? endY + 24 : endY - 28, 110);
  }

  if (isCounterweight) {
    const bottomY = y + h * 0.83;
    doc.strokeColor(colors.ink).lineWidth(1)
      .moveTo(endX, endY + 10).lineTo(endX, bottomY).stroke();
    doc.rect(endX - 7, bottomY, 14, 28).fillAndStroke(colors.gray, colors.ink);
    drawSideLabel(doc, 'CONTRAPESO', endX - 78, bottomY + 7, 66);
  } else if (isFixed) {
    // La pletina va en el dobladillo, al final de la lona, como el tubo en las otras
    // variantes; antes era una barra suelta al pie del dibujo (AR2600921, 23/09/2026).
    doc.rect(endX - 8, endY - 1, 16, 5).fillAndStroke(colors.gray, colors.ink);
    drawSideLabel(doc, 'ENTRADA PLETINA 25x4', endX - 115, endY + 24, 110);
  }

  if (Number(awning.valanceHeight) > 0) {
    doc.moveTo(endX + 8, endY + 10).lineTo(endX + 8, y + h * 0.86).strokeColor(colors.ink).lineWidth(0.8).stroke();
    drawDiagramText(doc, bambaDiagramLabel(buildValanceDiagramSpec(awning)), x + w * 0.10, y + h * 0.89, w * 0.80);
  }
  drawDiagramText(doc, 'FRENTE TELA', x + w * 0.12, y + h * 0.04, w * 0.76);
  doc.fillColor(colors.grayDark).font(fonts.italic).fontSize(diagramText(5.8))
    .text('MEDIDAS Y BAMBA SEGÚN EL BLOQUE DE CADA TOLDO', x + w * 0.10, y + h * 0.96, { width: w * 0.80, align: 'center' });
}

// Antica con el configurador nuevo (Iván, 16/12/2026): vista lateral con el soporte, el brazo
// con sus cotas S y H, la tela hasta el tubo de carga con su forma y la bamba colgando por
// debajo del tubo (su cota empieza bajo el tubo). Debajo, de dónde sale la caída.
function anticaDiagramKey(awning = {}) {
  return [awning.model, awning.anticaSupport, anticaLoadTubeLabel(awning), anticaHasCounterweight(awning) ? 'CONTRAPESO' : '',
    Number(awning.projection) || 0, Number(awning.anticaSupportHeight) || 0, Number(awning.valanceHeight) || 0,
    awning.valanceFabric ? 'OTRA TELA' : '', awning.anticaLowerMore === false ? 'SIN BAJAR' : 'BAJAR', Number(awning.cambioAnticaExtraCm) || 0,
    Number(awning.fabricDropAdjustmentCm) || 0].join('/');
}

function anticaDropBreakdown(awning = {}, calculation = {}) {
  const measure = (value) => formatInstructionMeasure(Math.round(Number(value) * 10) / 10);
  if (String(awning.model || '').toUpperCase() === 'CAMBIO ANTICA') {
    const extra = Number(awning.cambioAnticaExtraCm) || 0;
    const total = (Number(awning.projection) || 0) + extra;
    return [`CAÍDA DE TELA ${measure(total)} CM`, `= TELA VIEJA ${measure(awning.projection)}${extra ? ` + SUMADO ${measure(extra)}` : ''}`];
  }
  // Con el cálculo del toldo, sus sumandos y su caída; en las miniaturas (sin cálculo propio),
  // los del toldo de ejemplo y su suma, para que el desglose cuadre siempre.
  const own = Array.isArray(calculation.anticaDropParts);
  const parts = own ? calculation.anticaDropParts : anticaDropParts(awning, { separateValance: Boolean(awning.valanceFabric) });
  const adjustment = fabricDropAdjustmentCm(awning);
  const all = [...parts, ...(adjustment ? [{ label: 'ajuste', cm: adjustment }] : [])];
  const sum = all.reduce((total, part) => total + Number(part.cm), 0);
  const total = own && Number(calculation.fabricDrop) > 0 ? Number(calculation.fabricDrop) : sum;
  const text = all.map((part, index) => `${index === 0 ? '= ' : part.cm < 0 ? '− ' : '+ '}${part.label.toUpperCase()} ${measure(Math.abs(part.cm))}`).join(' ');
  return [`CAÍDA DE TELA ${measure(total)} CM`, text];
}

function drawNewAnticaDiagram(doc, x, y, w, h, awning = {}, calculation = {}) {
  drawDiagramShell(doc, x, y, w, h);
  const full = String(awning.model || '').toUpperCase() === 'ANTICA';
  const ink = colors.ink;
  const fabricColor = '#2f7d5b';
  const armColor = '#4f6e63';
  const wallX = x + w * 0.24;
  const rollY = y + h * 0.17;
  const armY = y + h * 0.42;
  const tipX = x + w * 0.76;
  const rollR = 7;

  // Pared
  doc.strokeColor(ink).lineWidth(1.4).moveTo(wallX, y + h * 0.07).lineTo(wallX, y + h * 0.70).stroke();
  for (let hatch = y + h * 0.09; hatch < y + h * 0.69; hatch += 9) {
    doc.strokeColor('#9aa8a2').lineWidth(0.5).moveTo(wallX, hatch).lineTo(wallX - 5, hatch + 5).stroke();
  }

  // Soporte y tubo de enrolle
  const rollX = wallX + 13;
  if (awning.anticaSupport === 'OTRO') {
    doc.save().dash(2, { space: 2 }).rect(wallX, rollY - 13, 13, 26).strokeColor(ink).lineWidth(0.8).stroke().undash().restore();
    drawSideLabel(doc, 'OTRO SOPORTE', wallX - 4, y + h * 0.075, w * 0.42);
  } else if (awning.anticaSupport === '3 AGUJEROS' || !full) {
    doc.rect(wallX, rollY - 14, 5, 28).fillAndStroke(colors.soft, ink);
    for (const offset of [-9, 0, 9]) doc.circle(wallX + 2.5, rollY + offset, 1.2).fill(ink);
    if (full) drawSideLabel(doc, 'SOPORTE 3 AGUJEROS', wallX - 4, y + h * 0.075, w * 0.46);
  }
  doc.circle(rollX, rollY, rollR).fillAndStroke(colors.paper, ink);
  doc.circle(rollX, rollY, 2).fill(ink);

  // Brazo a 90° desde la pared, a la altura H por debajo del soporte
  doc.strokeColor(armColor).lineWidth(2.6).moveTo(wallX, armY).lineTo(tipX, armY).stroke();
  doc.circle(wallX + 2, armY, 2.6).fillAndStroke(colors.paper, armColor);

  // Tubo de carga en la punta del brazo
  const tube = awning.anticaLoadTube;
  const diameterMm = Number(awning.anticaTubeDiameterMm) || 0;
  let tubeBottom;
  if (tube === 'REDONDO') {
    const radius = diameterMm > 45 ? 7 : diameterMm > 36 ? 6 : 5;
    doc.circle(tipX, armY - radius - 1.3, radius).fillAndStroke(colors.paper, ink);
    tubeBottom = armY - 1.3;
    // La lona pasa por encima del tubo y lo toca de lado (tangente), sin cruzar el círculo.
    doc.strokeColor(fabricColor).lineWidth(1.6).moveTo(rollX, rollY + rollR).lineTo(tipX + radius * 0.53, armY - radius * 1.85 - 1.3).stroke();
  } else {
    const tubeH = tube === '30X10' ? 4 : 9;
    const tubeW = tube === '30X10' ? 10 : 15;
    if (tube) doc.rect(tipX - tubeW / 2, armY - 1.3 - tubeH, tubeW, tubeH).fillAndStroke(colors.paper, ink);
    else doc.save().dash(1.5, { space: 1.5 }).rect(tipX - 6, armY - 10, 12, 8).strokeColor(ink).lineWidth(0.7).stroke().undash().restore();
    tubeBottom = armY - 1.3;
    doc.strokeColor(fabricColor).lineWidth(1.6).moveTo(rollX, rollY + rollR).lineTo(tipX - tubeW / 2, armY - 1.3 - tubeH / 2).stroke();
  }
  const tubeLabel = anticaLoadTubeLabel(awning);
  drawSideLabel(doc, tubeLabel ? `TUBO CARGA\n${tubeLabel}` : 'TUBO CARGA\nSIN INDICAR', tipX + 6, armY - h * 0.12, x + w - tipX - 8);

  // Cotas (Iván, 16/12/2026: «mejora cómo se ven»): todas iguales, con flecha en los dos
  // extremos, líneas de referencia hasta la pieza y su letra delante (S, H, B).
  const projection = Number(awning.projection) || 0;
  const supportHeight = Number(awning.anticaSupportHeight) || 0;
  const valanceHeight = Number(awning.valanceHeight) || 0;
  const valanceTop = tubeBottom + 0.5;
  const valanceBottom = valanceTop + h * 0.20;
  const measure = (letter, value) => `${letter} ${value ? formatInstructionMeasure(value) : '—'}`;
  if (full) {
    // S por debajo del brazo; con bamba, por debajo de ella para no cruzarla.
    const dimY = valanceHeight > 0 ? valanceBottom + h * 0.085 : armY + h * 0.08;
    anticaExtensionLine(doc, wallX, armY + 3, wallX, dimY + 3);
    anticaExtensionLine(doc, tipX, (valanceHeight > 0 ? valanceBottom : armY) + 3, tipX, dimY + 3);
    anticaDimension(doc, wallX, dimY, tipX, dimY, measure('S', projection), 'above');
    // H a la izquierda de la pared, del eje del tubo de enrolle al brazo.
    const dimX = wallX - w * 0.07;
    anticaExtensionLine(doc, rollX, rollY, dimX - 3, rollY);
    anticaExtensionLine(doc, wallX, armY, dimX - 3, armY);
    anticaDimension(doc, dimX, rollY, dimX, armY, measure('H', supportHeight), 'left', x + 2);
  }

  // Bamba colgando por debajo del tubo; su cota empieza bajo el tubo
  if (valanceHeight > 0) {
    const separate = Boolean(awning.valanceFabric);
    doc.save();
    if (separate) doc.dash(3, { space: 1.5 });
    doc.strokeColor(fabricColor).lineWidth(1.6).moveTo(tipX, valanceTop).lineTo(tipX, valanceBottom).stroke();
    doc.undash().restore();
    const dimX = tipX + 13;
    anticaExtensionLine(doc, tipX + 4, valanceTop, dimX + 3, valanceTop);
    anticaExtensionLine(doc, tipX + 5, valanceBottom, dimX + 3, valanceBottom);
    anticaDimension(doc, dimX, valanceTop, dimX, valanceBottom, measure('B', valanceHeight), 'right', x + w - 2);
    drawSideLabel(doc, `BAMBA${separate ? ' OTRA TELA' : ''}\nDESDE DEBAJO DEL TUBO`, x + w * 0.20, armY + h * 0.07, tipX - x - w * 0.22);
    if (anticaHasCounterweight(awning)) {
      doc.rect(tipX - 4, valanceBottom - 7, 8, 7).fillAndStroke(colors.gray, ink);
      doc.fillColor('#24513b').font(fonts.semibold).fontSize(diagramText(6.2))
        .text('CONTRAPESO', x + w * 0.20, valanceBottom - 8, { width: tipX - 8 - x - w * 0.20, align: 'right' });
    }
  }

  // De dónde sale la caída, con los mismos sumandos que la tarjeta
  const [title, detail] = anticaDropBreakdown(awning, calculation);
  drawDiagramText(doc, title, x + w * 0.05, y + h * 0.78, w * 0.90, diagramText(6.6));
  doc.fillColor('#24513b').font(fonts.semibold).fontSize(diagramText(5.6))
    .text(detail, x + w * 0.05, y + h * 0.78 + diagramText(6.6) + 4, { width: w * 0.90, align: 'center' });
}

function anticaExtensionLine(doc, x1, y1, x2, y2) {
  doc.strokeColor('#24513b').lineWidth(0.4).moveTo(x1, y1).lineTo(x2, y2).stroke();
}

// Cota con flecha en los dos extremos. El texto va encima (horizontal) o al lado (vertical),
// sin cortar la línea, y no se sale del recuadro (limit = borde izquierdo o derecho).
function anticaDimension(doc, x1, y1, x2, y2, label, side, limit) {
  doc.strokeColor('#0a4f22').lineWidth(0.6).moveTo(x1, y1).lineTo(x2, y2).stroke();
  const vertical = x1 === x2;
  drawArrowHead(doc, x1, y1, vertical ? 'up' : 'left');
  drawArrowHead(doc, x2, y2, vertical ? 'down' : 'right');
  const size = diagramText(6.6);
  doc.fillColor('#0a4f22').font(fonts.semibold).fontSize(size);
  if (!vertical) {
    const width = Math.abs(x2 - x1);
    doc.text(label, Math.min(x1, x2), y1 - size - 1.5, { width, align: 'center', lineBreak: false });
    return;
  }
  const middle = (y1 + y2) / 2 - size / 2;
  if (side === 'left') {
    const width = Math.max(10, x1 - 3 - limit);
    doc.text(label, x1 - 3 - width, middle, { width, align: 'right', lineBreak: false });
  } else {
    doc.text(label, x1 + 3, middle, { width: Math.max(10, limit - x1 - 3), align: 'left', lineBreak: false });
  }
}

// El nombre del dibujo va una sola vez, en la cabecera de la página
// (fabricDiagramHeading); aquí solo el marco.
// Iván, 25/09/2026: letra más grande en la página de telas.
const DIAGRAM_TEXT_SCALE = 1.3;
function diagramText(size) {
  return Number(size) * DIAGRAM_TEXT_SCALE;
}

function drawDiagramShell(doc, x, y, w, h) {
  roundedBox(doc, x, y, w, h, 3, colors.paper, colors.line);
}

function drawDiagramText(doc, text, x, y, w, size = diagramText(6.5)) {
  doc.fillColor('#24513b').font(fonts.semibold).fontSize(size).text(text, x, y, { width: w, align: 'center' });
}

function drawSideLabel(doc, text, x, y, w) {
  doc.fillColor('#24513b').font(fonts.semibold).fontSize(diagramText(6.2)).text(text, x, y, { width: w, align: 'center' });
}

function drawMiniTable(doc, x, y, w, title, rows, rowH = 13, options = {}) {
  const barH = options.barH || 13;
  const size = options.size || 7;
  drawBar(doc, x, y, w, barH, title, options);
  rows.forEach(([label, rowValue], index) => {
    const rowY = y + barH + index * rowH;
    const labelW = Math.min(options.size ? 84 : 70, w * 0.43);
    drawCell(doc, x, rowY, labelW, rowH, label, { fill: options.neutral ? '#dedede' : colors.gray, bold: true, size, minSize: 6, fit: Boolean(options.size), align: 'center' });
    drawCell(doc, x + labelW, rowY, w - labelW, rowH, rowValue, {
      semibold: true, size: options.valueSize || size, minSize: 6, fit: Boolean(options.size), align: 'center', preserveBlank: options.preserveBlank
    });
  });
}

function drawFabricMetric(doc, x, y, w, label, metricValue, h = 14, options = {}) {
  const labelW = Math.round(w * 0.48);
  drawCell(doc, x, y, labelW, h, label, { fill: options.neutral ? '#dedede' : colors.gray, size: 10, minSize: 7, fit: true, align: 'center' });
  drawCell(doc, x + labelW, y, w - labelW, h, metricValue, {
    bold: true, size: h > 14 ? 15.5 : 10.5, minSize: 9, fit: true, align: 'center', preserveBlank: true
  });
}

function drawFittedText(doc, text, x, y, w, h, options = {}) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return;
  const font = options.font || fonts.regular;
  const maxSize = Number(options.maxSize) || 7;
  const minSize = Number(options.minSize) || 5;
  let size = maxSize;
  let fits = false;
  doc.font(font);
  while (true) {
    doc.fontSize(size);
    if (doc.heightOfString(cleanText, { width: w, lineGap: 0 }) <= h) {
      fits = true;
      break;
    }
    if (size <= minSize) break;
    size = Math.max(minSize, size - 0.25);
  }
  const displayText = fits
    ? cleanText
    : fitTextWithOverflowLabel(doc, cleanText, options.overflowLabel || '[TEXTO ADICIONAL EN EL PEDIDO]', w, h, size);
  doc.fillColor(options.color || colors.ink).font(font).fontSize(size)
    .text(displayText, x, y, {
      width: w,
      height: h,
      align: options.align || 'left',
      lineGap: 0
    });
}

function fitTextWithOverflowLabel(doc, text, overflowLabel, width, height, size) {
  const suffix = ` ${overflowLabel}`;
  let low = 0;
  let high = text.length;
  doc.fontSize(size);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const candidate = `${text.slice(0, middle).trimEnd()}${suffix}`;
    if (doc.heightOfString(candidate, { width, lineGap: 0 }) <= height) low = middle;
    else high = middle - 1;
  }
  return `${text.slice(0, low).trimEnd()}${suffix}`.trim();
}

function drawBar(doc, x, y, w, h, text, options = {}) {
  const size = options.barSize || 7.2;
  doc.rect(x, y, w, h).fillAndStroke(options.neutral ? '#dedede' : colors.gray, options.neutral ? '#202020' : colors.ink);
  doc.fillColor(options.neutral ? '#202020' : colors.ink).font(fonts.bold).fontSize(size)
    .text(text, x + 3, y + Math.max(2.4, (h - size) / 2 - 0.4), { width: w - 6, align: 'center', ellipsis: true });
}

function drawAuthorReviewerRow(doc, x, y, w, h, order, labelW, size, options = {}) {
  const halfW = w / 2;
  drawCell(doc, x, y, labelW, h, 'TÉCNICO:', { italic: true, size });
  drawCell(doc, x + labelW, y, halfW - labelW, h, value(order.technician), { semibold: true, size, ...options });
  drawCell(doc, x + halfW, y, labelW, h, 'REVISOR:', { italic: true, size });
  drawCell(doc, x + halfW + labelW, y, halfW - labelW, h, value(order.reviewer), { semibold: true, size, ...options });
}

function drawCell(doc, x, y, w, h, text, options = {}) {
  doc.rect(x, y, w, h).fillAndStroke(options.fill || colors.paper, colors.line);
  const font = options.bold ? fonts.bold : options.semibold ? fonts.semibold : options.italic ? fonts.italic : fonts.regular;
  const cellText = options.preserveBlank ? String(text ?? '').trim() : value(text);
  let size = options.size || 7;
  if (options.fit) {
    const minSize = options.minSize || 5;
    doc.font(font);
    while (size > minSize && (doc.fontSize(size).widthOfString(cellText) > Math.max(0, w - 6) || doc.currentLineHeight() > h - 3)) {
      size = Math.max(minSize, size - 0.25);
    }
  }
  doc.fillColor(options.color || colors.ink).font(font).fontSize(size)
    .text(cellText, x + 3, centeredTextTop(doc, y, h, size), {
      width: Math.max(0, w - 6),
      height: Math.max(doc.currentLineHeight() + 1, h - 3),
      align: options.align || 'left',
      ellipsis: true,
      lineBreak: false
    });
}

// Dónde empieza la línea para que las mayúsculas queden en el centro de la casilla (Iván,
// 02/10/2026: «centrar bien los textos en los cuadrados»). PDFKit pone el texto por arriba de la
// línea; con las medidas de la fuente se sabe dónde cae la base y cuánto suben las mayúsculas.
function centeredTextTop(doc, y, h, size) {
  const font = doc._font;
  const ascender = Number(font?.ascender) || 1000;
  const capHeight = Number(font?.capHeight) || 700;
  const top = y + h / 2 + (capHeight * size) / 2000 - (ascender * size) / 1000;
  return Math.max(y + 0.5, top);
}

function roundedBox(doc, x, y, w, h, radius, fill, stroke) {
  doc.roundedRect(x, y, w, h, radius).fillAndStroke(fill, stroke);
}

function drawTgmMark(doc, x, y, w, h) {
  doc.image(tgmLogoPath, x + 4, y + 4, {
    fit: [w - 8, h - 8],
    align: 'center',
    valign: 'center'
  });
}

function drawPageFooter(doc, margin, pageW, pageH, text) {
  doc.fillColor(colors.grayDark).font(fonts.regular).fontSize(5.5)
    .text(text, margin, pageH - 15, { width: pageW - margin * 2, align: 'right' });
}

function splitDespiece(rows) {
  const accessories = [];
  const main = [];
  rows.forEach((row) => {
    // Por el nombre, como siempre, o porque el modelo marca la fila (el anillo de cadena del HERA).
    if (row.accessory === true || /MANDO|SENSOR|RECEPTOR/i.test(row.name || '')) accessories.push(row);
    else main.push(row);
  });
  return { main, accessories };
}

export function resolveMaterialRows(materials, maxRows = 11) {
  if (materials.length <= maxRows) return { rows: materials, overflowLabel: null };
  const visibleCount = Math.max(maxRows - 1, 0);
  return {
    rows: materials.slice(0, visibleCount),
    overflowLabel: `... y ${materials.length - visibleCount} lineas mas (ver RPS)`
  };
}

function findAwningBlock(calculation, awning, index) {
  return calculation?.ofs?.find((ofBlock) => ofBlock.awningId && ofBlock.awningId === awning.id)
    || calculation?.ofs?.find((ofBlock) => ofBlock.awningIndex === index)
    || null;
}

function isHeraAwning(awning = {}) {
  return String(awning.model || '').trim().toUpperCase().startsWith('HERA');
}

function toFabricLine({ awning, index, ofBlock }) {
  return { awning, index, calc: ofBlock?.calculation || {} };
}

// El OF de la cabecera de una hoja de telas: si todos sus toldos comparten OF, sale arriba
// (aunque el pedido tenga más OF en otras hojas); si no, «VER EN CADA TOLDO» y va en cada fila.
function fabricPageOf(lines = []) {
  const ofs = new Set(lines.map(({ awning }) => String(awning?.of || '').trim()));
  if (ofs.size > 1) return { header: 'VER EN CADA TOLDO', inRows: true };
  return { header: [...ofs][0] || '', inRows: false };
}

export function buildFabricLineDetail(awning = {}, calculation = {}) {
  const model = String(awning.model || '').trim().toUpperCase();
  const height = Math.max(0, Number(awning.valanceHeight) || 0);
  const separateValance = Boolean(calculation.valanceFabricCode || awning.valanceFabric);
  const instructionParts = [];

  if (calculation.dropArmMode === 'VERTICAL_170') {
    instructionParts.push(
      `BAJADA VERTICAL 170° - CORTE ${formatInstructionMeasure(calculation.fabricDrop)}CM - MARGEN ${formatInstructionMeasure(calculation.dropArmVerticalAllowanceCm)}CM`
    );
  }

  // Ángel (17/12/2026): la tela que va girada se dice para que el taller la coloque así.
  if (calculation.fabricRotated) {
    instructionParts.push(`TELA GIRADA: LA ${isVerticalAwningModel(model) ? 'CAÍDA' : 'SALIDA'} A LO ANCHO DEL ROLLO`);
  }

  const newAntica = (model === 'ANTICA' || model === 'CAMBIO ANTICA') && !isLegacyAnticaConfig(awning);
  if (height > 0 && !['ENROLLABLE', 'BAMBALINA'].includes(model)) {
    if (separateValance && newAntica) {
      const valanceFabric = shortFabricName(fabricDescription(
        calculation.valanceFabricCode || awning.valanceFabric,
        calculation.valanceFabricDescription
      ));
      const counterweight = anticaHasCounterweight(awning) ? ' + CONTRAPESO' : '';
      instructionParts.push(
        `BAMBA DE ${formatInstructionMeasure(model === 'ANTICA' ? anticaSeparateValanceDrop(awning) : height + 5)}CM, HECHA DE ${formatInstructionMeasure(height)}CM${counterweight} · OTRA TELA${valanceFabric ? ` - ${valanceFabric}` : ''}`
      );
    } else if (separateValance) {
      const valanceFabric = shortFabricName(fabricDescription(
        calculation.valanceFabricCode || awning.valanceFabric,
        calculation.valanceFabricDescription
      ));
      instructionParts.push(
        `BAMBA DE ${formatInstructionMeasure(height + 5)}CM, HECHA DE ${formatInstructionMeasure(height)}CM · OTRA TELA${valanceFabric ? ` - ${valanceFabric}` : ''}`
      );
    } else if (newAntica) {
      const tube = anticaLoadTubeLabel(awning);
      instructionParts.push(`BAMBA DE ${formatInstructionMeasure(height)}CM${tube ? ` + ENTRADA DE TUBO ${tube} INCLUIDA` : ''}${anticaHasCounterweight(awning) ? ' + CONTRAPESO' : ''}`);
    } else if (model === 'CAMBIO ANTICA' || model === 'ANTICA') {
      // Iván, 16/12/2026: con entrada de tubo redonda la E.T. va dentro de la bamba; se dice claro.
      const roundEntry = resolveAnticaRoundEntry(awning.anticaVariant);
      instructionParts.push(`BAMBA DE ${formatInstructionMeasure(height)}CM${roundEntry ? ` + ENTRADA DE TUBO Ø${roundEntry.diameterMm} INCLUIDA` : ''}`);
    } else {
      instructionParts.push(`BAMBALINA INCLUIDA DE ${formatInstructionMeasure(height + 5)}CM, HECHA DE ${formatInstructionMeasure(height)}CM`);
    }
  }

  // Iván, 25/09/2026 (Q-B07): la línea dice de cuánto es y de cuánto queda hecha
  // ("BAMBALINA DE 30CM, HECHA DE 25CM"); lo demás va a Observaciones
  // (fabricPageNotes). La varilla y las bastillas ya salen en el dibujo.
  if (model === 'BAMBALINA' && height > 0) {
    const cut = Number(calculation.fabricDrop) > 0 ? Number(calculation.fabricDrop) : height + 5;
    instructionParts.push(`BAMBALINA DE ${formatInstructionMeasure(cut)}CM, HECHA DE ${formatInstructionMeasure(height)}CM`);
  }

  if ((model.includes('CORTINA') || model === 'ELECTRA') && String(awning.curtainFinish || '').toUpperCase() === 'VELCRO') {
    if (isConfiguredCurtain(awning)) instructionParts.push(formatCurtainVelcroLabel(awning));
    const velcroHeight = resolveCurtainVelcroHeight(awning);
    if (velcroHeight !== null) instructionParts.push(`ALTURA VELCRO ${formatInstructionMeasure(velcroHeight)}CM`);
  }

  if (model === 'EMBUDO') {
    const e = normalizeEmbudo(awning.embudo), etiquetas = etiquetasEmbudo(e);
    instructionParts.push(`EMBUDO ${e.forma} · ALTO ${formatInstructionMeasure(e.alto)} CM`,
      `CONTORNOS ${formatInstructionMeasure(e.contornoArriba)}${e.forma === 'CÓNICO' ? ` / ${formatInstructionMeasure(e.contornoAbajo)}` : ''} CM`,
      etiquetas.cierre, `ARRIBA ${etiquetas.arriba}`, `ABAJO ${etiquetas.abajo}`, ...etiquetas.cinta, 'DERECHO');
  }
  if (model === 'SOLAPAS') {
    const solapas = normalizeSolapas(awning.solapas);
    const resumen = solapas.map((s) => {
      const ancho = s.anchoIzq === s.anchoDer ? formatInstructionMeasure(s.anchoIzq) : `${formatInstructionMeasure(s.anchoIzq)}..${formatInstructionMeasure(s.anchoDer)}`;
      return `${s.nombre}: ${formatInstructionMeasure(s.largo)}×${ancho}`;
    }).join(', ');
    if (resumen) instructionParts.push(resumen);
    const etiquetas = [...new Set(solapas.flatMap((s) => formatSolapaVelcroLabels(s, !awning.bastilla)))];
    instructionParts.push(...etiquetas);
  }

  if (['XACOBEO', 'CUARZO BOX', 'STORBOX 250'].includes(model)) {
    instructionParts.push('VARILLA BLANCA ATRÁS');
  }

  if (isHeraAwning(awning)) instructionParts.push(...heraInstructionParts(awning, calculation));

  return {
    workLabel: fabricWorkLabel(model),
    fabricWidth: formatFabricMeasure(calculation.fabricWidth),
    fabricDrop: formatFabricMeasure(calculation.fabricDrop),
    units: formatFabricUnits(awning.units),
    instruction: instructionParts.join(' · ')
  };
}

export function buildHeraMiniPlanDetail(awning = {}, calculation = {}, order = {}) {
  const variant = String(
    calculation.heraVariant
    || calculation.submodel
    || awning.submodel
    || awning.model
    || 'HERA'
  ).trim().toUpperCase();
  const device = String(awning.device || '').trim().toUpperCase();
  const height = firstFiniteNumber(calculation.height, awning.height);
  const chainLength = firstFiniteNumber(calculation.chainLength);
  const motor = variant.includes('MOTOR') || device.includes('MOTOR');
  const manual = !motor && (
    variant.includes('MAQUINA')
    || device.includes('MAQ')
    || chainLength !== null
    || (height !== null && height > 0)
  );
  const width = firstFiniteNumber(calculation.width, awning.width);
  const projection = firstFiniteNumber(calculation.projection, awning.projection);
  const fabricWidth = firstFiniteNumber(calculation.fabricWidth);
  const fabricDrop = firstFiniteNumber(calculation.fabricDrop);
  const fabricCutWidth = firstFiniteNumber(calculation.fabricCutWidth, fabricWidth);
  const fabricCutDrop = firstFiniteNumber(calculation.fabricCutDrop, fabricDrop);
  const hasDifferentCut = fabricCutWidth !== null
    && fabricCutDrop !== null
    && (
      fabricWidth === null
      || fabricDrop === null
      || Math.abs(fabricCutWidth - fabricWidth) > 1e-9
      || Math.abs(fabricCutDrop - fabricDrop) > 1e-9
    );
  const join = String(calculation.heraJoin || awning.heraJoin || '').trim().toUpperCase();
  const controlSideText = String(awning.machineSide || '').trim().toUpperCase();
  const controlSide = controlSideText.includes('IZQ')
    ? 'IZQUIERDA'
    : controlSideText.includes('DER')
      ? 'DERECHA'
      : 'NO INDICADO';
  const interiorFace = String(awning.heraInteriorFace || '').trim().toUpperCase();

  return {
    variant: value(variant),
    drive: motor ? 'MOTOR' : manual ? 'MÁQUINA' : value(device),
    manual,
    controlSide,
    placement: value(awning.placement || 'NO INDICADA'),
    topFinish: value(awning.heraTopFinish || 'VARILLA PLANA'),
    bottomFinish: value(awning.heraBottomFinish || 'POR DEFINIR'),
    width: formatHeraMeasure(width),
    projection: formatHeraMeasure(projection),
    height: formatHeraMeasure(height),
    rollTube: formatHeraMeasure(firstFiniteNumber(calculation.rollTubeLength)),
    fabricWidth: formatHeraMeasure(fabricWidth),
    fabricDrop: formatHeraMeasure(fabricDrop),
    fabricBase: formatHeraDimensions(fabricWidth, fabricDrop),
    fabricCut: hasDifferentCut ? formatHeraDimensions(fabricCutWidth, fabricCutDrop) : '',
    chain: motor
      ? 'NO LLEVA'
      : chainLength !== null
        ? formatHeraMeasure(chainLength)
        : 'PENDIENTE',
    join: join === 'NINGUNO' ? 'SIN EMPATE' : value(join),
    panels: formatHeraCount(calculation.fabricPanels),
    seams: formatHeraCount(calculation.seamCount),
    fabricMl: formatHeraMl(calculation.fabricMl),
    fabricMaterial: shortFabricName(fabricDescription(calculation.fabricCode, calculation.fabricDescription)),
    interiorFace: ['DERECHO', 'REVES', 'REVÉS'].includes(interiorFace) ? interiorFace.replace('REVES', 'REVÉS') : '',
    notes: String(awning.structureNotes || '').trim(),
    fabricNotes: String(order.notes || '').trim(),
    specialTubeRequired: Boolean(calculation.specialTubeRequired) || (width !== null && width > 300)
  };
}

// Lo propio del HERA en la línea de su fila de la hoja de telas, solo lo que tiene valor.
function heraInstructionParts(awning, calculation) {
  const detail = buildHeraMiniPlanDetail(awning, calculation);
  const measure = (text) => String(text || '').replace(/\s+CM$/i, '');
  const known = (text) => Boolean(text) && text !== '-';
  return [
    known(detail.join) && detail.join !== 'SIN EMPATE' && `EMPATE ${detail.join}`,
    detail.interiorFace ? `CARA INTERIOR ${detail.interiorFace} DENTRO` : 'CARA INTERIOR POR DEFINIR',
    known(detail.topFinish) && `ARRIBA ${detail.topFinish}`,
    known(detail.bottomFinish) && `ABAJO ${detail.bottomFinish}`,
    detail.fabricCut && `CORTE ${measure(detail.fabricCut).replace(' x ', ' × ')}`,
    detail.manual && known(detail.chain) && `CADENA ${measure(detail.chain)}`,
    known(detail.rollTube) && `TUBO ${measure(detail.rollTube)}`
  ].filter(Boolean);
}

// La variante del HERA tal como se elige («HERA 56 MAQUINA») y sin el accionamiento («HERA 56»),
// que es como se rotula en las hojas.
function heraVariantName(awning = {}) {
  return String(awning.submodel || awning.model || 'HERA').trim().toUpperCase();
}

function heraHeading(awning = {}) {
  return heraVariantName(awning).replace(/\s+(MAQUINA|MÁQUINA|MOTOR)$/, '') || 'HERA';
}

function heraInteriorFace(awning = {}) {
  const face = String(awning.heraInteriorFace || '').trim().toUpperCase().replace('REVES', 'REVÉS');
  return ['DERECHO', 'REVÉS'].includes(face) ? face : '';
}

// El HERA no pide dispositivo: lo dice la variante.
function heraDevice(awning = {}) {
  return String(awning.device || '').trim() || (heraVariantName(awning).includes('MOTOR') ? 'MOTOR' : 'MÁQUINA');
}

// Lo que cambia en la columna derecha de la página de estructura de un HERA.
function heraStructureData(awning = {}, calc = {}) {
  const chain = !heraVariantName(awning).includes('MOTOR');
  return {
    chain,
    device: heraDevice(awning),
    height: calc?.height ?? awning.height,
    color: String(awning.heraChainColor || '').trim(),
    side: String(awning.machineSide || '').trim(),
    placement: String(awning.placement || '').trim()
  };
}

function firstFiniteNumber(...values) {
  for (const input of values) {
    if (input === null || input === undefined || input === '') continue;
    const number = Number(input);
    if (Number.isFinite(number)) return number;
  }
  return null;
}

function formatHeraMeasure(input) {
  return input === null ? '-' : `${formatNumber(input)} CM`;
}

function formatHeraDimensions(width, drop) {
  if (width === null || drop === null) return '-';
  return `${formatNumber(width)} x ${formatNumber(drop)} CM`;
}

function formatHeraCount(input) {
  const number = firstFiniteNumber(input);
  return number === null ? '-' : formatNumber(number);
}

function formatHeraMl(input) {
  const number = firstFiniteNumber(input);
  return number === null ? '-' : `${formatNumber(number)} ML`;
}

export function summarizeFabricPage(lines = []) {
  const totals = new Map();
  const add = (code, amount) => {
    const cleanCode = String(code || '').trim() || 'TELA SIN DEFINIR';
    totals.set(cleanCode, (totals.get(cleanCode) || 0) + (Number(amount) || 0));
  };

  lines.forEach((line) => {
    const calculation = line?.calc || line?.calculation || {};
    add(calculation.fabricCode, calculation.mainFabricMl ?? calculation.fabricMl);
    if (calculation.valanceFabricCode && Number(calculation.valanceFabricMl) > 0) {
      add(calculation.valanceFabricCode, calculation.valanceFabricMl);
    }
  });

  return Array.from(totals, ([code, amount]) => ({
    code,
    amount: Math.round((amount + Number.EPSILON) * 100) / 100
  }));
}

export function resolveCurtainVelcroHeight(awning = {}) {
  const curtainExit = Number(awning.curtainWindowExit);
  const projection = Number(awning.projection);
  // Cortina y Cambio de cortina: Q-CO06. Selena y Electra siguen el Excel, TELA!E36: salida − 18 + 8.
  if (isConfiguredCurtain(awning)) return configuredCurtainVelcroHeight(awning);
  const base = Number.isFinite(curtainExit) && curtainExit > 0 ? curtainExit : projection;
  return Number.isFinite(base) ? Math.max(0, base - curtainBottomDeduction(awning) + 8) : null;
}

// Lo que se resta abajo a la tela, para cotas y velcro del dibujo. Cambio de
// cortina no resta; Cortina resta 18 salvo que el técnico elija no restarlos o
// ponga otro valor con el candado (Iván, 22/09/2026). Selena y Electra, 18.
export function curtainBottomDeduction(awning = {}) {
  const model = String(awning.model || '').trim().toUpperCase();
  if (model === 'CAMBIO CORTINA') return 0;
  if (model === 'CORTINA') {
    if (awning.reglasModificadas && awning.curtainFabricDeductionCm !== null && awning.curtainFabricDeductionCm !== undefined) {
      return Math.max(0, Number(awning.curtainFabricDeductionCm) || 0);
    }
    if (awning.curtainSkipBottomDeduction) return 0;
  }
  return 18;
}

export function summarizeFabricMaterial(lines = []) {
  const codes = new Set(lines
    .map((line) => String(line.calc?.fabricCode || line.calculation?.fabricCode || '').trim().toUpperCase())
    .filter(Boolean));
  if (codes.size > 1) return 'VARIAS TELAS';
  const fabrics = new Set(lines
    .map((line) => {
      const calculation = line.calc || line.calculation || {};
      return fabricDescription(calculation.fabricCode, calculation.fabricDescription);
    })
    .filter(Boolean));
  if (fabrics.size === 0) return 'SIN DEFINIR';
  if (fabrics.size === 1) return shortFabricName(Array.from(fabrics)[0]);
  return 'VARIAS TELAS';
}

// Manda la descripción que trae el cálculo (la de RPS al elegir la tela); el catálogo antiguo de la
// web, que solo conoce «ACR ADMIRAL», queda para cuando el cálculo no la tiene.
function fabricDescription(selection, fallback = '') {
  return String(fallback || '').trim() || resolveFabric(selection)?.description || String(selection || '').split('|||').at(-1).trim();
}

function fabricWorkLabel(model) {
  if (model.startsWith('HERA')) return 'HERA';
  if (model === 'CAMBIO CORTINA') return 'CAMB. CORT';
  if (model === 'CORTINA') return 'CORTINA';
  if (model === 'ELECTRA') return 'ELECTRA';
  if (model === 'SELENA') return 'SELENA';
  if (model === 'CAMBIO TELA') return 'CAMB. TELA';
  if (model === 'CAMBIO IRIS') return 'CAMB. IRIS';
  if (model === 'ENROLLABLE') return 'ENROLLABLE';
  if (model === 'BAMBALINA') return 'CAMB. BAMBA';
  if (model === 'SOLAPAS') return 'SOLAPAS';
  if (model === 'CAMBIO ANTICA') return 'CAMB. ANTICA';
  if (model === 'ANTICA') return 'ANTICA';
  return model || 'TOLDO';
}

// La tela girada va sin costuras con la caída a lo ancho del rollo (Ángel, 17/12/2026).
function rotatedFabricSuffix(calculation) {
  return calculation?.fabricRotated ? ' GIRADA' : '';
}

// Los metros medidos en el corte salen al centímetro: 4,04 no puede quedarse en 4,0 (01/12/2026).
// La tela girada gasta de largo el frente justo: también al centímetro (17/12/2026).
function formatFabricTotal(totals, lines) {
  const total = totals.reduce((sum, { amount }) => sum + (Number(amount) || 0), 0);
  return lines.some(({ calc }) => calc?.metrosDelCorte || calc?.fabricRotated)
    ? formatFabricLength(total)
    : formatFabricMeasure(total);
}

function formatFabricLength(input) {
  return (Math.round((Number(input) || 0) * 100) / 100).toFixed(2).replace('.', ',');
}

function formatFabricMeasure(input) {
  const number = Number(input);
  return Number.isFinite(number) ? number.toFixed(1).replace('.', ',') : '';
}

function formatFabricUnits(input) {
  const number = Number(input);
  return Number.isFinite(number) ? formatNumber(number) : '';
}

function formatInstructionMeasure(input) {
  const number = Number(input);
  if (!Number.isFinite(number)) return '';
  return Number.isInteger(number) ? String(number) : formatNumber(number);
}

function summarizeValanceCurve(lines) {
  const curves = new Set(lines
    .filter((line) => Number(line.awning?.valanceHeight) > 0 || line.awning?.model === 'BAMBALINA')
    .map((line) => line.awning?.valanceCurve)
    .filter(Boolean));
  if (curves.size === 0) return 'SIN BAMBA';
  if (curves.size === 1) return Array.from(curves)[0];
  return 'SEGÚN TOLDO';
}

// El HERA no lleva bambalina: en una hoja solo de HERA la curva no aplica.
function fabricPageCurve(lines) {
  return lines.length > 0 && lines.every(({ awning }) => isHeraAwning(awning)) ? '-' : summarizeValanceCurve(lines);
}

function summarizeAwningValue(lines, field, legacyValue = '') {
  const values = new Set(lines.map((line) => line.awning?.[field] || legacyValue).filter(Boolean));
  if (values.size === 0) return '-';
  if (values.size === 1) return Array.from(values)[0];
  return 'SEGÚN TOLDO';
}

function summarizeRemate(lines, order) {
  const values = new Set(lines
    .filter((line) => Number(line.awning?.valanceHeight) > 0 || line.awning?.model === 'BAMBALINA')
    .map((line) => remateValue(line.awning, order))
    .filter(Boolean));
  if (values.size === 0) return '';
  return values.size === 1 ? Array.from(values)[0] : 'SEGÚN TOLDO';
}

function remateValue(awning, order = {}) {
  const remate = awning?.remate || order.remate;
  const remateColor = awning?.remateColor || order.remateColor;
  return remate === 'OTRO' ? value(remateColor) : remate;
}

function chunkItems(items, size) {
  const groups = [];
  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size));
  }
  return groups;
}

export { awningLetter } from './awningCompleteness.js';

function registerFonts(doc) {
  if (!hasEmbeddedFonts) return;
  Object.entries(windowsFonts).forEach(([name, file]) => doc.registerFont(fonts[name], file));
}

function formatDate(input) {
  if (!input) return '-';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return value(input);
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}

function value(input) {
  return String(input ?? '').trim() || '-';
}

function drawCustomFabricImage(doc, x, y, w, h, input) {
  const image = normalizeFabricImage(input);
  doc.save();
  try {
    // La luminosidad sobre fondo blanco elimina el color de imágenes importadas sin alterar el archivo guardado.
    doc.rect(x, y, w, h).fill('#ffffff');
    if (!doc.page.ext_gstates.ConfeccionGris) {
      const gris = doc.ref({ Type: 'ExtGState', BM: 'Luminosity' });
      gris.end();
      doc.page.ext_gstates.ConfeccionGris = gris;
    }
    doc.addContent('/ConfeccionGris gs');
    doc.image(Buffer.from(image.split(',')[1], 'base64'), x + 4, y + 4, { fit: [w - 8, h - 8], align: 'center', valign: 'center' });
  } catch {
    throw new Error('No se pudo incluir la imagen del planteamiento. Importa una imagen PNG o JPG válida.');
  } finally { doc.restore(); }
}
