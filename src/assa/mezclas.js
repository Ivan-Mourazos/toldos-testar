import { calleDeCorte, desplazarEntidades, entidadesVacias, esTecho, unirEntidades } from './faseA.js';

const familias = new Set(['420102', '420148', '420150', '430125', '430127', '430129', '430172']);
const DIFERENCIA_MAXIMA_MM = 1000;
const ALTO_TECHO = 691, ALTO_REDUCIDO = 680;

function candidato(tiradas, anchoRolloMm) {
  const ordenadas = tiradas.toSorted((a, b) => b.programa.largoMm - a.programa.largoMm);
  const largoMm = ordenadas[0].programa.largoMm;
  if (largoMm - ordenadas.at(-1).programa.largoMm > DIFERENCIA_MAXIMA_MM) return null;
  const calles = ordenadas.flatMap(t => Array.from({ length: t.programa.filas }, () => ({ ...t })));
  const ancho = calles.reduce((s, c) => s + c.altoMm, 0);
  const exceso = ancho - anchoRolloMm - 1e-7;
  if (exceso > 0) {
    const techos = calles.filter(c => c.ajustable);
    const aReducir = Math.ceil(exceso / (ALTO_TECHO - ALTO_REDUCIDO));
    if (calles.length !== 3 || aReducir > techos.length) return null;
    for (const c of techos.slice(0, aReducir)) c.altoMm = ALTO_REDUCIDO;
  }
  const repeticiones = Math.min(...tiradas.map(t => t.programa.repeticiones));
  const ahorro = (tiradas.reduce((s, t) => s + t.programa.largoMm, 0) - largoMm) * repeticiones;
  return ahorro > 0 ? { tiradas, calles, largoMm, repeticiones, ahorro } : null;
}

function mejorMezcla(tiradas, anchoRolloMm) {
  let mejor = null;
  const evaluar = ts => {
    const mezcla = candidato(ts, anchoRolloMm);
    if (mezcla && (!mejor || mezcla.ahorro > mejor.ahorro)) mejor = mezcla;
  };
  tiradas.forEach((a, i) => {
    for (const [j, b] of tiradas.entries()) {
      if (j <= i || a.fila === b.fila || a.programa.filas + b.programa.filas > 3) continue;
      evaluar([a, b]);
      if (a.programa.filas !== 1 || b.programa.filas !== 1) continue;
      for (const c of tiradas.slice(j + 1)) {
        if (c.programa.filas === 1 && c.fila !== a.fila && c.fila !== b.fila) evaluar([a, b, c]);
      }
    }
  });
  return mejor;
}

function dibujarMezcla(mezcla, palet, rotulo, asignar) {
  const { largoMm, repeticiones } = mezcla;
  const entidades = entidadesVacias();
  let y = 0;
  // De mayor a menor: el borde superior de la calle inferior sirve de corte a la siguiente.
  const calles = mezcla.calles.map(({ fila, programa, altoMm }) => {
    const g = fila.grupo[0].calculo;
    const { unidos, codigo } = programa;
    const panos = unidos ? 2 : 1;
    const reparto = asignar(fila, panos * repeticiones);
    const calle = calleDeCorte(g.pieza, altoMm, unidos);
    unirEntidades(entidades, desplazarEntidades(calle.entidades, 0, y));
    for (let i = 0; i < panos; i++) {
      const r = i < reparto[0].cantidad ? reparto[0] : reparto[1];
      entidades.textos.push({ capa: 'texto', x: g.pieza.medidasMm[0] * i + 100, y: y + altoMm / 2, h: 150,
        literal: true, valor: r.referencia });
    }
    y += altoMm;
    return { codigo, largoMm: programa.largoMm, altoMm, panos, unidos, reparto };
  });
  entidades.textos.push({ capa: 'texto', x: 100, y: y + 120, h: 200, literal: true, valor: `TIRADA MIXTA ${rotulo}` },
    { capa: 'texto', x: 100, y: y + 420, h: 200, literal: true, valor: `x${repeticiones}` });
  return { codigo: [...new Set(calles.map(c => c.codigo))].join(' + '), palet, rotulo, calles, largoMm,
    anchoOcupadoMm: y, panos: calles.reduce((s, c) => s + c.panos, 0), filas: calles.length, repeticiones, entidades };
}

export function mezclarTiradas(filas, palet, sueltas, reparto) {
  const candidatas = filas.flatMap(fila => {
    const g = fila.grupo[0].calculo;
    if (!familias.has(g.familia) || sueltas[g.codigo] === true) return [];
    const altoMm = g.pieza.medidasMm[1];
    const ajustable = esTecho(g.familia) && g.medidas.NT === 600 && altoMm === ALTO_TECHO;
    return fila.programas.filter(p => p.filas < 3).map(programa => ({ fila, programa, altoMm, ajustable }));
  });
  const porLinea = new Map(reparto.map(r => [r.linea, r]));
  const disponibles = new Map();
  const asignar = (fila, cantidad) => {
    if (!disponibles.has(fila)) disponibles.set(fila, fila.grupo.map(l => ({ ...porLinea.get(l.IDOrderLine) })));
    const pendientes = disponibles.get(fila), asignadas = [];
    while (cantidad > 0) {
      const siguiente = pendientes[0];
      const unidades = Math.min(cantidad, siguiente.cantidad);
      asignadas.push({ ...siguiente, cantidad: unidades });
      siguiente.cantidad -= unidades;
      cantidad -= unidades;
      if (siguiente.cantidad === 0) pendientes.shift();
    }
    return asignadas;
  };
  let numero = 0;
  for (const rollo of Map.groupBy(candidatas, t => {
    const m = t.fila.grupo[0].calculo.material;
    return JSON.stringify([m.nombre, m.color, m.anchoRolloMm]);
  }).values()) {
    const material = rollo[0].fila.grupo[0].calculo.material;
    let activas = rollo;
    // Cada paso sustituye pasadas completas y solo consume las repeticiones compartidas.
    for (let mejor; (mejor = mejorMezcla(activas, material.anchoRolloMm));) {
      const programa = dibujarMezcla(mejor, palet, `M${++numero}`, asignar);
      for (const t of mejor.tiradas) {
        t.programa.repeticiones -= mejor.repeticiones;
        const multiplicador = t.programa.entidades.textos.find(t => /^x\d+$/.test(t.valor));
        multiplicador.valor = `x${t.programa.repeticiones}`;
      }
      activas = activas.filter(t => t.programa.repeticiones > 0);
      const lineasMezcladas = new Set(programa.calles.flatMap(c => c.reparto.map(r => r.linea)));
      const grupo = mejor.tiradas.flatMap(t => t.fila.grupo.filter(l => lineasMezcladas.has(l.IDOrderLine)));
      filas.push({ grupo, material: material.nombre, programas: [programa] });
    }
  }
  for (const fila of filas) fila.programas = fila.programas.filter(p => p.repeticiones > 0);
}
