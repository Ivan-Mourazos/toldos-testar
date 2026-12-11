import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generarCorteLona } from '../../src/domain/corteLona/index.js';
import { limiteVentanaLateral, normalizeFaldon, VENTANA_POR_DEFECTO } from '../../src/domain/faldonConfiguration.js';
import { calculateOrder } from '../../src/domain/rules.js';

const pedido = 'AR2605652', of = '0234183', tela = 'ACRILI2170P120', cristal = 'CRISTATP137650';
const red = String.raw`\\192.168.0.128\Oftecnica\Oficina Tecnica\DXF PRUEBAS WEB\TOLDOS\AR2605652 FALDONES WEB`;
const margenSuperior = 25;
const medidasComunes = { tipo: 'LATERAL', separacion: 10, medidaCentroACentro: 181, bajoDesdeSuelo: 10,
  remates: { pared: { tipo: 'BN_TIRA' }, abajo: { tipo: 'BN_TIRA', tiraConOreja: true } } };

function lateral(letra, medidas) {
  const faldon = normalizeFaldon({ ...medidasComunes, ...medidas });
  const alto = Math.floor((limiteVentanaLateral(faldon) - VENTANA_POR_DEFECTO.abajo - margenSuperior) * 10) / 10;
  assert(alto > 0, `El lateral ${letra} no deja sitio a la ventana`);
  faldon.ventana = { ...VENTANA_POR_DEFECTO, alto, rolloCristal: 137 };
  return { id: letra, letra, of, model: 'FALDON LATERAL', workType: 'FABRIC_ONLY', units: 1, faldon };
}

const order = { orderCode: pedido, customer: 'MAHOU, S.A. - VINOTECA CANGAS', technician: 'WEB',
  orderDate: '2026-12-11', sameFabric: true, fabric: tela, awnings: [
    lateral('A', { mano: 'MFI', medidaDesdePared: 209, alturaAtras: 249, alturaDelante: 208,
      alturaDesdeSueloAtras: 249, alturaDesdeSueloDelante: 208, diagonal: 271, anchoFaldon: 128,
      encuentroTubo: 'PEDIDO', anchoEncuentro: 28, bajadaEncuentro: 18 }),
    lateral('B', { mano: 'MFD', medidaDesdePared: 185, alturaAtras: 253, alturaDelante: 212,
      alturaDesdeSueloAtras: 253, alturaDesdeSueloDelante: 212, diagonal: 273, anchoFaldon: 100, encuentroTubo: 'ESTANDAR' })
  ] };

function generar({ aLaRed }) {
  const calculo = calculateOrder(order);
  const errores = calculo.diagnostics.filter(d => d.level === 'error');
  assert(errores.length === 0, errores.map(d => d.message).join('\n'));
  assert.equal(calculo.ofs.length, 2);
  const resultado = generarCorteLona(order, { ofStockSacos: '0230811' });
  const corteTela = resultado.cortes.conSacos.find(c => c.codigoTela === tela);
  const corteCristal = resultado.cortes.conSacos.find(c => c.codigoTela === cristal);
  const plano = resultado.plano.find(p => p.codigoTela === tela);
  assert.equal(corteTela?.piezas.flatMap(t => t.piezas).length, 6);
  assert.equal(corteCristal?.piezas.flatMap(t => t.piezas).length, 2);
  assert.equal(plano?.geometria.hojas.length, 2);

  const salida = aLaRed ? red : join(import.meta.dirname, '..', '..', 'tmp', pedido);
  const archivos = [
    [`${pedido} FICHA.json`, Buffer.from(`${JSON.stringify(order, null, 2)}\n`)],
    [`${pedido} PLANO.dxf`, Buffer.from(plano.dxf, plano.codificacion)],
    [`${pedido} ${tela}.dxf`, Buffer.from(corteTela.dxf, corteTela.codificacion)],
    [`${pedido} ${cristal}.dxf`, Buffer.from(corteCristal.dxf, corteCristal.codificacion)]
  ];
  if (!existsSync(salida)) mkdirSync(salida, { recursive: !aLaRed });
  // La regeneración puede compartir carpeta con la primera prueba. Nunca sustituye un DXF distinto en red.
  for (const [nombre, datos] of archivos) {
    const ruta = join(salida, nombre);
    if (aLaRed && existsSync(ruta)) assert(readFileSync(ruta).equals(datos), `Ya existe otro archivo en ${ruta}`);
  }
  for (const [nombre, datos] of archivos) {
    const ruta = join(salida, nombre);
    if (!aLaRed || !existsSync(ruta)) writeFileSync(ruta, datos, { flag: aLaRed ? 'wx' : 'w' });
    assert(readFileSync(ruta).equals(datos), `No coincide el archivo escrito ${ruta}`);
  }

  const reserva = new Map();
  for (const bloque of calculo.ofs) {
    for (const { code, quantity } of bloque.materials) reserva.set(code, (reserva.get(code) ?? 0) + quantity);
  }
  console.log(JSON.stringify({ salida, archivos: archivos.map(([nombre]) => nombre), of, reserva: Object.fromEntries(reserva),
    piezas: resultado.cortes.conSacos.flatMap(c => c.piezas.flatMap(t => t.piezas.map(p => ({
      nombre: p.nombre, corteCm: [p.largo / 10, p.alto / 10].map(n => Math.round(n * 100) / 100),
      ...(p.tira ? { ollaos: p.geometria.circulos.map(o => Math.round(o.x) / 10) } : {})
    })))), ventanas: order.awnings.map(t => [t.letra, t.faldon.ventana.alto]), avisos: resultado.avisos
  }, null, 2));
}

const argumentos = process.argv.slice(2);
assert(argumentos.length === 0 || (argumentos.length === 1 && argumentos[0] === '--red'), 'Uso: node generar-5652.mjs [--red]');
generar({ aLaRed: argumentos.includes('--red') });
