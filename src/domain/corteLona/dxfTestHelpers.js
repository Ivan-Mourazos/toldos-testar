function* recorrerPares(texto, inicio) {
  while (inicio < texto.length) {
    const finCodigo = texto.indexOf('\n', inicio);
    if (finCodigo < 0) break;
    const salto = texto.indexOf('\n', finCodigo + 1);
    const finValor = salto < 0 ? texto.length : salto;
    yield [Number(texto.slice(inicio, finCodigo).trim()), texto.slice(finCodigo + 1, finValor).trim()];
    inicio = finValor + 1;
  }
}

export function paresDxf(dxf) {
  return [...recorrerPares(dxf.trimEnd(), 0)];
}

function inicioSeccion(texto, seccion) {
  let inicio = 0, enCabecera = false, alternativo = 0;
  while (inicio < texto.length) {
    const finCodigo = texto.indexOf('\n', inicio);
    if (finCodigo < 0) break;
    const salto = texto.indexOf('\n', finCodigo + 1);
    const finValor = salto < 0 ? texto.length : salto;
    const valor = texto.slice(finCodigo + 1, finValor).trim();
    if (valor === seccion && Number(texto.slice(inicio, finCodigo).trim()) === 2) {
      if (enCabecera) return finValor + 1;
      alternativo ||= finValor + 1;
    }
    enCabecera = valor === 'SECTION' && Number(texto.slice(inicio, finCodigo).trim()) === 0;
    inicio = finValor + 1;
  }
  // Conserva la lectura histórica de los DXF parciales o sin la sección.
  return alternativo;
}

export function registrosDxf(dxf, seccion = 'ENTITIES') {
  const texto = dxf.trimEnd();
  const salida = [];
  for (const [c, v] of recorrerPares(texto, inicioSeccion(texto, seccion))) {
    if (c === 0) {
      if (v === 'ENDSEC') break;
      salida.push({ tipo: v, pares: [] });
    } else salida.at(-1)?.pares.push([c, v]);
  }
  return salida;
}

export const valor = (registro, codigo) => registro.pares.find(([c]) => c === codigo)?.[1];
export const numero = (registro, codigo) => Number(valor(registro, codigo));
export const variable = (dxf, nombre) => {
  const pares = paresDxf(dxf);
  return pares[pares.findIndex(([c, v]) => c === 9 && v === nombre) + 1]?.[1];
};

/** Quita el estilo de estiloImpresion.js (colores, grosores y salida). Así las huellas anteriores al 22/12/2026 siguen
 * demostrando que el resto del plano es, byte a byte, el aprobado. */
export function sinEstiloImpresion(dxf) {
  const nl = dxf.includes('\r\n') ? '\r\n' : '\n', src = dxf.replaceAll('\r\n', '\n');
  if (!src.includes('\nzwcad.ctb\n')) return dxf;
  const inicio = src.search(/\n {2}2\nLAYER\n/), fin = src.indexOf('\n  0\nENDTAB\n', inicio);
  const capas = src.slice(inicio, fin).replace(/(\n370\n)( *)(?:13|18|30)(?=\n)/g, (_, c, s) => c + (s ? '    -3' : '-3'));
  // La plantilla de puertas trae el cutter y el hueco de la ventana en verde (3); la otra, en 112.
  const puertas = /\n {2}2\ncurv\n(?:(?!\n {2}0\n)[\s\S])*?\n 62\n *150\n/.test(capas);
  const antes = (texto, capa, nuevo, viejo) => texto.replace(new RegExp(`(\\n {2}2\\n${capa}\\n(?:(?!\\n {2}0\\n)[\\s\\S])*?\\n 62\\n)( *)${nuevo}(?=\\n)`),
    (_, c, s) => c + (s ? String(viejo).padStart(6) : viejo));
  const originales = antes(antes(capas, 'CUTTER', 122, puertas ? 3 : 112), 'curv', puertas ? 150 : 122, puertas ? 3 : 112);
  // Araujo, Belts y Puertas Luz no llevaban color propio en las ventanas; los planos de planoTaller.ts sí, como en «ejes» y «borrar».
  // El cristal iba en la capa «corte (vent)» (los huecos con radios) o en DISCO1, siempre en azul 5.
  const resto = src.slice(fin).replace(/\n {2}0\n(?:LINE|LWPOLYLINE)\n(?:(?!\n {2}0\n)[\s\S])*/g, (e) => e.replace('\n  8\nDISCO1\n 62\n150\n370\n    18\n',
    /LWPOLYLINE\n/.test(e) && /\n 42\n/.test(e) ? '\n  8\ncorte (vent)\n 62\n5\n' : '\n  8\nDISCO1\n 62\n5\n')), ventanas = puertas || /\n {2}2\ncorte \(vent\)\n/.test(capas) || /\n {2}8\n(?:ejes\n 62\n23|borrar\n 62\n40)\n/.test(resto) ? resto.replaceAll('\n  8\ncurv\n 62\n150\n', '\n  8\ncurv\n 62\n3\n')
    : resto.replace(/(\n {2}8\n(?:corte \(vent\)|DISCO1)\n) 62\n5\n/g, '$1');
  const dibujo = ventanas.replace(/\n 62\n150(?=\n(?: {2}6\n[^\n]+\n 48\n[^\n]+\n)?100\nAcDb)/g, '');
  return (src.slice(0, inicio) + originales + dibujo).replaceAll('\nzwcad.ctb\n', '\nCOLOR.ctb\n').replaceAll('\n', nl);
}
