import { expect, it } from 'vitest';
import { lineaDuda, textoDxf } from './dxfTexto.js';

it('lee los acentos tanto si el DXF viene en UTF-8 como en Windows-1252', () => {
  expect(textoDxf(Buffer.from('REVÉS', 'utf8'))).toBe('REVÉS');
  expect(textoDxf(Buffer.from('REVÉS', 'latin1'))).toBe('REVÉS');
  expect(textoDxf('IGNÍFUGA')).toBe('IGNÍFUGA');
});
it('una duda dice su capa y su entidad cuando las hay', () => {
  expect(lineaDuda({ motivo: 'Entidad sin soportar: MTEXT', capa: 'ROTULADOR', handle: '2A' })).toBe('Entidad sin soportar: MTEXT (capa ROTULADOR, entidad 2A)');
  expect(lineaDuda({ motivo: 'duda' })).toBe('duda');
});
