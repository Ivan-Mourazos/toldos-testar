import { rayaAbajoDeResto } from './rayaRestos.js';
import { curtainEtFields } from '../curtainEtTube.js';
import { calculateOrder } from '../rules.js';
import { ajustesDeBastillas, formaBambalina } from './bambalina.js';
import { normalizeOrder } from '../validation.js';
import { resolveFabric } from '../fabricCatalog.js';
import { shortFabricName } from '../fabricShortName.js';
import { ajustesDeToldo } from './ajustesToldo.js';
import { avisoLetrasPedido, letraToldo } from '../awningCompleteness.js';
import { corteReadiness, motivoCorteManual, telaConCorte, faldonCortaConDisco } from '../corteReadiness.js';
import { cristalFaldon, faldonCortaFleje } from '../faldonRules.js';
import { dibujoFaldones, NOMBRE_CRISTAL_FALDON } from './faldon.js';
import { opcionesCorte, PRESUPUESTO_TETRIS } from './colocacion.js';
import { dibujo } from './dibujoCorte.js';
import { escribirDxf2004 } from './dxfCorte.js';
import { estirarAlBorde } from './estirarAlBorde.js';
import { dibujarPlano } from './plano.js';
import { escribirPlanoImpreso } from './planoImpreso.js';
import { textoSeguro } from './texto.js';
import { piezasCortina } from './cortina.js';
import { configuredCurtainVelcroHeight, curtainWindowDrawingHeight, formatCurtainVelcroLabel, normalizeCurtainConfiguration } from '../curtainConfiguration.js';
import { formatSolapaVelcroLabels, normalizeSolapas } from '../solapasRules.js';
import { normalizeEmbudo } from '../embudoConfiguration.js';

export const OF_PROVISIONAL = 'SIN OF';

/**
 * Genera, sin escribir archivos, los cortes y planos por tela de un pedido de la web.
 * Ajustes por id de toldo (preferido), OF o letra. Medidas de los ajustes en cm,
 * salvo varillaArribaMm y varillaTiraMm. Cada opción es una lista por material;
 * trozoSeparado vale null cuando ninguna tela tiene paño pequeño.
 * El servidor debe guardar los cortes con Buffer.from(dxf, 'latin1') y los planos en UTF-8.
 */
export function generarCorteLona(order, { ajustes = {}, ofStockSacos } = {}) {
  if (!/^\d{7}$/.test(String(ofStockSacos || ''))) throw new Error('Indica la OF de stock de los sacos con sus siete cifras.');
  // Vista previa sin OF (Iván, 21/10/2026: «ver una vista previa del corte» de un pedido inventado): el cálculo agrupa
  // por OF, así que el toldo sin OF se calcula con «SIN OF» en sus piezas. Nunca se escriben archivos así
  // (`sinOf`, ver corteLonaArchivos.js).
  const sinOf = (order.awnings ?? []).flatMap((t, i) => (String(t.of ?? '').trim() ? [] : [letraToldo(t, i)]));
  const orden = normalizeOrder(sinOf.length
    ? { ...order, awnings: order.awnings.map((t) => (String(t.of ?? '').trim() ? t : { ...t, of: OF_PROVISIONAL })) }
    : order);
  const avisoLetras = avisoLetrasPedido(orden.awnings);
  if (avisoLetras) throw Object.assign(new Error(avisoLetras), { statusCode: 409 });
  const calculo = calculateOrder(orden);
  const avisos = sinOf.map((letra) => `Toldo ${letra}: sin OF, es solo una vista previa; escribe la OF antes de guardarlo.`);
  const grupos = new Map();
  const modelos = new Set();
  const agregar = (t, tela, sinAnidar = false) => {
    const clave = `${tela.code}|${t.anchoRollo}|${sinAnidar}${t.manual ? '|manual' : ''}`;
    if (!grupos.has(clave)) grupos.set(clave, { codigoTela: tela.code, anchoRollo: t.anchoRollo * 10, sinAnidar,
      material: tela.nombreCorte ?? shortFabricName(tela.description).replace(/^LONA /, '').replace(/\s*:\d+ AN$/, ''), manual: t.manual, toldos: [] });
    grupos.get(clave).toldos.push(t);
  };
  const avisar = (letra, of, mensaje) => avisos.push(`Toldo ${letra}, OF ${of || 'sin indicar'}: ${mensaje}`);
  for (const [i, toldo] of orden.awnings.entries()) {
    const letra = letraToldo(toldo, i);
    if (!corteReadiness(toldo.model).ready) {
      avisar(letra, toldo.of, 'el corte de este modelo está pendiente.');
      continue;
    }
    const manual = motivoCorteManual(toldo);
    const esFaldon = toldo.model.startsWith('FALDON ');
    if (manual) {
      avisar(letra, toldo.of, manual);
      if (!esFaldon) continue;
    }
    const tela = resolveFabric(orden.sameFabric ? orden.fabric : toldo.fabric);
    if (!esFaldon && !telaConCorte(tela)) {
      avisar(letra, toldo.of, 'solo se corta en la máquina la lona de PVC o Soltis.');
      continue;
    }
    const bloque = calculo.ofs.find((o) => o.awningIndex === i);
    const c = bloque?.calculation;
    if (!c || c.valid === false || calculo.diagnostics.some((d) => d.level === 'error' && d.awningId === toldo.id)) {
      avisar(letra, toldo.of, 'completa o corrige el planteamiento antes de generar el corte.');
      continue;
    }
    if (![c.fabricWidth, c.fabricDrop, c.fabricRollWidth].every((v) => Number.isFinite(v) && v > 0)) {
      avisar(letra, toldo.of, 'faltan medidas válidas de la lona o del rollo.');
      continue;
    }
    if (esFaldon) {
      const t = { letra, of: bloque.of, modelo: toldo.model, frenteTela: c.fabricWidth, caidaTela: c.fabricDrop,
        anchoRollo: c.fabricRollWidth, unidades: Number(toldo.units), tela: c.fabricDescription,
        faldon: toldo.faldon, esPvc: faldonCortaConDisco(tela),
        flejePvc: faldonCortaFleje(tela), mlReserva: c.reservedFabricMl, manual };
      for (const d of calculo.diagnostics) {
        if (d.awningId === toldo.id && d.level === 'warn') avisar(letra, toldo.of, d.message);
      }
      agregar(t, tela, true);
      if (t.faldon.ventana && !manual) {
        const cristal = cristalFaldon(t.faldon.ventana.rolloCristal);
        agregar({ ...t, soloCristal: true, anchoRollo: cristal.ancho },
          { ...cristal, nombreCorte: NOMBRE_CRISTAL_FALDON }, true);
      }
      modelos.add(toldo.model);
      continue;
    }
    const bambalina = toldo.model === 'BAMBALINA';
    const t = {
      letra, of: bloque.of, modelo: toldo.model, cambioTela: toldo.workType !== 'FULL_AWNING',
      frenteTela: c.fabricWidth, caidaTela: c.fabricDrop, anchoRollo: c.fabricRollWidth,
      bamba: bambalina || (toldo.hasValance && !toldo.valanceFabric) ? Number(toldo.valanceHeight) : 0,
      onda: bambalina || toldo.hasValance ? formaBambalina(toldo.valanceCurve) : null,
      // El remate elegido en el formulario, para decirlo bajo la onda (Iván, 23/12/2026).
      remate: textoSeguro(toldo.remate === 'OTRO' ? toldo.remateColor || 'OTRO' : toldo.remate),
      // La bambalina suelta es solo la tira de una bamba: varilla blanca arriba y B.N(2) en las puntas (Iván, 19/11/2026).
      ...(bambalina ? { soloBamba: true } : {}),
      // En otra tela va en su propio corte, pero el plano de la cortina también dice cómo se suelda.
      ...(!bambalina && toldo.hasValance && toldo.valanceFabric ? { bambaAparte: true } : {}),
      unidades: Number(toldo.units), tela: c.fabricDescription,
      // Las bastillas de la bambalina suelta se eligen en el formulario y mandan sobre las del corte.
      ajustes: { ...(ajustesDeToldo(ajustes, toldo, i)), ...(bambalina ? ajustesDeBastillas(toldo.bambaBastillas) : {}) },
      ...(toldo.model === 'CORTINA' || toldo.model === 'CAMBIO CORTINA' ? { cortina: datosCortina(toldo) } : {}),
      ...(toldo.model === 'SOLAPAS' ? { solapas: datosSolapas(toldo) } : {}),
      ...(toldo.model === 'EMBUDO' ? { embudo: normalizeEmbudo(toldo.embudo), notas: [orden.notes, toldo.fabricNotes].filter(Boolean).join('\n') } : {})
    };
    let cristal = [];
    if (t.cortina) {
      // Lo que no se puede fabricar se avisa y ese toldo queda fuera, sin parar el resto del pedido.
      try {
        const piezas = piezasCortina(t);
        cristal = piezas.cristal;
        avisos.push(...piezas.avisos.map((a) => `Toldo ${letra}, OF ${t.of}: ${a}`));
      } catch (error) {
        avisar(letra, toldo.of, error.message);
        continue;
      }
    }
    agregar(t, { code: c.fabricCode || tela.code, description: c.fabricDescription });
    if (cristal.length) agregar({ ...t, soloCristal: true, anchoRollo: CRISTAL.ancho, anchoRolloLona: t.anchoRollo }, CRISTAL);
    if (!bambalina && toldo.hasValance && toldo.valanceFabric) {
      const telaBamba = resolveFabric(toldo.valanceFabric);
      if (telaConCorte(telaBamba)) {
        agregar({ ...t, soloBamba: true, bamba: Number(toldo.valanceHeight), anchoRollo: telaBamba.width,
          tela: telaBamba.description }, telaBamba);
      } else avisar(letra, toldo.of, 'la bamba va en otro material y no entra en este corte.');
    }
    modelos.add(toldo.model);
  }
  const conSacos = [], trozos = [], planos = [];
  // Un solo presupuesto de intentos del Tetris para todas las telas del pedido, como en puertas.
  const presupuesto = { restantes: PRESUPUESTO_TETRIS };
  const calculados = [...grupos.values()].map((grupo) => ({ grupo, opciones: grupo.sinAnidar ? null : opcionesSolapas(grupo, String(ofStockSacos), presupuesto),
    cristal: grupo.toldos.every((t) => t.soloCristal) }));
  // Cada corte con su dibujo de corte, antes de los planos: el recuadro CORTE de cada plano lleva ese mismo dibujo.
  for (const c of calculados) {
    const { grupo, opciones } = c;
    c.of = [...new Set(grupo.toldos.map((t) => t.of))].join(' / ');
    if (grupo.manual) {
      c.conSacos = { largo: 1500, altoTrazado: 600, colocadas: [], sinAnidar: true, manual: true,
        dibujo: { lineas: [], textos: [{ capa: 'texto', valor: 'ENCUENTRO CON EL TUBO A MANO', x: 750, y: 300, h: 45, centrado: true }] } };
      continue;
    }
    if (grupo.sinAnidar) {
      const { piezas, posiciones, largo, alto, ...dib } = dibujoFaldones(grupo.toldos);
      // Las piezas van apoyadas en el orillo: su raya no se corta (Iván, 16/12/2026). En el cristal, que puede salir de un
      // resto, va suelta para poder borrarla en la máquina (Iván, 29/12/2026).
      const enOrillo = (l) => ['DISCO1', 'DISCO2', 'CUTTER'].includes(l.capa) && Math.abs(l.y1 - l.y2) < 0.01
        && (Math.abs(l.y1) < 0.01 || Math.abs(l.y1 - grupo.anchoRollo) < 0.01);
      dib.lineas = dib.lineas.flatMap((l) => (!enOrillo(l) ? [l] : c.cristal ? rayaAbajoDeResto(l.x1, l.x2, l.y1, l.capa) ?? [] : []));
      c.conSacos = { codigoTela: grupo.codigoTela, material: grupo.material, anchoRollo: grupo.anchoRollo,
        largo, altoTrazado: alto, piezas, posiciones, colocadas: [], sacos: [], dibujo: dib, dxf: escribirDxf2004(dib),
        codificacion: 'latin1', sinAnidar: true, soloMarcado: !c.cristal && !grupo.toldos[0].esPvc,
        reservaTela: c.cristal ? [] : grupo.toldos.map(t => ({ of: t.of, ml: t.mlReserva })) };
      c.trozoSeparado = null;
      continue;
    }
    const completar = (corte) => {
      const dib = dibujo(corte.colocadas, grupo.anchoRollo, { of: c.of, tela: grupo.material, deRestos: c.cristal });
      // A menos de 1 cm del borde del rollo la máquina corta mal: la pieza se estira hasta el borde (Iván, 02/12/2026).
      estirarAlBorde(dib, grupo.anchoRollo);
      dib.textos.push(...(corte.textosExtra || []));
      if (corte.repeticiones > 1) dib.textos.push({ capa: 'texto', x: corte.largo / 2, y: grupo.anchoRollo + 700,
        h: 70, centrado: true, valor: `REPETIR CORTE X${corte.repeticiones} · ${(corte.largoMaterial / 1000).toLocaleString('es-ES')} M TOTALES` });
      if (corte.largoRestos) dib.textos.push({ capa: 'texto', valor: grupo.material.toUpperCase(),
        x: corte.largo + 1500 + corte.largoRestos / 2, y: grupo.anchoRollo + 140, h: 100, centrado: true });
      return { codigoTela: grupo.codigoTela, material: grupo.material, anchoRollo: grupo.anchoRollo,
        ...corte, dibujo: dib, dxf: escribirDxf2004(dib), codificacion: 'latin1' };
    };
    c.conSacos = completar(opciones.conSacos);
    c.trozoSeparado = opciones.trozoSeparado ? completar(opciones.trozoSeparado) : null;
  }
  const perteneceCristal = (c, grupo) => !grupo.manual && c.cristal && c.grupo.sinAnidar === grupo.sinAnidar
    && c.grupo.toldos.some((ct) => grupo.toldos.some((t) => !t.soloBamba && t.letra === ct.letra));
  for (const { grupo, cristal, of, conSacos: corte, trozoSeparado } of calculados) {
    const cabecera = { pedido: orden.orderCode, of, cliente: orden.customer, tecnico: orden.technician,
      revisor: orden.reviewer, fecha: fechaCorta(orden.orderDate), pagina: '1/1', material: grupo.material };
    if (!grupo.manual) conSacos.push(corte);
    if (trozoSeparado) trozos.push(trozoSeparado);
    // El cristal de las cortinas va en el plano de su lona, como en los de la oficina (AR2605080); su sitio en la
    // lista se rellena después con ese mismo plano, para que cada corte siga teniendo el suyo.
    if (cristal) { planos.push(null); continue; }
    const cristales = calculados.filter((c) => perteneceCristal(c, grupo))
      .map((c) => ({ material: c.grupo.material, anchoRollo: c.grupo.anchoRollo, corte: c.conSacos, codigoTela: c.grupo.codigoTela }));
    const geometria = dibujarPlano(grupo, corte, trozoSeparado, cristales);
    const solapas = grupo.toldos.every((t) => t.solapas);
    const cortinas = grupo.toldos.every((t) => t.cortina);
    const subtituloTipo = grupo.sinAnidar ? 'FALDÓN'
      : grupo.toldos.every((t) => t.embudo) ? 'EMBUDO DE DESCARGA'
      : grupo.toldos.every((t) => t.modelo === 'BAMBALINA') ? 'BAMBALINA' : solapas ? 'SOLAPA CON VELCRO'
      : cortinas ? (grupo.toldos.every((t) => t.cortina?.cambio) ? 'CAMBIO DE TELA · CORTINA' : 'CORTINA')
      : grupo.toldos.every((t) => t.cambioTela) ? 'CAMBIO DE TELA'
      : grupo.toldos.some((t) => t.cambioTela) ? 'TOLDO Y CAMBIO DE TELA' : 'TOLDO DE FACHADA';
    // Faldones y embudos colocan sus notas a su manera; los demás, con aire entre rótulos (Iván, 22/12/2026).
    const rotulosConAire = !grupo.sinAnidar && !solapas && !grupo.toldos.some((t) => t.embudo);
    const datos = Object.fromEntries(Object.entries({ ...cabecera,
      tituloCorte: grupo.manual ? 'CORTE A MANO' : grupo.sinAnidar ? `CORTE · ${grupo.material} · PIEZAS ENTERAS` : `CORTE · ${grupo.material} · ROLLO DE ${grupo.anchoRollo / 10}${trozoSeparado ? '' : ` · ${((corte.largoMaterial ?? corte.largo) / 1000).toLocaleString('es-ES')} M${corte.repeticiones > 1 ? ` · REPETIR X${corte.repeticiones}` : ''}`}`,
      subtitulo: `MEDIDAS EN CM · ${/SOLTIS/i.test(grupo.codigoTela) ? 'SOLTIS' : grupo.sinAnidar && !grupo.toldos[0].esPvc ? 'ACRÍLICO' : 'LONA DE PVC'} · ${subtituloTipo}`
    }).map(([k, v]) => [k, textoSeguro(v)]));
    for (const h of geometria.hojas) h.cajetin.OF = textoSeguro(h.cajetin.OF);
    planos.push({ codigoTela: grupo.codigoTela, material: grupo.material, anchoRollo: grupo.anchoRollo, geometria,
      ...(grupo.manual ? { manual: true } : {}),
      ...(grupo.sinAnidar ? { sinAnidar: true } : {}), ...escribirPlanoImpreso(geometria, datos, { rotulosConAire, evitarEnlaces: rotulosConAire && (!cortinas || Boolean(trozoSeparado)) }), codificacion: 'utf8', cristales: cristales.map((c) => c.codigoTela) });
  }
  calculados.forEach(({ grupo, cristal }, i) => {
    if (!cristal) return;
    const suyo = planos[calculados.findIndex((c) => !c.cristal && perteneceCristal(calculados[i], c.grupo))];
    planos[i] = { ...suyo, codigoTela: grupo.codigoTela, material: grupo.material, anchoRollo: grupo.anchoRollo, incluidoEn: suyo.codigoTela };
  });
  return { modelos: [...modelos], cortes: { conSacos, trozoSeparado: trozos.length ? trozos : null }, plano: planos, avisos, sinOf };
}

// Cristal de la ventana de la cortina: el artículo que ya reserva la web (CRISTATP140650, 140 de ancho).
const CRISTAL = { code: 'CRISTATP140650', description: 'CRISTAL UV ALTA TRANSPARENCIA 140 AN', nombreCorte: 'TRANSPARENTE 650 MI', ancho: 140 };

/** Lo que la cortina necesita para su corte, sacado de su tarjeta (docs/modelos/cortina-pvc-corte.md). */
function datosCortina(toldo) {
  const esCambio = toldo.model === 'CAMBIO CORTINA';
  return {
    cambio: esCambio,
    arriba: esCambio && String(toldo.curtainTopFinish || '').toUpperCase() === 'REMACHADO' ? 'REMACHADO' : 'VARILLA',
    ...curtainEtFields(toldo), abajo: normalizeCurtainConfiguration(toldo).curtainBottomFinish === 'ET' ? 'ET' : 'VARILLA',
    ventana: toldo.curtainHasWindow ? { alto: Number(toldo.curtainWindowHeight), esquina: Number(toldo.curtainWindowCorner),
      desdeAbajo: curtainWindowDrawingHeight(toldo) } : null,
    anchoCristal: CRISTAL.ancho,
    laterales: toldo.curtainFinish === 'VELCRO' ? 'VELCRO' : 'NORMAL',
    alturaVelcro: configuredCurtainVelcroHeight(toldo),
    velcro: { ancho: normalizeCurtainConfiguration(toldo).curtainVelcroWidth, bravo: normalizeCurtainConfiguration(toldo).curtainVelcroType === 'BRAVO' },
    etiquetaVelcro: formatCurtainVelcroLabel(toldo)
  };
}

// Una solapa oblicua más larga que el rollo puede ir entera y acostada o partida con empate: se prueban las dos y
// va la de menos metros; si gastan lo mismo, entera (Iván, 27/10/2026, la D de AR2604205: partida, 3,6 m; entera, 5,5).
function opcionesSolapas(grupo, ofStockSacos, presupuesto) {
  const partida = opcionesCorte(grupo.toldos, ofStockSacos, presupuesto);
  const partible = grupo.toldos.some((t) => t.solapas?.some((s) => s.oblicua && s.largo > t.anchoRollo));
  if (!partible) return partida;
  const entera = opcionesCorte(grupo.toldos.map((t) => (t.solapas ? { ...t, oblicuasEnteras: true } : t)), ofStockSacos, presupuesto);
  return entera.conSacos.largo <= partida.conSacos.largo ? entera : partida;
}

function datosSolapas(toldo) {
  const alCorte = !toldo.bastilla;
  return normalizeSolapas(toldo.solapas, toldo.bastilla).map((s) => {
    const [izquierda, derecha] = formatSolapaVelcroLabels(s, alCorte);
    return { ...s, etiquetaIzq: izquierda, etiquetaDer: derecha };
  });
}

function fechaCorta(fecha) {
  const r = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha || '');
  return r ? `${r[3]}/${r[2]}/${r[1].slice(2)}` : fecha || '';
}
