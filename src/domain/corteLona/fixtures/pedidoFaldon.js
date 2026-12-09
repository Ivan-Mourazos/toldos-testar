export function pedidoFaldon() {
  return {
    orderCode: 'AR2602384', customer: 'PRUEBA FALDÓN', fabric: 'ACRILI2170P120',
    awnings: [{ id: 'b', letra: 'B', of: '0228555', model: 'FALDON FRONTAL', workType: 'FABRIC_ONLY', units: 1,
      faldon: { tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 },
        remates: { izquierda: { tipo: 'BN_VELCRO', bastilla: 1, velcro: 'SUAVE', velcroCara: 'REVÉS' } } } }]
  };
}
