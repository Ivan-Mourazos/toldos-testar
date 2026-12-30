import React, { useEffect, useState } from 'react';
import { calcularPiscina } from '../../piscinas/calcular.ts';
import type {
  CabeceraPiscinas,
  LonaPiscinaDisponible,
  PedidoPiscinasGuardado,
  RespuestaLonasPiscina,
  RespuestaPedidoRpsPiscinas,
} from '../../piscinas/flujo/tipos.ts';
import { nuevaPiscina } from '../../piscinas/pedido.ts';
import type { PedidoPiscinas } from '../../piscinas/tipos.ts';
import { todayIso } from '../constants';
import { pedidoValido } from '../flujoCorteDwg';
import { PantallaProducto, tieneCambiosSinGuardar, type ModoCarga, type PantallaProductoProps, type ReglasPantalla } from '../producto/PantallaProducto';
import { EditorPiscinas, fichaTieneDatos } from './EditorPiscinas';

export type PedidoPantallaPiscinas = PedidoPiscinas & { cabecera: CabeceraPiscinas };
export type PiscinasRps = NonNullable<RespuestaPedidoRpsPiscinas['pedido']>;
export type ModoCargaPiscinas = ModoCarga;

export const RUTA_PISCINAS = '/api/piscinas';

export function pedidoPiscinasVacio(fecha = todayIso()): PedidoPantallaPiscinas {
  return {
    schemaVersion: 1,
    kind: 'piscinas',
    orderCode: '',
    cabecera: { cliente: '', fecha },
    elementos: [{ id: 'lona-1', input: nuevaPiscina() }],
  };
}

const elementosEscritos = (pedido: PedidoPantallaPiscinas) => pedido.elementos.some(e => fichaTieneDatos(e.input));

export function tieneCambiosSinGuardarPiscinas(pedido: PedidoPantallaPiscinas, fotoGuardada: string | null): boolean {
  return tieneCambiosSinGuardar({ elementosEscritos }, pedido, fotoGuardada);
}

/** «Editar» lo deja tal cual; «Reutilizar datos» prepara un pedido nuevo con la fecha de hoy. */
export function pedidoPiscinasDesdeGuardado(
  pedido: PedidoPiscinasGuardado,
  modo: ModoCargaPiscinas,
  hoy = todayIso(),
): PedidoPantallaPiscinas {
  return {
    schemaVersion: 1,
    kind: 'piscinas',
    orderCode: pedido.numeroPedido,
    cabecera: modo === 'corregir'
      ? structuredClone(pedido.cabecera)
      : { ...structuredClone(pedido.cabecera), fecha: hoy },
    elementos: structuredClone(pedido.elementos),
  };
}

/** Convierte el pedido de RPS a la pantalla; los textos de RPS quedan aparte como consulta y nunca van a «Notas». */
export function pedidoPiscinasDesdeRps(
  rps: PiscinasRps,
  numero: string,
  hoy = todayIso(),
): { pedido: PedidoPantallaPiscinas; textosPorId: Record<string, string> } {
  const fichas = rps.lonas.length ? rps.lonas : [nuevaPiscina()];
  const textosPorId: Record<string, string> = {};
  const elementos = fichas.map((input, i) => {
    const id = `lona-${i + 1}`;
    const texto = rps.textos?.[i]?.trim();
    if (texto) textosPorId[id] = texto;
    return { id, input: structuredClone(input) };
  });
  return {
    pedido: {
      schemaVersion: 1,
      kind: 'piscinas',
      orderCode: numero,
      cabecera: {
        cliente: rps.cliente?.nombre ?? '',
        fecha: rps.fecha || hoy,
        ...(rps.cliente ? { clienteRps: structuredClone(rps.cliente) } : {}),
      },
      elementos,
    },
    textosPorId,
  };
}

/** Lo que falta para poder abrir el corte, o null si todas las lonas están completas. */
export function faltaParaAbrirPiscinas(pedido: PedidoPiscinas): string | null {
  if (!pedidoValido(pedido.orderCode)) return 'Falta el número de pedido';
  if (pedido.elementos.some(e => !e.input.of.trim() || e.input.of.trim().toUpperCase() === 'SIN OF')) {
    return 'Falta la OF de alguna lona';
  }
  const errores = pedido.elementos.reduce(
    (total, e) => total + calcularPiscina(e.input).avisos.filter(a => a.nivel === 'error').length,
    0,
  );
  if (errores === 1) return 'Queda 1 comprobación por resolver';
  return errores > 1 ? `Quedan ${errores} comprobaciones por resolver` : null;
}

const reglas: ReglasPantalla<PedidoPantallaPiscinas, PedidoPiscinasGuardado, PiscinasRps, Record<string, string>> = {
  tipo: 'piscinas',
  nombre: 'Piscinas',
  elementos: 'lonas',
  alTraer: 'Revisa las medidas con la hoja.',
  sinExtra: {},
  vacio: pedidoPiscinasVacio,
  elementosEscritos,
  desdeGuardado: pedidoPiscinasDesdeGuardado,
  desdeRps: (rps, numero) => {
    const { pedido, textosPorId } = pedidoPiscinasDesdeRps(rps, numero);
    return { pedido, extra: textosPorId };
  },
  traidos: rps => rps.lonas.length,
  tituloTraidos: ({ lonas: { length: n } }) => n === 1 ? '1 lona traída de RPS' : `${n} lonas traídas de RPS`,
  falta: faltaParaAbrirPiscinas,
};

export function PiscinasView({ lonasIniciales, ...props }: PantallaProductoProps<PedidoPiscinasGuardado, PiscinasRps> & { lonasIniciales?: LonaPiscinaDisponible[] }) {
  const [lonas, setLonas] = useState<LonaPiscinaDisponible[]>(() => lonasIniciales ?? []);
  const { notify, usuario } = props;

  // Catálogo de lonas de piscina desde RPS.
  useEffect(() => {
    if (lonasIniciales) return;
    let cancelado = false;
    fetch(`${RUTA_PISCINAS}/lonas`)
      .then(async respuesta => {
        const datos = await respuesta.json().catch(() => ({})) as Partial<RespuestaLonasPiscina> & { error?: string };
        if (!respuesta.ok) throw new Error(datos.error || 'No se pudieron cargar las lonas de piscina.');
        return datos.lonas ?? [];
      })
      .then(lista => { if (!cancelado) setLonas(lista); })
      .catch(error => {
        if (!cancelado) notify(error instanceof Error ? error.message : 'No se pudieron cargar las lonas de piscina.', { tone: 'error' });
      });
    return () => { cancelado = true; };
  }, [lonasIniciales, notify]);

  return (
    <PantallaProducto producto={reglas} {...props}>
      {({ pedido, extra, cambiar }) => (
        <EditorPiscinas pedido={pedido} cabecera={pedido.cabecera} tecnico={usuario} lonas={lonas} textosRps={extra} onChange={cambiar} />
      )}
    </PantallaProducto>
  );
}
