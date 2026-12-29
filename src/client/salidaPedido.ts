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

/** Las preguntas siempre se resuelven en el servidor antes de publicar las salidas. */
export async function ejecutarSalidaPedido({ ruta, usuario, preguntar, notify, cuerpo, destinoEntrega, lonasAprobadas, bot, maquina, carpeta, guardado, actualizado, terminado, recibido }: SalidaPedido) {
  const entrada: Record<string, unknown> = { ...cuerpo, savedBy: usuario, usuario, destinoEntrega, confirmarEntrega: Boolean(destinoEntrega), lonasAprobadas };
  try {
    if (bot) {
      if (await preguntar({ title: maquina ? 'Mandar corte a la máquina' : 'Pasar el corte al bot', message: maquina ? `Se mandarán el DXF y el CMT a la máquina de corte${carpeta ? `, en ${carpeta}` : ''}. Si ya se mandaron, volverán a salir. Comprueba el pedido antes de confirmar.` : 'El corte irá al bot y se cortará. Si ya se mandó, volverá a salir: la web no puede saber si ya se cortó.',
        confirmLabel: maquina ? 'Sí, mandar a la máquina' : 'Sí, mandar al bot', cancelLabel: 'Cancelar', tone: 'danger' }) !== 'confirm') return;
      entrada.confirmBot = true;
    }
    for (;;) {
      const respuesta = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entrada) });
      const datos = await respuesta.json();
      if (respuesta.status === 409 && datos.needsBotConfirmation) {
        if (await preguntar({ title: 'Confirmar el envío del corte', message: datos.error, confirmLabel: maquina ? 'Mandar a la máquina' : 'Mandar al bot', tone: 'danger' }) !== 'confirm') return;
        entrada.confirmBot = true; continue;
      }
      if (respuesta.status === 409 && datos.needsPrepararEntrega) {
        const mensaje = avisoPrepararEntrega(datos);
        notify(mensaje, { tone: 'warning' });
        if (guardado && destinoEntrega && await preguntar({ title: 'Preparar la entrega ' + destinoEntrega.numero,
          message: mensaje + ' Si regeneras ahora, revisa el nuevo plano antes de continuar.',
          confirmLabel: 'Regenerar corte', cancelLabel: 'Cancelar', tone: 'warning' }) === 'confirm') {
          const preparado = await guardarToldosEditable({ ...guardado.cuerpo, savedBy: guardado.usuario, destinoEntrega,
            confirmarEntrega: true, confirmarEntradaEntrega: true, confirmOverwrite: true, decisionCorte: 'regenerar' },
          preguntar, async () => {}, guardado.ruta);
          if (preparado) { actualizado?.(); notify('Corte regenerado. Revísalo antes de continuar.', { tone: 'info' }); }
        }
        return;
      }
      if (respuesta.status === 409 && datos.corteNoRegenerado && guardado) {
        const permiso = await decidirCortePendiente(datos, preguntar, guardado, actualizado);
        if (permiso === null) return;
        if (!permiso) { notify('Corte regenerado. Revísalo antes de continuar con la entrega.', { tone: 'info' }); return; }
        entrada.aceptarCorteNoRegenerado = permiso;
        continue;
      }
      if (respuesta.status === 409 && datos.cambioCorte && datos.mandarIgual) {
        const decision = await preguntar({ title: 'El corte cambió tras aprobar', message: datos.error,
          confirmLabel: 'Volver a revisión', alternativeLabel: 'Mandar igual', cancelLabel: 'Cancelar', tone: 'warning' });
        if (decision === 'confirm') {
          const abrir = typeof datos.coordinaUrl === 'string' && /^https?:\/\//i.test(datos.coordinaUrl);
          await preguntar({ title: 'Volver a revisión', message: 'Envío cancelado. Devuelve las OF a revisión en CoordinaOT. Cuando se aprueben otra vez, podrás mandar el corte.',
            confirmLabel: abrir ? 'Abrir CoordinaOT' : 'Entendido', confirmHref: abrir ? datos.coordinaUrl : undefined, cancelLabel: 'Cerrar' });
          return;
        }
        if (decision !== 'alternative') return;
        entrada.mandarCorteIgual = { huella: datos.huella };
        continue;
      }
      if (respuesta.status === 409 && datos.cambioCorte) {
        if (await preguntar({ title: 'El corte ha cambiado', message: datos.error || 'El DWG ha cambiado desde que se revisó. Comprueba los cambios antes de aceptarlos.', confirmLabel: 'Aceptar los cambios', cancelLabel: 'Cancelar', tone: 'warning' }) !== 'confirm') return;
        entrada.aceptarHuellaCorte = datos.huella;
        entrada.aceptarCambioCorte = true;
        continue;
      }
      if (respuesta.status === 409 && datos.needsAnchoDecision) {
        const decision = await preguntar({ title: 'Lona de otro ancho', message: 'No llega ninguna bobina del ancho pedido, pero sí una más ancha. ¿Aviso a Compras?',
          details: datos.detalles ?? [], confirmLabel: 'Avisar a Compras', alternativeLabel: 'No avisar, se corta de la más ancha', alternativeTone: 'neutral', cancelLabel: 'Cancelar', tone: 'warning' });
        if (decision !== 'confirm' && decision !== 'alternative') return;
        entrada.avisarAncho = decision === 'confirm';
        continue;
      }
      if (respuesta.status === 409 && datos.needsFabricConfirmation) {
        const decision = await preguntar({ title: 'Telas no acrílicas', message: 'Decide si deben incluirse en la reserva de material.',
          details: (datos.fabrics ?? []).map((f: { code: string; description: string }) => f.code + ' · ' + f.description), confirmLabel: 'Incluir en la reserva', alternativeLabel: 'No incluir', alternativeTone: 'neutral', cancelLabel: 'Cancelar', tone: 'warning' });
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
        const decision = await preguntar({ title: 'PDF de las presentaciones', message: datos.error,
          confirmLabel: 'Otra parte: guardar como ' + datos.siguiente, alternativeLabel: 'Es lo mismo: sustituir ' + datos.existente,
          alternativeTone: 'neutral', cancelLabel: 'Cancelar', tone: 'warning' });
        if (decision !== 'confirm' && decision !== 'alternative') return;
        entrada.pdfModo = decision === 'confirm' ? 'siguiente' : 'sustituir';
        continue;
      }
      if (respuesta.status === 409 && (datos.needsConfirmation || datos.needsEntregaConfirmation)) {
        if (await preguntar({ title: 'Sustituir archivos existentes', message: datos.error || 'Estos archivos ya existen. Comprueba la lista antes de sustituirlos.',
          details: [datos.carpeta, ...(datos.existing ?? [])].filter(Boolean), confirmLabel: 'Sustituir archivos', cancelLabel: 'Conservar los actuales', tone: 'danger' }) !== 'confirm') return;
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
      if (!respuesta.ok) throw new Error(datos.error || 'No se pudo completar la salida del pedido.');
      notify(datos.mensaje || (datos.presentaciones ? 'PDF guardado en planteamientos y en la carpeta del año.' : cuerpo?.destino === 'bot' ? 'DXF mandado al bot.' : cuerpo?.destino === 'dxfs' ? 'DXF guardado en la carpeta del año.' : cuerpo?.soloPdf ? 'PDF guardado.' : 'Plano guardado.'), { tone: 'success' });
      const avisos: string[] = datos.avisos ?? [];
      const avisosStock = textoAvisoStock(datos.stockLona?.faltas ?? []);
      if (avisosStock.length) {
        const [title, ...detalle] = avisosStock;
        const otrosAvisos = avisos.filter(aviso => !avisosStock.includes(aviso));
        notify([...detalle, ...otrosAvisos].join('\n'), { tone: 'warning', title, duration: 0 });
      } else {
        for (const aviso of avisos) notify(aviso, { tone: 'warning' });
      }
      recibido?.(datos);
      terminado();
      return;
    }
  } catch (error) { notify(error instanceof Error ? error.message : 'No se pudo completar la salida del pedido.', { tone: 'error' }); }
}

export function avisoPrepararEntrega({ entregaCorte, entregaElegida }: { entregaCorte?: number | null; entregaElegida?: number }) {
  if (!entregaElegida) return 'Esta entrega necesita preparar su corte. Regenera el corte, revísalo y vuelve a pasar el pedido a producción.';
  if (!entregaCorte) return 'La entrega ' + entregaElegida + ' todavía no tiene el corte preparado. Regenera el corte y revísalo.';
  if (entregaCorte === entregaElegida) return 'El corte preparado es de la entrega ' + entregaCorte + ', pero ha cambiado la selección de OF. Regenera el corte y revísalo.';
  return 'El corte está preparado para la entrega ' + entregaCorte + '. Has elegido la entrega ' + entregaElegida + ': regenera el corte para esa entrega y revísalo.';
}
