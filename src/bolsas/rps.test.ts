import { expect, it } from 'vitest';
import { lonasBolsa } from './lonas.ts';
import { bolsasDesdeRps } from './rps.ts';

const linea = (articulo: string, cantidad: number, comentario: string, of = '0235133') => ({ articulo, cantidad, descripcion: articulo, comentario, of });
const AZUL = 'LONA POLIESTER RECUBIERTO DE PVC DE 900 G/M², EN COLOR AZUL 941CON BASE';

it('AR2606156: cuatro bolsas reforzadas y la TRAMEX, fuera del corte', () => {
  const r = bolsasDesdeRps([linea('CAC45CM45CM', 1, `SU PEDIDO Nº 3102353261 ${AZUL}`), linea('CAC45CM50CM', 8, AZUL), linea('BN30CM100CM', 1, AZUL),
    linea('BR260X40:55CM', 1, AZUL), linea('TRAMEX', 1, 'PVC 580 COLOR ROJO', '0235137')], 'ACCIONA GENERACION RENOVABLE S.A.');
  expect(r.bolsas.map(b => [b.articulo, b.cantidad, b.patron, b.lona.codigo])).toEqual([['CAC45CM45CM', 1, 'reforzado', 'LAC900AZEUP300'],
    ['CAC45CM50CM', 8, 'reforzado', 'LAC900AZEUP300'], ['BN30CM100CM', 1, 'reforzado', 'LAC900AZEUP300'], ['BR260X40:55CM', 1, 'reforzado', 'LAC900AZEUP300']]);
  expect(r.fuera).toEqual([{ articulo: 'TRAMEX', cantidad: 1, descripcion: 'TRAMEX', of: '0235137' }]);
  expect(r.patron.motivo).toBe('Pedido de Acciona nº 3102353261');
});

it('AR2606170: el azul sin código es Azul Europa y Batic va normal', () => {
  const r = bolsasDesdeRps([linea('CAC30CM50CM', 15, 'SU PEDIDO Nº P1647-26 EN COLOR AZUL CON BASE DE TABLERO DM')], 'BATIC SYSTEM S.L');
  expect(r.bolsas).toMatchObject([{ patron: 'normal', cantidad: 15, lona: { codigo: 'LAC900AZEUP300', nombre: 'AZUL EUROPA 941' } }]);
  expect(r.avisos).toEqual([]);
});

it('el azul 5002 es otra lona, y los demás colores se eligen a mano', () => {
  const lona = (texto: string) => bolsasDesdeRps([linea('BR260X30:55CM', 1, texto)], 'X');
  expect(lona('COLOR AZUL 5002').bolsas[0].lona.codigo).toBe('PANAMAAZ02P300');
  expect(lona('COLOR AZUL CLARO')).toMatchObject({ bolsas: [{ lona: { codigo: '' } }], avisos: ['BR2-60X30H55: el pedido pide color AZUL CLARO.'] });
  expect(lona('CON ASAS').avisos).toEqual(['BR2-60X30H55: el pedido no dice el color.']);
  const naranja = lona('900 GR/M² COLOR NARANJA INCLUYE ASAS');
  expect(naranja.bolsas[0].lona).toEqual({ codigo: '', nombre: '' });
  expect(naranja.avisos).toEqual(['BR2-60X30H55: el pedido pide color NARANJA.']);
});

it('una cantidad rara se avisa', () => {
  const r = bolsasDesdeRps([linea('CAC30CM50CM', 1.5, AZUL)], 'X');
  expect(r.bolsas[0].cantidad).toBe(1);
  expect(r.avisos).toEqual(['CAC30H50: el pedido pone 1,5 unidades. Revisa la cantidad.']);
});

it('de RPS solo salen las lonas de 900 g en rollo de 3 m', () => {
  expect(lonasBolsa([{ code: 'LAC900AZEUP300', description: 'LONA LAC900 2L 900G :AZUL EUROPA 941 :300AN' }, { code: 'PANAMAAZ02P300', description: 'LONA PANAMA 900 :AZUL RAL5002 :300 AN' },
    { code: 'PANAMA', description: 'LONA PANAMA 900' }, { code: 'LO2ª9NEGRP300', description: 'LONA 2ª CALIDAD 900 GR :NEGRO :300 AN' }, { code: 'VIPFRNE05P250', description: 'LONA VIP-FR' }]))
    .toEqual([{ codigo: 'LAC900AZEUP300', nombre: 'AZUL EUROPA 941' }, { codigo: 'PANAMAAZ02P300', nombre: 'PANAMA AZUL RAL5002' }]);
});
