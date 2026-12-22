import { describe, expect, it } from 'vitest';
import { anioCorte, carpetasMaquina, detectarDestino, textoDestino } from './cmtDestino.ts';

const ajustes = { corteMaquinaDxfDirectory: '/mnt/planteamientos/maqcorte/{YYYY}/ARCHIVOS DXF - MAQUINA NUEVA', corteMaquinaCmtDirectory: '/mnt/planteamientos/maqcorte/{YYYY}' };
const hoy = new Date(2026, 11, 22, 11, 0);

describe('destino de un plano suelto', () => {
  it.each(['LOTE 09-01.dwg', 'lote 05-12.dxf', 'LOTE_08_02 (PALET 1 Y 2).dxf', 'LOTE13-06.dxf', 'LOTE  01-02.dxf', 'AR260_lote2006.dxf', 'ar26lote25 04.dxf', 'lote_1.dxf', 'LOTE 07-11_PALET 4-5.dxf'])(
    'reconoce el lote de Combursa por su nombre: %s', nombre => expect(detectarDestino(nombre)).toBe('combursa'));
  it.each(['AR2605626.dwg', 'AR2603328.dwg', 'camelote 5.dxf', 'lote rocio.dxf', 'plano.dxf'])(
    'lo demás va a la carpeta general: %s', nombre => expect(detectarDestino(nombre)).toBe('general'));
  it('reconoce Combursa por la carpeta de la que sale, aunque el nombre no diga nada', () => {
    expect(detectarDestino('AR2603328.dwg', 'COMBURSA')).toBe('combursa');
    expect(detectarDestino('LONA 3 MM.dxf', '2027/Combursa/viejos')).toBe('combursa');
    expect(detectarDestino('AR2603328.dwg', 'COMBURSA VIEJA')).toBe('general');
  });
});

describe('año del corte', () => {
  it('sale de la fecha del lote: el año siguiente solo si es para dentro de poco', () => {
    expect(anioCorte('LOTE 09-01.dwg', hoy)).toBe(2027);
    expect(anioCorte('LOTE 30-01.dwg', hoy)).toBe(2027);
    expect(anioCorte('LOTE 26-12.dwg', hoy)).toBe(2026);
    expect(anioCorte('LOTE 11-12.dwg', hoy)).toBe(2026);
    expect(anioCorte('LOTE 07-11_PALET 4-5.dxf', hoy)).toBe(2026);
    expect(anioCorte('AR260_lote2006.dxf', hoy)).toBe(2026);
    expect(anioCorte('LOTE 19-12.dwg', new Date(2027, 0, 4))).toBe(2026);
  });
  it('la fecha del lote manda sobre la carpeta de origen; sin fecha, manda la carpeta', () => {
    expect(anioCorte('LOTE 09-01.dwg', hoy, 2026)).toBe(2027);
    expect(anioCorte('LONA 3 MM.dxf', hoy, 2027)).toBe(2027);
  });
  it('sin fecha válida ni carpeta, el año actual', () => {
    for (const nombre of ['AR2605626.dwg', 'LOTE 25 89.dxf', 'lote_1.dxf', 'LOTE 31-02.dxf']) expect(anioCorte(nombre, hoy)).toBe(2026);
  });
});

describe('carpetas de la máquina', () => {
  it('General usa las dos de Configuración y Combursa junta DXF y CMT en la suya', () => {
    expect(carpetasMaquina(ajustes, 'general')).toEqual({ dxf: ajustes.corteMaquinaDxfDirectory, cmt: ajustes.corteMaquinaCmtDirectory });
    const combursa = '/mnt/planteamientos/maqcorte/{YYYY}/COMBURSA';
    expect(carpetasMaquina(ajustes, 'combursa')).toEqual({ dxf: combursa, cmt: combursa });
    expect(carpetasMaquina({ ...ajustes, corteMaquinaCmtDirectory: 'X:\\maqcorte\\{YYYY}\\CMT' }, 'combursa').cmt).toBe('X:\\maqcorte\\{YYYY}\\COMBURSA');
  });
  it('se enseñan cortas, como en el explorador de Windows', () => {
    expect(textoDestino(ajustes, 'combursa', 2027)).toBe('maqcorte\\2027\\COMBURSA');
    expect(textoDestino(ajustes, 'general', 2026)).toBe('maqcorte\\2026\\ARCHIVOS DXF - MAQUINA NUEVA (DXF) y maqcorte\\2026 (CMT)');
  });
});
