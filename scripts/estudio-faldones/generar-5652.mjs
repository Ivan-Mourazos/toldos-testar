import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generarCorteLona } from '../../src/domain/corteLona/index.js';
import { pedido5652 } from '../../src/domain/corteLona/fixtures/pedido5652.js';
import { calculateOrder } from '../../src/domain/rules.js';

const pedido = 'AR2605652', of = '0234183', tela = 'ACRILI2170P120', cristal = 'CRISTATP137650';
const red = String.raw`\\192.168.0.128\Oftecnica\Oficina Tecnica\DXF PRUEBAS WEB\TOLDOS\AR2605652 FALDONES WEB`;
const order = pedido5652();

function generar({ aLaRed, sobrescribir }) {
  const calculo = calculateOrder(order);
  const errores = calculo.diagnostics.filter(d => d.level === 'error');
  assert(errores.length === 0, errores.map(d => d.message).join('\n'));
  assert.equal(calculo.ofs.length, 2);
  const resultado = generarCorteLona(order, { ofStockSacos: '0230811' });
  const corteTela = resultado.cortes.conSacos.find(c => c.codigoTela === tela);
  const corteCristal = resultado.cortes.conSacos.find(c => c.codigoTela === cristal);
  const plano = resultado.plano.find(p => p.codigoTela === tela);
  assert.equal(corteTela?.piezas.flatMap(t => t.piezas).length, 2);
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
  // Una sustitución explícita afecta solo a los cuatro nombres de este pedido.
  for (const [nombre, datos] of archivos) {
    const ruta = join(salida, nombre);
    if (aLaRed && !sobrescribir && existsSync(ruta)) assert(readFileSync(ruta).equals(datos), `Ya existe otro archivo en ${ruta}`);
  }
  for (const [nombre, datos] of archivos) {
    const ruta = join(salida, nombre);
    if (!aLaRed || sobrescribir || !existsSync(ruta)) writeFileSync(ruta, datos, { flag: aLaRed && !sobrescribir ? 'wx' : 'w' });
    assert(readFileSync(ruta).equals(datos), `No coincide el archivo escrito ${ruta}`);
  }

  const reserva = new Map();
  for (const bloque of calculo.ofs) {
    for (const { code, quantity } of bloque.materials) reserva.set(code, (reserva.get(code) ?? 0) + quantity);
  }
  console.log(JSON.stringify({ salida, archivos: archivos.map(([nombre]) => nombre), of, reserva: Object.fromEntries(reserva),
    piezas: resultado.cortes.conSacos.flatMap(c => c.piezas.flatMap(t => t.piezas.map(p => ({
      nombre: p.nombre, corteCm: [p.largo / 10, p.alto / 10].map(n => Math.round(n * 100) / 100)
    })))), ventanas: order.awnings.map(t => [t.letra, t.faldon.ventana.alto]), avisos: resultado.avisos
  }, null, 2));
}

const argumentos = process.argv.slice(2);
const aLaRed = argumentos[0] === '--red', sobrescribir = argumentos[1] === '--sobrescribir';
assert(argumentos.length === 0 || (aLaRed && (argumentos.length === 1 || (argumentos.length === 2 && sobrescribir))),
  'Uso: node generar-5652.mjs [--red [--sobrescribir]]');
generar({ aLaRed, sobrescribir });
