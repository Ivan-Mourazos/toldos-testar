import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OpcionesEntrega, preguntaSustituir, type CatalogoEntregas } from './DestinoEntrega';
it('muestra históricos, datos conocidos y el destino recomendado sin generar', () => {
  const html = renderToStaticMarkup(<OpcionesEntrega datos={{ siguiente: 12, recomendado: { numero: 10, modo: 'sustituir' }, pasos: [], existentes: [
    { numero: 10, fecha: '2026-11-06', ofs: ['0230001'], modelos: ['PUERTAENR'], origen: 'Web', archivos: [] },
    { numero: 11, ofs: [], origen: 'Excel antiguo', archivos: [] },
  ] }} destino={{ numero: 10, modo: 'sustituir' }} elegir={() => {}} />);
  expect(html).toContain('Nuevo: -12');
  expect(html).toContain('Sustituir -10');
  expect(html).toContain('0230001');
  expect(html).toContain('PUERTAENR');
  expect(html).toContain('Excel antiguo');
  expect(html.match(/checked=""/g)).toHaveLength(1);
});

it('al corregir solo habilita sustituir el mismo número', () => {
  const html = renderToStaticMarkup(<OpcionesEntrega datos={{ siguiente: 12,
    recomendado: { numero: 10, modo: 'sustituir' }, pasos: [{ numero: 10, modo: 'sustituir', ofs: ['0230001'] }],
    existentes: [10, 11].map(numero => ({ numero, ofs: [], origen: 'Web', archivos: [] })),
  }} destino={{ numero: 10, modo: 'sustituir' }} elegir={() => {}} />);
  expect(html.match(/disabled=""/g)).toHaveLength(2);
  expect(html).toContain('mismo número');
});

describe('la pregunta de sustituir una entrega', () => {
  const datos = (mas: Partial<CatalogoEntregas> = {}, existente = {}): CatalogoEntregas => ({ siguiente: 11, recomendado: { numero: 10, modo: 'sustituir' }, pasos: [],
    existentes: [{ numero: 10, ofs: [], origen: 'Web', archivos: [{ filename: 'AR2606153-10.pdf' }], ...existente }], ...mas });

  it('dice los PDF que se cambian con su nombre real, y no habla del plano ni del DXF', () => {
    const pregunta = preguntaSustituir(datos({}, { archivos: ['AR2606153-10.pdf', 'AR2606153.pdf', 'AR2606153.dwg'].map(filename => ({ filename })) }), 'AR2606153', 10, true);
    const archivos = pregunta.details!.map(d => typeof d === 'string' ? d : d.texto);
    expect(archivos).toEqual(['AR2606153-10.pdf', 'AR2606153.pdf']);
    expect(pregunta.title).toBe('¿Sustituir la entrega 10?');
    expect(pregunta.message).toBe('Se cambian solo estos PDF. El plano y el corte no se tocan.');
  });
  it('las reservas de RPS solo salen en toldos y al pasar a producción', () => {
    expect(preguntaSustituir(datos({ entregaCorte: 10 }), 'AR2606153', 10, false).message).toContain('reservas de RPS');
    expect(preguntaSustituir(datos({ entregaCorte: 10 }), 'AR2606153', 10, true).message).not.toContain('reservas');
    expect(preguntaSustituir(datos(), 'AR2606153', 10, false).message).toBe('Se cambian estos PDF.');
  });
  it('avisa del PDF guardado a mano y del corte de otra entrega', () => {
    const { message } = preguntaSustituir(datos({ entregaCorte: 11 }, { pdfManualReciente: true }), 'AR2606153', 10, false);
    expect(message).toContain('se guardó hoy a mano');
    expect(message).toContain('El corte preparado es de la entrega 11');
  });
});
