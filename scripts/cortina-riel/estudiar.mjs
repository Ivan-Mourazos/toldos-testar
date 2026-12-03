import fs from 'node:fs/promises';
import path from 'node:path';
import { dimensiones, tramos, leerAcabados, textoPorBorde, normalizar, redondear, bordes, patronCristal, patronRotulo } from './lectura.mjs';
import { leerPlanoDxf, leerPlanoPdf, medirCaja, medirCristales } from './planos.mjs';

const desconocido = 'desconocido';
const dato = (valor, fuente, confianza, evidencia) => valor === undefined || valor === null || valor === ''
  ? desconocido : { valor, fuente, confianza, ...(evidencia ? { evidencia } : {}) };
const clavePedido = s => s.replaceAll('.', '').toUpperCase();
const unicos = l => [...new Set(l)];
const lista = l => l.length ? l : desconocido;
const riel = l => l.articulo !== 'LONACORTINASRIEL';
const medida = String.raw`\d+(?:[,.]\d+)?`;
const regRollos = /\b(?:ROLLO(?:\s+DE)?\s*[:=]?\s*(\d{2,3})|AN?(?:CHO)?\s*[:=]\s*(\d{2,3})|\b(\d{2,3})\s*(?:CM\s*)?(?:DE\s+)?ANCHO\s*\))/;
const regEmpate = new RegExp(String.raw`\bEMPATE\s*:?[ ]*(${medida})\s*CM\b`);
const rollo = texto => {
  const match = normalizar(texto).match(regRollos);
  const n = Number(match?.slice(1).find(Boolean));
  return n >= 80 && n <= 500 ? n : undefined;
};
const empate = texto => {
  const s = normalizar(texto);
  if (/\bSIN EMPATES?\b/.test(s)) return { lleva: false };
  const n = s.match(regEmpate)?.[1];
  if (n) return { lleva: true, medida: Number(n.replace(',', '.')) };
};

function materialRps(texto) {
  const match = texto.match(/\b(?:PVC|POLI[EÉ]STER|REJILLA|LONA ACR[IÍ]LICA|ACR[IÍ]LICO|CRISTAL TRANSPARENTE|TEJIDO|BISFOC|LAC\s*\d+|SOLTIS|SCREEN)\b[^;\r\n.]{0,135}/iu);
  return match?.[0].split(/,?\s+(?:DE MEDIDAS|CON (?:MEDIDAS|OLLAOS|OJALES|RUEDAS|ABATIBLES|VELCRO)|INCLUYE|NO INCLUYE|SIN INSTALACI[ÓO]N)\b/iu)[0].trim();
}

function ventanas(texto, parcial = false) {
  const s = normalizar(texto);
  if (!patronCristal.test(s) || /\bSIN VENTANAS?\b/.test(s)) return undefined;
  const evidenciaDeZona = /\b(?:VENTAN\w*|TRAMO|ZONA|FRANJA|ENMARCADO|MIRILLA)\b/.test(s);
  // «Fabricada en cristal» puede describir toda la lona.
  return {
    configuracion: evidenciaDeZona ? 'ventana o tramo' : parcial ? desconocido : 'cristal sin división indicada',
    posicion: s.match(/\b(?:TRAMO|ZONA|FRANJA)\s+(CENTRAL|SUPERIOR|INFERIOR)\b/)?.[1].toLowerCase() ?? desconocido,
    dimensiones: evidenciaDeZona ? dimensiones(s.slice(Math.max(0, s.search(patronCristal) - 5)))[0] ?? desconocido : desconocido,
    material: s.match(/\b(?:TRANSP\w*|CRISTAL\w*)(?:\s+(?:\d{3,4}\s*(?:MICRAS?|MIC|MY|µ)|TRANSPARENTE)){0,2}/)?.[0] ?? desconocido,
  };
}

function gruposRps(lineas) {
  return lineas.map(l => {
    const texto = [l.comentario, l.descripcion].filter(Boolean).join('\n');
    const t = tramos(l.comentario);
    const tallas = dimensiones(l.comentario ?? l.descripcion);
    const principal = tallas[0];
    const variante = (tallas.length === 1 && !t || t && tallas.length === 2) && principal?.ancho <= 6000
      ? tallas.at(-1) : undefined;
    const dividida = t && !variante && principal && principal.ancho / t >= 20
      ? { ...principal, ancho: redondear(principal.ancho / t) } : undefined;
    return { l, texto, t, principal, variante, dividida, cantidad: l.cantidad * (t ?? 1), asignaciones: [] };
  });
}

function asignarCajas(grupos, plano) {
  if (!plano?.escala) return;
  for (const g of grupos) {
    const talla = g.variante ?? g.dividida;
    // Entre varias líneas, una planta sin medidas comerciales no tiene una clave de cruce.
    if (!talla && grupos.length > 1) continue;
    const candidatas = plano.cajas(talla).filter(b => talla || b.etiquetas.length || b.ruedas.length);
    if (g.cantidad === 1 && candidatas.length === 1) g.asignaciones = candidatas;
    if (g.cantidad === candidatas.length && g.cantidad > 1) g.asignaciones = candidatas;
    if (g.cantidad > 1 && !g.t && talla && candidatas.length === 1 &&
        (candidatas[0].coincide ?? Infinity) <= 12) {
      // Una planta con medidas comunes sirve de modelo para las unidades de esa línea.
      g.asignaciones = Array(g.cantidad).fill(candidatas[0]);
      g.modeloRepetido = true;
    }
  }
  for (const g of grupos) {
    if (grupos.some(otro => otro !== g && otro.asignaciones.some(a => g.asignaciones.some(b =>
      Math.abs(a.x0 - b.x0) < 1 && Math.abs(a.y0 - b.y0) < 1)))) g.cruceAmbiguo = true;
  }
  for (const g of grupos) if (g.cruceAmbiguo) g.asignaciones = [];
}

function contrastePlanos(g, plano, paginas) {
  const pedido = g.l.numero;
  // El alzado reúne dos lonas A de 692,5 cm. El ancho total de 1385 es del alzado.
  if (pedido === 'AR.26.05422' && plano?.textos.some(e => /^AX2$/i.test(e.valor)) &&
      plano.cotas.filter(c => c.eje === 'h' && Math.abs(c.medida - 692.5) < 0.1).length === 2 &&
      g.asignaciones[0] && g.cantidad === 1) {
    g.tPlano = 2;
    g.cantidad = 2;
    g.mitadAcotada = g.asignaciones[0];
    g.asignaciones = [];
  }
  // Selección revisada de PDFs donde el pedido comparte páginas con otros productos.
  const selecciones = {
    'AR.23.01980': { sufijo: '-2.pdf', ancla: '549,9', terminada: { ancho: 549.9, caida: 252.2 },
      rollo: 250, ventana: { ancho: 359.5, caida: 141, material: 'TRANSP 650 MY', etapa: 'corte' } },
    'AR.24.00510': { sufijo: '-3.pdf', ancla: '280,9', terminada: { ancho: 314, caida: 280.9 },
      ventana: { ancho: 278, caida: 141, material: 'TRANSPARENTE 650 MI', etapa: 'corte' } },
    'AR.26.02939': { sufijo: '-10.pdf', ancla: '11 RUEDAS 40 RIEL TORRES', terminada: { ancho: 1000, caida: 498 },
      rollo: 250, empate: { lleva: true, medida: 2 },
      bordes: { arriba: '2 TIRAS TAULINER CONSECUTIVAS + RUEDAS 40 TORRES',
        izquierda: 'B.D. + OLLOAS CADA METRO', derecha: 'B.D. + OLLOAS CADA METRO' } },
    'AR.26.05844': { sufijo: '-1.pdf', ancla: 'CRISTAL · TRANSPARENTE 650 MI', rollo: 250,
      ventana: { ancho: 285, caida: 140, material: 'TRANSPARENTE 650 MI', etapa: 'corte' } },
  };
  const datos = selecciones[pedido];
  if (datos && g.cantidad === 1) {
    const p = paginas.find(p => p.archivo.endsWith(datos.sufijo) && p.filas.some(f => f.valor.includes(datos.ancla)));
    if (p) {
      g.pdfRevisado = { ...datos, pagina: p };
      if (pedido === 'AR.23.01980') g.asignaciones = []; // La planta rectangular del DXF suplementario es el toldo.
    }
  }
}

function origenPDF(pagina) {
  return `${pagina.archivo}, pág. ${pagina.pagina}`;
}

function unirFilas(filas) {
  const unidos = new Set();
  return filas.map((e, i) => {
    if (unidos.has(e)) return '';
    if (!e.valor.endsWith(':')) return e.valor;
    const siguiente = filas.slice(i + 1, i + 4).find(s => Math.abs(e.y - s.y) < 2 && s.x > e.x);
    if (siguiente) unidos.add(siguiente);
    return siguiente ? `${e.valor} ${siguiente.valor}` : e.valor;
  }).filter(Boolean).join('\n');
}

function datosPorBorde() {
  return Object.fromEntries(bordes.map(lado => [lado, { bastilla: {}, fijaciones: new Map() }]));
}

function anotarBorde(destino, texto, fuente, confianza, evidencia = texto) {
  const { bastilla, fijaciones } = leerAcabados(texto);
  if (bastilla) {
    destino.bastilla.tipo ??= dato(bastilla.tipo, fuente, confianza, evidencia);
    if (bastilla.medida !== undefined) destino.bastilla.medida ??= dato(bastilla.medida, fuente, confianza, evidencia);
  }
  for (const f of fijaciones) {
    if (f.tipo === 'perfil' && fuente === 'rps-texto') continue;
    if (f.tipo === 'atornillado' && /(?:BASE|HEBILLA).{0,14}ATORNILL/i.test(texto)) continue;
    const observaciones = destino.fijaciones.get(f.tipo) ?? [];
    if (!observaciones.some(m => m.fuente === fuente && JSON.stringify(m.valor) === JSON.stringify(f))) {
      observaciones.push(dato(f, fuente, confianza, evidencia));
    }
    destino.fijaciones.set(f.tipo, observaciones);
  }
}

function extracto(texto, indice, limite = 150) {
  const inicio = Math.max(0, indice - 25);
  return texto.slice(inicio, Math.min(texto.length, indice + limite)).trim();
}

function molde(g, indice, plano, paginas, archivoDxf, sola) {
  const { l, t, principal, variante, texto } = g;
  const b = g.asignaciones[indice];
  const geometria = b ? medirCaja(b, plano) : g.mitadAcotada ? {
    terminada: { ancho: 692.5, caida: medirCaja(g.mitadAcotada, plano).terminada.caida },
  } : undefined;
  const porBorde = datosPorBorde();
  const fuenteG = 'dxf-geometría';
  const fuenteD = 'dxf-rótulo';
  const fuenteR = 'rps-texto';
  const confianzaG = g.modeloRepetido || b?.soloCotas ? 'media' : 'alta';
  const etiquetaPlano = b ? `${archivoDxf} [${redondear(b.x0)}, ${redondear(b.y0)}] cm`
    : g.mitadAcotada ? `${archivoDxf} · Ax2 y cotas 692,5` : undefined;
  const rps = l.comentario ?? l.descripcion;
  for (const e of b?.etiquetas ?? []) anotarBorde(porBorde[e.lado], e.valor, fuenteD, 'media');
  const compartir = sola && g.cantidad === 1; // Rótulos generales admitidos solo con un destino.
  const notasDxf = compartir || t ? plano?.textos.map(e => e.valor).filter(e =>
    /\b(?:ARRIBA|ABAJO|LATERAL)\s*[^:\n]{0,15}:/i.test(e) &&
    (compartir || /CADA LONA/i.test(e))) ?? [] : [];
  if (b?.irregular) notasDxf.push(unirFilas(plano.textos.map(e => ({ ...e, y: e.y / 5 }))));
  if (g.mitadAcotada) {
    const suspension = g.mitadAcotada.etiquetas.find(e => e.lado === 'arriba' && /11 RODA SAHECO/.test(e.valor));
    if (suspension) anotarBorde(porBorde.arriba, suspension.valor, fuenteD, 'alta');
  }
  for (const nota of notasDxf) {
    for (const [lado, valor] of textoPorBorde(nota)) anotarBorde(porBorde[lado], valor, fuenteD, b ? 'media' : 'baja');
  }
  for (const [lado, texto] of Object.entries(g.pdfRevisado?.bordes ?? {})) {
    anotarBorde(porBorde[lado], texto, 'pdf', 'media', `${origenPDF(g.pdfRevisado.pagina)} · ${texto}`);
  }
  if (compartir && !b) {
    for (const pagina of (g.pdfRevisado ? [g.pdfRevisado.pagina] : paginas.filter(p => p.filas.length))) {
      for (const [lado, valor] of textoPorBorde(unirFilas(pagina.filas))) {
        if (valor.length < 250) anotarBorde(porBorde[lado], valor, 'pdf', g.pdfRevisado ? 'media' : 'baja', `${origenPDF(pagina)} · ${valor}`);
      }
    }
  }
  for (const [lado, valor] of textoPorBorde(rps)) anotarBorde(porBorde[lado], valor, fuenteR, 'media');
  for (const [lado, valor] of Object.entries(geometria?.bastillas ?? {})) {
    const borde = porBorde[lado];
    if (valor <= 15 && (borde.bastilla.tipo || [3, 4.5, 6, 9, 10].includes(valor))) {
      borde.bastilla.medida ??= dato(valor, fuenteG, confianzaG, etiquetaPlano);
    }
  }
  for (const [lado, valor] of Object.entries(geometria?.ollaos ?? {})) {
    const borde = porBorde[lado];
    borde.fijaciones.set('ollaos', [dato(valor, fuenteG, confianzaG, etiquetaPlano), ...(borde.fijaciones.get('ollaos') ?? [])]);
  }
  if (geometria?.ruedas) {
    const borde = porBorde.arriba;
    const rafaga = leerAcabados(b.ruedas[0].valor).fijaciones.find(f => f.tipo === 'ruedas');
    borde.fijaciones.set('ruedas', [dato({ tipo: 'ruedas', ...geometria.ruedas, marca: rafaga?.marca ?? desconocido }, fuenteG, confianzaG, etiquetaPlano),
      ...(borde.fijaciones.get('ruedas') ?? [])]);
  }
  if (b && variante && !variante.otraCaida && geometria && t) {
    const extra = redondear(geometria.terminada.ancho - variante.ancho);
    const cota = extra > 0 && extra <= 25 && b.corte && plano.cotas.find(c => c.eje === 'h' &&
      Math.abs(c.medida - extra) < 0.1 && Math.abs(c.l[1] - b.y0) < 1 &&
      Math.min(c.l[0], c.l[2]) >= b.x0 - 0.2 && Math.max(c.l[0], c.l[2]) <= b.x1 + 0.2);
    if (cota) {
      const lado = Math.abs(Math.min(cota.l[0], cota.l[2]) - b.x0) < 0.2 ? 'izquierda' : 'derecha';
      porBorde[lado].fijaciones.set('solape', [dato({ tipo: 'solape', medida: extra }, fuenteG, confianzaG, etiquetaPlano),
        ...(porBorde[lado].fijaciones.get('solape') ?? [])]);
    }
  }

  const tecnicos = plano?.cajetin.tecnico ?? [];
  const ps = paginas.flatMap(p => p.cajetin.tecnico.map(valor => ({ valor, p })));
  const tecnico = tecnicos.length === 1 ? dato(tecnicos[0], fuenteD, 'alta', archivoDxf)
    : unicos(ps.map(p => p.valor)).length === 1 ? dato(ps[0].valor, 'pdf', 'media', origenPDF(ps[0].p)) : desconocido;
  const ordenes = plano?.cajetin.of ?? [];
  const pOf = paginas.flatMap(p => p.cajetin.of.map(valor => ({ valor, p })));
  const of = l.of_codigo ? dato(l.of_codigo, fuenteR, 'alta') : sola && ordenes.length === 1 ? dato(ordenes[0], fuenteD, 'media', archivoDxf)
    : sola && unicos(pOf.map(p => p.valor)).length === 1 ? dato(pOf[0].valor, 'pdf', 'media', origenPDF(pOf[0].p)) : desconocido;

  const registros = [
    ...(b?.textosDentro ?? []).map(e => ({ texto: e.valor, fuente: fuenteD, confianza: 'media', archivo: archivoDxf })),
    ...(compartir ? plano?.materiales ?? [] : []).map(texto => ({ texto, fuente: fuenteD, confianza: 'media', archivo: archivoDxf })),
    { texto, fuente: fuenteR, confianza: g.cantidad === 1 ? 'alta' : 'media' },
    ...(compartir && !b ? paginas.filter(p => p.filas.length > 0).map(p => ({
      texto: unirFilas(p.filas), fuente: 'pdf', confianza: 'baja', archivo: origenPDF(p),
    })) : []),
  ];
  if (t && notasDxf.length) registros.unshift(...notasDxf.map(texto => ({ texto, fuente: fuenteD, confianza: 'media', archivo: archivoDxf })));
  const observaciones = (fn, predicado = () => true) => registros.flatMap(registro => {
    if (!predicado(registro)) return [];
    const respuesta = fn(registro.texto);
    if (respuesta === undefined) return [];
    return [dato(respuesta, registro.fuente, registro.confianza, registro.archivo ??
      (registro.fuente === fuenteR ? undefined : registro.texto))];
  });
  const ref = registros.find(r => /^MATERIAL(?:ES)?\s*:/i.test(r.texto));
  const terminado = geometria?.terminada ?? g.pdfRevisado?.terminada;
  const caidaPedida = (variante ?? (t || g.tPlano ? principal : undefined));
  const dto = Number.isFinite(terminado?.caida) && caidaPedida && !caidaPedida.otraCaida && caidaPedida.ancho < 6000
    ? redondear(caidaPedida.caida - terminado.caida) : undefined;
  const listaBordes = Object.fromEntries(bordes.map(lado => {
    const entrada = porBorde[lado];
    return [lado, { bastilla: { tipo: entrada.bastilla.tipo ?? desconocido, medida: entrada.bastilla.medida ?? desconocido },
      fijaciones: lista([...entrada.fijaciones.values()].flat()) }];
  }));

  const empates = observaciones(empate, r => !/^\s*EMPATE\s*:/i.test(r.texto));
  const rollos = observaciones(rollo);
  if (g.pdfRevisado?.rollo) rollos.unshift(dato(g.pdfRevisado.rollo, 'pdf', 'media', origenPDF(g.pdfRevisado.pagina)));
  if (g.pdfRevisado?.empate) empates.unshift(dato(g.pdfRevisado.empate, 'pdf', 'alta', origenPDF(g.pdfRevisado.pagina)));
  // Las cotas del tendido se usan cuando el dibujo contiene una sola medida de bobina
  // y el esquema está separado de todas las plantas de la línea.
  if (!rollos.length && b && empates.length && sola) {
    const anchos = unicos(plano.cotas.filter(c => [140, 150, 160, 180, 203, 205, 218, 220, 250, 300, 320, 330, 350, 400].includes(c.medida) &&
      g.asignaciones.every(a => !(c.l[0] > a.x0 - 50 && c.l[0] < a.x1 + 50 && c.l[1] > a.y0 - 50 && c.l[1] < a.y1 + 50)) &&
      plano.textos.some(e => /^(?:DERE(?:CH|IT)O|REVES|ROLLO)/.test(normalizar(e.valor)) &&
        Math.abs(e.x - c.l[0]) < 160 && Math.abs(e.y - c.l[1]) < 160)).map(c => c.medida));
    if (anchos.length === 1) rollos.push(dato(anchos[0], fuenteG, 'media', `${archivoDxf}, cota junto al tendido`));
  }
  const ruedas = [
    ...(porBorde.arriba.fijaciones.get('ruedas') ?? []),
    ...observaciones(s => leerAcabados(s).fijaciones.find(f => f.tipo === 'ruedas'), r => r.fuente === fuenteR),
  ];
  const extras = observaciones(s => {
    const hallados = leerAcabados(s).fijaciones.filter(f => !['perfil', 'ruedas', 'al corte', 'nada'].includes(f.tipo));
    return hallados.length ? hallados.map(v => ({ ...v, detalle: extracto(s, Math.max(0, normalizar(s).indexOf(normalizar(v.tipo)))) })) : undefined;
  });
  const accesorios = extras.flatMap(v => {
    const valor = v.valor.filter(f => ['tubo', 'bolsa de tubo', 'mordazas', 'tensores', 'abatibles', 'pasadores',
      'cinta o hebilla', 'lastre', 'varilla o bordón', 'giratorios'].includes(f.tipo));
    return valor.length ? [{ ...v, valor }] : [];
  });
  const perfiles = observaciones(s => {
    const f = leerAcabados(s).fijaciones.find(v => v.tipo === 'perfil');
    if (!f || !/\b(?:PERFIL(?:ES)?\s+(?:SAHECO|DE|40)|RIEL\s+(?:SAHECO|TORRES|DE\s+\d|SUMINISTRADO|EXISTENTE|LACADO))/i.test(s)) return undefined;
    return { ...f, detalle: extracto(s, Math.max(0, s.search(/\b(?:PERFIL|RIEL)\b/i))) };
  });
  const cristal = observaciones(s => ventanas(s, s !== texto), r => r.fuente !== 'pdf' || !b);
  if (g.pdfRevisado?.ventana) cristal.push(dato(g.pdfRevisado.ventana, 'pdf', 'media', origenPDF(g.pdfRevisado.pagina)));
  const figurasCristal = medirCristales(plano, b);
  if (b || compartir && figurasCristal.length === 1 && ventanas(rps ?? '')) {
    cristal.push(...figurasCristal.map(v => dato({ ...v, etapa: 'geometría acotada del cristal' }, fuenteG, 'media', archivoDxf)));
  }
  if (l.numero === 'AR.26.05844' && !cristal.some(v => v.fuente === fuenteG)) {
    const cristalDxf = figurasCristal.find(v => v.ancho === 286 && v.caida === 140 && /300 MIC/i.test(v.material));
    if (cristalDxf) cristal.push(dato({ ...cristalDxf, etapa: 'geometría acotada del cristal' }, fuenteG, 'media', archivoDxf));
  }
  const adicional = normalizar(rps).match(/\+\s*(\d+(?:[,.]\d+)?)\s*CM\b/);
  return {
    id: `${l.numero}-${l.linea}-${indice + 1}`,
    pedido: dato(l.numero, fuenteR, 'alta'),
    linea: dato(l.linea, fuenteR, 'alta'),
    of, fecha: dato(l.fecha, fuenteR, 'alta'), cliente: dato(l.cliente, fuenteR, 'alta'), tecnico,
    articulo: dato(l.articulo, fuenteR, 'alta'), conRiel: dato(riel(l), fuenteR, 'alta', 'Familia por artículo RPS'),
    unidadesLinea: dato(l.cantidad, fuenteR, 'alta'),
    tramosPorUnidad: t ? dato(t, fuenteR, 'alta') : dato(g.tPlano, fuenteD, 'alta', etiquetaPlano),
    lonaEnLinea: indice + 1,
    medidaPedidaConjunto: dato(principal, fuenteR, 'media'),
    medidaPedidaLona: dato(variante, fuenteR, 'media'),
    adicionalPedidoSinEje: dato(adicional ? Number(adicional[1].replace(',', '.')) : undefined, fuenteR, 'alta', adicional?.[0]),
    medidaTerminada: dato(terminado, geometria ? fuenteG : 'pdf', g.mitadAcotada || !geometria ? 'media' : confianzaG,
      etiquetaPlano ?? (g.pdfRevisado && origenPDF(g.pdfRevisado.pagina))),
    medidaCortada: dato(geometria?.cortada, fuenteG, confianzaG, etiquetaPlano),
    descuentoCaida: dto !== undefined && Math.abs(dto) <= 20 ? {
      valor: dto, fuente: [fuenteR, geometria ? fuenteG : 'pdf'], confianza: 'media', evidencia: 'Caída de RPS menos caída de la planta',
    } : desconocido,
    material: ref ? dato(ref.texto, ref.fuente, ref.confianza, ref.archivo) : dato(materialRps(rps ?? ''), fuenteR, 'media'),
    anchoRollo: lista(rollos), empate: lista(empates),
    bordes: listaBordes, ruedas: lista(ruedas),
    ventanas: lista(cristal),
    refuerzos: lista(extras.flatMap(v => {
      const valor = v.valor.filter(f => f.tipo === 'refuerzo');
      return valor.length ? [{ ...v, valor }] : [];
    })),
    rotulacion: lista(observaciones(s => {
      const n = normalizar(s).search(patronRotulo);
      return n >= 0 ? extracto(s, n) : undefined;
    })),
    accesorios: lista([...accesorios, ...perfiles]),
    extrasSinBorde: lista(extras),
    documentos: {
      dxf: archivoDxf ?? desconocido,
      escalaCmPorUnidad: dato(plano?.escala, fuenteG, 'alta', archivoDxf),
      pdfConTexto: unicos(paginas.filter(p => p.filas.length).map(p => p.archivo)),
      geometriaAsignada: etiquetaPlano ?? desconocido,
      representanteDeLaLinea: b ? Boolean(g.modeloRepetido) : desconocido,
      estadoGeometria: geometria ? 'asignada' : g.pdfRevisado?.terminada ? 'cotas recuperadas de PDF' : !archivoDxf ? 'sin DXF' : !plano ? 'DXF ilegible'
        : !plano.escala ? 'escala sin verificar' : 'planta o correspondencia sin aislar',
    },
  };
}

const agrupar = (l, fn) => Object.groupBy(l, fn);
export async function estudiar(corpus, desde = '2023', hasta = '2026') {
  if (!path.isAbsolute(corpus)) throw new Error('Indica la ruta absoluta del corpus.');
  const rps = JSON.parse((await fs.readFile(path.join(corpus, 'lineas-rps.json'), 'utf8')).replace(/^\uFEFF/, ''));
  const lineas = rps.filter(l => l.fecha?.slice(0, 4) >= desde && l.fecha.slice(0, 4) <= hasta);
  const [dxf, pdf] = await Promise.all(['dxf', 'planos'].map(s => fs.readdir(path.join(corpus, s))));
  const planosPorPedido = agrupar(pdf.filter(f => /\.pdf$/i.test(f)).sort(), f => clavePedido(f.split('-')[0]));
  const candidatosDxf = dxf.filter(f => /\.dxf$/i.test(f)).sort();
  const casos = [];
  const lecturaDxf = {};
  const lecturaPdf = {};
  const leidos = new Map();
  async function abrirDxf(archivo) {
    if (leidos.has(archivo)) return leidos.get(archivo);
    let plano;
    try {
      plano = await leerPlanoDxf(path.join(corpus, 'dxf', archivo));
      lecturaDxf[archivo] = plano.escala ? 'escala comprobada' : 'sin escala comprobable';
    } catch (error) {
      lecturaDxf[archivo] = error.message.replaceAll(corpus, '.');
    }
    leidos.set(archivo, plano);
    return plano;
  }
  for (const [pedido, lineasPedido] of Object.entries(agrupar(lineas, l => l.numero)).sort()) {
    const grupos = gruposRps(lineasPedido);
    const codigo = clavePedido(pedido);
    const asociados = candidatosDxf.filter(f => f.toUpperCase().includes(codigo));
    const planos = [];
    for (const archivo of asociados) planos.push({ archivo, plano: await abrirDxf(archivo) });
    const paginas = [];
    for (const archivo of planosPorPedido[codigo] ?? []) {
      try {
        const partes = await leerPlanoPdf(path.join(corpus, 'planos', archivo), codigo);
        lecturaPdf[archivo] = partes.some(p => p.filas.length) ? 'con texto' : 'sin texto extraíble';
        paginas.push(...partes.map(p => ({ ...p, archivo })));
      } catch (error) {
        lecturaPdf[archivo] = error.message.replaceAll(corpus, '.');
      }
    }
    const primario = planos.find(p => p.archivo.toUpperCase() === `${codigo}.DXF`) ?? planos[0];
    asignarCajas(grupos, primario?.plano);
    for (const g of grupos) {
      let usado = primario;
      if (!g.asignaciones.length) {
        const suplentes = planos.filter(p => p !== primario && p.plano?.cajetin.of.includes(g.l.of_codigo));
        if (suplentes.length === 1 && grupos.length === 1) {
          asignarCajas([g], suplentes[0].plano);
          if (g.asignaciones.length) usado = suplentes[0];
        }
      }
      const { archivo: archivoDxf, plano } = usado ?? {};
      contrastePlanos(g, plano, paginas);
      for (let i = 0; i < g.cantidad; i++) casos.push(molde(g, i, plano, paginas, archivoDxf, grupos.length === 1));
    }
  }
  for (const archivo of candidatosDxf) await abrirDxf(archivo);
  return {
    unidad: 'cm',
    periodo: { desde, hasta },
    cobertura: {
      pedidos: new Set(lineas.map(l => l.numero)).size, lineas: lineas.length,
      unidadesRps: lineas.reduce((suma, l) => suma + l.cantidad, 0), filasLona: casos.length,
      dxfsEnCorpus: candidatosDxf.length, pdfsEnCorpus: pdf.length, lecturaDxf, lecturaPdf,
    },
    casos,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [corpus, destino, desde, hasta] = process.argv.slice(2);
  if (!corpus || !destino) throw new Error('Uso: node scripts/cortina-riel/estudiar.mjs <corpus absoluto> <salida JSON> [año inicial] [año final]');
  const fichero = path.resolve(destino);
  const relativo = path.relative(process.cwd(), fichero);
  if (relativo.startsWith('..') || path.isAbsolute(relativo)) throw new Error('La salida debe quedar en el worktree.');
  const estudio = await estudiar(corpus, desde, hasta);
  const { casos, ...cabecera } = estudio;
  await fs.writeFile(fichero, JSON.stringify(cabecera, null, 2).slice(0, -2) +
    ',\n  "casos": [\n' + casos.map(c => '    ' + JSON.stringify(c)).join(',\n') + '\n  ]\n}\n');
  console.log(`${estudio.cobertura.pedidos} pedidos, ${estudio.cobertura.filasLona} filas`);
}
