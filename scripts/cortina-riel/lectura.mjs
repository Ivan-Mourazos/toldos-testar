export const bordes = ['arriba', 'abajo', 'izquierda', 'derecha'];
export const normalizar = valor => String(valor ?? '').normalize('NFD')
  .replace(/\p{Diacritic}/gu, '').replace(/\^J/gi, '\n').replace(/\^I/gi, ' ').toUpperCase();
export const redondear = n => Number(n.toFixed(2));
const cifra = String.raw`\d+(?:[,.]\d+)?`;
const unidad = String.raw`(?:MM|CMS?|MTS?|METROS?|M)\b`;
const numero = s => Number(s.replace(',', '.'));
const cm = (n, u) => redondear(numero(n) * (u === 'MM' ? 0.1 : u?.startsWith('M') ? 100 : 1));
const sufijo = String.raw`(?:\s+(?:DE\s+)?(?:FRENTE|LARGO|ANCHO|ALTO|ALTURA|CAIDA))?`;
const medidas = new RegExp(
  String.raw`(?<![\d,.])(\d+(?:[,.]\d+)?)\s*(${unidad})?(?:\s*\/\s*(${cifra})\s*(${unidad})?)?${sufijo}\s*[X×]\s*(${cifra})\s*(${unidad})?(?:\s*\/\s*(${cifra})\s*(${unidad})?)?`, 'g',
);
export function dimensiones(texto) {
  return [...normalizar(texto).matchAll(medidas)].map(([, a, ua, otroA, uOtroA, b, ub, c, uc]) => ({
    ancho: cm(a, ua ?? uOtroA ?? ub ?? uc),
    ...(otroA ? { otroAncho: cm(otroA, uOtroA ?? ua ?? ub ?? uc) } : {}),
    caida: cm(b, ub ?? uc ?? ua ?? uOtroA),
    ...(c ? { otraCaida: cm(c, uc ?? ub ?? ua ?? uOtroA) } : {}),
  })).filter(d => d.ancho >= 20 && d.caida >= 15);
}

export function tramos(texto) {
  const frase = normalizar(texto).match(/\b(?:EN|DIVIDID[AO] EN|CONFECCIONAD[AO] EN)\s+(\d+|DOS|TRES|CUATRO|CINCO|SEIS)\s+(?:TRAMOS|LONAS|PAÑOS)\b/);
  if (!frase) return undefined;
  return { DOS: 2, TRES: 3, CUATRO: 4, CINCO: 5, SEIS: 6 }[frase[1]] ?? Number(frase[1]);
}

export const patrones = {
  ollaos: /\b(?:OLLA[OD][SO]?S?|OLLOAS?|OJAL(?:ES)?|OJALES|OJETES|OJETILLOS)\b/,
  'tira con ojetes': /\b(?:T\s*\.\s*O\b|TIRA (?:CON|DE) (?:OLLAOS|OJALES|OJETES))\b/,
  'tira tauliner': /\bTAULINER\b/,
  velcro: /\b(?:VELCRO|VELKRO)\b/,
  atornillado: /\b(?:ATORN?ILL\w*|TORNILLOS|TIRAFONDOS)\b/,
  refuerzo: /\bREF(?:UERZ\w*|ORZ\w*)\b/,
  cremallera: /\bCREMALLERAS?\b/,
  solape: /\bSOLAP[AE]\w*\b/,
  mosquetones: /\bMOSQUETON(?:ES)?\b/,
  mordazas: /\bMORDAZ?AS?\b/,
  tubo: /\bTUBOS?\b/,
  'bolsa de tubo': /\b(?:E\s*\.\s*T\b|ET\b(?=\s*[Ø\d])|(?:ENTRAD[AE]?S?|BOLSAS?|BOLSILLOS?|VAINAS?)\s+(?:(?:D[EO]|PARA)\s+)?(?:UN\s+)?TUBO|BOLSILLO(?: INFERIOR| SUPERIOR)?)\b/,
  lastre: /\b(?:LASTRE\w*|CADENAS?|CONTRAPESOS?|PLOMO)\b/,
  ruedas: /\b(?:RUED[AE]S?|RUEDAS|RUEDEAS|RODAS?|ROLDANAS?|CARROS)\b/,
  tensores: /\b(?:CARRACAS?|CARRACHA[S]?|TENSORES?|TENSOR|TIRANTES?)\b/,
  abatibles: /\bABATIBLES?\b/,
  perfil: /\b(?:PERFIL(?:ES)?|RIEL(?:ES)?)\b/,
  'varilla o bordón': /\b(?:VARILLAS?|BORDON|JUNQUILLO)\b/,
  giratorios: /\b(?:GIRATORIOS?|TORNIQUETES?)\b/,
  pasadores: /\bPASADORES?\b/,
  'cinta o hebilla': /\b(?:CINTAS?|HEBILLAS?|TREBILLAS?|TRABILLAS?)\b/,
  'al corte': /\b(?:AL CORTE|SIN BASTILLA)\b/,
  nada: /^(?:[-– ]*|BORDE\s+)(?:NADA|SIN FIJACION|LIBRE|LISO)[. ]*$/,
};
export const patronCristal = /\b(?:VENT[AÁ]N\w*|CRISTAL\w*|TRANSPA?R?E?N?T?E?S?(?=\b))\b/;
export const patronRotulo = /\b(?:ROTULACIO\w*|ROTULAD\w*|LOGOS?|IMPRES[AO]S?|SERIGRAFI\w*)\b/;
const marcas = /\b(SAHECO|TORRES|FTG|KLEIN|CARRILANO)\b/;
const paso = new RegExp(String.raw`(?:\bCADA\s*|\bPASO(?:\s+DE)?\s*)(${cifra})\s*(${unidad})?`);
export function leerAcabados(texto) {
  const s = normalizar(texto).trim();
  const b = s.match(/\b(?:B\s*\.?\s*([NDS])\b\.?|BASTILLA\s+(NORMAL|DOBLE|SIMPLE)|BASTILLA\b)(?:\s*(?:DE\s*|\(\s*)?(\d+(?:[,.]\d+)?)\s*(MM|CM)?\s*\)?)?/);
  const bastilla = b ? {
    tipo: { N: 'normal', NORMAL: 'normal', D: 'doble', DOBLE: 'doble', S: 'simple', SIMPLE: 'simple' }[b[1] ?? b[2]] ?? 'sin tipo',
    ...(b[3] ? { medida: cm(b[3], b[4]) } : {}),
  } : undefined;
  const fijaciones = [];
  for (const [tipo, regex] of Object.entries(patrones)) {
    const m = regex.exec(s);
    if (!m) continue;
    const antes = s.slice(0, m.index);
    if (/\b(?:NO\s+(?:LLEVA|INCLUYE)|SIN)\s+(?:NINGUN\w*\s+)?$/.test(antes) && tipo !== 'al corte') continue;
    const cola = s.slice(m.index + m[0].length).split(/[;+\n]|\s+Y\s+/)[0];
    const cantidad = antes.match(/(?:^|[^\d,.])([1-9]\d?)\s*(?:UDS?\.?\s*)?$/)?.[1];
    const aPaso = cola.match(paso) ?? (tipo === 'ruedas' ? cola.match(/\bRESTO A\s*(\d+(?:[,.]\d+)?)\s*(CMS?)\b/) : undefined);
    const pasoCm = aPaso ? cm(aPaso[1], aPaso[2]) : /\bCADA (?:UN )?METRO\b/.test(cola) ? 100 : undefined;
    const modelo = tipo === 'ollaos' ? cola.match(/\b(?:N[º°.]?\s*)?(?:\d{1,2})(?:\s*(?:LP|P))\b|\bN[º°.]?\s*\d{1,2}\b/)?.[0]
      ?? antes.match(/\bN[º°.]?\s*\d{1,2}\s*$/)?.[0] : undefined;
    const marca = tipo === 'ruedas' || tipo === 'perfil' ? s.match(marcas)?.[1] : undefined;
    const clase = tipo === 'ruedas' ? s.match(/\b(DOBLES?|SIMPLES?)\b(?=.{0,22}(?:RUEDA|RODA))|(?:RUEDAS?|RODAS?).{0,14}\b(DOBLES?|SIMPLES?)\b/)?.slice(1).find(Boolean) : undefined;
    if (tipo === 'ruedas' && /(?:COINCID\w* CON|ALTURA DE)\s+(?:LAS\s+)?$/.test(antes)) continue;
    const diametro = ['tubo', 'bolsa de tubo'].includes(tipo) ? cola.match(/^[ \t]*[Ø⌀]\s*(\d+(?:[,.]\d+)?)/)?.[1] : undefined;
    const distanciaExtremos = tipo === 'ruedas' ? cola.match(/\b(?:PRIMERAS? A|A)\s*(\d+(?:[,.]\d+)?)\s*CMS?\s+(?:DE\s+(?:LAS?\s+)?ESQUINAS?|RESTO\b)/)?.[1] : undefined;
    const anchoVelcro = tipo === 'velcro' ? cola.match(/^\s*\((\d+(?:[,.]\d+)?)\)|^\s*(\d+(?:[,.]\d+)?)\s*CM\b/)?.slice(1).find(Boolean) : undefined;
    fijaciones.push({ tipo, ...(cantidad ? { cantidad: Number(cantidad) } : {}),
      ...(modelo ? { modelo: modelo.replace(/\s+/g, ' ').trim() } : {}),
      ...(pasoCm ? { paso: pasoCm } : {}),
      ...(marca ? { marca } : {}), ...(clase ? { clase: clase.startsWith('D') ? 'doble' : 'simple' } : {}),
      ...(diametro ? { diametroMm: numero(diametro) } : {}),
      ...(distanciaExtremos ? { distanciaExtremos: numero(distanciaExtremos) } : {}),
      ...(anchoVelcro ? { ancho: numero(anchoVelcro) } : {}),
    });
  }
  return { bastilla, fijaciones };
}

const superior = '(?:ARRIBA|SUPERIOR|SUP\\.?)';
const inferior = '(?:ABAJO|INFERIOR|INF\\.?)';
const izq = '(?:IZQUIERD[OA]|IZQ\\.?)';
const der = '(?:DERECH[OA]|DER\\.?)';
const frente = '(?:LATERAL(?:\\s+M\\.?F\\.?)?\\s*|M\\.?F\\.?\\s*|LADO\\s+)?';
const indicadores = [superior, inferior, frente + izq, frente + der];
const etiquetaBorde = new RegExp(`\\b(${indicadores.join('|')})\\s*[:=]`, 'g');
const ladoDe = palabra => bordes[indicadores.findIndex(p => new RegExp(`^${p}$`).test(palabra.trim()))];

export function textoPorBorde(texto) {
  const s = normalizar(texto);
  const resultados = [];
  const etiquetas = [...s.matchAll(etiquetaBorde)];
  for (const [i, m] of etiquetas.entries()) {
    const fin = Math.min(etiquetas[i + 1]?.index ?? s.length, m.index + 320);
    resultados.push([ladoDe(m[1]), s.slice(m.index + m[0].length, fin).trim().split(/\n\s*[-•]/)[0]]);
  }
  const sinNombre = s.replace(/(?:CON|SIN) RIEL SUPERIOR/g, 'RIEL');
  for (const fragmento of sinNombre.split(/[,;\n]+/)) {
    if (fragmento.includes(':') || !leerAcabados(fragmento).fijaciones.some(f => f.tipo !== 'perfil')) continue;
    if (/\b(?:TODO ALREDEDOR|PERIMETRAL\w*|TODOS LOS LADOS|CUATRO LADOS)\b/.test(fragmento)) {
      for (const lado of bordes) resultados.push([lado, fragmento.trim()]);
      continue;
    }
    if (/\b(?:AMBOS LATERALES|A LOS LADOS|EN LOS LATERALES|AMBOS LADOS)\b/.test(fragmento)) {
      for (const lado of ['izquierda', 'derecha']) resultados.push([lado, fragmento.trim()]);
      continue;
    }
    for (const [i, p] of indicadores.entries()) {
      const posicion = new RegExp(`\\b(?:(?:EN |POR |PARTE |BORDE |LADO |LATERAL )+(?:LA |EL )?${p}|${p}(?=[ .]*$))\\b`);
      const m = posicion.exec(fragmento);
      if (!m) continue;
      const antes = fragmento.slice(0, m.index).replace(/^.*\b(?:CONFECCION|MEDIDAS)\b/, '');
      const despues = fragmento.slice(m.index + m[0].length).trim();
      // En «ollaos arriba y bolsa abajo» cada indicación termina su cláusula.
      const zona = antes.split(/\b(?:ARRIBA|ABAJO|SUPERIOR|INFERIOR|IZQUIERDA|DERECHA)\b/).at(-1);
      const candidato = leerAcabados(zona).fijaciones.length ? zona : despues.split(/\b(?:ARRIBA|ABAJO|SUPERIOR|INFERIOR|IZQUIERDA|DERECHA)\b/)[0];
      if (candidato.trim()) resultados.push([bordes[i], candidato.trim()]);
    }
  }
  return resultados.filter(([lado, valor]) => lado && valor);
}

export function escalaCotas(cotas) {
  const apoyos = new Map([[0.1, 0], [1, 0], [10, 0], [100, 0], [1000, 0]]);
  for (const cota of cotas) {
    if (!Number.isFinite(cota.medida) || cota.medida < 2 || /[A-Z]{2}/i.test(cota.texto ?? '')) continue;
    const dx = Math.abs(cota.p2[0] - cota.p1[0]), dy = Math.abs(cota.p2[1] - cota.p1[1]);
    const distancias = [dx, dy, Math.hypot(dx, dy)].filter(d => d > 0);
    for (const [factor, n] of apoyos) {
      if (distancias.some(d => Math.abs(d * factor - cota.medida) <= Math.min(0.08, cota.medida * 0.001))) apoyos.set(factor, n + 1);
    }
  }
  const [[factor, coincidencias], [, segunda]] = [...apoyos].sort((a, b) => b[1] - a[1]);
  if (coincidencias < 2 || segunda * 2 >= coincidencias) return undefined;
  return { factor, coincidencias };
}
