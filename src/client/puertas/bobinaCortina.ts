import { resolveFabric } from '../../domain/fabricCatalog.js';
import { shortFabricName } from '../../domain/fabricShortName.js';
import { leerLona } from '../../domain/lonaSimple.js';

export function datosBobinaCortina(valor: string) {
  const referencia = resolveFabric(valor);
  if (!referencia) return null;
  const descripcion: string = referencia.description.replace(/\s+/g, ' ').trim();
  const corta = shortFabricName(descripcion).replace(/^LONA /, '').replace(/\s*:\s*(\d+) AN$/, ' · $1 AN');
  const lona = leerLona(descripcion, referencia.width) ?? leerLona(corta, referencia.width);
  const separador = descripcion.indexOf(':');
  return {
    material: lona && separador > 0 ? descripcion.slice(0, separador).replace(/^LONA /i, '').trim() : descripcion,
    color: lona ? [lona.color, lona.ral].filter(Boolean).join(' ') : resolveFabric(referencia.code)?.color || '',
    rollo: lona?.ancho ?? referencia.width ?? 0,
  };
}
