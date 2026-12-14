import { normalizeFaldon, VENTANA_POR_DEFECTO } from '../../faldonConfiguration.js';

const pedido = 'AR2605652', of = '0234183', tela = 'ACRILI2170P120';
const medidasComunes = { tipo: 'LATERAL', separacion: 10, medidaCentroACentro: 181, bajoDesdeSuelo: 0,
  remates: { pared: { tipo: 'BN_TIRA' }, abajo: { tipo: 'BN_TIRA', tiraConOreja: true } } };

function lateral(letra, alto, medidas) {
  const faldon = normalizeFaldon({ ...medidasComunes, ...medidas });
  faldon.ventana = { ...VENTANA_POR_DEFECTO, alto, rolloCristal: 137 };
  return { id: letra, letra, of, model: 'FALDON LATERAL', workType: 'FABRIC_ONLY', units: 1, faldon };
}

export function pedido5652() {
  return { orderCode: pedido, customer: 'MAHOU, S.A. - VINOTECA CANGAS', technician: 'WEB',
    orderDate: '2026-12-11', sameFabric: true, fabric: tela, awnings: [
      // Iván: la carga está a 209 de pared y el bajo termina a 28 + 100.
      lateral('A', 126, { mano: 'MFI', medidaDesdePared: 209, alturaAtras: 249, alturaDelante: 208,
        alturaDesdeSueloAtras: 249, alturaDesdeSueloDelante: 208, anchoFaldon: 128,
        diagonal: 288, origenDiagonal: 'PARED', diagonal2: 271, origenDiagonal2: 'RECORTE',
        encuentroTubo: 'PEDIDO', anchoEncuentro: 28, bajadaEncuentro: 18, recorteAbajo: { ancho: 28, alto: 10 } }),
      lateral('B', 135.2, { mano: 'MFD', medidaDesdePared: 185, alturaAtras: 253, alturaDelante: 212,
        alturaDesdeSueloAtras: 253, alturaDesdeSueloDelante: 212, diagonal: 273, anchoFaldon: 100, encuentroTubo: 'ESTANDAR' })
    ]
  };
}
