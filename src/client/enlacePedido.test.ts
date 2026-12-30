import { describe, expect, it } from 'vitest';
import { MENSAJE_ABRIR_PEDIDO, destinoDeEnlace, origenDeCoordina, pedidoDeEnlace, pedidoDeMensaje, pedidoGuardado, revisionDeEnlace, sinPedidoEnEnlace } from './enlacePedido';

describe('pedidoDeEnlace', () => {
  it('saca el número de pedido de la dirección', () => {
    expect(pedidoDeEnlace('?pedido=AR2604351')).toBe('AR2604351');
  });

  it('lo deja sin puntos, espacios ni guiones y en mayúsculas: así van los archivos', () => {
    expect(pedidoDeEnlace('?pedido=AR.26.04351')).toBe('AR2604351');
    expect(pedidoDeEnlace('?pedido=%20ar-26-04351%20')).toBe('AR2604351');
  });

  it('sin número, o con algo que no es un pedido, no hay nada que abrir', () => {
    expect(pedidoDeEnlace('')).toBeNull();
    expect(pedidoDeEnlace('?pedido=')).toBeNull();
    expect(pedidoDeEnlace('?pedido=hola')).toBeNull();
    expect(pedidoDeEnlace('?pedido=AR26')).toBeNull();
    expect(pedidoDeEnlace('?otra=AR2604351')).toBeNull();
  });
});

describe('mensajes de CoordinaOT', () => {
  const mensaje = (url: unknown) => ({ tipo: MENSAJE_ABRIR_PEDIDO, url });

  it('saca el pedido y si es para plantear o para revisar', () => {
    expect(pedidoDeMensaje(mensaje('http://x:4400/?pedido=AR2604351'))).toEqual({ numero: 'AR2604351', modo: 'pedido' });
    expect(pedidoDeMensaje(mensaje('http://x:4400/?revisar=AR2604351'))).toEqual({ numero: 'AR2604351', modo: 'revisar' });
  });

  it('ignora lo que no sea un pedido válido', () => {
    expect(pedidoDeMensaje(null)).toBeNull();
    expect(pedidoDeMensaje('hola')).toBeNull();
    expect(pedidoDeMensaje({ tipo: 'otro', url: 'http://x/?pedido=AR2604351' })).toBeNull();
    expect(pedidoDeMensaje(mensaje(7))).toBeNull();
    expect(pedidoDeMensaje(mensaje('no es una dirección'))).toBeNull();
    expect(pedidoDeMensaje(mensaje('http://x:4400/?pedido=hola'))).toBeNull();
  });

  it('solo atiende a CoordinaOT', () => {
    expect(origenDeCoordina('http://coordina')).toBe(true);
    expect(origenDeCoordina('http://coordina.toldosgomez.local')).toBe(true);
    expect(origenDeCoordina('http://192.168.0.90:4300')).toBe(true);
    expect(origenDeCoordina('http://192.168.0.90:4100')).toBe(false);
    expect(origenDeCoordina('http://coordina.ejemplo.com')).toBe(false);
    expect(origenDeCoordina('null')).toBe(false);
  });
});

describe('sinPedidoEnEnlace', () => {
  it('quita el pedido y conserva lo demás', () => {
    expect(sinPedidoEnEnlace('http://x:4400/?pedido=AR2604351')).toBe('/');
    expect(sinPedidoEnEnlace('http://x:4400/?a=1&pedido=AR2604351#abajo')).toBe('/?a=1#abajo');
  });
});

describe('revisionDeEnlace', () => {
  it('saca el pedido a revisar, normalizado igual que el de plantear', () => {
    expect(revisionDeEnlace('?revisar=AR.26.04351')).toBe('AR2604351');
    expect(revisionDeEnlace('?revisar=hola')).toBeNull();
    expect(revisionDeEnlace('?pedido=AR2604351')).toBeNull();
  });

  it('sinPedidoEnEnlace también lo quita, para que recargar no lo vuelva a abrir', () => {
    expect(sinPedidoEnEnlace('http://x:4400/?revisar=AR2604351')).toBe('/');
  });
});

describe('destinoDeEnlace — «Plantear» de CoordinaOT con un pedido ya guardado (Iván, 21/10/2026)', () => {
  const respuesta = (status: number) => ({ ok: status < 400, status }) as Response;
  it('si el pedido ya está en Pedidos (toldos o remolques), se abre allí y no se toca Nuevo pedido', async () => {
    const pedidas: string[] = [];
    const toldos = async (url: string) => { pedidas.push(url); return respuesta(url.startsWith('/api/reviews/') ? 200 : 404); };
    expect(await destinoDeEnlace('AR2605158', toldos)).toBe('revisar');
    expect(pedidas[0]).toBe('/api/reviews/AR2605158');
    const remolques = async (url: string) => respuesta(url.startsWith('/api/remolques/') ? 200 : 404);
    expect(await destinoDeEnlace('AR2605158', remolques)).toBe('revisar');
  });
  it('si no está guardado en ninguno, se plantea: se busca y se carga en Nuevo pedido, como hasta ahora', async () => {
    expect(await destinoDeEnlace('AR2605999', async () => respuesta(404))).toBe('plantear');
  });
  it('si no se puede comprobar, se plantea como hasta ahora', async () => {
    expect(await destinoDeEnlace('AR2605999', async () => { throw new Error('sin red'); })).toBe('plantear');
  });
});

describe('pedidoGuardado — «Revisar» de CoordinaOT sin esperar a las listas', () => {
  const servidor = (pedidos: Record<string, object>) => async (url: string) => ({
    ok: url in pedidos, status: url in pedidos ? 200 : 404, json: async () => pedidos[url] ?? { error: 'No está' },
  }) as Response;

  it('pregunta en todos los productos y da el pedido ya leído', async () => {
    const datos = { orderCode: 'AR2605158', status: 'PENDING_REVIEW', updatedAt: '2026-10-21' };
    expect(await pedidoGuardado('AR2605158', servidor({ '/api/remolques/pedidos/AR2605158': datos })))
      .toEqual({ orderCode: 'AR2605158', producto: 'remolques', datos });
  });

  it('en dos productos, antes el pendiente y si no el más reciente, como en la bandeja', async () => {
    const pedido = (status: string, updatedAt: string) => ({ orderCode: 'AR2605158', status, updatedAt });
    const de = async (toldos: object, puertas: object) => (await pedidoGuardado('AR2605158',
      servidor({ '/api/reviews/AR2605158': toldos, '/api/puertas/pedidos/AR2605158': puertas })))?.producto;
    expect(await de(pedido('PRODUCED', '2026-10-21'), pedido('PENDING_REVIEW', '2026-10-01'))).toBe('puertas');
    expect(await de(pedido('PRODUCED', '2026-10-21'), pedido('PRODUCED', '2026-10-01'))).toBe('toldos');
  });

  it('encuentra las bolsas, que están siempre encendidas', async () => {
    const datos = { orderCode: 'AR2606156', status: 'PENDING_REVIEW' };
    expect(await pedidoGuardado('AR2606156', servidor({ '/api/bolsas/pedidos/AR2606156': datos })))
      .toEqual({ orderCode: 'AR2606156', producto: 'bolsas', datos });
  });

  it('piscinas solo si están encendidas', async () => {
    const piscinas = servidor({ '/api/piscinas/pedidos/AR2605158': { orderCode: 'AR2605158', status: 'PRODUCED' } });
    expect(await pedidoGuardado('AR2605158', piscinas)).toBeNull();
    expect((await pedidoGuardado('AR2605158', piscinas, { piscinas: true }))?.producto).toBe('piscinas');
  });

  it('sin respuesta o con otro número dentro, null: se busca en las listas', async () => {
    expect(await pedidoGuardado('AR2605158', async () => { throw new Error('sin red'); })).toBeNull();
    expect(await pedidoGuardado('AR2605158', servidor({ '/api/reviews/AR2605158': { orderCode: 'AR2600001' } }))).toBeNull();
  });
});
