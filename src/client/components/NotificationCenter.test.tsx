import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { duracionAviso, NotificationCenter, partirAviso } from './NotificationCenter';
import { empezarTarea } from '../tareas';

vi.mock('react-dom', async importOriginal => ({
  ...await importOriginal<typeof import('react-dom')>(),
  createPortal: (children: React.ReactNode) => children,
}));
type Props = React.ComponentProps<typeof NotificationCenter>;
const pintar = (toasts: Props['toasts'] = [], dialog: Props['dialog'] = null) => renderToStaticMarkup(
  <NotificationCenter toasts={toasts} dialog={dialog} onDismissToast={vi.fn()} onResolveDialog={vi.fn()} />);

beforeEach(() => { vi.stubGlobal('document', { body: {} }); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('título del aviso', () => {
  it('la primera frase hace de título y el resto queda debajo', () => {
    expect(partirAviso('Borrador guardado. Lo tienes en Pedidos.', 'success')).toEqual({ title: 'Borrador guardado', message: 'Lo tienes en Pedidos.' });
    expect(partirAviso('Falta el ancho: ponlo en la ficha', 'error')).toEqual({ title: 'Falta el ancho', message: 'Ponlo en la ficha' });
  });
  it('no corta por el punto de un pedido ni de un archivo', () => {
    expect(partirAviso('Guardado AR.26.04286 y su plano.dwg', 'success')).toEqual({ title: 'Guardado AR.26.04286 y su plano.dwg', message: '' });
  });
  it('si la frase es muy larga o muy corta, sale el título de siempre y el aviso entero', () => {
    const larga = 'a'.repeat(80) + '. Fin.';
    expect(partirAviso(larga, 'error')).toEqual({ title: 'No se ha podido hacer', message: larga });
    expect(partirAviso('Listo.', 'success')).toEqual({ title: 'Hecho', message: 'Listo.' });
  });
});

it('el aviso dura lo que se tarda en leerlo, con un mínimo y un tope', () => {
  expect(duracionAviso('success', 'Guardado')).toBe(4500);
  expect(duracionAviso('error', 'No se ha podido')).toBe(8000);
  expect(duracionAviso('warning', 'x'.repeat(100), ['y'.repeat(50)])).toBe(10750);
  expect(duracionAviso('info', 'x'.repeat(900))).toBe(16000);
});

it('enseña lo que se está haciendo mientras dura y lo quita al terminar', () => {
  const terminar = empezarTarea('Generando el PDF', 'AR2606153');
  const html = pintar();
  expect(html).toContain('<strong>Generando el PDF…</strong><span>AR2606153</span>');
  expect(html).toContain('role="status"');
  expect(html).toContain('rueda-tarea');
  terminar();
  expect(pintar()).not.toContain('Generando el PDF');
});

it('un aviso largo sale recortado con «Ver todo»; uno corto, no', () => {
  const aviso = { id: 1, tone: 'warning' as const, title: 'Atención', duration: 0 };
  expect(pintar([{ ...aviso, message: 'x'.repeat(200) }])).toContain('Ver todo');
  expect(pintar([{ ...aviso, message: '', details: ['a', 'b', 'c', 'd'] }])).toContain('Ver todo');
  expect(pintar([{ ...aviso, message: 'Corto.', details: ['a'] }])).not.toContain('Ver todo');
});

it('la pregunta enseña cada archivo con lo que es', () => {
  const html = pintar([], { id: 1, title: '¿Sustituir la entrega 10?', message: 'Se cambian estos PDF.',
    details: [{ texto: 'AR2606153-10.pdf', nota: 'Hoja del pedido, en Planteamientos' }, 'OF 0235072'] });
  expect(html).toContain('<span class="confirmation-archivo">AR2606153-10.pdf</span><small>Hoja del pedido, en Planteamientos</small>');
  expect(html).toContain('<li>OF 0235072</li>');
});
