import { afterEach, expect, it, vi } from 'vitest';
import { ejecutarSalidaPedido, pedidoDeRuta } from './salidaPedido';
import { tareasEnCurso } from './tareas';
afterEach(() => vi.unstubAllGlobals());
const respuesta = (status: number, cuerpo: object) => new Response(JSON.stringify(cuerpo), { status });
it.each(['reviews/AR2600001', 'remolques/pedidos/AR2600001', 'puertas/pedidos/AR2600001'])('vuelve al listado solo tras completar %s y muestra lo hecho', async ruta => {
  const terminado = vi.fn(), notify = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(200, { mensaje: 'PDF, plano y DXF al bot guardados.' })));
  await ejecutarSalidaPedido({ ruta: '/api/' + ruta + '/produccion', usuario: 'IVÁN', preguntar: vi.fn(), notify, terminado });
  expect(terminado).toHaveBeenCalledOnce();
  expect(notify).toHaveBeenCalledWith('PDF, plano y DXF al bot guardados.', { tone: 'success', title: 'Pedido en producción' });
});
it('conserva las confirmaciones de cada salida antes de completar el pedido', async () => {
  const terminado = vi.fn(), preguntar = vi.fn().mockResolvedValue('confirm');
  const fetch = vi.fn().mockResolvedValueOnce(respuesta(409, { needsConfirmation: true, paso: 'PDF', existing: ['AR2600001-10.pdf'] }))
    .mockResolvedValueOnce(respuesta(409, { needsConfirmation: true, paso: 'DXF al bot', existing: ['AR2600001.dxf'] }))
    .mockResolvedValueOnce(respuesta(200, { ok: true }));
  vi.stubGlobal('fetch', fetch);
  await ejecutarSalidaPedido({ ruta: '/produccion', usuario: 'IVÁN', preguntar, notify: vi.fn(), bot: true, terminado });
  const cuerpo = JSON.parse(fetch.mock.calls[2][1].body);
  expect(cuerpo).toMatchObject({ confirmBot: true, confirmPdfOverwrite: true, confirmDxfOverwrite: true });
  expect(cuerpo.confirmOverwrite).toBeUndefined();
  expect(terminado).toHaveBeenCalledOnce();
});
it('cancelar una pregunta no vuelve al listado; el fallo parcial muestra lo que falta', async () => {
  const terminado = vi.fn(), notify = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(409, { needsConfirmation: true })));
  await ejecutarSalidaPedido({ ruta: '/produccion', usuario: 'IVÁN', preguntar: vi.fn().mockResolvedValue('cancel'), notify, terminado });
  expect(terminado).not.toHaveBeenCalled();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(500, { parcial: true, error: 'Hecho: PDF y plano. Falta: DXF al bot.' })));
  await ejecutarSalidaPedido({ ruta: '/produccion', usuario: 'IVÁN', preguntar: vi.fn(), notify, terminado });
  expect(terminado).not.toHaveBeenCalled();
  expect(notify).toHaveBeenCalledWith('Hecho: PDF y plano. Falta: DXF al bot.', { tone: 'error' });
});
it.each(['bot', 'dxfs'])('el selector usa el envío existente con destino %s y otro técnico', async destino => {
  const fetch = vi.fn().mockResolvedValue(respuesta(200, {})); vi.stubGlobal('fetch', fetch);
  await ejecutarSalidaPedido({ ruta: '/corte/enviar', cuerpo: { destino, tecnicoDestino: 'ÁNGEL', sinPdf: true }, usuario: 'IVÁN', preguntar: vi.fn().mockResolvedValue('confirm'), notify: vi.fn(), terminado: vi.fn(), bot: destino === 'bot' });
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ destino, tecnicoDestino: 'ÁNGEL', sinPdf: true });
});

it('regenerar el corte refresca la ficha para revisarlo y no termina la producción', async () => {
  const actualizado = vi.fn(), terminado = vi.fn(), notify = vi.fn();
  const fetch = vi.fn().mockResolvedValueOnce(respuesta(409, { corteNoRegenerado: true, sinPlano: true }))
    .mockResolvedValueOnce(respuesta(200, { ok: true }));
  vi.stubGlobal('fetch', fetch);
  await ejecutarSalidaPedido({ ruta: '/produccion', usuario: 'IVÁN', preguntar: vi.fn().mockResolvedValue('confirm'), notify,
    guardado: { ruta: '/guardar', cuerpo: {}, usuario: 'IVÁN' }, actualizado, terminado });
  expect(actualizado).toHaveBeenCalledOnce();
  expect(terminado).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(notify).toHaveBeenCalledWith(expect.stringContaining('Revísalo'), { tone: 'info' });
});

it('en modo directo confirma la máquina, conserva la sustitución de ambos ficheros y entrega el registro', async () => {
  const preguntar = vi.fn().mockResolvedValue('confirm'), recibido = vi.fn();
  const envio = { usuario: 'IVÁN', fecha: '2026-11-13T12:00:00Z' };
  const pedir = vi.fn().mockResolvedValueOnce(respuesta(409, { needsConfirmation: true, paso: 'DXF y CMT a la máquina', existing: ['plano.dxf', 'plano.cmt'] }))
    .mockResolvedValueOnce(respuesta(200, { envio, mensaje: 'DXF y CMT mandados a la máquina de corte.' }));
  vi.stubGlobal('fetch', pedir);
  await ejecutarSalidaPedido({ ruta: '/produccion', usuario: 'IVÁN', preguntar, notify: vi.fn(), bot: true, maquina: true, terminado: vi.fn(), recibido });
  expect(preguntar.mock.calls[0][0]).toMatchObject({ title: '¿Mandar el corte a la máquina?', confirmLabel: 'Sí, mandar a la máquina' });
  expect(JSON.parse(pedir.mock.calls[1][1].body)).toMatchObject({ confirmBot: true, confirmDxfOverwrite: true });
  expect(recibido).toHaveBeenCalledWith(expect.objectContaining({ envio }));
});
it('la pregunta de la máquina dice la carpeta de destino', async () => {
  const preguntar = vi.fn().mockResolvedValue('cancel');
  await ejecutarSalidaPedido({ ruta: '/api/cmt/enviar', usuario: 'IVÁN', preguntar, notify: vi.fn(), bot: true, maquina: true, carpeta: 'maqcorte\\2027\\COMBURSA', terminado: vi.fn() });
  expect(preguntar.mock.calls[0][0].message).toContain('a la máquina de corte, en maqcorte\\2027\\COMBURSA.');
});
it('cancelar la confirmación de máquina no envía el fichero', async () => {
  const pedir = vi.fn(); vi.stubGlobal('fetch', pedir);
  await ejecutarSalidaPedido({ ruta: '/api/cmt/enviar', usuario: 'IVÁN', preguntar: vi.fn().mockResolvedValue('cancel'), notify: vi.fn(), bot: true, maquina: true, terminado: vi.fn() });
  expect(pedir).not.toHaveBeenCalled();
});

it('mandar igual envía la huella leída, sin motivo, y vuelve a preguntar si el corte cambia otra vez', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(respuesta(409, { cambioCorte: true, mandarIgual: true, huella: 'primera' }))
    .mockResolvedValueOnce(respuesta(409, { cambioCorte: true, mandarIgual: true, huella: 'segunda', coordinaUrl: 'https://coordina.example.com' }));
  vi.stubGlobal('fetch', fetch);
  const preguntar = vi.fn().mockResolvedValueOnce('alternative')
    .mockResolvedValueOnce('confirm').mockResolvedValueOnce('confirm');
  await ejecutarSalidaPedido({ ruta: '/produccion', usuario: 'ANA', preguntar, notify: vi.fn(), terminado: vi.fn() });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(preguntar.mock.calls[0][0]).not.toHaveProperty('motivoAlternativo');
  expect(JSON.parse(fetch.mock.calls[1][1].body).mandarCorteIgual).toEqual({ huella: 'primera' });
  expect(preguntar.mock.calls[2][0]).toMatchObject({ confirmLabel: 'Abrir CoordinaOT', confirmHref: 'https://coordina.example.com' });
});

it('al confirmar paso «Reserva en RPS» manda confirmReservaOverwrite en lugar de confirmPdfOverwrite', async () => {
  const terminado = vi.fn(), preguntar = vi.fn().mockResolvedValue('confirm');
  const fetch = vi.fn()
    .mockResolvedValueOnce(respuesta(409, { needsConfirmation: true, paso: 'Reserva en RPS', existing: ['0234567.xls'] }))
    .mockResolvedValueOnce(respuesta(200, { ok: true, mensaje: 'Reserva escrita.' }));
  vi.stubGlobal('fetch', fetch);
  await ejecutarSalidaPedido({ ruta: '/api/piscinas/pedidos/AR2605269/produccion', usuario: 'IVÁN', preguntar, notify: vi.fn(), terminado });
  const cuerpo = JSON.parse(fetch.mock.calls[1][1].body);
  expect(cuerpo.confirmReservaOverwrite).toBe(true);
  expect(cuerpo.confirmPdfOverwrite).toBeUndefined();
  expect(terminado).toHaveBeenCalledOnce();
});

it('si el material ya está reservado, solo repite la reserva al confirmarlo', async () => {
  const pedir = vi.fn().mockResolvedValueOnce(respuesta(409, { reservaExistente: true, existing: ['OF 0235072: ya reservada en RPS'], error: 'Ya reservado.' }))
    .mockResolvedValueOnce(respuesta(200, { mensaje: 'Hecho' }));
  vi.stubGlobal('fetch', pedir);
  const preguntar = vi.fn().mockResolvedValue('confirm'), terminado = vi.fn();
  await ejecutarSalidaPedido({ ruta: '/reserva', usuario: 'IVÁN', preguntar, notify: vi.fn(), terminado });
  expect(preguntar.mock.calls[0][0]).toMatchObject({ title: 'Material ya reservado', details: ['OF 0235072: ya reservada en RPS'] });
  expect(JSON.parse(pedir.mock.calls[1][1].body).confirmarReserva).toBe(true);
  expect(terminado).toHaveBeenCalledOnce();
});

it('enseña qué se está haciendo mientras espera al servidor, y no mientras pregunta', async () => {
  const vistas: string[] = [];
  const mirar = () => { vistas.push(tareasEnCurso.leer().map(t => `${t.titulo} · ${t.detalle}`).join()); };
  const pedir = vi.fn()
    .mockImplementationOnce(async () => { mirar(); return respuesta(409, { needsConfirmation: true, existing: ['AR2606153-10.pdf'] }); })
    .mockImplementationOnce(async () => { mirar(); return respuesta(500, { error: 'No se puede escribir.' }); });
  vi.stubGlobal('fetch', pedir);
  await ejecutarSalidaPedido({ ruta: '/api/remolques/pedidos/AR2606153/regenerar', cuerpo: { soloPdf: true }, usuario: 'IVÁN',
    preguntar: vi.fn(async () => { mirar(); return 'confirm' as const; }), notify: vi.fn(), terminado: vi.fn() });
  mirar();
  expect(vistas).toEqual(['Generando el PDF · AR2606153', '', 'Generando el PDF · AR2606153', '']);
});
it('saca el pedido de la ruta', () => {
  expect(pedidoDeRuta('/api/reviews/AR.26.04286/produccion')).toBe('AR.26.04286');
  expect(pedidoDeRuta('/api/remolques/pedidos/AR2606153-2/corte/enviar')).toBe('AR2606153-2');
  expect(pedidoDeRuta('/api/parametros')).toBeUndefined();
});
