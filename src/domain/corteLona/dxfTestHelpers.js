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
  if (!src.includes('\nMonochrome.ctb\n')) return dxf;
  const inicio = src.search(/\n {2}2\nLAYER\n/), fin = src.indexOf('\n  0\nENDTAB\n', inicio);
  const capas = src.slice(inicio, fin).replace(/(\n370\n)( *)(?:13|30)(?=\n)/g, (_, c, s) => c + (s ? '    -3' : '-3'))
    .replace(/(\n {2}2\ntexto\n(?:(?!\n {2}0\n)[\s\S])*?\n 62\n)( *)7(?=\n)/, (_, c, s) => c + (s ? '   106' : '106'))
    .replace(/(\n {2}2\ncotas\n(?:(?!\n {2}0\n)[\s\S])*?\n 62\n)( *)30(?=\n)/, (_, c, s) => c + (s ? '     3' : '3'));
  return (src.slice(0, inicio) + capas + src.slice(fin)).replaceAll('\nMonochrome.ctb\n', '\nCOLOR.ctb\n').replaceAll('\n', nl);
}
