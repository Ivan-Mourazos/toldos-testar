import { describe, expect, it } from 'vitest';
import { carpetaLegible } from './enviosCorteTexto';

// Iván, 22/10/2026: «el botón de mandar archivo de corte al bot no funciona, no sé dónde manda el DXF». La web lo
// dejaba en DXF PRUEBAS WEB (la configuración del servidor seguía en pruebas) y el aviso no decía la carpeta.
describe('dónde ha ido el corte, dicho como en Windows', () => {
  it('cada montaje del servidor, con su carpeta compartida; también la del bot, por los envíos antiguos', () => {
    expect(carpetaLegible('/mnt/planteamientos/bot-pendientes/Ivan.Sanchez')).toBe('maqcorte\\BOT\\Pendientes\\Ivan.Sanchez');
    expect(carpetaLegible('/mnt/planteamientos/maqcorte/2026/ARCHIVOS DXF - MAQUINA NUEVA')).toBe('maqcorte\\2026\\ARCHIVOS DXF - MAQUINA NUEVA');
    expect(carpetaLegible('/mnt/planteamientos/oftecnica/2026/DXFs')).toBe('Oficina Tecnica\\2026\\DXFs');
    expect(carpetaLegible('/mnt/oftecnica/DXF PRUEBAS WEB')).toBe('Oficina Tecnica\\DXF PRUEBAS WEB');
  });
  it('una ruta que no es de un montaje conocido se enseña tal cual', () => {
    expect(carpetaLegible('C:\\pruebas\\DXFs')).toBe('C:\\pruebas\\DXFs');
    expect(carpetaLegible('/home/web/tmp/corte-bot/Ivan.Sanchez')).toBe('/home/web/tmp/corte-bot/Ivan.Sanchez');
  });
});
