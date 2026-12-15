// Se ejecuta después de actualizar el catálogo, con los DXF locales de los maestros.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import catalogo from '../src/assa/catalogoModelos.json' with { type: 'json' };
import { codigoAssa } from '../src/assa/codigos.js';
import { leerPlanoDxf } from './lib/plano-dxf.mjs';
import { puntos, entidadesMm, firmaEntidades, textoDeReferencia } from './assa-investigacion/dibujos.mjs';
import { dentro, unico } from './assa-investigacion/geometria.mjs';

const imprimir = p => !/^(vent-pre-noimpr|no imprimir|borrar|RECUADROS)$/i.test(p.capa);
const ruta = new URL('../src/assa/dibujosConfeccion.json', import.meta.url);
const original = fs.readFileSync(ruta, 'utf8');
const anteriores = JSON.parse(original);
const lotes = Object.fromEntries(Object.entries(anteriores).filter(([, d]) => !catalogo.plantillasCorte[d.fuente]));
const nuevos = {};

function extraer(modelo, fuente) {
  // Cada DIMENSION precede a su bloque expandido. Los extremos de la definición
  // identifican la pieza aunque las flechas y el texto estén fuera de ella.
  const hijos = new Map();
  for (const [i, p] of modelo.entries()) if (p.tipo === 'cota' && p.a && p.b && imprimir(p)) {
    const es = [];
    for (let j = i + 1; modelo[j]?.deCota; j++) if (imprimir(modelo[j])) es.push(modelo[j]);
    if (es.length) hijos.set(p, es);
  }
  const visibles = modelo.filter(p => !p.deCota && imprimir(p) && ['raya', 'arco', 'relleno', 'texto'].includes(p.tipo));
  for (const [codigo, ref] of Object.entries(catalogo.referencias)) {
    if (lotes[codigo] || nuevos[codigo] || !ref.cuerpos[fuente]) continue;
    const ficha = ref.fuentes[fuente];
    // Se busca el paño con las líneas de confección de la izquierda. Los de
    // máquina pueden tener las mismas medidas, pero carecen de esas líneas.
    // Se prefiere la fila con su propio corte frente a copias sueltas fuera de la tabla.
    const enFila = t => ref.cuerpos[fuente].some(c => c.caja.x0 > t.punto[0] * 1000 &&
      Math.abs(c.caja.y1 - t.punto[1] * 1000) < 3000);
    const rotulos = ficha.rotulos.toSorted((a, b) => Number(enFila(b)) - Number(enFila(a)) || a.punto[0] - b.punto[0]);
    for (const t of rotulos) {
      const [x, y] = t.punto;
      const piezas = ficha.piezas?.filter(p => p.rotulos.includes(t.id) && p.medidasDibujoMm[1] >= 600) ?? [];
      let cuerpo = piezas.find(p => catalogo.geometria[p.firma]?.lineas.some(l => l.capa === 'referencias'));
      // En un contorno abierto aún se puede identificar el borde inferior
      // completo por la longitud del corte y el rótulo sobre él.
      if (!cuerpo) {
        const bordes = visibles.filter(p => p.tipo === 'raya' && p.capa === 'cortes - lona' &&
          Math.abs(p.a[1] - p.b[1]) < .00001 && Math.min(p.a[0], p.b[0]) < x + .3 &&
          Math.max(p.a[0], p.b[0]) > x && y - p.a[1] > 0 && y - p.a[1] < 3 &&
          ref.cuerpos[fuente].some(c => Math.abs(Math.abs(p.a[0] - p.b[0]) * 1000 - c.medidasMm[0]) < .1));
        const borde = bordes.sort((a, b) => a.a[1] - b.a[1])[0];
        if (!borde) continue;
        cuerpo = { origenMetros: [Math.min(borde.a[0], borde.b[0]), borde.a[1]],
          medidasDibujoMm: [Math.abs(borde.a[0] - borde.b[0]) * 1000] };
      }
      const [izquierda, abajo] = cuerpo.origenMetros;
      const derecha = izquierda + cuerpo.medidasDibujoMm[0] / 1000;
      // Los detalles laterales de soldadura pueden estar separados del cuerpo
      // (0070). Ampliamos hasta sus líneas rosas, sin invadir el corte contiguo.
      const zona = { x0: izquierda - .8, x1: derecha + .8, y0: abajo - .35, y1: y + .05 };
      for (const p of visibles) if (p.tipo === 'raya' && p.capa === 'referencias' &&
        [p.a, p.b].every(([u, v]) => u >= izquierda - 1.5 && u <= derecha + 1.5 && v >= abajo && v <= y)) {
        zona.x0 = Math.min(zona.x0, p.a[0] - .05, p.b[0] - .05);
        zona.x1 = Math.max(zona.x1, p.a[0] + .05, p.b[0] + .05);
      }
      const locales = visibles.filter(p => puntos(p).every(q => dentro(q, zona)));
      if (locales.some(p => p.tipo === 'texto' && codigoAssa(p.valor) && codigoAssa(p.valor) !== codigo)) continue;
      const forma = locales.filter(p => p.tipo !== 'texto');
      if (!forma.some(p => p.capa === 'referencias')) continue;
      const textos = locales.filter(p => p.tipo === 'texto' && (p.handle === t.id || (!codigoAssa(p.valor) && textoDeReferencia(p))));
      if (!textos.some(p => p.handle === t.id)) continue;
      const cotas = [...hijos.keys()].filter(c => dentro(c.a, zona) && dentro(c.b, zona));
      const es = [...forma, ...cotas.flatMap(c => hijos.get(c)), ...textos];
      const salida = entidadesMm(es);
      if (salida.altoMm > 4000 || salida.largoMm > 15000) throw Error('Revisar el entorno de ' + codigo);
      nuevos[codigo] = { codigo, fecha: catalogo.plantillasCorte[fuente].slice(0, 10), fuente, rotulo: t.id,
        firmaForma: firmaEntidades(forma), firmaDibujo: firmaEntidades(es), cotas: cotas.length,
        capas: unico(es.map(p => p.capa)).sort(), ...salida, estado: 'extraído; revisión de confección pendiente' };
      break;
    }
  }
}

for (const fuente of Object.keys(catalogo.plantillasCorte).sort((a, b) => catalogo.plantillasCorte[b].localeCompare(catalogo.plantillasCorte[a]))) {
  const dxf = new URL('../tmp/combursa-catalogo/dxf/' + fuente.replace(/\.dwg$/i, '.dxf'), import.meta.url);
  if (!Object.entries(catalogo.referencias).some(([c, r]) => r.cuerpos[fuente] && !lotes[c] && !nuevos[c])) continue;
  if (createHash('sha256').update(fs.readFileSync(dxf)).digest('hex') !== catalogo.fuentes[fuente].sha256Dxf) throw Error('DXF distinto del catálogo: ' + fuente);
  extraer(leerPlanoDxf(dxf).modelo, fuente);
}
for (const codigo of Object.keys(anteriores)) {
  if (!lotes[codigo] && !nuevos[codigo]) throw Error('Se perdería el dibujo de ' + codigo);
}
if (!Object.keys(nuevos).length) throw Error('No se han localizado dibujos de plantilla.');
// Un registro por línea para que el diff aísle cada referencia sin reformatear los lotes.
const salida = JSON.stringify(lotes, null, 1).slice(0, -2) + ',\n' +
  Object.entries(nuevos).map(([k, v]) => ' ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n';
fs.writeFileSync(ruta, original.includes('\r\n') ? salida.replaceAll('\n', '\r\n') : salida);
console.log(Object.keys(nuevos).length, 'dibujos de plantilla. Sin dibujo:', Object.keys(catalogo.referencias)
  .filter(c => Object.keys(catalogo.referencias[c].cuerpos).length && !lotes[c] && !nuevos[c]));
