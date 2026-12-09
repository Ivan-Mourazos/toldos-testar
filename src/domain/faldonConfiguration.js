// Faldones de toldo de fachada (Iván, 09/12/2026; docs/superpowers/specs/2026-12-09-faldones-toldo-design.md).
// Aumentos medidos en la auditoría de diciembre: E.T. +6 acrílico (75 de 84 bordes), +6,5 PVC y Soltis; BN(x) = +x.
export const REMATES_FALDON = ['ET', 'ET_BN', 'BN', 'BN_OLLAOS', 'BN_VELCRO', 'BN_SOLAPA', 'BN_TIRA', 'AL_CORTE'];
export const VENTANA_POR_DEFECTO = { izquierda: 20, derecha: 20, abajo: 70 };
export const PASO_OLLAOS_CM = 50;
export const BOLSILLO_ET_BAJO_CM = 16; // AR2602384 B: raya del bolsillo del tubo a 16 del terminado

const PORDEFECTO = {
  LATERAL: { arriba: { tipo: 'ET' }, abajo: { tipo: 'BN', bastilla: 4 },
    pared: { tipo: 'BN_OLLAOS', bastilla: 4, pasoOllaos: PASO_OLLAOS_CM }, delante: { tipo: 'BN', bastilla: 4 } },
  FRONTAL: { arriba: { tipo: 'ET' }, abajo: { tipo: 'ET_BN', bastilla: 4 },
    izquierda: { tipo: 'BN', bastilla: 4 }, derecha: { tipo: 'BN', bastilla: 4 } }
};

export const bordesFaldon = (f) => Object.keys(PORDEFECTO[f.tipo] ?? PORDEFECTO.LATERAL);

export function normalizeFaldon(raw = {}) {
  const r = raw ?? {};
  const tipo = String(r.tipo ?? 'LATERAL').trim().toUpperCase() === 'FRONTAL' ? 'FRONTAL' : 'LATERAL';
  const remates = {};
  for (const [borde, defecto] of Object.entries(PORDEFECTO[tipo])) {
    const dado = r.remates?.[borde] ?? {};
    const t = String(dado.tipo ?? defecto.tipo).toUpperCase();
    const rem = { ...defecto, ...dado, tipo: t };
    if (t.startsWith('BN') || t === 'ET_BN') rem.bastilla = numero(rem.bastilla) ?? (t === 'BN_VELCRO' || t === 'BN_SOLAPA' ? 1 : 4);
    if (t === 'BN_VELCRO' || t === 'BN_SOLAPA') Object.assign(rem, { velcro: rem.velcro ?? 'SUAVE', velcroCara: rem.velcroCara ?? 'REVÉS', anchoVelcro: rem.anchoVelcro ?? 5 });
    if (t === 'BN_OLLAOS') rem.pasoOllaos = numero(rem.pasoOllaos) ?? PASO_OLLAOS_CM;
    remates[borde] = rem;
  }
  const v = r.ventana, p = r.puerta;
  return {
    tipo, mano: tipo === 'LATERAL' ? (['MFI', 'MFD'].includes(String(r.mano).toUpperCase()) ? String(r.mano).toUpperCase() : null) : null,
    medidaDesdePared: numero(r.medidaDesdePared), saliente: numero(r.saliente) ?? 0,
    alturaAtras: numero(r.alturaAtras), alturaDelante: numero(r.alturaDelante), diagonal: numero(r.diagonal),
    frente: numero(r.frente), alturaIzq: numero(r.alturaIzq), alturaDer: numero(r.alturaDer),
    cara: String(r.cara ?? 'DERECHO').toUpperCase().replace('REVES', 'REVÉS') === 'REVÉS' ? 'REVÉS' : 'DERECHO',
    ventana: v && numero(v.alto) > 0 ? { alto: numero(v.alto), izquierda: numero(v.izquierda) ?? 20, derecha: numero(v.derecha) ?? 20, abajo: numero(v.abajo) ?? 70 } : null,
    puerta: tipo === 'FRONTAL' && p && numero(p.ancho) > 0 ? { ancho: numero(p.ancho), desdeIzquierda: numero(p.desdeIzquierda) ?? 0, alto: numero(p.alto) ?? 0 } : null,
    remates
  };
}

/** Ancho y alturas del terminado, en cm: el lateral descuenta el saliente (AR2603365: 377 − 4 = 373). */
export function medidasTerminado(f) {
  return f.tipo === 'LATERAL'
    ? { ancho: (f.medidaDesdePared ?? 0) - (f.saliente ?? 0), izq: f.mano === 'MFD' ? f.alturaDelante : f.alturaAtras, der: f.mano === 'MFD' ? f.alturaAtras : f.alturaDelante }
    : { ancho: f.frente ?? 0, izq: f.alturaIzq, der: f.alturaDer };
}

export function faldonIssues(raw = {}) {
  const f = normalizeFaldon(raw), out = [];
  const add = (field, label) => out.push({ field: `faldon_${field}`, label });
  if (f.tipo === 'LATERAL') {
    if (!f.mano) add('mano', 'mano (MFI o MFD)');
    if (!(f.medidaDesdePared > 0)) add('medidaDesdePared', 'medida desde pared (cm)');
    if (!(f.alturaAtras > 0)) add('alturaAtras', 'altura atrás (cm)');
    if (!(f.alturaDelante > 0)) add('alturaDelante', 'altura delante (cm)');
    if (f.medidaDesdePared > 0 && !(f.medidaDesdePared - f.saliente > 0)) add('saliente', 'saliente menor que la medida desde pared');
  } else {
    if (!(f.frente > 0)) add('frente', 'frente (cm)');
    if (!(f.alturaIzq > 0)) add('alturaIzq', 'altura izquierda (cm)');
    if (!(f.alturaDer > 0)) add('alturaDer', 'altura derecha (cm)');
  }
  for (const [borde, rem] of Object.entries(f.remates)) {
    if (!REMATES_FALDON.includes(rem.tipo)) add(`remate_${borde}`, `remate de ${borde}`);
  }
  if (f.ventana && !out.length) {
    const m = medidasTerminado(f), bajo = Math.min(m.izq, m.der);
    if (m.ancho - f.ventana.izquierda - f.ventana.derecha <= 0 || f.ventana.abajo + f.ventana.alto >= bajo) add('ventana', 'ventana que quepa en el faldón');
  }
  return out;
}

export function aumentoRemate(rem, esPvc) {
  if (rem.tipo === 'ET') return esPvc ? 6.5 : 6;
  if (rem.tipo === 'AL_CORTE') return 0;
  return Number(rem.bastilla) || 0;
}

/** Distancias desde el corte de las rayas de ROTULADOR (Iván, 09/12/2026: BN1 sin raya). */
export function rayaRemate(rem, esPvc) {
  const a = aumentoRemate(rem, esPvc);
  if (rem.tipo === 'AL_CORTE' || a <= 1) return [];
  if (rem.tipo === 'ET_BN') return [2 * a, a + BOLSILLO_ET_BAJO_CM];
  return [2 * a];
}

export function etiquetaRemate(rem) {
  const n = (v) => Number(v).toLocaleString('es-ES');
  const bn = `B.N.(${n(rem.bastilla)})`;
  switch (rem.tipo) {
    case 'ET': return 'E.T. FALDÓN';
    case 'ET_BN': return `E.T. FALDÓN + ${bn}`;
    case 'BN': return bn;
    case 'BN_OLLAOS': return `${bn} + OLLAOS`;
    case 'BN_VELCRO': return `${bn} + VELCRO ${rem.velcro} ${rem.velcroCara}`;
    case 'BN_SOLAPA': return `${bn} + SOLAPA CON VELCRO`;
    case 'BN_TIRA': return `${bn} + TIRA DE OLLAOS`;
    default: return 'AL CORTE';
  }
}

function numero(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
