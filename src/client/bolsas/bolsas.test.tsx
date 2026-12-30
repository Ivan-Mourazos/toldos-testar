import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PedidoBolsasGuardado } from '../../bolsas/flujo/tipos.ts';
import { AZUL_EUROPA } from '../../bolsas/lonas.ts';
import { nuevaBolsa } from '../../bolsas/revisar.ts';
import { idEstado } from '../components/InicioProductos';
import { modelosInicio } from '../modelosInicio';
import { productoDe } from '../ordersInbox';
import { BolsasView, faltaParaAbrirBolsas, pedidoBolsasDesdeRps, pedidoBolsasVacio, type PedidoRpsBolsas } from './BolsasView';
import { EditorBolsas } from './EditorBolsas';
import { PedidoBolsasDetalle } from './PedidoBolsasDetalle';
import { VistaBolsas } from './VistaBolsas';

const bolsa = (cambios = {}) => ({ ...nuevaBolsa(), of: '0235126', articulo: 'CAC45CM45CM', ...cambios });
const rps: PedidoRpsBolsas = { numero: 'AR.26.06156', fecha: '2026-12-01', cliente: { codigo: '1', nombre: 'ACCIONA' }, avisos: [],
  bolsas: [bolsa({ patron: 'reforzado' }), bolsa({ patron: 'reforzado', articulo: 'BR260X40:55CM' })],
  fuera: [{ articulo: 'TRAMEX', cantidad: 1, descripcion: 'LONA', of: '0235137' }], patron: { patron: 'reforzado', motivo: 'Cliente Acciona' } };
const pedido = pedidoBolsasDesdeRps(rps, 'AR2606156');
const editor = (p = pedido, deRps: React.ComponentProps<typeof EditorBolsas>['deRps'] = rps) => renderToStaticMarkup(
  <EditorBolsas pedido={p} cabecera={p.cabecera} tecnico="IVÁN" lonas={[AZUL_EUROPA]} deRps={deRps} empezado onChange={() => {}} />);

it('Bolsas se abre desde Estándar y conserva sus dudas y su sitio en la bandeja', () => {
  const [opcion] = modelosInicio('estandar', [], 'bolsas')[0].modelos;
  expect(opcion).toMatchObject({ valor: { producto: 'bolsas' } });
  expect(idEstado(opcion)).toBe('estandar:bolsas');
  expect(productoDe({ kind: 'bolsas' })).toBe('bolsas');
});

describe('editor', () => {
  it('una fila por bolsa, con su medida, y lo que no es bolsa aparte', () => {
    const html = editor();
    expect(html).toContain('Ø45 × 45');
    expect(html).toContain('60 × 40 × 55');
    expect(html).toContain('No son bolsas');
    expect(html).toContain('TRAMEX');
  });
  it('dice por qué ese patrón y, si se cambia, cuál salía del pedido', () => {
    expect(editor()).toContain('Cliente Acciona. En las BR2 y BR4 no cambia nada.');
    const cambiado = { ...pedido, elementos: pedido.elementos.map(e => ({ ...e, input: { ...e.input, patron: 'normal' as const } })) };
    expect(editor(cambiado)).toContain('Cambiado a mano. Por el pedido sería reforzado: cliente Acciona.');
    expect(editor(pedido, null)).toContain('Reforzado, solo para EROM y Acciona.');
  });
});

it('dice lo que falta para abrir el corte', () => {
  const de = (cambios: object) => faltaParaAbrirBolsas({ orderCode: 'AR2606156', elementos: [{ id: 'a', input: bolsa(cambios) }] });
  expect(faltaParaAbrirBolsas(pedidoBolsasVacio())).toBe('Falta el número de pedido');
  expect(de({ of: '' })).toBe('Falta la OF de alguna bolsa');
  expect(de({ cantidad: 0 })).toBe('Falta la cantidad de alguna bolsa');
  expect(de({ articulo: 'CAC' })).toBe('Bolsa A: elige la medida.');
  expect(de({ articulo: 'BR250X35:50CM' })).toContain('marcas');
  expect(de({})).toBeNull();
});

it('la vista enseña los metros de cada rollo y avisa mientras calcula', () => {
  const vista = { datos: { hojas: [{ id: 'a', svg: '<svg/>' }], avisos: [], rollos: [{ titulo: 'CORDURA', ancho: 1.6, largo: 2.345, corte: 'M0 0L1 1', marcas: '', letras: [] }] }, cargando: true, error: null, reintentar: () => {} };
  const html = renderToStaticMarkup(<VistaBolsas vista={vista} hoja="<svg/>" letra="A" titulo="CAC45H45" />);
  expect(html).toContain('Hoja A · CAC45H45');
  expect(html).toMatch(/CORDURA<\/dt><dd>2,3[45] m/);
  expect(html).toContain('Calculando el corte…');
});

it('la pantalla vacía y la ficha del pedido guardado se pintan', () => {
  const nada = () => {}, preguntar = vi.fn();
  expect(renderToStaticMarkup(<BolsasView activo onResumenChange={nada} usuario="IVÁN" notify={nada} askForConfirmation={preguntar} />)).toContain('Número de pedido de bolsas');
  const guardado = { ...pedido, numeroPedido: 'AR.26.06156', status: 'PENDING_REVIEW', createdAt: '2026-12-01T08:00:00Z', updatedAt: '2026-12-01T08:00:00Z', createdBy: 'IVÁN', reviewedAt: null, reviewedBy: '', reviewNote: '', production: null,
    summary: { customer: 'ACCIONA', orderDate: '2026-12-01', technician: 'IVÁN', reviewer: '', awnings: 2, ofs: ['0235126'], models: ['Bolsa de elevación'], diagnostics: 0 } } as PedidoBolsasGuardado;
  const html = renderToStaticMarkup(<PedidoBolsasDetalle pedidoInicial={guardado} orderCode={guardado.orderCode} refreshKey={0} currentUser="IVÁN" onBack={nada} onCorregir={nada} onReutilizar={nada}
    onChanged={nada} onToast={nada} onConfirm={preguntar} />);
  expect(html).toContain('CAC Ø45 × 45');
  expect(html).toContain('ANILLAS');
  expect(html).not.toContain('%%C');
});
