import { expect, it } from 'vitest';
import { lonasPiscina } from './lonas.ts';

const articulo = (code: string, description: string) => ({ code, description });

it('ofrece las lonas de piscina de RPS con su ancho y el nombre de los planos', () => {
  expect(lonasPiscina([
    articulo('RECOVEAZCLP300', 'LONA RECOVER 1 L 620 :AZUL CLARO:300 AN'),
    articulo('RECOVEAZCLP250', 'LONA RECOVER 1L 620 :AZUL CLARO :250 AN'),
    articulo('NS86PAZ/NEP250', 'LONA PISCINA NS86 1L 630 g/m² :AZUL/NEGRO :250 AN'),
    articulo('COVERVECRP250', 'LONA COVER 1 L 650 GR :VERDE/CREMA :250 AN'),
    articulo('COVEVECRP300', 'LONA PISCINA BICOLOR 2 L 650g/m² :VERDE/CREMA :300 AN'),
    articulo('POOLAZ/NEP250', 'LONA POOL (piscina) 1C 550-580G :AZUL/NEGRO :250 AN'),
  ])).toEqual([
    { codigo: 'COVEVECRP300', nombre: 'BICOLOR VERDE/CREMA', rollo: 300 },
    { codigo: 'COVERVECRP250', nombre: 'COVER VERDE/CREMA', rollo: 250 },
    { codigo: 'NS86PAZ/NEP250', nombre: 'NS86 AZUL/NEGRO', rollo: 250 },
    { codigo: 'POOLAZ/NEP250', nombre: 'POOL AZUL/NEGRO', rollo: 250 },
    { codigo: 'RECOVEAZCLP250', nombre: 'RECOVER AZUL CLARO', rollo: 250 },
    { codigo: 'RECOVEAZCLP300', nombre: 'RECOVER AZUL CLARO', rollo: 300 },
  ]);
});

it('no ofrece otras lonas, la rejilla ni una lona sin ancho', () => {
  expect(lonasPiscina([
    articulo('NS86B1NEGRP250', 'LONA  NS86 2L 630 g/m² IGNIFUGA B1 T2:NEGRO:250 AN'),
    articulo('PANPISCINA', 'PAÑO DE REJILLA DE 3ª AZUL DE 35 CM DESAGUES PISCINAS (STOCK)'),
    articulo('RECOVERARO', 'LONA RECOVER 1L 620 :AZUL CLARO'),
  ])).toEqual([]);
});
