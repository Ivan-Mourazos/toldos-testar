import React, { useEffect, useState } from 'react';
import { awningLetter } from '../../domain/awningCompleteness.js';
import type { FichaBolsa, LonaBolsa, PedidoBolsas } from '../../bolsas/ficha.ts';
import type { CabeceraBolsasPedido, PedidoBolsasGuardado, RespuestaLonasBolsa, RespuestaPedidoRpsBolsas } from '../../bolsas/flujo/tipos.ts';
import { LONAS_SEMILLA } from '../../bolsas/lonas.ts';
import { nuevaBolsa, revisarBolsa, sinOf } from '../../bolsas/revisar.ts';
import type { BolsasRps } from '../../bolsas/rps.ts';
import { todayIso } from '../constants';
import { pedidoValido } from '../flujoCorteDwg';
import { PantallaProducto, type PantallaProductoProps, type ReglasPantalla } from '../producto/PantallaProducto';
import { EditorBolsas } from './EditorBolsas';

export type PedidoPantallaBolsas = PedidoBolsas & { cabecera: CabeceraBolsasPedido };
export type PedidoRpsBolsas = NonNullable<RespuestaPedidoRpsBolsas['pedido']>;
/** Lo que trae RPS solo para enseñarlo: por qué ese patrón, lo que hay que mirar y lo que no entra en el corte. */
export type DeRps = Pick<BolsasRps, 'patron' | 'fuera' | 'avisos'> | null;

const enBlanco = JSON.stringify(nuevaBolsa());
const bolsaEscrita = (b: FichaBolsa) => JSON.stringify({ ...b, of: b.of.trim() }) !== enBlanco;

export function pedidoBolsasVacio(fecha = todayIso()): PedidoPantallaBolsas {
  return { schemaVersion: 1, kind: 'bolsas', orderCode: '', cabecera: { cliente: '', fecha }, elementos: [{ id: 'bolsa-1', input: nuevaBolsa() }] };
}

export function pedidoBolsasDesdeRps(rps: PedidoRpsBolsas, numero: string, hoy = todayIso()): PedidoPantallaBolsas {
  const bolsas = rps.bolsas.length ? rps.bolsas : [{ ...nuevaBolsa(), patron: rps.patron.patron }];
  return { schemaVersion: 1, kind: 'bolsas', orderCode: numero,
    cabecera: { cliente: rps.cliente?.nombre ?? '', fecha: rps.fecha || hoy, ...(rps.cliente ? { clienteRps: structuredClone(rps.cliente) } : {}) },
    elementos: bolsas.map((input, i) => ({ id: `bolsa-${i + 1}`, input: structuredClone(input) })) };
}

/** Lo que falta para poder abrir el corte, o null si está todo. */
export function faltaParaAbrirBolsas(pedido: Pick<PedidoBolsas, 'orderCode' | 'elementos'>): string | null {
  if (!pedidoValido(pedido.orderCode)) return 'Falta el número de pedido';
  if (pedido.elementos.some(e => sinOf(e.input))) return 'Falta la OF de alguna bolsa';
  if (pedido.elementos.some(e => !Number.isInteger(e.input.cantidad) || e.input.cantidad < 1)) return 'Falta la cantidad de alguna bolsa';
  const errores = pedido.elementos.flatMap((e, i) => revisarBolsa(e.input, awningLetter(i)).avisos.filter(a => a.nivel === 'error'));
  return errores.length > 1 ? `Quedan ${errores.length} comprobaciones por resolver` : errores[0]?.texto ?? null;
}

const reglas: ReglasPantalla<PedidoPantallaBolsas, PedidoBolsasGuardado, PedidoRpsBolsas, DeRps> = {
  tipo: 'bolsas',
  nombre: 'Bolsas de elevación',
  elementos: 'bolsas',
  alTraer: 'Revisa las cantidades y el patrón antes de abrir el corte.',
  sinExtra: null,
  vacio: pedidoBolsasVacio,
  elementosEscritos: pedido => pedido.elementos.length > 1 || pedido.elementos.some(e => bolsaEscrita(e.input)),
  desdeGuardado: (guardado, modo) => ({ schemaVersion: 1, kind: 'bolsas', orderCode: guardado.numeroPedido, elementos: structuredClone(guardado.elementos),
    cabecera: { ...structuredClone(guardado.cabecera), ...(modo === 'reutilizar' && { fecha: todayIso() }) } }),
  desdeRps: (rps, numero) => ({ pedido: pedidoBolsasDesdeRps(rps, numero), extra: { patron: rps.patron, fuera: rps.fuera, avisos: rps.avisos } }),
  traidos: rps => rps.bolsas.length,
  tituloTraidos({ bolsas }) {
    const n = bolsas.reduce((suma, b) => suma + b.cantidad, 0);
    return n === 1 ? '1 bolsa traída de RPS' : `${n} bolsas traídas de RPS`;
  },
  falta: faltaParaAbrirBolsas,
};

export function BolsasView(props: PantallaProductoProps<PedidoBolsasGuardado, PedidoRpsBolsas>) {
  const [lonas, setLonas] = useState<LonaBolsa[]>(LONAS_SEMILLA);

  // Si falla, siguen las dos azules, que son casi todos los pedidos.
  useEffect(() => {
    let cancelado = false;
    fetch('/api/bolsas/lonas').then(r => r.json() as Promise<RespuestaLonasBolsa>).then(d => { if (!cancelado && d.lonas?.length) setLonas(d.lonas); }).catch(() => {});
    return () => { cancelado = true; };
  }, []);

  return (
    <PantallaProducto producto={reglas} {...props}>
      {({ pedido, extra, cambiar }) => <EditorBolsas pedido={pedido} cabecera={pedido.cabecera} tecnico={props.usuario} lonas={lonas} deRps={extra}
        empezado={reglas.elementosEscritos(pedido)} onChange={elementos => cambiar({ elementos })} />}
    </PantallaProducto>
  );
}
