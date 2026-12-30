import { conTarea } from './tareas';
import type { AskForConfirmation } from './components/NotificationCenter';
import type { CoordinaStatus } from './types';
import { avisoAprobacionToldos } from '../toldosEditable.js';
import { normalizeOf } from '../reviewRules.js';

export interface CortePendiente { corteNoRegenerado?: boolean; tokenCorte?: string; sinPlano?: boolean }

/** El permiso sirve solo para la versión del pedido y del plano que ha visto el técnico. */
export async function decidirCortePendiente(datos: CortePendiente, preguntar: AskForConfirmation,
  guardado: { ruta: string; cuerpo: Record<string, unknown>; usuario: string }, alRegenerar?: () => void): Promise<string | null> {
  const eleccion = await preguntar({ title: datos.sinPlano ? 'Falta el plano del corte' : 'El corte no lleva los últimos cambios', amplio: true,
    message: datos.sinPlano ? 'Regenera el corte antes de seguir.'
      : 'Regenéralo con los datos de ahora o usa el que hay. Si usas el que hay, queda apuntado quién lo aceptó.',
    confirmLabel: 'Regenerar', alternativeLabel: datos.sinPlano ? undefined : 'Usar el que hay',
    alternativeTone: 'neutral', cancelLabel: 'Cancelar', tone: 'warning' });
  if (eleccion === 'alternative' && !datos.sinPlano) return datos.tokenCorte ?? null;
  if (eleccion !== 'confirm') return null;
  const resultado = await guardarToldosEditable({ ...guardado.cuerpo, savedBy: guardado.usuario, decisionCorte: 'regenerar', confirmOverwrite: true },
    preguntar, async () => {}, guardado.ruta);
  if (!resultado) return null;
  alRegenerar?.();
  return '';
}

/** La misma decisión en las fichas de toldos, puertas y remolques, antes de guardar o escribir. */
export async function regenerarCortePedido(preguntar: AskForConfirmation, guardar: () => void | Promise<void>, faltaPlano = false) {
  if (await preguntar({ title: '¿Regenerar el corte?', message: faltaPlano ? 'Falta el DWG guardado. El corte nuevo no llevará los retoques de ZWCAD.' : 'Se perderán los retoques hechos en ZWCAD.',
    confirmLabel: 'Sí, regenerar', cancelLabel: 'Cancelar', tone: 'warning' }) === 'confirm') await guardar();
}

/** La edición sigue disponible mientras carga CoordinaOT, pero no se pierde el aviso por pulsar pronto. */
export async function avisoParaEditar(elementos: { of: string }[], estado: CoordinaStatus | null) {
  if (estado) return avisoAprobacionToldos(elementos, estado);
  try {
    const ofs = [...new Set(elementos.map(e => normalizeOf(e.of)).filter(Boolean))].join(',');
    if (!ofs) return '';
    const respuesta = await fetch(`/api/coordina/ofs?ofs=${encodeURIComponent(ofs)}`);
    return respuesta.ok ? avisoAprobacionToldos(elementos, await respuesta.json()) : '';
  } catch { return ''; }
}

export async function preguntarCambioCorte(preguntar: AskForConfirmation, abrir: () => Promise<unknown>, avisos: string[] = []) {
  const choice = await preguntar({ title: 'El corte ha cambiado en ZWCAD', amplio: true,
    message: 'Acéptalo como está o ábrelo para comprobarlo.',
    ...(avisos.length ? { details: avisos } : {}),
    confirmLabel: 'Aceptar', alternativeLabel: 'Abrir para comprobar', alternativeTone: 'neutral', cancelLabel: 'Cancelar', tone: 'warning' });
  if (choice === 'alternative') await abrir();
  return choice === 'confirm';
}

/** Abre lo que hay sin regenerarlo ni aceptar su huella. */
export async function abrirCorteToldos(orderCode: string, cuerpo?: Record<string, unknown>) {
  return abrirCorteGuardado(cuerpo ? '/api/corte-lona/borrador' : `/api/reviews/${encodeURIComponent(orderCode)}/corte-dwg`, cuerpo);
}

/** Los tres productos devuelven la lista de ficheros del plano, no un enlace suelto. */
export async function abrirCorteGuardado(ruta: string, cuerpo?: Record<string, unknown>) {
  const { respuesta, datos } = await conTarea('Abriendo el corte en ZWCAD', undefined, async () => {
    const r = cuerpo ? await fetch(ruta, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
      : await fetch(ruta, { cache: 'no-store' });
    return { respuesta: r, datos: await r.json() };
  });
  if (!respuesta.ok) throw new Error(datos.error || 'No se pudo abrir el corte.');
  const ficheros: { url: string }[] = datos.ficheros || (datos.url ? [{ url: datos.url }] : []);
  if (!ficheros.length) throw new Error('No se encontró la ruta del corte.');
  for (const [i, f] of ficheros.entries()) {
    if (i) await new Promise(resolve => setTimeout(resolve, 1500));
    window.location.assign(f.url);
  }
}

/** El servidor no ha guardado nada (pedido generado sin cambios): no se dice «Guardado» (Iván, 23/11/2026, AR2605256). */
export const AVISO_SIN_CAMBIOS = 'El pedido está igual que antes. Para rehacer el corte, usa «Regenerar corte».';

export function confirmarRegeneracionDwg(preguntar: AskForConfirmation, datos: { error?: string; archivosModificados?: string[]; planoAusente?: boolean }) {
  return preguntar({
    title: datos.planoAusente ? 'Falta el DWG guardado' : 'El DWG está retocado a mano',
    message: datos.error || 'Si regeneras el corte, se perderán los retoques de ZWCAD.',
    details: datos.archivosModificados,
    confirmLabel: 'Regenerar igual', cancelLabel: 'Cancelar', tone: 'warning',
  });
}

/** El número del pedido que se guarda, venga de toldos, puertas, piscinas o remolques. */
function codigoDelCuerpo(cuerpo: Record<string, unknown>) {
  const { order, pedido, orderCode } = cuerpo as { order?: { orderCode?: string }; pedido?: { orderCode?: string }; orderCode?: string };
  return order?.orderCode ?? pedido?.orderCode ?? orderCode;
}

/** Cada reintento conserva las decisiones del técnico y la huella que ha visto. */
export async function guardarToldosEditable(cuerpo: Record<string, unknown>, preguntar: AskForConfirmation, abrir: () => Promise<unknown>, ruta = '/api/reviews') {
  const entrada = { ...cuerpo };
  while (true) {
    const { respuesta, datos } = await conTarea(entrada.decisionCorte === 'regenerar' ? 'Regenerando el corte' : 'Guardando el pedido', codigoDelCuerpo(cuerpo), async () => {
      const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entrada) });
      return { respuesta: r, datos: await r.json() };
    });
    if (respuesta.status === 409 && datos.needsEntradaEntregaConfirmation) {
      if (await preguntar({ title: 'Este pedido ya existe', message: datos.error, confirmLabel: 'Continuar en este pedido', cancelLabel: 'Cancelar', tone: 'warning' }) !== 'confirm') return null;
      entrada.confirmarEntradaEntrega = true;
      continue;
    }
    if (respuesta.status === 409 && datos.needsRegenerateConfirmation) {
      const choice = await preguntar({ title: '¿Regenerar el corte?', amplio: true,
        message: datos.cambiaronLetras ? 'Han cambiado las letras de los toldos y hay que rehacer los rótulos. Se perderán los retoques hechos en ZWCAD.'
          : 'Has cambiado datos del pedido. Si lo regeneras, se perderán los retoques hechos en ZWCAD.',
        confirmLabel: 'Sí, regenerar', alternativeLabel: datos.cambiaronLetras ? undefined : 'No, mantener mi corte', alternativeTone: 'neutral',
        cancelLabel: 'Cancelar', tone: 'warning' });
      if (choice !== 'confirm' && choice !== 'alternative') return null;
      entrada.decisionCorte = choice === 'confirm' ? 'regenerar' : 'mantener';
      continue;
    }
    if (respuesta.status === 409 && datos.needsManualDwgConfirmation) {
      const choice = await confirmarRegeneracionDwg(preguntar, datos);
      if (choice !== 'confirm') return null;
      entrada.confirmarPerderCambiosDwg = true;
      continue;
    }
    if (respuesta.status === 409 && datos.cambioCorte) {
      if (!await preguntarCambioCorte(preguntar, abrir, datos.avisos)) return null;
      entrada.aceptarHuellaCorte = datos.huella;
      continue;
    }
    if (respuesta.status === 409 && (datos.needsConfirmation || datos.needsPlanoConfirmation)) {
      const choice = await preguntar({ title: datos.needsPlanoConfirmation ? '¿Sustituir el plano del corte?' : '¿Actualizar el pedido guardado?',
        message: datos.error || 'Se guardará con los datos del formulario.',
        confirmLabel: 'Actualizar', cancelLabel: 'Conservar el actual', tone: 'warning', details: datos.existing });
      if (choice !== 'confirm') return null;
      entrada[datos.needsPlanoConfirmation ? 'confirmPlanoOverwrite' : 'confirmOverwrite'] = true;
      continue;
    }
    if (!respuesta.ok) throw new Error(datos.error || 'No se pudo guardar el pedido para revisión.');
    return datos;
  }
}
