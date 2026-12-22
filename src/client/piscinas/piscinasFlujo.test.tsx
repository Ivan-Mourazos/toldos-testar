import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AR2605269, AR2605710 } from '../../piscinas/casos.ts';
import type { PedidoPiscinasGuardado, ResumenPedidoPiscinas } from '../../piscinas/flujo/tipos.ts';
import { nuevaPiscina } from '../../piscinas/pedido.ts';
import { buscarPedidos } from '../buscadorPedidos';
import { InicioProductos } from '../components/InicioProductos';
import { OrdersInbox } from '../components/OrdersInbox';
import { destinoDeEnlace } from '../enlacePedido';
import { leerPedidosDelAnio } from '../hooks/listaPedidos';
import { modelosInicio } from '../modelosInicio';
import { inboxSections, productoDe } from '../ordersInbox';
import { guardarBorradorPuertas } from '../puertas/borradoresPuertas';
import { guardarPuertas } from '../puertas/guardarPuertas';
import { SelectorProducto } from '../remolques/SelectorProducto';
import type { PedidoBandeja } from '../types';
import { EditorPiscinas } from './EditorPiscinas';
import { PedidoPiscinasDetalle } from './PedidoPiscinasDetalle';
import {
  PiscinasView,
  RUTA_PISCINAS,
  faltaParaAbrirPiscinas,
  pedidoPiscinasDesdeGuardado,
  pedidoPiscinasDesdeRps,
  pedidoPiscinasVacio,
  tieneCambiosSinGuardarPiscinas,
  type PiscinasRps,
} from './PiscinasView';

const pedidoGuardadoEjemplo = (extra: Partial<PedidoPiscinasGuardado> = {}): PedidoPiscinasGuardado => ({
  schemaVersion: 1,
  kind: 'piscinas',
  orderCode: 'AR2605269',
  numeroPedido: 'AR.26.05269',
  cabecera: { cliente: 'PISCINAS GALICIA', fecha: '2026-11-20' },
  status: 'PENDING_REVIEW',
  createdAt: '2026-11-20T08:00:00.000Z',
  updatedAt: '2026-11-25T09:15:00.000Z',
  createdBy: 'IVÁN',
  updatedBy: 'JAIME',
  reviewedAt: null,
  reviewedBy: '',
  reviewNote: '',
  production: null,
  ediciones: [{ usuario: 'JAIME', fecha: '2026-11-25T09:15:00.000Z', nota: 'Editado sin revisar' }],
  summary: {
    customer: 'PISCINAS GALICIA',
    orderDate: '2026-11-20',
    technician: 'IVÁN',
    reviewer: '',
    awnings: 1,
    ofs: ['0234567'],
    models: ['Lona piscina'],
    diagnostics: 0,
  },
  elementos: [
    {
      id: 'lona-1',
      input: {
        ...AR2605269,
        of: '0234567',
        lona: { codigo: 'REC250AZ', nombre: 'RECOVER AZUL/NEGRO', rollo: 250 },
        notas: 'Entregar antes del viernes',
        materialesAMano: { PIQUETACIN25MM4: 42 },
      },
    },
  ],
  ...extra,
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Menú, bandeja y buscador con el interruptor de piscinas apagado y encendido', () => {
  it('SelectorProducto, InicioProductos y modelosInicio ocultan Piscinas apagado y enseñan «Lona Piscina» encendido', () => {
    const apagado = renderToStaticMarkup(
      <SelectorProducto inicio producto="toldos" onChange={() => undefined} />,
    );
    expect(apagado).not.toContain('aria-label="Piscinas"');

    const encendido = renderToStaticMarkup(
      <SelectorProducto inicio piscinas producto="toldos" onChange={() => undefined} />,
    );
    expect(encendido).toContain('aria-label="Piscinas"');
    expect(encendido).toContain('data-producto="piscinas"');

    const inicioEncendido = renderToStaticMarkup(
      <InicioProductos
        producto="toldos"
        onChange={() => undefined}
        onModelo={() => undefined}
        pedidos={{}}
        puertas
        piscinas
        disabled={false}
        disponibles={[]}
      />,
    );
    expect(inicioEncendido).toContain('aria-label="Piscinas"');

    const grupos = modelosInicio('piscinas', []);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].modelos).toEqual([
      { nombre: 'Lona Piscina', valor: { producto: 'piscinas', modelo: 'lona-piscina' } },
    ]);
  });

  it('OrdersInbox oculta el filtro con piscinas apagado y lo muestra y filtra cuando está encendido', () => {
    const filaPiscina: ResumenPedidoPiscinas = {
      ...pedidoGuardadoEjemplo(),
    };
    delete (filaPiscina as Partial<PedidoPiscinasGuardado>).elementos;

    expect(productoDe(filaPiscina)).toBe('piscinas');

    const apagado = renderToStaticMarkup(
      <OrdersInbox
        pending={[]}
        history={[]}
        currentUser="IVÁN"
        pendingLoading={false}
        historyLoading={false}
        year={2026}
        onYear={() => undefined}
        onOpen={() => undefined}
        coordinaStatus={null}
      />,
    );
    expect(apagado).not.toContain('>Piscinas</button>');

    const encendido = renderToStaticMarkup(
      <OrdersInbox
        pending={[filaPiscina]}
        history={[]}
        currentUser="IVÁN"
        pendingLoading={false}
        historyLoading={false}
        year={2026}
        onYear={() => undefined}
        onOpen={() => undefined}
        coordinaStatus={null}
        piscinas
      />,
    );
    expect(encendido).toContain('>Piscinas</button>');
    expect(encendido).toContain('orders-kind-tag familia-tag is-piscinas">Piscina<');

    const filtrado = inboxSections(
      { pending: [filaPiscina], history: [] },
      { me: 'IVÁN', scope: 'all', query: '', producto: 'piscinas' },
    );
    expect(filtrado.pending).toHaveLength(1);

    const buscados = buscarPedidos('piscina', [filaPiscina as PedidoBandeja]);
    expect(buscados).toHaveLength(1);
    expect(buscados[0].producto).toBe('Piscina');
  });

  it('leerPedidosDelAnio y destinoDeEnlace no llaman a /api/piscinas si piscinas está apagado y sí cuando está encendido', async () => {
    const json = (status: number, cuerpo: unknown) =>
      new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

    const urlsApagado: string[] = [];
    await leerPedidosDelAnio(2026, async url => {
      urlsApagado.push(url);
      return json(200, { reviews: [] });
    });
    expect(urlsApagado.some(u => u.includes('/api/piscinas'))).toBe(false);

    const urlsEncendido: string[] = [];
    const lista = await leerPedidosDelAnio(2026, async url => {
      urlsEncendido.push(url);
      return url.startsWith('/api/piscinas')
        ? json(200, { reviews: [{ orderCode: 'AR2605269', kind: 'piscinas' }] })
        : json(200, { reviews: [] });
    }, { piscinas: true });
    expect(urlsEncendido).toContain('/api/piscinas/pedidos?year=2026');
    expect(lista.pedidos).toEqual([{ orderCode: 'AR2605269', kind: 'piscinas' }]);

    const enlaceApagado: string[] = [];
    expect(await destinoDeEnlace('AR2605269', async url => {
      enlaceApagado.push(url);
      return json(404, {});
    })).toBe('plantear');
    expect(enlaceApagado.some(u => u.includes('/api/piscinas'))).toBe(false);

    expect(await destinoDeEnlace('AR2605269', async url => json(url.startsWith('/api/piscinas/') ? 200 : 404, {}), { piscinas: true }))
      .toBe('revisar');
  });
});

describe('Importar de RPS, Corregir, Reutilizar y ayudas compartidas de piscinas', () => {
  it('importa lonas y deja los textos de RPS como consulta aparte, nunca en «Notas»', () => {
    const rps: PiscinasRps = {
      numero: 'AR.26.05269',
      fecha: '2026-12-20',
      cliente: { codigo: '001234', nombre: 'PISCINAS GALICIA' },
      lonas: [
        { ...nuevaPiscina(), of: '0234567', forma: { tipo: 'rectangulo', largo: 867, ancho: 467 } },
        { ...nuevaPiscina(), of: '0234568', forma: { tipo: 'rectangulo', largo: 500, ancho: 300 } },
      ],
      textos: ['LONA CUBRE PISCINA 8,67x4,67 CON REFUERZO DE 35', ''],
      avisos: ['Escribe las medidas de la hoja de la segunda lona.'],
    };

    const { pedido, textosPorId } = pedidoPiscinasDesdeRps(rps, 'AR.26.05269', '2026-12-22');
    expect(pedido.cabecera.cliente).toBe('PISCINAS GALICIA');
    expect(pedido.cabecera.fecha).toBe('2026-12-20');
    expect(pedido.elementos).toHaveLength(2);
    expect(pedido.elementos[0].input.notas).toBe('');
    expect(textosPorId['lona-1']).toBe('LONA CUBRE PISCINA 8,67x4,67 CON REFUERZO DE 35');
    expect(textosPorId['lona-2']).toBeUndefined();

    const html = renderToStaticMarkup(
      <EditorPiscinas
        pedido={pedido}
        cabecera={pedido.cabecera}
        tecnico="IVÁN"
        lonas={[]}
        textosRps={textosPorId}
        onChange={() => undefined}
      />,
    );
    expect(html).toContain('Texto del pedido en RPS');
    expect(html).toContain('LONA CUBRE PISCINA 8,67x4,67 CON REFUERZO DE 35');
    expect(html).toMatch(/<textarea[^>]*id="[^"]*-notas"[^>]*><\/textarea>/);
  });

  it('«Corregir» conserva la fecha original y «Reutilizar datos» pone la fecha de hoy sin mutar el guardado', () => {
    const guardado = pedidoGuardadoEjemplo();
    const corregir = pedidoPiscinasDesdeGuardado(guardado, 'corregir', '2026-12-22');
    expect(corregir.orderCode).toBe('AR.26.05269');
    expect(corregir.cabecera.fecha).toBe('2026-11-20');
    expect(corregir.elementos[0].input).not.toBe(guardado.elementos[0].input);

    const reutilizar = pedidoPiscinasDesdeGuardado(guardado, 'reutilizar', '2026-12-22');
    expect(reutilizar.cabecera.fecha).toBe('2026-12-22');
    expect(reutilizar.elementos[0].input).toEqual(guardado.elementos[0].input);

    expect(tieneCambiosSinGuardarPiscinas(corregir, JSON.stringify(corregir))).toBe(false);
    expect(tieneCambiosSinGuardarPiscinas({ ...corregir, orderCode: 'AR.26.09999' }, JSON.stringify(corregir))).toBe(true);
    expect(faltaParaAbrirPiscinas(pedidoPiscinasVacio())).toBe('Falta el número de pedido');
    expect(faltaParaAbrirPiscinas(corregir)).toBeNull();
  });

  it('reutiliza guardarPuertas y guardarBorradorPuertas apuntando a /api/piscinas', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ ok: true, review: pedidoGuardadoEjemplo() }), { status: 200 });
    }));

    const pedido = pedidoPiscinasDesdeGuardado(pedidoGuardadoEjemplo(), 'corregir', '2026-12-22');
    const guardado = await guardarPuertas({
      pedido,
      usuario: 'IVÁN',
      enEdicion: true,
      preguntar: async () => 'confirm',
      notify: () => undefined,
      rutaBase: RUTA_PISCINAS,
    });
    expect(guardado.ok).toBe(true);
    expect(urls[0]).toBe('/api/piscinas/pedidos/AR.26.05269/guardar-registro');

    const borrador = await guardarBorradorPuertas({
      numero: 'AR.26.05269',
      pedido,
      usuario: 'IVÁN',
      confirmar: async () => 'confirm',
      rutaBase: `${RUTA_PISCINAS}/borradores`,
      pedir: async url => {
        urls.push(url);
        return new Response(JSON.stringify({ ok: true, borrador: { orderCode: 'AR2605269' } }), { status: 200 });
      },
    });
    expect(borrador.ok).toBe(true);
    expect(urls[1]).toBe('/api/piscinas/borradores/AR.26.05269');
  });

  it('PiscinasView pinta la cabecera de pedido, «Traer de RPS», acciones y la ficha de piscina', () => {
    const html = renderToStaticMarkup(
      <PiscinasView
        activo
        onResumenChange={() => undefined}
        usuario="IVÁN"
        notify={() => undefined}
        askForConfirmation={async () => 'cancel'}
        lonasIniciales={[]}
      />,
    );
    expect(html).toContain('Número de pedido');
    expect(html).toContain('Traer de RPS');
    expect(html).toContain('Vista previa');
    expect(html).toContain('Abrir corte');
    expect(html).toContain('Guardar');
    expect(html).toContain('LONA A');
    expect(html).toContain('Lona y medidas');
  });
});

describe('PedidoPiscinasDetalle en solo lectura', () => {
  it('muestra cabecera, Editar, datos de cada lona en solo lectura (medidas, amarre, extras y materiales) y gestión', () => {
    const html = renderToStaticMarkup(
      <PedidoPiscinasDetalle
        pedidoInicial={pedidoGuardadoEjemplo()}
        orderCode="AR2605269"
        refreshKey={0}
        currentUser="JAIME"
        onBack={() => undefined}
        onCorregir={() => undefined}
        onReutilizar={() => undefined}
        onChanged={() => undefined}
        onToast={() => undefined}
        onConfirm={async () => 'cancel'}
      />,
    );
    expect(html).toContain('Lona Piscina');
    expect(html).toContain('Editar');
    expect(html).toContain('Editado por Jaime el 25/11');
    expect(html).toContain('Marcar como terminado');
    expect(html).toContain('Enviar a la papelera');
    expect(html).toContain('867 × 467 cm');
    expect(html).toContain('RECOVER AZUL/NEGRO');
    expect(html).toContain('Refuerzo');
    expect(html).toContain('35 cm');
    expect(html).toContain('Entregar antes del viernes');
    expect(html).toContain('Materiales');
    expect(html).toContain('PIQUETACIN25MM4,');
    expect(html).toContain('planteamiento-pedido');
    // Solo lectura: no hay inputs editables dentro del planteamiento.
    expect(html).not.toContain('<textarea');
  });

  it('pinta polígonos y estado «Terminado sin generar» con «Volver a pendiente» y sin «Pasar a producción»', () => {
    const conPoligono = pedidoGuardadoEjemplo({
      status: 'TERMINADO_SIN_GENERAR',
      terminadoSinGenerar: { usuario: 'JAIME', fecha: '2026-11-25T10:00:00.000Z', estadoAnterior: 'PENDING_REVIEW' },
      elementos: [
        {
          id: 'lona-1',
          input: {
            ...AR2605710,
            of: '0234569',
            lona: { codigo: 'REC250AZ', nombre: 'RECOVER AZUL/NEGRO', rollo: 250 },
            amarre: { tipo: 'goma', distancia: 50, diametro: 8, metros: 32.5, ganchos: 44 },
          },
        },
      ],
    });
    const html = renderToStaticMarkup(
      <PedidoPiscinasDetalle
        pedidoInicial={conPoligono}
        orderCode="AR2605269"
        refreshKey={0}
        currentUser="JAIME"
        onBack={() => undefined}
        onCorregir={() => undefined}
        onReutilizar={() => undefined}
        onChanged={() => undefined}
        onToast={() => undefined}
        onConfirm={async () => 'cancel'}
      />,
    );
    expect(html).toContain('Terminado sin generar');
    expect(html).toContain('Volver a pendiente');
    expect(html).not.toContain('Pasar a producción');
    expect(html).toContain('Polígono de 6 lados');
    expect(html).toContain('497,64');
    expect(html).toContain('32,5 m');
    expect(html).toContain('Resérvalo a mano en RPS.');
  });
});
