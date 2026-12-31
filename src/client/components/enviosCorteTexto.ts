// Dónde ha ido el corte, dicho como se ve desde Windows (Iván, 22/10/2026: «no sé dónde manda el DXF»: la web lo
// estaba dejando en DXF PRUEBAS WEB y el aviso no lo decía). El servidor guarda la ruta de sus montajes
// (/mnt/planteamientos/…), que en la oficina no dice nada: se traduce cada montaje a su carpeta compartida.
const MONTAJES: Array<[string, string]> = [
  // Envíos antiguos: el bot ya no existe, pero su carpeta sigue en el historial.
  ['/mnt/planteamientos/bot-pendientes', 'maqcorte\\BOT\\Pendientes'],
  ['/mnt/bot-pendientes', 'maqcorte\\BOT\\Pendientes'],
  // Envío directo a las máquinas (14/11/2026): maqcorte entero montado en el .90.
  ['/mnt/planteamientos/maqcorte', 'maqcorte'],
  ['/mnt/planteamientos/oftecnica', 'Oficina Tecnica'],
  ['/mnt/oftecnica', 'Oficina Tecnica'],
];

export function carpetaLegible(carpeta: string): string {
  const limpia = carpeta.replace(/\/+$/, '');
  for (const [montaje, compartida] of MONTAJES) {
    if (limpia === montaje || limpia.startsWith(`${montaje}/`)) return [compartida, ...limpia.slice(montaje.length).split('/').filter(Boolean)].join('\\');
  }
  return carpeta;
}
