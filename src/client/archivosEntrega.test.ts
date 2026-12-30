import { expect, it } from 'vitest';
import { pdfDeLaEntrega } from './archivosEntrega';

it('AR2606153: solo los dos PDF, sin nombres que no existen ni el DWG', () => {
  expect(pdfDeLaEntrega('AR2606153', 10, [{ filename: 'AR2606153-10.pdf' }, { filename: 'AR2606153.pdf' }, { filename: 'AR2606153.dwg' }])).toEqual([
    { texto: 'AR2606153-10.pdf', nota: 'Hoja del pedido, en Planteamientos' },
    { texto: 'AR2606153.pdf', nota: 'La misma hoja, en Oficina Tecnica/2026' },
  ]);
});

it('si en la carpeta está con puntos, se dice ese nombre y no se repite', () => {
  expect(pdfDeLaEntrega('AR2605256', 1, [{ filename: 'AR.26.05256-1.pdf' }]).map(d => d.texto)).toEqual(['AR.26.05256-1.pdf']);
});

it('las reservas y la estructura no cuentan como PDF del pedido', () => {
  expect(pdfDeLaEntrega('AR2605256', 2, [{ filename: '0230001.xls' }, { filename: 'AR2605256-2.pdf' }, { filename: 'AR2605256-2 (estructura).pdf' }])).toHaveLength(1);
});

it('con el pedido sin generar también dice la copia del año, que se escribe a la vez', () => {
  expect(pdfDeLaEntrega('AR2606153', 10, [{ filename: 'AR2606153-10.pdf' }], 'AR2606153.pdf').map(d => d.texto)).toEqual(['AR2606153-10.pdf', 'AR2606153.pdf']);
  expect(pdfDeLaEntrega('AR2606153', 11, [], 'AR2606153-11.pdf')).toEqual([
    { texto: 'AR2606153-11.pdf', nota: 'Hoja del pedido, en Planteamientos y en Oficina Tecnica/2026' }]);
});
