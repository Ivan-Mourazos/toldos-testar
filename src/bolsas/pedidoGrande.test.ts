import { comprobarPedido, linea } from './pedidoTestHelpers.ts';

// 22 bolsas. La oficina cortó normal la BN30H100 de este pedido.
comprobarPedido({ pedido: 'AR2501381', oficina: [11.214, 10.947], lineas: [linea('CAC45CM45CM', 2, 'reforzado'), linea('CAC45CM50CM', 16, 'reforzado'), linea('BN30CM100CM', 2, 'normal'), linea('BR260X40:55CM', 2, 'reforzado')] });
