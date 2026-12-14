// Faldones de toldo de fachada (Iván, 09/12/2026; docs/superpowers/specs/2026-12-09-faldones-toldo-design.md).
// Aumentos medidos en la auditoría de diciembre: E.T. +6 acrílico (75 de 84 bordes), +6,5 PVC y Soltis; BN(x) = +x.
export const REMATES_FALDON = ['ET', 'ET_BN', 'ET_FLEJE', 'BN', 'BN_OLLAOS', 'BN_VELCRO', 'BN_SOLAPA', 'BN_TIRA', 'AL_CORTE', 'UNION_FRONTAL'];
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

export function origenesDiagonal(f) {
  return f.recorteAbajo ? ['PARED', 'RECORTE', 'ESCALON', 'DELANTE'] : ['PARED', 'DELANTE'];
}

function normalizarDiagonales(r) {
  const opciones = origenesDiagonal(r);
  const primero = r.origenDiagonal ?? 'PARED', segundo = r.origenDiagonal2;
  // Al retirar el recorte, una medida que partía de él no pasa a otra esquina.
  const origenDiagonal = opciones.includes(primero) ? primero : opciones.find(o => o !== segundo);
  const origenDiagonal2 = opciones.includes(segundo) && segundo !== origenDiagonal
    ? segundo : opciones.find(o => o !== origenDiagonal);
  return {
    origenDiagonal, diagonal: primero === origenDiagonal ? numero(r.diagonal) : null,
    origenDiagonal2, diagonal2: segundo == null || segundo === origenDiagonal2 ? numero(r.diagonal2) : null
  };
}

export function normalizeFaldon(raw = {}) {
  const r = raw ?? {};
  const tipo = String(r.tipo ?? 'LATERAL').trim().toUpperCase() === 'FRONTAL' ? 'FRONTAL' : 'LATERAL';
  const remates = {};
  for (const [borde, defecto] of Object.entries(PORDEFECTO[tipo])) {
    const dado = r.remates?.[borde] ?? {};
    const t = String(dado.tipo ?? defecto.tipo).toUpperCase();
    const rem = { ...defecto, ...dado, tipo: t };
    const conVelcro = ['BN_VELCRO', 'BN_SOLAPA', 'UNION_FRONTAL'].includes(t);
    if (t.startsWith('BN') || t === 'ET_BN' || t === 'UNION_FRONTAL') rem.bastilla = numero(dado.bastilla) ?? (conVelcro ? 1 : 4);
    if (conVelcro) Object.assign(rem, { velcro: rem.velcro ?? 'SUAVE', velcroCara: rem.velcroCara ?? 'REVÉS', anchoVelcro: rem.anchoVelcro ?? 5 });
    if (t === 'UNION_FRONTAL') rem.prolongacion = numero(dado.prolongacion) ?? (tipo === 'LATERAL' ? 8 : 2.5);
    if (t === 'ET_FLEJE') Object.assign(rem, {
      flejeDesde: numero(dado.flejeDesde), flejeHasta: numero(dado.flejeHasta), desplazamientoFleje: numero(dado.desplazamientoFleje) ?? 0
    });
    if (t === 'BN_OLLAOS') rem.pasoOllaos = numero(rem.pasoOllaos) ?? PASO_OLLAOS_CM;
    if (t === 'BN_TIRA') Object.assign(rem, {
      largoTira: numero(dado.largoTira),
      pasoOllaos: numero(dado.pasoOllaos) ?? PASO_OLLAOS_CM, extremoOllaos: numero(dado.extremoOllaos) ?? 20
    });
    remates[borde] = rem;
  }
  const v = r.ventana, p = r.puerta;
  return {
    tipo, mano: tipo === 'LATERAL' ? (['MFI', 'MFD'].includes(String(r.mano).toUpperCase()) ? String(r.mano).toUpperCase() : null) : null,
    medidaDesdePared: numero(r.medidaDesdePared), anchoFaldon: tipo === 'LATERAL' ? numero(r.anchoFaldon) : null, saliente: numero(r.saliente) ?? 0,
    alturaAtras: numero(r.alturaAtras), alturaDelante: numero(r.alturaDelante),
    ...(tipo === 'LATERAL' ? normalizarDiagonales(r) : { diagonal: numero(r.diagonal) }),
    encuentroTubo: r.encuentroTubo === 'PEDIDO' ? 'PEDIDO' : r.encuentroTubo === 'MANUAL' ? 'MANUAL'
      : r.encuentroTubo === 'ESTANDAR' || numero(r.separacion) != null ? 'ESTANDAR' : null,
    anchoEncuentro: numero(r.anchoEncuentro), bajadaEncuentro: numero(r.bajadaEncuentro),
    recorteAbajo: tipo === 'LATERAL' && r.recorteAbajo && typeof r.recorteAbajo === 'object'
      ? { ancho: numero(r.recorteAbajo.ancho), alto: numero(r.recorteAbajo.alto) } : null,
    bajoDesdeSuelo: numero(r.bajoDesdeSuelo), separacion: numero(r.separacion), medidaCentroACentro: numero(r.medidaCentroACentro),
    alturaDesdeSueloAtras: numero(r.alturaDesdeSueloAtras), alturaDesdeSueloDelante: numero(r.alturaDesdeSueloDelante),
    desnivelBajo: numero(r.desnivelBajo),
    frente: numero(r.frente), alturaIzq: numero(r.alturaIzq), alturaDer: numero(r.alturaDer),
    cara: String(r.cara ?? 'DERECHO').toUpperCase().replace('REVES', 'REVÉS') === 'REVÉS' ? 'REVÉS' : 'DERECHO',
    ventana: v && typeof v === 'object' ? {
      alto: numero(v.alto), rolloCristal: numero(v.rolloCristal) ?? 140,
      izquierda: numero(v.izquierda) ?? VENTANA_POR_DEFECTO.izquierda,
      derecha: numero(v.derecha) ?? VENTANA_POR_DEFECTO.derecha,
      abajo: numero(v.abajo) ?? VENTANA_POR_DEFECTO.abajo
    } : null,
    puerta: tipo === 'FRONTAL' && p && typeof p === 'object' ? {
      ancho: numero(p.ancho), desdeIzquierda: numero(p.desdeIzquierda) ?? 0, alto: numero(p.alto)
    } : null,
    remates
  };
}

/** Ancho y alturas del terminado, en cm: el lateral descuenta el saliente (AR2603365: 377 − 4 = 373). */
export function medidasTerminado(f) {
  if (f.tipo !== 'LATERAL') return { ancho: f.frente ?? 0, izq: f.alturaIzq, der: f.alturaDer };
  const ancho = f.anchoFaldon ?? cotasLateral(f).alcance;
  let detras = f.alturaAtras, delante = f.alturaDelante;
  if (f.anchoFaldon != null || f.bajoDesdeSuelo != null || f.encuentroTubo === 'PEDIDO' || f.recorteAbajo) {
    const { frente, pared, desnivel, yRecorte } = lineaSuperiorLateral(f);
    detras = (yRecorte ?? pared) - desnivel - (f.recorteAbajo?.alto ?? 0);
    delante = frente;
  }
  return f.mano === 'MFD' ? { ancho, izq: delante, der: detras } : { ancho, izq: detras, der: delante };
}

export function cotasLateral(f) {
  const alcance = f.medidaDesdePared - f.saliente;
  if (f.bajoDesdeSuelo != null) {
    return { alcance, desnivel: f.desnivelBajo ?? 0,
      eje: (f.alturaDesdeSueloAtras ?? f.alturaAtras) - f.bajoDesdeSuelo,
      carga: (f.alturaDesdeSueloDelante ?? f.alturaDelante) - f.bajoDesdeSuelo };
  }
  const desnivel = f.desnivelBajo ?? (f.alturaDesdeSueloAtras != null && f.alturaDesdeSueloDelante != null
    ? (f.alturaDesdeSueloAtras - f.alturaAtras) - (f.alturaDesdeSueloDelante - f.alturaDelante) : 0);
  return { alcance, desnivel, eje: f.alturaAtras + desnivel, carga: f.alturaDelante };
}

export function lineaSuperiorLateral(f) {
  const { alcance, desnivel, eje, carga } = cotasLateral(f);
  const remate = f.remates.pared;
  // La separación se mide desde la referencia de pared a la altura del tubo.
  const desplazamiento = remate.tipo === 'ET_FLEJE' && (remate.flejeHasta ?? Infinity) >= f.alturaAtras - 17
    ? remate.desplazamientoFleje : 0;
  const s = f.separacion - desplazamiento;
  const medido = f.encuentroTubo === 'PEDIDO';
  const conRecorte = (f.encuentroTubo === 'ESTANDAR' || medido) && f.separacion != null && s + (medido ? 4 : 7) < alcance;
  if (!conRecorte) {
    return { desnivel, frente: carga, pared: eje };
  }
  // La tangente arranca 3 cm en vertical sobre el tornillo, incluso con el frente inclinado.
  const frente = carga + 3;
  const horizontal = alcance - s, vertical = eje - frente;
  // Tangente superior al tubo de R4 desde la esquina delantera.
  const m = (horizontal * vertical + 4 * Math.sqrt(horizontal ** 2 + vertical ** 2 - 16)) / (horizontal ** 2 - 16);
  return { desnivel, frente, pared: frente + m * alcance,
    eje, s, xRecorte: medido ? f.anchoEncuentro : s + 7, yRecorte: eje - (medido ? f.bajadaEncuentro : 17) };
}

/** El margen delantero se toma en la base de la ventana, donde hay menos tela. */
export function anchoEnVentana(f) {
  const { alcance, desnivel, carga } = cotasLateral(f);
  const bajo = f.anchoFaldon ?? alcance;
  if (bajo === alcance || !(carga > 0)) return bajo;
  const nivel = Math.max(0, desnivel) + (f.ventana ?? VENTANA_POR_DEFECTO).abajo;
  return bajo + (alcance - bajo) * nivel / carga;
}

/** Techo disponible para la ventana, medido desde el punto más alto del bajo. */
export function limiteVentanaLateral(f) {
  const ancho = cotasLateral(f).alcance;
  const { frente, pared, desnivel, xRecorte, yRecorte } = lineaSuperiorLateral(f);
  const v = f.ventana ?? VENTANA_POR_DEFECTO;
  const desdePared = f.mano === 'MFD' ? v.derecha : v.izquierda;
  const hasta = anchoEnVentana(f) - (f.mano === 'MFD' ? v.izquierda : v.derecha);
  const altura = x => pared + (frente - pared) * x / ancho;
  const techo = Math.min(altura(desdePared), altura(hasta), desdePared < xRecorte ? yRecorte : Infinity);
  return techo - Math.max(0, desnivel);
}

/** Tangente superior de la medición desde el tornillo, 3 cm por debajo del arranque del terminado. */
export function tangenteCentroACentro(f) {
  if (f.tipo !== 'LATERAL' || !(f.medidaCentroACentro > 0) || !(f.alturaAtras > 0) || !(f.alturaDelante > 0)) return null;
  const { alcance, eje, carga } = cotasLateral(f);
  const { s } = lineaSuperiorLateral(f);
  if (s == null) return null;
  const dx = alcance - s, dy = carga - eje, r = 4;
  const distancia2 = dx ** 2 + dy ** 2;
  const medida = Math.sqrt(distancia2 - r ** 2);
  // Radio perpendicular a la tangente, en coordenadas que crecen desde la pared.
  return { x: s + r * (r * dx - medida * dy) / distancia2,
    y: eje + r * (r * dy + medida * dx) / distancia2, medida };
}

const cm = n => n.toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' cm';

export function avisoCentroACentro(f) {
  const t = tangenteCentroACentro(f);
  if (!t || Math.abs(t.medida - f.medidaCentroACentro) <= 2) return null;
  return `Medida desde centro a centro de ${cm(f.medidaCentroACentro)} en la hoja y ${cm(t.medida)} en el plano. Revisa los puntos de medida.`;
}

/** En cm desde el pie de la pared, con el cero vertical a la altura del bajo delantero. */
export function diagonalesLateral(f) {
  if (f.tipo !== 'LATERAL' || !(f.medidaDesdePared > 0) || !(f.alturaDelante > 0)) return [];
  const { carga, desnivel, alcance } = cotasLateral(f);
  const bajo = f.anchoFaldon ?? alcance;
  if (!(bajo > 0 && carga > 0)) return [];
  const { ancho, alto } = f.recorteAbajo ?? { ancho: 0, alto: 0 };
  if (f.recorteAbajo && !(ancho > 0 && alto > 0)) return [];
  const pie = desnivel * (1 - ancho / bajo);
  const esquinas = {
    PARED: [0, desnivel + alto], RECORTE: [ancho, pie], ESCALON: [ancho, pie + alto], DELANTE: [bajo, 0]
  };
  return [[f.diagonal, f.origenDiagonal], [f.diagonal2, f.origenDiagonal2]].flatMap(([hoja, origen], i) => {
    if (!(hoja > 0)) return [];
    const [x, y] = esquinas[origen];
    return [{ numero: i + 1, hoja, x, y, medida: Math.hypot(alcance - x, carga - y) }];
  });
}

export function avisosDiagonales(f) {
  return diagonalesLateral(f).filter(d => Math.abs(d.medida - d.hoja) > 2)
    .map(d => `Diagonal ${d.numero} de ${cm(d.hoja)} en la hoja y ${cm(d.medida)} en el plano. Revisa la esquina y la medida.`);
}

export function faldonIssues(raw = {}) {
  const f = normalizeFaldon(raw), out = [];
  const add = (field, label) => out.push({ field: `faldon_${field}`, label });
  if (f.tipo === 'LATERAL') {
    if (!f.mano) add('mano', 'mano (MFI o MFD)');
    if (!(f.medidaDesdePared > 0)) add('medidaDesdePared', 'medida desde pared (cm)');
    if (!(f.alturaAtras > 0)) add('alturaAtras', 'altura del faldón atrás (cm)');
    if (!(f.alturaDelante > 0)) add('alturaDelante', 'altura del faldón delante (cm)');
    if (f.saliente < 0 || (f.medidaDesdePared > 0 && f.saliente >= f.medidaDesdePared)) add('saliente', 'saliente menor que la medida desde pared');
    if (f.anchoFaldon != null) {
      const { alcance } = cotasLateral(f);
      if (!(f.anchoFaldon > 0) || f.anchoFaldon > alcance) add('anchoFaldon', 'ancho abajo hasta la medida de la carga');
    }
    const conRecorte = ['ESTANDAR', 'PEDIDO'].includes(f.encuentroTubo);
    if (f.bajoDesdeSuelo != null && (f.bajoDesdeSuelo < 0 || cotasLateral(f).carga <= 0 || cotasLateral(f).eje <= 0)) {
      add('bajoDesdeSuelo', 'bajo desde el suelo que deje altura de faldón');
    }
    if (f.encuentroTubo === 'PEDIDO') {
      const { alcance, desnivel } = cotasLateral(f);
      const { xRecorte, yRecorte, frente, pared } = lineaSuperiorLateral(f);
      if (!(f.anchoEncuentro > 0) || f.anchoEncuentro >= alcance) add('anchoEncuentro', 'ancho del encuentro dentro del faldón (cm)');
      if (!(f.bajadaEncuentro > 0) || (yRecorte != null && (yRecorte <= desnivel
        || yRecorte >= pared + (frente - pared) * xRecorte / alcance))) {
        add('bajadaEncuentro', 'bajada del encuentro entre la pendiente superior y el bajo (cm)');
      }
    }
    if (f.recorteAbajo) {
      const { ancho, alto } = f.recorteAbajo;
      const { alcance } = cotasLateral(f);
      const anchoPieza = f.anchoFaldon ?? alcance;
      const { desnivel, frente, pared, yRecorte, xRecorte } = lineaSuperiorLateral(f);
      if (!(ancho > 0) || ancho >= anchoPieza) add('anchoRecorteAbajo', 'ancho del recorte inferior dentro del faldón (cm)');
      const techoBajo = ancho > 0 && ancho < anchoPieza
        ? pared + (frente - pared) * ancho / alcance - desnivel * (1 - ancho / anchoPieza) : Infinity;
      const techoPared = (yRecorte ?? pared) - desnivel;
      const techoEscalon = xRecorte > 0 && xRecorte < ancho ? yRecorte - desnivel * (1 - xRecorte / anchoPieza) : Infinity;
      if (!(alto > 0) || alto >= Math.min(techoPared, techoBajo, techoEscalon)) {
        add('altoRecorteAbajo', 'alto del recorte inferior que deje sitio bajo el borde superior (cm)');
      }
    }
    if (conRecorte && f.separacion == null) add('separacion', 'separación (cm)');
    else if (conRecorte && (f.separacion < 0 || f.separacion + (f.encuentroTubo === 'PEDIDO' ? 4 : 7) >= cotasLateral(f).alcance
      || (f.encuentroTubo === 'ESTANDAR' && f.separacion + aumentoRemate(f.remates.pared, false) < 3))) {
      add('separacion', 'separación que deje sitio al recorte del tubo');
    }
  } else {
    if (!(f.frente > 0)) add('frente', 'frente (cm)');
    if (!(f.alturaIzq > 0)) add('alturaIzq', 'altura izquierda (cm)');
    if (!(f.alturaDer > 0)) add('alturaDer', 'altura derecha (cm)');
  }
  for (const [borde, rem] of Object.entries(f.remates)) {
    if (!REMATES_FALDON.includes(rem.tipo)) add(`remate_${borde}`, `remate de ${borde}`);
    if ((rem.tipo.startsWith('BN') || rem.tipo === 'ET_BN' || rem.tipo === 'UNION_FRONTAL') && !(rem.bastilla > 0)) add(`bastilla_${borde}`, `bastilla ${borde} (cm)`);
    if (rem.tipo === 'UNION_FRONTAL') {
      if (f.tipo === 'LATERAL' && borde !== 'delante') add(`remate_${borde}`, 'unión en el borde delantero del lateral');
      if (f.tipo === 'FRONTAL' && !['izquierda', 'derecha'].includes(borde)) add(`remate_${borde}`, 'unión en un extremo del frontal');
      if (rem.prolongacion < 0) add(`prolongacion_${borde}`, `prolongación ${borde} de al menos 0 cm`);
    }
    if (rem.tipo === 'ET_FLEJE' && f.tipo === 'LATERAL' && borde === 'pared') {
      if (rem.desplazamientoFleje < 0) add('desplazamientoFleje', 'desplazamiento del fleje de al menos 0 cm');
      if (rem.flejeDesde != null && (rem.flejeDesde < 0 || rem.flejeDesde >= f.alturaAtras)) add('flejeDesde', 'inicio del fleje dentro de la pared');
      if (rem.flejeHasta != null && (rem.flejeHasta <= (rem.flejeDesde ?? 0) || rem.flejeHasta > f.alturaAtras)) add('flejeHasta', 'fin del fleje después del inicio y dentro de la pared');
    }
    if (rem.tipo === 'BN_TIRA') {
      if (rem.largoTira != null && !(rem.largoTira > 0)) add(`largoTira_${borde}`, `largo de corte de la tira ${borde} (cm)`);
      if (rem.extremoOllaos < 0) add(`extremoOllaos_${borde}`, `distancia de los ollaos al extremo de la tira ${borde}`);
    }
    if (['BN_OLLAOS', 'BN_TIRA'].includes(rem.tipo) && !(rem.pasoOllaos > 0)) add(`paso_${borde}`, `paso de ollaos ${borde} (cm)`);
  }
  const m = medidasTerminado(f), bajo = Math.min(m.izq, m.der);
  const techoVentana = f.tipo === 'LATERAL' && (f.anchoFaldon != null || f.bajoDesdeSuelo != null || f.encuentroTubo === 'PEDIDO')
    ? limiteVentanaLateral(f) : bajo;
  const medidasValidas = m.ancho > 0 && bajo > 0;
  if (f.ventana) {
    const anchoDisponible = f.tipo === 'LATERAL' ? anchoEnVentana(f) : m.ancho;
    const { alto, izquierda, derecha, abajo, rolloCristal } = f.ventana;
    if (![137, 140].includes(rolloCristal)) add('rolloCristal', 'rollo de cristal de 137 o 140 cm');
    if (!(alto > 0)) add('ventana', 'alto de la ventana (cm)');
    else if (Math.min(izquierda, derecha, abajo) < 0
      || (medidasValidas && (anchoDisponible <= izquierda + derecha || techoVentana <= abajo + alto
        || (f.recorteAbajo?.alto > 0 && (f.mano === 'MFD' ? derecha : izquierda) < f.recorteAbajo.ancho
          && abajo <= f.recorteAbajo.alto)))) {
      add('ventana', 'ventana que quepa en el faldón');
    }
  }
  if (f.puerta) {
    const { alto, ancho, desdeIzquierda } = f.puerta;
    if (!(ancho > 0)) add('puerta', 'ancho de la puerta (cm)');
    if (!(alto > 0) || (medidasValidas && alto > bajo)) add('puertaAlto', 'alto de la puerta (cm) que quepa en el faldón');
    if (desdeIzquierda < 0 || (medidasValidas && desdeIzquierda + ancho > m.ancho)) {
      add('puertaPosicion', 'distancia desde la izquierda que deje sitio para la puerta');
    }
  }
  return out;
}

export function aumentoRemate(rem, esPvc) {
  if (rem.tipo === 'ET' || rem.tipo === 'ET_FLEJE') return esPvc ? 6.5 : 6;
  if (rem.tipo === 'AL_CORTE') return 0;
  return Number(rem.bastilla) || 0;
}

/** Distancias desde el corte de las rayas de ROTULADOR (Iván, 09/12/2026: BN1 sin raya). */
export function rayaRemate(rem, esPvc) {
  const a = aumentoRemate(rem, esPvc);
  if (rem.tipo === 'AL_CORTE' || rem.tipo === 'UNION_FRONTAL' || a <= 1) return [];
  if (rem.tipo === 'ET_BN') return [2 * a, a + BOLSILLO_ET_BAJO_CM];
  return [2 * a];
}

export function etiquetaRemate(rem) {
  const n = (v) => Number(v).toLocaleString('es-ES');
  const bn = `B.N.(${n(rem.bastilla)})`;
  switch (rem.tipo) {
    case 'ET': return 'E.T. FALDÓN';
    case 'ET_FLEJE': return 'E.T. FALDÓN + FLEJE';
    case 'ET_BN': return `E.T. FALDÓN + ${bn}`;
    case 'BN': return bn;
    case 'BN_OLLAOS': return `${bn} + OLLAOS`;
    case 'BN_VELCRO': return `${bn} + VELCRO ${rem.velcro} ${rem.velcroCara}`;
    case 'UNION_FRONTAL': return `${bn} + VELCRO ${rem.velcro} ${rem.velcroCara} · PROLONGACIÓN ${n(rem.prolongacion)} CM`;
    case 'BN_SOLAPA': return `${bn} + SOLAPA CON VELCRO`;
    case 'BN_TIRA': return `${bn} + ${rem.tiraConOreja ? 'TIRA CON OREJA' : 'TIRA DE LLAOS'}`;
    default: return 'AL CORTE';
  }
}

function numero(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
