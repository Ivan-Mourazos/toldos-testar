import { describe, expect, it, vi } from 'vitest';
import { comprobarStockLona, pasarAProduccionConStock } from './stockLonaProduccion.js';

const consultado = '2026-11-23T10:00:00.000Z';
const datos = { pedido: 'AR2600001', entrega: 11, cliente: 'Cliente', ofs: ['0290001', '0290002'], consultadoPor: 'IVÁN' };
const linea = { ofs: ['0290001'], codigo: 'LAC900GR38P300', descripcion: 'Lona gris', ml: 42.3, origen: 'corte' };
const faltaCoordina = { codigo: linea.codigo, descripcion: linea.descripcion, necesita: 42.3, disponible: 18.75, ofs: linea.ofs };
const falta = { ...faltaCoordina, stock: 18.75, reservado: 0, reservadoPropio: 0 };
function preparar(disponible = 18.75) {
  const stock = { reset: vi.fn(), getStock: vi.fn(async () => [{ code: linea.codigo, metros: disponible, reservado: 0, reservadoPropio: 0, disponible }]) };
  const coordina = { enviarStockLona: vi.fn(async () => ({ ok: true })) };
  const opciones = { ...datos, lineas: [linea], stock, coordina, now: () => new Date(consultado) };
  const comprobar = (lineas = [linea], lonasAprobadas) => comprobarStockLona({ ...opciones, lineas, lonasAprobadas });
  return { stock, coordina, comprobar, opciones };
}

it('consulta stock fresco y manda la entrega, los metros y las OF de cada lona a CoordinaOT', async () => {
  const { stock, coordina, comprobar } = preparar();
  expect(await comprobar()).toEqual({
    consultado, faltas: [falta], avisos: [
      'LAC900GR38P300 Lona gris: faltan 23,55 m. Necesitas 42,30 m y hay 18,75 m en stock.',
      'Al pasar el pedido en CoordinaOT podrás mandar el correo a Compras y Almacén.',
    ],
  });
  expect(stock.reset).toHaveBeenCalledBefore(stock.getStock);
  expect(stock.getStock).toHaveBeenCalledExactlyOnceWith([linea.codigo], { ofs: datos.ofs });
  expect(coordina.enviarStockLona).toHaveBeenCalledExactlyOnceWith({ ...datos,
    consultado, faltas: [falta], lonas: [linea],
  });
});

it('pasa las OF de la entrega a getStock y manda a CoordinaOT la cuenta completa de cada falta', async () => {
  const stock = {
    reset: vi.fn(),
    getStock: vi.fn(async () => [{ code: linea.codigo, metros: 100, reservado: 81.25, reservadoPropio: 15, disponible: 18.75 }]),
  };
  const coordina = { enviarStockLona: vi.fn(async () => ({ ok: true })) };
  const resultado = await comprobarStockLona({ ...datos, lineas: [linea], stock, coordina, now: () => new Date(consultado) });
  expect(stock.getStock).toHaveBeenCalledExactlyOnceWith([linea.codigo], { ofs: datos.ofs });
  expect(resultado.faltas).toEqual([{ ...faltaCoordina, stock: 100, reservado: 81.25, reservadoPropio: 15 }]);
  const [enviado] = coordina.enviarStockLona.mock.calls[0];
  expect(enviado.faltas).toEqual([{ ...faltaCoordina, stock: 100, reservado: 81.25, reservadoPropio: 15 }]);
  expect(Object.keys(enviado.faltas[0]).sort()).toEqual(['codigo', 'descripcion', 'disponible', 'necesita', 'ofs', 'reservado', 'reservadoPropio', 'stock']);
});

it.each(['corte', 'reserva'])('conserva el origen %s al aprobar los metros y OF propuestos', async origen => {
  const { coordina, comprobar } = preparar();
  await comprobar([{ ...linea, origen }], [{ codigo: linea.codigo, ml: linea.ml, ofs: linea.ofs }]);
  expect(coordina.enviarStockLona).toHaveBeenCalledWith(expect.objectContaining({
    lonas: [{ ...linea, origen, descripcion: 'LONA LAC900 2L 900G :GRIS CLARO 7374 RAL7038 :300AN' }],
  }));
});

it('usa los metros corregidos, descarta las filas quitadas y añade telas con las OF de la entrega por defecto', async () => {
  const { stock, coordina, comprobar } = preparar();
  const quitada = { ...linea, codigo: 'LAC900AZ02P300' };
  await comprobar([linea, quitada], [{ codigo: linea.codigo, ml: 20.125 }, { codigo: 'LAC900AZ10P300', ml: 5 }]);
  expect(stock.getStock).toHaveBeenCalledExactlyOnceWith([linea.codigo, 'LAC900AZ10P300'], { ofs: datos.ofs });
  expect(coordina.enviarStockLona).toHaveBeenCalledWith(expect.objectContaining({
    lonas: [
      { codigo: linea.codigo, ml: 20.125, origen: 'manual', ofs: linea.ofs, descripcion: expect.stringContaining('RAL7038') },
      { codigo: 'LAC900AZ10P300', ml: 5, origen: 'manual', ofs: datos.ofs, descripcion: expect.stringContaining('RAL5010') },
    ],
    faltas: [
      { codigo: linea.codigo, necesita: 20.125, disponible: 18.75, stock: 18.75, reservado: 0, reservadoPropio: 0, ofs: linea.ofs, descripcion: expect.stringContaining('RAL7038') },
      { codigo: 'LAC900AZ10P300', necesita: 5, disponible: 0, stock: 0, reservado: 0, reservadoPropio: 0, ofs: datos.ofs, descripcion: expect.stringContaining('RAL5010') },
    ],
  }));
});

it('permite quitar toda la propuesta sin consultar stock', async () => {
  const { stock, coordina, comprobar } = preparar();
  await comprobar([linea], []);
  expect(stock.getStock).not.toHaveBeenCalled();
  expect(coordina.enviarStockLona).toHaveBeenCalledExactlyOnceWith({ ...datos, consultado, lonas: [], faltas: [] });
});

it.each([
  [null], [1], [[null]], [[{ codigo: 'MAL FORMATO', ml: 1 }]], [[{ codigo: 'INEXISTENTE', ml: 1 }]],
  [[{ codigo: linea.codigo, ml: 0 }]], [[{ codigo: linea.codigo, ml: -1 }]], [[{ codigo: linea.codigo, ml: '4' }]],
  [[{ codigo: linea.codigo, ml: Infinity }]], [[{ codigo: linea.codigo, ml: 4, ofs: ['0290003'] }]],
  [[{ codigo: linea.codigo, ml: 4, ofs: '0290001' }]], [[{ codigo: linea.codigo, ml: 4 }, { codigo: linea.codigo, ml: 3 }]],
])('rechaza la lista inválida %j antes de consultar o preparar archivos', async lonasAprobadas => {
  const { stock, coordina, opciones } = preparar();
  const paso = { nombre: 'PDF', preparar: vi.fn() };
  await expect(pasarAProduccionConStock([paso], { ...opciones, lonasAprobadas })).rejects.toMatchObject({ statusCode: 400 });
  expect(stock.reset).not.toHaveBeenCalled();
  expect(stock.getStock).not.toHaveBeenCalled();
  expect(coordina.enviarStockLona).not.toHaveBeenCalled();
  expect(paso.preparar).not.toHaveBeenCalled();
});

it('manda una comprobación sin faltas para reemplazar la anterior', async () => {
  const { coordina, comprobar } = preparar(43);
  expect(await comprobar()).toEqual({ consultado, faltas: [], avisos: [] });
  expect(coordina.enviarStockLona).toHaveBeenCalledWith(expect.objectContaining({ faltas: [] }));
});

it('avisa si RPS falla y no manda una comprobación a CoordinaOT', async () => {
  const { stock, coordina, comprobar } = preparar();
  stock.getStock.mockRejectedValueOnce(new Error('RPS caído'));
  expect(await comprobar()).toEqual({ consultado: null, faltas: [], avisos: ['No se pudo comprobar el stock de lona.'] });
  expect(coordina.enviarStockLona).not.toHaveBeenCalled();
});

it('conserva la falta si falla el aviso a CoordinaOT', async () => {
  const { coordina, comprobar } = preparar();
  coordina.enviarStockLona.mockResolvedValueOnce({ ok: false });
  const resultado = await comprobar();
  expect(resultado.faltas).toEqual([falta]);
  expect(resultado.avisos.at(-1)).toBe('No se pudo avisar a CoordinaOT del stock de lona.');
});

it('registra el rechazo de CoordinaOT sin mostrar el error técnico', async () => {
  const { coordina, comprobar } = preparar();
  const registro = vi.spyOn(console, 'warn').mockImplementation(() => {});
  coordina.enviarStockLona.mockResolvedValueOnce({ ok: false, motivo: 'CoordinaOT respondió 400: Stock de lona no válido' });
  const resultado = await comprobar();
  expect(resultado.avisos.at(-1)).toBe('No se pudo avisar a CoordinaOT del stock de lona.');
  expect(registro).toHaveBeenCalledWith(expect.stringContaining('CoordinaOT respondió 400: Stock de lona no válido'), expect.any(String));
  registro.mockRestore();
});

it('sin lonas que comprobar no consulta ni avisa', async () => {
  const { stock, coordina, comprobar } = preparar();
  expect(await comprobar([])).toEqual({ consultado: null, faltas: [], avisos: [] });
  expect(stock.reset).not.toHaveBeenCalled();
  expect(stock.getStock).not.toHaveBeenCalled();
  expect(coordina.enviarStockLona).not.toHaveBeenCalled();
});

it('quita de cada lona las OF que no son de la entrega antes de avisar a CoordinaOT', async () => {
  const { coordina, comprobar } = preparar();
  await comprobar([{ ...linea, ofs: ['0290001', '0299999'] }, { ...linea, codigo: 'LAC900AZ02P300', ofs: ['0299999'] }]);
  const { lonas, faltas } = coordina.enviarStockLona.mock.calls[0][0];
  expect(lonas.map(l => l.ofs)).toEqual([['0290001'], datos.ofs]);
  expect(faltas[0].ofs).toEqual(['0290001']);
});

it('no comprueba las lonas acrílicas: ya se asignan con la reserva', async () => {
  const { stock, coordina, comprobar } = preparar();
  const acrilica = { ofs: ['0290002'], codigo: 'ACRILI2427P120', descripcion: 'ACR ACQUAMARINA', ml: 12, origen: 'reserva' };
  const resultado = await comprobar([linea, acrilica]);
  expect(stock.getStock).toHaveBeenCalledExactlyOnceWith([linea.codigo], { ofs: datos.ofs });
  expect(resultado.faltas).toEqual([falta]);
  expect(coordina.enviarStockLona.mock.calls[0][0].lonas).toEqual([linea]);
});

it('si solo hay acrílicas deja la entrega comprobada, sin faltas ni consulta de stock', async () => {
  const { stock, coordina, comprobar } = preparar();
  const acrilica = { ofs: ['0290001'], codigo: 'ACRILI2427P120', descripcion: 'ACR ACQUAMARINA', ml: 12, origen: 'reserva' };
  expect(await comprobar([acrilica])).toEqual({ consultado, faltas: [], avisos: [] });
  expect(stock.getStock).not.toHaveBeenCalled();
  expect(coordina.enviarStockLona).toHaveBeenCalledExactlyOnceWith({ ...datos, consultado, faltas: [], lonas: [] });
});

it('no comprueba lo que ya va en el Excel de asignación', async () => {
  const { stock, coordina, opciones } = preparar();
  const pvc = { ofs: ['0290002'], codigo: 'ALPHAAM03P250', descripcion: 'PVC 580 AMARILLO 1003', ml: 8, origen: 'corte' };
  const resultado = await comprobarStockLona({ ...opciones, lineas: [linea, pvc], enExcel: ['ALPHAAM03P250'] });
  expect(stock.getStock).toHaveBeenCalledExactlyOnceWith([linea.codigo], { ofs: datos.ofs });
  expect(resultado.faltas).toEqual([falta]);
  expect(coordina.enviarStockLona.mock.calls[0][0].lonas).toEqual([linea]);
});


it('no comprueba las lonas de OF con un artículo incluido en reservas', async () => {
  const { stock, coordina, opciones } = preparar();
  const pvc = { ofs: ['0290002'], codigo: 'ALPHAAM03P250', descripcion: 'PVC 580 AMARILLO 1003', ml: 8, origen: 'corte' };
  const articulosVenta = vi.fn(async () => [{ of: '0290002', codigo: 'H0K400111-0', generico: 'H0K', subfamilia: null }]);
  const resultado = await comprobarStockLona({ ...opciones, lineas: [linea, pvc], articulosVenta });
  expect(articulosVenta).toHaveBeenCalledExactlyOnceWith(datos.pedido);
  expect(stock.getStock).toHaveBeenCalledExactlyOnceWith([linea.codigo], { ofs: datos.ofs });
  expect(resultado.faltas).toEqual([falta]);
  expect(coordina.enviarStockLona.mock.calls[0][0].lonas).toEqual([linea]);
});

it('si RPS no dice el artículo de cada OF, se comprueba todo', async () => {
  const { stock, opciones } = preparar();
  await comprobarStockLona({ ...opciones, articulosVenta: async () => { throw new Error('RPS caído'); } });
  expect(stock.getStock).toHaveBeenCalledOnce();
});

describe('otras marcas y otro ancho', () => {
  const azul = { ofs: ['0290001'], codigo: 'ALPHAAZ15P250', descripcion: 'PVC 580 AZUL 5015 · 250 AN', ml: 40, origen: 'corte' };
  const grupo = { nombre: 'PVC 580 AZUL 5015 · 250 AN', mismoAncho: ['ALPHAAZ15P250', 'NS86AZ15P250'], masAnchas: [{ codigo: 'ALPHAAZ15P300', ancho: 300 }] };
  const fila = (code, disponible) => ({ code, metros: disponible, reservado: 0, reservadoPropio: 0, disponible, mayorBobinaDisponible: disponible });
  function montar(filas) {
    const stock = { reset: vi.fn(), grupoLona: vi.fn(async () => grupo), getStock: vi.fn(async codigos => filas.filter(f => codigos.includes(f.code))) };
    const coordina = { enviarStockLona: vi.fn(async () => ({ ok: true })) };
    const paso = { nombre: 'PDF', preparar: vi.fn(async () => ({ status: 200, cuerpo: {} })) };
    const pasar = avisarAncho => pasarAProduccionConStock([paso], { ...datos, lineas: [azul], stock, coordina, now: () => new Date(consultado), avisarAncho });
    return { stock, coordina, paso, pasar };
  }

  it('pide el stock de toda la lona, de todas las marcas y anchos', async () => {
    const { stock, coordina, pasar } = montar([fila('ALPHAAZ15P250', 0), fila('NS86AZ15P250', 65)]);
    const resultado = await pasar();
    expect(stock.grupoLona).toHaveBeenCalledWith('ALPHAAZ15P250', 'PVC 580 AZUL 5015 · 250 AN', 250);
    expect(stock.getStock).toHaveBeenCalledWith(['ALPHAAZ15P250', 'NS86AZ15P250', 'ALPHAAZ15P300'], { ofs: datos.ofs });
    expect(resultado.status).toBe(200);
    expect(coordina.enviarStockLona.mock.calls[0][0].faltas).toEqual([]);
  });

  it('si solo llega una más ancha, pregunta antes de preparar nada', async () => {
    const { paso, coordina, pasar } = montar([fila('ALPHAAZ15P250', 10), fila('ALPHAAZ15P300', 65)]);
    expect(await pasar()).toEqual({ status: 409, cuerpo: { needsAnchoDecision: true, error: 'Hay lona de otro ancho', detalles: [
      'No llega ninguna bobina de ALPHAAZ15P250 PVC 580 AZUL 5015 · 250 AN (necesita 40,00 m), pero hay una de 300 AN con 65,00 m (ALPHAAZ15P300).',
    ] } });
    expect(paso.preparar).not.toHaveBeenCalled();
    expect(coordina.enviarStockLona).not.toHaveBeenCalled();
  });

  it('decidido avisar, va como falta a CoordinaOT', async () => {
    const { coordina, pasar } = montar([fila('ALPHAAZ15P250', 10), fila('ALPHAAZ15P300', 65)]);
    const resultado = await pasar(true);
    expect(resultado.status).toBe(200);
    expect(coordina.enviarStockLona.mock.calls[0][0].faltas).toEqual([expect.objectContaining({ codigo: 'ALPHAAZ15P250', necesita: 40, disponible: 10 })]);
  });

  it('decidido no avisar, no hay falta y se dice de qué bobina se corta', async () => {
    const { coordina, pasar } = montar([fila('ALPHAAZ15P250', 10), fila('ALPHAAZ15P300', 65)]);
    const resultado = await pasar(false);
    expect(coordina.enviarStockLona.mock.calls[0][0].faltas).toEqual([]);
    expect(resultado.cuerpo.avisos).toContain('ALPHAAZ15P250 PVC 580 AZUL 5015 · 250 AN: no se avisa a Compras; se cortará de la bobina de 300 AN (ALPHAAZ15P300, 65,00 m).');
  });

  it('en el plano manual no hay a quién preguntar: avisa', async () => {
    const { stock, coordina } = montar([fila('ALPHAAZ15P250', 10), fila('ALPHAAZ15P300', 65)]);
    await comprobarStockLona({ ...datos, lineas: [azul], stock, coordina, now: () => new Date(consultado) });
    expect(coordina.enviarStockLona.mock.calls[0][0].faltas).toEqual([expect.objectContaining({ codigo: 'ALPHAAZ15P250' })]);
  });
});

it('con la lona repartida en rollos, comprueba bobina a bobina y a CoordinaOT le manda lo de siempre', async () => {
  const { coordina, opciones } = preparar();
  const rollo = ml => ({ ...linea, ml, enRollo: true });
  const libres = { reset: vi.fn(), getStock: vi.fn(async () => [{ code: linea.codigo, metros: 60, disponible: 60, mayorBobinaDisponible: 30, bobinasLibres: [30, 30] }]) };
  const lineas = [rollo(29), rollo(20)];
  const bien = await comprobarStockLona({ ...opciones, stock: libres, lineas });
  expect(bien.faltas).toEqual([]);
  expect(coordina.enviarStockLona.mock.calls[0][0].lonas).toEqual([expect.not.objectContaining({ tramos: expect.anything() })]);
  // Aprobada sin cambiar los metros vale igual; corregida a mano ya no se sabe cómo va en los rollos.
  expect((await comprobarStockLona({ ...opciones, stock: libres, lineas, lonasAprobadas: [{ codigo: linea.codigo, ml: 49 }] })).faltas).toEqual([]);
  expect((await comprobarStockLona({ ...opciones, stock: libres, lineas, lonasAprobadas: [{ codigo: linea.codigo, ml: 50 }] })).faltas).toHaveLength(1);
});
