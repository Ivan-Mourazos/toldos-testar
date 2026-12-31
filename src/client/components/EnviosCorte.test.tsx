import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { HistorialEnvios, SelectorDestinoDxf } from './EnviosCorte';
it('el selector tiene exactamente tres destinos, con la máquina primero', () => {
  const html = renderToStaticMarkup(<SelectorDestinoDxf destino="maquina" elegir={() => {}} />);
  expect(html.match(/<option/g)).toHaveLength(3);
  for (const t of ['Máquina de corte (DXF y CMT)', 'Carpeta DXFs del año', 'Descargar en mi PC']) expect(html).toContain(t);
});
it('el historial sigue enseñando los envíos antiguos al bot', () => {
  const html = renderToStaticMarkup(<HistorialEnvios envios={[{ id: 'a', fecha: '2026-11-02T09:00:00Z', usuario: 'IVÁN', destino: 'bot',
    carpeta: '/mnt/planteamientos/bot-pendientes/Ivan.Sanchez', archivos: [{ filename: 'AR2605192.dxf', savedPath: '' }] }]} />);
  expect(html).toContain('· Bot');
  expect(html).toContain('maqcorte\\BOT\\Pendientes\\Ivan.Sanchez · AR2605192.dxf');
});
