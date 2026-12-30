import { expect, it } from 'vitest';
import { calcularBolsas, nuevaBolsa } from './calculo.ts';
import { claveCorte, corteBolsas, prepararCorte } from './corteGuardado.ts';
import { leerPedidoBolsas, type FichaBolsa, type PedidoBolsas } from './ficha.ts';
import { AZUL_EUROPA } from './lonas.ts';

const ficha = (cambios: Partial<FichaBolsa> = {}): FichaBolsa => ({ ...nuevaBolsa(), of: '0235126', articulo: 'CAC30CM50CM', cantidad: 2, ...cambios });
const pedido = (...inputs: Partial<FichaBolsa>[]): PedidoBolsas => ({ schemaVersion: 1, kind: 'bolsas', orderCode: 'AR2606170', elementos: inputs.map((i, n) => ({ id: `b${n + 1}`, input: ficha(i) })) });
const errores = (p: PedidoBolsas) => calcularBolsas(p).avisos.filter(a => a.nivel === 'error').map(a => a.texto);

it('una bolsa completa da su corte, con el PVC y la cordura en un solo archivo', () => {
  const c = calcularBolsas(pedido({}));
  expect(c.avisos).toEqual([]);
  expect(c.cortes.map(r => r.titulo)).toEqual(['PVC 900 GR AZUL EUROPA 941', 'CORDURA']);
  expect(c.archivo?.nombre).toBe('AR2606170');
  expect(c.gasto).toMatchObject([{ codigo: 'LAC900AZEUP300', nombre: 'AZUL EUROPA 941', ofs: ['0235126'] }, { codigo: 'CORDUR33NEGRP160', ofs: ['0235126'] }]);
  expect(c.gasto[0].ml).toBeCloseTo(c.cortes[0].largo / 1000, 1);
  expect(c.lineas).toMatchObject([{ of: '0235126', cantidad: 2, color: 'AZUL EUROPA 941' }]);
});

it('una bolsa sin medida, sin lona o que no se conoce no deja sacar el archivo, pero las demás se ven', () => {
  const p = pedido({}, { articulo: '' }, { articulo: 'BR290X60:60CM' });
  const c = calcularBolsas(p);
  expect(c.archivo).toBeNull();
  expect(c.lineas).toHaveLength(1);
  expect(errores(p)).toEqual(['Bolsa B: elige el modelo y la medida.', 'Bolsa C: no hay piezas de la bolsa BR2-90X60H60.']);
  expect(errores(pedido({ lona: { codigo: '', nombre: '' } }))).toEqual(['Bolsa A: elige la lona.']);
});

it.each([['BR250X35:50CM', 'marcas'], ['BR250X30:45CM', 'cinta larga'], ['BR255X35:45CM', 'cinta larga'], ['BR265X35:55CM', 'cinta larga'], ['BR465X32,5:65CM', 'cinta corta']])(
  '%s espera respuesta: se ve, pero no se manda a la máquina', (articulo, que) => {
    const p = pedido({ articulo, cantidad: 1 }), c = calcularBolsas(p);
    expect(c.lineas).toHaveLength(1);
    expect(c.archivo).toBeNull();
    expect(errores(p).join()).toContain(que);
    expect(errores(p).join()).toContain('Estado de los modelos');
  });

it('sin OF no hay archivo', () => {
  const c = calcularBolsas(pedido({ of: 'SIN OF' }));
  expect(c.sinOf).toEqual(['b1']);
  expect(c.archivo).toBeNull();
});

it('el hilo aparte da el mismo corte que el cálculo directo', async () => {
  const lineas = calcularBolsas(pedido({ cantidad: 3 })).lineas, directo = structuredClone(corteBolsas(lineas));
  const otras = lineas.map(l => ({ ...l, cantidad: 4 }));
  await prepararCorte(otras);
  expect(corteBolsas(otras).rollos[0].puestas).toHaveLength(8);
  expect(corteBolsas(lineas)).toEqual(directo);
  expect(claveCorte(lineas)).not.toBe(claveCorte(otras));
});

it('lee el pedido de la pantalla y rechaza lo que no es una bolsa', () => {
  const p = pedido({});
  expect(leerPedidoBolsas(structuredClone(p))).toEqual(p);
  expect(() => leerPedidoBolsas({ ...p, elementos: [] })).toThrow('faltan las bolsas');
  expect(() => leerPedidoBolsas(pedido({ cantidad: 0 }))).toThrow('Bolsa A: revisa la cantidad');
  expect(() => leerPedidoBolsas(pedido({ cantidad: 1.5 }))).toThrow('Bolsa A: revisa la cantidad');
  expect(() => leerPedidoBolsas(pedido({ patron: 'otro' as never }))).toThrow('Bolsa A: revisa el patrón');
  expect(() => leerPedidoBolsas(pedido({ cantidad: 150 }, { cantidad: 100 }))).toThrow('más de 200 bolsas');
  expect(AZUL_EUROPA.codigo).toBe('LAC900AZEUP300');
});
