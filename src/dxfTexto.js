/** El DXF puede venir en UTF-8 o en Windows-1252 aunque su cabecera diga otra cosa: se prueba UTF-8 estricto primero. */
export function textoDxf(contents) {
  if (typeof contents === 'string') return contents;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(contents); }
  catch { return new TextDecoder('windows-1252').decode(contents); }
}

export const lineaDuda = ({ motivo, capa, handle }) => {
  const detalle = [capa && `capa ${capa}`, handle && `entidad ${handle}`].filter(Boolean).join(', ');
  return detalle ? `${motivo} (${detalle})` : motivo;
};
