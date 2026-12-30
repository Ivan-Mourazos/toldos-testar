import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PedidoBandeja } from '../types';
import type { ResumenBorrador } from '../../borradores/tipos.ts';
import { OrdersInbox } from './OrdersInbox';

const fila = (orderCode: string, extra: Record<string, unknown> = {}) => ({
  orderCode, status: 'PENDING_REVIEW', updatedAt: '2026-10-01T09:00:00Z', reviewNote: '',
  summary: { customer: 'Cliente', technician: 'IVÁN', ofs: ['0231780'], models: ['ARZUA PRO'], awnings: 1, reviewer: '', orderDate: '', diagnostics: 0 },
  ...extra,
}) as unknown as PedidoBandeja;

describe('Pedidos con toldos y remolques', () => {
  it('la OF pasada de toldos se muestra aprobada en su chip', () => {
    const review = fila('AR2600096', { summary: { customer: 'Cliente', models: ['GALICIA'], ofs: ['0231780'], awnings: 1,
      awningList: [{ letter: 'A', of: '0231780', model: 'GALICIA', state: 'ok', notes: [] }] } });
    const html = renderToStaticMarkup(<OrdersInbox pending={[review]} history={[]} currentUser="IVÁN" pendingLoading={false}
      historyLoading={false} year={2026} onYear={() => undefined} onOpen={() => undefined}
      coordinaStatus={{ disponible: true, ofs: { '0231780': { estado: 'pasada', revisor: 'jaime' } } }} />);
    expect(html).toContain('aria-label="aprobada en CoordinaOT"');
    expect(html).not.toContain('aria-label="en revisión en CoordinaOT"');
  });
  it('cada fila con su etiqueta, el filtro de tipo y la columna «Elementos»', () => {
    const html = renderToStaticMarkup(
      <OrdersInbox
        pending={[fila('AR2601'), fila('AR2602', { kind: 'remolques', summary: { customer: 'Talleres', technician: 'IVÁN', ofs: ['0231781'], models: ['Recto'], awnings: 1, reviewer: '', orderDate: '', diagnostics: 0 } })]}
        history={[]} currentUser="IVÁN" pendingLoading={false} historyLoading={false} year={2026}
        onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null}
      />,
    );
    expect(html).toContain('aria-label="Qué tipo de pedidos"');
    expect(html).toMatch(/>Todos<\/button>.*>Toldos<\/button>.*>Remolques<\/button>/);
    expect(html).toContain('orders-kind-tag familia-tag is-toldos">Toldo<');
    expect(html).toContain('orders-kind-tag familia-tag is-remolques">Remolque<');
    expect(html).toContain('orders-model-tag familia-tag is-nombre is-remolques" title="Recto">Recto<');
    expect(html).toContain('<span>Autor</span><span>Fecha</span><span>Elementos</span>');
  });

  it('con las puertas en pausa no sale el filtro de puertas', () => {
    const pintar = (puertas?: boolean) => renderToStaticMarkup(
      <OrdersInbox pending={[fila('AR2601')]} history={[]} currentUser="IVÁN" pendingLoading={false} historyLoading={false} year={2026}
        onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null} puertas={puertas} />,
    );
    expect(pintar()).toContain('>Puertas</button>');
    expect(pintar(false)).not.toContain('>Puertas</button>');
    expect(pintar(false)).toMatch(/>Todos<\/button>.*>Toldos<\/button>.*>Remolques<\/button>/);
  });

  it('los modelos van en una línea: el primero y «+N» con todos en el título', () => {
    const html = renderToStaticMarkup(
      <OrdersInbox
        pending={[fila('AR2603', { kind: 'remolques', summary: { customer: 'Talleres', technician: 'IVÁN', ofs: ['0231782'], models: ['Arquillado con aguas', 'Recto', 'Arquillado con aguas', 'Con chaflán'], awnings: 4, reviewer: '', orderDate: '', diagnostics: 0 } })]}
        history={[]} currentUser="IVÁN" pendingLoading={false} historyLoading={false} year={2026}
        onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null}
      />,
    );
    expect(html).toContain('title="Arquillado con aguas">Arquillado con aguas<');
    expect(html).not.toContain('title="Recto">Recto<');
    expect(html).toMatch(/title="Arquillado con aguas\nRecto\nCon chaflán">\+2</);
  });

  it('los borradores van encima de «Por revisar», con su etiqueta, y no cuentan como pendientes', () => {
    const borrador = {
      schemaVersion: 1, kind: 'remolques', orderCode: 'AR2609', numeroPedido: 'AR.26.09', savedBy: 'JAIME',
      createdAt: '2026-10-01T08:00:00Z', updatedAt: '2026-10-01T09:00:00Z',
      summary: { customer: 'Talleres', orderDate: '2026-10-01', elementos: 2, models: ['Recto'] },
    } as ResumenBorrador;
    const html = renderToStaticMarkup(
      <OrdersInbox
        pending={[fila('AR2601')]} history={[]} borradores={[borrador]} currentUser="IVÁN" pendingLoading={false} historyLoading={false} year={2026}
        onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null}
        onSeguirBorrador={() => undefined} onDescartarBorrador={() => undefined}
      />,
    );
    expect(html.indexOf('aria-label="Borradores: 1"')).toBeGreaterThan(-1);
    expect(html.indexOf('aria-label="Borradores: 1"')).toBeLessThan(html.indexOf('Por revisar'));
    expect(html).toContain('orders-borrador-tag">Borrador<');
    expect(html).toContain('orders-kind-tag familia-tag is-remolques">Remolque<');
    // React separa con <!-- --> los textos seguidos: «2», « » y «elementos».
    expect(html).toMatch(/2(<!-- -->)? (<!-- -->)?elementos/);
    expect(html).toMatch(/Todo el equipo (<!-- -->)?1</);
    // Una sola cabecera de columnas para borradores y pendientes.
    expect(html.match(/class="orders-columns"/g)).toHaveLength(1);
  });

  it('sin borradores no sale el apartado', () => {
    const html = renderToStaticMarkup(
      <OrdersInbox pending={[fila('AR2601')]} history={[]} currentUser="IVÁN" pendingLoading={false} historyLoading={false} year={2026}
        onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null} />,
    );
    expect(html).not.toContain('Borradores');
  });

  it('«Buscar remolques» en la barra de «Generados», solo si Pedidos lo ofrece', () => {
    const pintar = (onBuscarRemolques?: () => void) => renderToStaticMarkup(
      <OrdersInbox
        pending={[]} history={[]} currentUser="IVÁN" pendingLoading={false} historyLoading={false} year={2026}
        onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null} onBuscarRemolques={onBuscarRemolques}
      />,
    );
    // Iván, 02/10/2026: en la barra de filtros, detrás de «Pedidos de», no en «Generados».
    expect(pintar(() => undefined)).toMatch(/aria-label="Qué tipo de pedidos".*orders-buscar-remolques.*Buscar remolques<\/button>.*<h2>Generados hoy<\/h2>/);
    expect(pintar()).not.toContain('Buscar remolques');
  });

  it('el número del pedido es un botón que lo abre, como en CoordinaOT; el del borrador lo sigue', () => {
    const borrador = {
      schemaVersion: 1, kind: 'toldos', orderCode: 'AR2609', numeroPedido: 'AR.26.09', savedBy: 'JAIME',
      createdAt: '2026-10-01T08:00:00Z', updatedAt: '2026-10-01T09:00:00Z',
      summary: { customer: 'Cliente', orderDate: '2026-10-01', elementos: 1, models: ['ARZUA PRO'] },
    } as ResumenBorrador;
    const html = renderToStaticMarkup(
      <OrdersInbox
        pending={[fila('AR2601')]} history={[]} borradores={[borrador]} currentUser="IVÁN" pendingLoading={false} historyLoading={false} year={2026}
        onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null}
        onSeguirBorrador={() => undefined} onDescartarBorrador={() => undefined}
      />,
    );
    expect(html).toContain('<button type="button" class="orders-code" title="Abrir el pedido">AR2601</button>');
    expect(html).toContain('<button type="button" class="orders-code" title="Seguir con el borrador">AR2609</button>');
  });
});

describe('Pedidos: lo de hoy; Historial: los generados por meses', () => {
  const generado = (orderCode: string, updatedAt: Date) => fila(orderCode, { status: 'PRODUCED', updatedAt: updatedAt.toISOString() });
  const hoy = new Date();
  const historia = [generado('AR2600001', hoy), generado('AR2600002', new Date(2026, 9, 20, 9)), generado('AR2600003', new Date(2026, 7, 1, 9))];
  const pintar = (modo?: 'pedidos' | 'historial') => renderToStaticMarkup(<OrdersInbox modo={modo} pending={[]} history={historia} currentUser="IVÁN" pendingLoading={false}
    historyLoading={false} year={2026} onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null} onIrHistorial={() => undefined} />);

  it('Pedidos enseña solo lo generado hoy, sin buscador propio, y lleva al historial', () => {
    const html = pintar();
    expect(html).toContain('Generados hoy');
    expect(html).toContain('AR2600001');
    expect(html).not.toContain('AR2600002');
    expect(html).toContain('Ver historial');
    expect(html).not.toContain('aria-label="Buscar pedidos"');
  });

  it('Historial enseña el último mes y ofrece el anterior que tenga pedidos', () => {
    const html = renderToStaticMarkup(<OrdersInbox modo="historial" pending={[]} currentUser="IVÁN" pendingLoading={false} historyLoading={false} year={2026}
      onYear={() => undefined} onOpen={() => undefined} coordinaStatus={null}
      history={[generado('AR2600002', new Date(2026, 9, 20, 9)), generado('AR2600003', new Date(2026, 7, 1, 9))]} />);
    expect(html).toContain('Octubre 2026');
    expect(html).toContain('AR2600002');
    expect(html).not.toContain('AR2600003');
    expect(html).toContain('Ver Agosto 2026');
    expect(html).toContain('aria-label="Filtrar el historial"');
    expect(html).not.toContain('Pendientes de');
  });
});
