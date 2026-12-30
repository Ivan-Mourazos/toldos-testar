import { carpetaDelAnio } from './archivosEntrega';
import { conTarea } from './tareas';
import { textoAvisoStock } from '../stockLonaAviso.js';
import type { DestinoEntrega } from '../entregasTipos';
import type { AskForConfirmation, Notify } from './components/NotificationCenter';
import { decidirCortePendiente, guardarToldosEditable } from './toldosEditable';

export interface LonaAprobada { codigo: string; ml: number; ofs?: string[] }
export interface PropuestaStockLona {
  ofs: string[];
  lonas: (LonaAprobada & { ofs: string[]; descripcion: string; origen: 'corte' | 'reserva' | 'manual' })[];
  /** Toldos: las acrílicas no se comprueban (se asignan con el Excel); solo se enseñan. */
  acrilicas?: { codigo: string; descripcion: string }[];
  /** OF con un artículo incluido en reservas: sus lonas no se comprueban. */
  enReservas?: { of: string; codigo: string }[];
  /** Puertas: lonas sin RAL que pueden ser de varios grupos; el técnico elige cuál. */
  porElegir?: { descripcion: string; ml: number; ofs: string[]; opciones: { codigo: string; nombre: string }[] }[];
}

export interface SalidaPedido {
  ruta: string; usuario: string; preguntar: AskForConfirmation; notify: Notify;
  /** Carpeta de la máquina, para decirla en la pregunta. */
  carpeta?: string;
  maquina?: boolean; recibido?: (datos: Record<string, unknown>) => void;
  cuerpo?: Record<string, unknown>; destinoEntrega?: DestinoEntrega; bot?: boolean;
  lonasAprobadas?: LonaAprobada[];
  guardado?: { ruta: string; cuerpo: Record<string, unknown>; usuario: string };
  actualizado?: () => void;
  terminado: () => void;
}

/** El número de pedido que va en la ruta, para decir de cuál se trata. */
export const pedidoDeRuta = (ruta: string) => /AR[.\d]*\d(?:-\d+)?/i.exec(decodeURIComponent(ruta))?.[0];

/** Qué se está haciendo y cómo se dice al terminar. */
function textosSalida(ruta: string, cuerpo: Record<string, unknown> | undefined, maquina?: boolean) {
  if (ruta.endsWith('/produccion')) return { haciendo: 'Pasando el pedido a producción', hecho: 'Pedido en producción' };
  if (ruta.endsWith('/reserva')) return { haciendo: 'Reservando el material en RPS', hecho: 'Material reservado en RPS' };
  if (cuerpo?.soloPdf) return { haciendo: 'Generando el PDF', hecho: 'PDF guardado' };
  if (cuerpo?.destino === 'maquina' || (maquina && cuerpo?.destino === 'bot')) return { haciendo: 'Mandando el corte a la máquina', hecho: 'Corte mandado a la máquina' };
  if (cuerpo?.destino === 'bot') return { haciendo: 'Mandando el corte al bot', hecho: 'Corte mandado al bot' };
  if (cuerpo?.destino === 'dxfs') return { haciendo: 'Guardando el DXF', hecho: 'DXF guardado' };
  return { haciendo: 'Guardando el plano', hecho: 'Plano guardado' };
}

/** Debajo del título: qué archivos han quedado y dónde, o los pasos hechos. */
function explicacionSalida(datos: Record<string, unknown>, cuerpo: Record<string, unknown> | undefined, pedido: string) {
  if (Array.isArray(datos.hechos) && datos.hechos.length) return `${pedido ? `${pedido}. ` : ''}Hecho: ${datos.hechos.join(', ')}.`;
  if (datos.presentaciones || cuerpo?.soloPdf) return `${pedido ? `${pedido}: ` : ''}en Planteamientos y en ${carpetaDelAnio(pedido)}.`;
  if (cuerpo?.destino === 'dxfs') return `${pedido ? `${pedido}: ` : ''}en ${carpetaDelAnio(pedido)}/DXFs.`;
  return pedido;
}

/** Las preguntas siempre se resuelven en el servidor antes de publicar las salidas. */
export async function ejecutarSalidaPedido({ ruta, usuario, preguntar, notify, cuerpo, destinoEntrega, lonasAprobadas, bot, maquina, carpeta, guardado, actualizado, terminado, recibido }: SalidaPedido) {
  const entrada: Record<string, unknown> = { ...cuerpo, savedBy: usuario, usuario, destinoEntrega, confirmarEntrega: Boolean(destinoEntrega), lonasAprobadas };
  const { haciendo, hecho } = textosSalida(ruta, cuerpo, maquina);
  const pedido = pedidoDeRuta(ruta) ?? '';
  try {
    if (bot) {
      if (await preguntar({ title: maquina ? '¿Mandar el corte a la máquina?' : '¿Mandar el corte al bot?', message: maquina ? `Se mandan el DXF y el CMT a la máquina de corte${carpeta ? `, en ${carpeta}` : ''}. Si ya se mandaron, se cortará otra vez.` : 'El bot lo cortará. Si ya se mandó antes, se cortará otra vez.',
        confirmLabel: maquina ? 'Sí, mandar a la máquina' : 'Sí, mandar al bot', cancelLabel: 'Cancelar', tone: 'danger' }) !== 'confirm') return;
      entrada.confirmBot = true;
    }
    for (;;) {
      const { respuesta, datos } = await conTarea(haciendo, pedido, async () => {
        const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entrada) });
        return { respuesta: r, datos: await r.json() };
      });
      if (respuesta.status === 409 && datos.needsBotConfirmation) {
        if (await preguntar({ title: '¿Mandar el corte?', message: datos.error, confirmLabel: maquina ? 'Mandar a la máquina' : 'Mandar al bot', tone: 'danger' }) !== 'confirm') return;
        entrada.confirmBot = true; continue;
      }
      if (respuesta.status === 409 && datos.needsPrepararEntrega) {
        const mensaje = avisoPrepararEntrega(datos);
        if (!guardado || !destinoEntrega) { notify(mensaje, { tone: 'warning' }); return; }
        if (await preguntar({ title: 'Falta el corte de la entrega ' + destinoEntrega.numero, message: mensaje,
          confirmLabel: 'Regenerar corte', cancelLabel: 'Cancelar', tone: 'warning' }) === 'confirm') {
          const preparado = await guardarToldosEditable({ ...guardado.cuerpo, savedBy: guardado.usuario, destinoEntrega,
            confirmarEntrega: true, confirmarEntradaEntrega: true, confirmOverwrite: true, decisionCorte: 'regenerar' },
          preguntar, async () => {}, guardado.ruta);
          if (preparado) { actualizado?.(); notify('Corte regenerado. Revísalo antes de seguir.', { tone: 'info' }); }
        }
        return;
      }
      if (respuesta.status === 409 && datos.corteNoRegenerado && guardado) {
        const permiso = await decidirCortePendiente(datos, preguntar, guardado, actualizado);
        if (permiso === null) return;
        if (!permiso) { notify('Corte regenerado. Revísalo antes de seguir.', { tone: 'info' }); return; }
        entrada.aceptarCorteNoRegenerado = permiso;
        continue;
      }
      if (respuesta.status === 409 && datos.cambioCorte && datos.mandarIgual) {
        const decision = await preguntar({ title: 'El corte cambió tras aprobar', message: datos.error,
          confirmLabel: 'Volver a revisión', alternativeLabel: 'Mandar igual', cancelLabel: 'Cancelar', tone: 'warning' });
        if (decision === 'confirm') {
          const abrir = typeof datos.coordinaUrl === 'string' && /^https?:\/\//i.test(datos.coordinaUrl);
          await preguntar({ title: 'Volver a revisión', message: 'No se ha mandado nada. Devuelve las OF a revisión en CoordinaOT y manda el corte cuando las aprueben.',
            confirmLabel: abrir ? 'Abrir CoordinaOT' : 'Entendido', confirmHref: abrir ? datos.coordinaUrl : undefined, cancelLabel: 'Cerrar' });
          return;
        }
        if (decision !== 'alternative') return;
        entrada.mandarCorteIgual = { huella: datos.huella };
        continue;
      }
      if (respuesta.status === 409 && datos.cambioCorte) {
        if (await preguntar({ title: 'El corte ha cambiado', message: datos.error || 'El DWG no es el que se revisó. Compruébalo antes de aceptar los cambios.', confirmLabel: 'Aceptar los cambios', cancelLabel: 'Cancelar', tone: 'warning' }) !== 'confirm') return;
        entrada.aceptarHuellaCorte = datos.huella;
        entrada.aceptarCambioCorte = true;
        continue;
      }
      if (respuesta.status === 409 && datos.needsAnchoDecision) {
        const decision = await preguntar({ title: 'No llega la lona de este ancho', message: 'Hay una bobina más ancha que sí llega. ¿La usas o avisas a Compras?',
          details: datos.detalles ?? [], confirmLabel: 'Avisar a Compras', alternativeLabel: 'Usar la más ancha', alternativeTone: 'neutral', cancelLabel: 'Cancelar', tone: 'warning' });
        if (decision !== 'confirm' && decision !== 'alternative') return;
        entrada.avisarAncho = decision === 'confirm';
        continue;
      }
      if (respuesta.status === 409 && datos.needsFabricConfirmation) {
        const decision = await preguntar({ title: '¿Reservar también estas telas?', message: 'No son acrílicas.',
          details: (datos.fabrics ?? []).map((f: { code: string; description: string }) => f.code + ' · ' + f.description), confirmLabel: 'Sí, reservarlas', alternativeLabel: 'No reservarlas', alternativeTone: 'neutral', cancelLabel: 'Cancelar', tone: 'warning' });
        if (decision !== 'confirm' && decision !== 'alternative') return;
        entrada.includeNonAcrylicFabrics = decision === 'confirm';
        continue;
      }
      if (respuesta.status === 409 && datos.reservaExistente) {
        if (await preguntar({ title: 'Material ya reservado', message: datos.error, details: datos.existing ?? [],
          confirmLabel: 'Sustituir la reserva', cancelLabel: 'Cancelar', tone: 'warning' }) !== 'confirm') return;
        entrada.confirmarReserva = true;
        continue;
      }
      if (respuesta.status === 409 && datos.pdfExiste) {
        const decision = await preguntar({ title: '¿Es otra parte del pedido?', message: datos.error,
          confirmLabel: 'Sí, guardar ' + datos.siguiente, alternativeLabel: 'No, sustituir ' + datos.existente,
          alternativeTone: 'neutral', cancelLabel: 'Cancelar', tone: 'warning' });
        if (decision !== 'confirm' && decision !== 'alternative') return;
        entrada.pdfModo = decision === 'confirm' ? 'siguiente' : 'sustituir';
        continue;
      }
      if (respuesta.status === 409 && (datos.needsConfirmation || datos.needsEntregaConfirmation)) {
        if (await preguntar({ title: (datos.existing?.length ?? 0) === 1 ? '¿Sustituir este archivo?' : '¿Sustituir estos archivos?', message: datos.error || (datos.carpeta ? `Ya están en ${datos.carpeta}.` : 'Ya están en su carpeta.'),
          details: datos.existing ?? [], confirmLabel: 'Sí, sustituir', cancelLabel: 'Conservar los actuales', tone: 'danger' }) !== 'confirm') return;
        if (datos.needsEntregaConfirmation) entrada.confirmarEntrega = true;
        else if (datos.paso) {
          const paso = String(datos.paso);
          const clave = paso.startsWith('DXF')
            ? 'confirmDxfOverwrite'
            : paso === 'Plano'
              ? 'confirmPlanoOverwrite'
              : paso === 'Reserva en RPS'
                ? 'confirmReservaOverwrite'
                : 'confirmPdfOverwrite';
          entrada[clave] = true;
        }
        else entrada.confirmOverwrite = true;
        if (datos.motivo === 'pdf') entrada.pdfModo = 'sustituir';
        continue;
      }
      if (!respuesta.ok) throw new Error(datos.error || 'No se ha podido terminar. Vuelve a intentarlo.');
      notify(datos.hechos?.length ? explicacionSalida(datos, cuerpo, pedido) : datos.mensaje || explicacionSalida(datos, cuerpo, pedido), { tone: 'success', title: hecho });
      const avisos: string[] = datos.avisos ?? [];
      const avisosStock = textoAvisoStock(datos.stockLona?.faltas ?? []);
      const otrosAvisos = avisos.filter(aviso => !avisosStock.includes(aviso));
      // Lo de la lona se queda hasta cerrarlo: hay que pedirla.
      if (avisosStock.length) notify('', { tone: 'warning', title: `Falta lona para ${pedido || 'este pedido'}`, details: avisosStock, duration: 0 });
      if (otrosAvisos.length === 1) notify(otrosAvisos[0], { tone: 'warning' });
      else if (otrosAvisos.length) notify('', { tone: 'warning', title: `Revisa esto de ${pedido || 'este pedido'}`, details: otrosAvisos });
      recibido?.(datos);
      terminado();
      return;
    }
  } catch (error) { notify(error instanceof Error ? error.message : 'No se ha podido terminar. Vuelve a intentarlo.', { tone: 'error' }); }
}

export function avisoPrepararEntrega({ entregaCorte, entregaElegida }: { entregaCorte?: number | null; entregaElegida?: number }) {
  const remedio = 'Regenera el corte y revísalo antes de seguir.';
  if (!entregaElegida) return 'Esta entrega no tiene el corte preparado. ' + remedio;
  if (!entregaCorte) return 'La entrega ' + entregaElegida + ' no tiene el corte preparado. ' + remedio;
  if (entregaCorte === entregaElegida) return 'Han cambiado las OF de la entrega ' + entregaCorte + '. ' + remedio;
  return 'El corte es de la entrega ' + entregaCorte + ' y has elegido la ' + entregaElegida + '. ' + remedio;
}
