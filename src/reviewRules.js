// Reglas puras del flujo de pedidos, sin Node ni disco, para que las compartan el
// servidor (server.js, workflow.js) y la web (bandeja, contador, permiso de generar).
//
// Aprobar y devolver se hacen en CoordinaOT (diseño 24/09/2026, apartado 3): aquí todo
// pedido guardado y no generado está pendiente de generar, venga del estado que venga.
export const TERMINADO_SIN_GENERAR = 'TERMINADO_SIN_GENERAR';
const pendingGenerationStatuses = new Set(['PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED']);

/** @param {string} status */
export function isPendingGeneration(status) {
  return pendingGenerationStatuses.has(status);
}

export const PRODUCED_SAVE_ERROR = 'Este pedido ya está generado. Cambia el número de pedido para guardarlo como uno nuevo.';
export const NOT_GENERABLE_ERROR = 'Este pedido no se puede generar desde la web.';

/**
 * Qué hace «Generar archivos» según el estado guardado: un pedido pendiente se genera,
 * uno ya generado no se reescribe (se devuelve tal cual) y cualquier otro estado se
 * rechaza con 409.
 * @param {string} status
 * @returns {{ action: 'generate' } | { action: 'unchanged' } | { action: 'refuse', statusCode: number, error: string }}
 */
export function generateFilesDecision(status) {
  if (status === 'PRODUCED') return { action: 'unchanged' };
  if (isPendingGeneration(status)) return { action: 'generate' };
  return { action: 'refuse', statusCode: 409, error: NOT_GENERABLE_ERROR };
}

/**
 * Guardar un generado abre otra entrega; sus archivos se conservan en el historial.
 * @param {{ status?: string } | null} existing
 * @param {boolean} confirmOverwrite
 * @returns {{ action: 'save' } | { action: 'confirm' } | { action: 'refuse', statusCode: number, error: string }}
 */
export function saveReviewDecision(existing, confirmOverwrite) {
  if (!existing) return { action: 'save' };
  return confirmOverwrite ? { action: 'save' } : { action: 'confirm' };
}

/**
 * Autor y revisor al guardar (diseño 24/09/2026, apartado 2). El autor es quien guardó
 * el pedido la primera vez y no cambia aunque otro lo corrija después; si guarda otra
 * persona, esa queda como revisor. Si el autor vuelve a guardar, se conserva el revisor
 * anterior, pero nunca el propio autor como revisor.
 *
 * `savedBy` es quien pulsa Guardar («Soy: …»). Si no llega (llamadas antiguas a la API),
 * se deduce del técnico recibido cuando no coincide con el autor guardado.
 * @param {{ existingTechnician?: string, existingReviewer?: string, technician?: string, reviewer?: string, savedBy?: string, currentAuthor?: string }} input
 */
export function reviewAuthorship({ existingTechnician = '', existingReviewer = '', technician = '', reviewer = '', savedBy = '', currentAuthor = '' }) {
  const incomingTechnician = clean(technician);
  const saver = clean(savedBy);
  // Iván, 23/10/2026: quien coge el pedido en CoordinaOT («Coger») pasa a ser su autor. Al guardar no queda
  // como revisor: se apunta detrás del autor original y el cajetín lleva los dos («ANA / LUIS»).
  // `currentAuthor` es el autor de CoordinaOT (coordinaAuthor).
  const original = authorNames(existingTechnician);
  if (original.length && saver && plain(currentAuthor) && plain(saver) === plain(currentAuthor)) {
    const technicianNow = original.some((nombre) => plain(nombre) === plain(saver)) ? clean(existingTechnician)
      : `${original[0]} / ${saver}`;
    const previous = clean(reviewer) || clean(existingReviewer);
    const keep = previous && !authorNames(technicianNow).some((nombre) => plain(nombre) === plain(previous));
    return { technician: technicianNow, reviewer: keep ? previous : '' };
  }
  // En un pedido nuevo manda quien guarda: un borrador antiguo o un «Corregir» con otro
  // número pueden traer un técnico que no es quien lo está guardando.
  const author = clean(existingTechnician) || saver || incomingTechnician;
  // Sin autor guardado (pedido nuevo o histórico sin autor) nadie ha corregido todavía.
  if (!clean(existingTechnician)) return { technician: author, reviewer: '' };
  const corrector = saver || (incomingTechnician !== author ? incomingTechnician : '');
  if (corrector && corrector !== author) return { technician: author, reviewer: corrector };
  const previous = clean(reviewer) || clean(existingReviewer);
  return { technician: author, reviewer: previous && previous !== author ? previous : '' };
}

function clean(value) {
  return String(value || '').trim();
}

// Aprobación leída de CoordinaOT (diseño 29/09/2026): CoordinaOT aprueba o devuelve
// cada OF y aquí solo se lee. Estas reglas las usan el servidor (generate-files) y la
// web (grupos de Pedidos y botón «Generar archivos»), para que digan lo mismo.

export const COORDINA_UNAVAILABLE = 'No se puede comprobar la aprobación en CoordinaOT; inténtalo en un momento.';
// Falta COORDINA_URL o COORDINA_CLAVE en el servidor: reintentar no lo arregla, así que
// se dice tal cual en vez de invitar a probar de nuevo. El motivo lo pone coordinaStatus.js.
export const COORDINA_NOT_CONFIGURED = 'La conexión con CoordinaOT no está configurada en el servidor.';
export const COORDINA_NOT_CONFIGURED_MOTIVO = 'CoordinaOT no está configurado.';

const coordinaStateLabels = {
  devuelta: 'devuelta',
  pendiente: 'pendiente',
  en_curso: 'en curso',
  por_revisar: 'por revisar',
  en_revision: 'en revisión',
  anulada: 'anulada',
  invalida: 'OF no válida',
  aprobada: 'aprobada',
  sin_estado: 'sin revisión en CoordinaOT'
};

// La OF de un toldo se teclea libre y CoordinaOT las guarda con siete cifras («0230194»).
// Esta es la única normalización: recorta y, si son solo dígitos y menos de siete, rellena
// con ceros por la izquierda. Servidor, cliente HTTP y web buscan siempre con esta clave;
// una OF que aun así no sea numérica (`231486.0`, `0230194/1`) no se envía a CoordinaOT.
/** @param {unknown} value */
export function normalizeOf(value) {
  const of = String(value ?? '').trim();
  return /^\d+$/.test(of) && of.length < 7 ? of.padStart(7, '0') : of;
}

function coordinaState(status, of) {
  return status?.ofs?.[normalizeOf(of)]?.estado || 'sin_estado';
}

/** @param {{ letter: string, of: string }[]} awnings */
export function uniqueOfs(awnings) {
  return [...new Set(awnings.map((awning) => normalizeOf(awning.of)).filter(Boolean))];
}

/**
 * Grupo de Pedidos según CoordinaOT. Sin respuesta, todo queda por revisar.
 * @returns {'por_revisar' | 'devuelto' | 'aprobado'}
 */
export function coordinaGroup(awnings, status) {
  if (!status?.disponible || awnings.length === 0) return 'por_revisar';
  const states = awnings.map((awning) => coordinaState(status, awning.of));
  if (states.includes('devuelta')) return 'devuelto';
  return states.every((state) => state === 'aprobada') ? 'aprobado' : 'por_revisar';
}

// Cómo se llama lo que lleva OF en los avisos de «Generar archivos»: los toldos de un pedido de
// toldos o los elementos (remolques y baquetones) de uno de remolques (fase 5).
export const AWNING_NOUNS = { one: 'toldo', many: 'toldos', none: 'El pedido no tiene toldos.', femenino: false };
export const ELEMENT_NOUNS = { one: 'elemento', many: 'elementos', none: 'El pedido no tiene elementos.', femenino: false };

/**
 * Por qué no se puede generar todavía, en castellano llano; null si se puede.
 * La OF que falta va primero: sin ella ni siquiera se puede preguntar a CoordinaOT.
 */
export function generationBlock(awnings, status, nouns = AWNING_NOUNS) {
  if (awnings.length === 0) return nouns.none;
  const sinOf = awnings.filter((awning) => !normalizeOf(awning.of));
  const withoutOf = sinOf.map((awning) => awning.letter);
  const nombres = new Set(sinOf.map(a => a.nombre).filter(Boolean));
  if (nombres.size > 1) return `Falta la OF en ${sinOf.map(a => `${a.nombre || nouns.one} ${a.letter}`).join(', ')}.`;
  const one = sinOf[0]?.nombre || nouns.one;
  const many = sinOf[0]?.nombrePlural || nouns.many;
  if (withoutOf.length === 1) return `Falta la OF en ${nouns.femenino ? 'la' : 'el'} ${one} ${withoutOf[0]}.`;
  if (withoutOf.length > 1) return `Falta la OF en ${nouns.femenino ? 'las' : 'los'} ${many} ${withoutOf.join(', ')}.`;
  if (!status?.disponible) return status?.motivo === COORDINA_NOT_CONFIGURED_MOTIVO ? COORDINA_NOT_CONFIGURED : COORDINA_UNAVAILABLE;
  const notApproved = awnings.filter((awning) => coordinaState(status, awning.of) !== 'aprobada');
  if (notApproved.length === 0) return null;
  // Agrupados por OF y estado: con 32 toldos, uno a uno era un párrafo (AR2605907).
  const groups = new Map();
  for (const awning of notApproved) {
    const of = normalizeOf(awning.of);
    const state = coordinaState(status, awning.of);
    const key = `${of}|${state}`;
    if (!groups.has(key)) groups.set(key, { of, state, positions: [] });
    groups.get(key).positions.push(awnings.indexOf(awning));
  }
  const detail = [...groups.values()]
    .map(({ of, state, positions }) => `${letterList(awnings, positions)} (${of}) ${coordinaStateLabels[state] || state}`)
    .join(', ');
  return `Sin aprobar en CoordinaOT: ${detail}.`;
}

/** «A», «A y B», «A, B y D» o «de F a AF» si van tres o más seguidos. */
function letterList(awnings, positions) {
  const pieces = [];
  for (let start = 0; start < positions.length;) {
    let end = start;
    while (end + 1 < positions.length && positions[end + 1] === positions[end] + 1) end++;
    if (end - start >= 2) pieces.push(`de ${awnings[positions[start]].letter} a ${awnings[positions[end]].letter}`);
    else for (let index = start; index <= end; index++) pieces.push(awnings[positions[index]].letter);
    start = end + 1;
  }
  return pieces.length > 1 ? `${pieces.slice(0, -1).join(', ')} y ${pieces.at(-1)}` : pieces[0];
}

const plain = (value) => String(value ?? '').trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();

/**
 * Nombre del revisor como está en la lista de técnicos de toldos (CoordinaOT manda el
 * id sin tildes, «angel»; aquí se escribe «ÁNGEL»). Sin coincidencia, el id en mayúsculas.
 * @param {string} id
 * @param {string[]} technicians
 */
export function reviewerName(id, technicians) {
  const wanted = plain(id);
  if (!wanted) return '';
  return technicians.find((name) => plain(name) === wanted) || wanted;
}

/**
 * Quién ha aprobado el pedido en CoordinaOT: los revisores de los toldos aprobados, en
 * el orden de los toldos y sin repetir, para apuntarlos en «REVISOR:» del planteamiento.
 * @param {{ letter: string, of: string }[]} awnings
 * @param {{ disponible?: boolean, ofs?: Record<string, { estado?: string, revisor?: string }> } | null} status
 * @param {string[]} technicians
 */
export function approvalReviewers(awnings, status, technicians) {
  if (!status?.disponible) return '';
  const names = awnings
    .map((awning) => status.ofs?.[normalizeOf(awning.of)])
    .filter((item) => item?.estado === 'aprobada' && plain(item.revisor))
    .map((item) => reviewerName(item.revisor, technicians));
  return [...new Set(names)].join(', ');
}

/**
 * Quién lleva el pedido según CoordinaOT (Iván, 23/10/2026): si un compañero lo coge con «Coger»,
 * pasa a ser el autor de sus OF y aquí puede corregirlo, guardarlo, generarlo y mandar el corte.
 * Es el autor común de las OF del pedido; vacío si CoordinaOT no responde, nadie lo lleva o
 * sus OF las llevan personas distintas (entonces manda quien lo guardó).
 * @param {{ of: string }[]} awnings
 * @param {{ disponible?: boolean, ofs?: Record<string, { estado?: string, autor?: string }> } | null} status
 */
export function coordinaAuthor(awnings, status) {
  if (!status?.disponible) return '';
  const autores = [...new Set(awnings.map((awning) => plain(status.ofs?.[normalizeOf(awning.of)]?.autor)).filter(Boolean))];
  return autores.length === 1 ? autores[0] : '';
}

/**
 * ¿Es `user` el autor que manda? El de CoordinaOT si lo hay; si no, quien lo guardó.
 * Un pedido histórico sin autor y sin nadie en CoordinaOT lo puede llevar cualquiera.
 */
export function isCurrentAuthor(user, savedTechnician, awnings, status) {
  const actual = coordinaAuthor(awnings, status);
  if (actual) return plain(user) === actual;
  // Sin CoordinaOT manda el último técnico guardado: el que lo cogió, si alguien lo cogió.
  const nombres = authorNames(savedTechnician);
  return nombres.length === 0 || clean(user) === nombres.at(-1);
}

/** Los técnicos de un pedido cogido por otro se guardan juntos para el cajetín: «ANA / LUIS». */
export function authorNames(technician) {
  return String(technician || '').split(' / ').map(clean).filter(Boolean);
}

/** Nombre del autor que manda, como en la lista de técnicos, para avisos y el cajetín. */
export function currentAuthorName(savedTechnician, awnings, status, technicians) {
  const actual = coordinaAuthor(awnings, status);
  return actual ? reviewerName(actual, technicians) : authorNames(savedTechnician).at(-1) || '';
}
