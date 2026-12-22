/**
 * A qué carpeta de la máquina va un plano suelto (Iván, 22/12/2026): los lotes de Combursa guardan el DXF y el CMT
 * juntos en maqcorte\{año}\COMBURSA; lo demás va a las dos carpetas de Configuración. Lo usan la pantalla, para
 * proponerlo y enseñarlo, y el servidor, para escribir. Solo hay estos destinos: un corte no puede acabar en otro sitio.
 */
export type DestinoCorte = 'general' | 'combursa';
export const DESTINOS_CORTE: { valor: DestinoCorte; nombre: string }[] = [{ valor: 'general', nombre: 'General' }, { valor: 'combursa', nombre: 'Combursa' }];

export interface CarpetasMaquina { corteMaquinaDxfDirectory?: string; corteMaquinaCmtDirectory?: string }

export const esDestinoCorte = (valor: unknown): valor is DestinoCorte => DESTINOS_CORTE.some(d => d.valor === valor);

/** Al arrastrar un plano el navegador solo da su nombre: «LOTE 09-01». Del buscador se sabe también la carpeta. */
export function detectarDestino(nombre: string, carpeta = ''): DestinoCorte {
  const enCombursa = carpeta.split(/[\\/]/).some(parte => /^combursa$/i.test(parte.trim()));
  return enCombursa || /(?<!\p{L})lote[\s_-]*\d/iu.test(nombre) ? 'combursa' : 'general';
}

const ANTELACION_MS = 120 * 24 * 60 * 60_000;

/**
 * «LOTE 09-01» preparado en diciembre es del año siguiente: los lotes se preparan con semanas de antelación. Una fecha a
 * más de cuatro meses vista es la de un lote pasado que se vuelve a mandar.
 */
function anioLote(nombre: string, hoy: Date): number | undefined {
  const fecha = /(?<!\p{L})lote[\s_-]*(?:(\d{2})[\s_.-]*(\d{2})|(\d{1,2})[\s_.-]+(\d{1,2}))(?!\d)/iu.exec(nombre);
  if (!fecha) return undefined;
  const dia = Number(fecha[1] ?? fecha[3]), mes = Number(fecha[2] ?? fecha[4]);
  return [1, 0, -1].map(n => hoy.getFullYear() + n).find(anio => {
    const d = new Date(anio, mes - 1, dia);
    return d.getMonth() === mes - 1 && d.getDate() === dia && d.getTime() - hoy.getTime() <= ANTELACION_MS;
  });
}

/** Manda la fecha del lote; si no la hay, el año de la carpeta de la que se eligió el plano, y si no, el actual. */
export const anioCorte = (nombre: string, hoy = new Date(), anioCarpeta?: number) => anioLote(nombre, hoy) ?? anioCarpeta ?? hoy.getFullYear();

/** Plantillas con {YYYY}. La de Combursa cuelga del año de la carpeta del CMT: no necesita otro ajuste. */
export function carpetasMaquina(ajustes: CarpetasMaquina, destino: DestinoCorte): { dxf: string; cmt: string } {
  const dxf = ajustes.corteMaquinaDxfDirectory ?? '', cmt = ajustes.corteMaquinaCmtDirectory ?? '';
  const fin = cmt.indexOf('{YYYY}') + '{YYYY}'.length;
  if (destino === 'general' || fin < '{YYYY}'.length) return { dxf, cmt };
  const combursa = `${cmt.slice(0, fin)}${cmt.includes('\\') ? '\\' : '/'}COMBURSA`;
  return { dxf: combursa, cmt: combursa };
}

/** La ruta como se ve en el explorador, desde la carpeta que contiene el año: maqcorte\2027\COMBURSA. */
export function textoDestino(ajustes: CarpetasMaquina, destino: DestinoCorte, anio: number): string {
  const corta = (plantilla: string) => {
    const partes = plantilla.split(/[\\/]/).filter(Boolean);
    return partes.slice(Math.max(0, partes.findIndex(p => p.includes('{YYYY}')) - 1)).join('\\').replaceAll('{YYYY}', String(anio));
  };
  const { dxf, cmt } = carpetasMaquina(ajustes, destino);
  return dxf === cmt ? corta(dxf) : `${corta(dxf)} (DXF) y ${corta(cmt)} (CMT)`;
}
