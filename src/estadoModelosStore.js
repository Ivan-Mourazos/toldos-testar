import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { juntarPendientes } from './estadoModelos/juntar.ts';
import { existeModelo } from './estadoModelos/modelos.ts';
import { LARGO_MAXIMO, REVISOR } from './estadoModelos/tipos.ts';
import { writeFileAtomic } from './workflow.js';

const error = (code, message, extra) => Object.assign(new Error(message), { code, ...extra });
const invalido = mensaje => error('INVALID_INPUT', mensaje);
const tieneTexto = (v, max = LARGO_MAXIMO) => typeof v === 'string' && v.trim() !== '' && v.length <= max;

function texto(valor, campo, max = LARGO_MAXIMO, opcional = false) {
  if (opcional && valor === undefined) return undefined;
  if (typeof valor !== 'string') throw invalido('Revisa el campo «' + campo + '».');
  const limpio = valor.trim();
  if (!limpio && !opcional) throw invalido('Rellena el campo «' + campo + '».');
  if (limpio.length > max) throw invalido('El campo «' + campo + '» admite hasta ' + max + ' caracteres.');
  return limpio || undefined;
}

// Un JSON que se puede abrir también puede estar incompleto. No se guarda encima.
function guardadaValida(p) {
  if (!tieneTexto(p?.id) || !Number.isSafeInteger(p.version) || p.version < 1) return false;
  if (!['abierta', 'contestada', 'aprobada', 'cerrada'].includes(p.estado)) return false;
  const firmada = dato => tieneTexto(dato?.por) && tieneTexto(dato.fecha);
  if (p.creada !== undefined && (!firmada(p.creada) || p.tipo !== 'duda' || !tieneTexto(p.modelo) || !tieneTexto(p.pregunta))) return false;
  if (p.estado === 'cerrada' ? !firmada(p.cerrada) : p.cerrada !== undefined) return false;
  if (p.nota !== undefined && !tieneTexto(p.nota)) return false;
  if (p.respuesta === undefined) return p.estado === 'abierta' || p.estado === 'cerrada';
  return p.estado !== 'abierta' && firmada(p.respuesta) && tieneTexto(p.respuesta.texto);
}

function aplicar(actual, cambio, usuario, fecha, cerradaEnBase) {
  const { accion } = cambio;
  if (!['responder', 'aprobar', 'devolver', 'cerrar', 'reabrir'].includes(accion)) throw invalido('Elige una acción válida.');
  if (accion !== 'responder' && usuario !== REVISOR) throw error('FORBIDDEN', 'Solo Iván puede hacer este cambio.');
  if (!Number.isSafeInteger(cambio.version) || cambio.version < 0) throw invalido('Falta una versión válida. Recarga la página.');
  if (cambio.version !== actual.version) {
    throw error('VERSION_CONFLICT', 'Otra persona ha hecho cambios. Revísalos antes de guardar.', { current: actual });
  }
  const p = { ...actual, version: actual.version + 1 };
  switch (accion) {
    case 'responder': {
      if (p.tipo !== 'duda') throw invalido('Solo se pueden contestar dudas.');
      if (!['abierta', 'contestada'].includes(p.estado)) throw invalido('La duda ya está aprobada o cerrada.');
      p.respuesta = { texto: texto(cambio.texto, 'Respuesta'), por: usuario, fecha };
      p.estado = 'contestada';
      delete p.nota;
      break;
    }
    case 'aprobar':
      if (p.estado !== 'contestada') throw invalido('Solo se puede aprobar una duda contestada.');
      p.estado = 'aprobada';
      break;
    case 'devolver':
      if (!['contestada', 'aprobada'].includes(p.estado)) throw invalido('Solo se puede devolver una duda contestada o aprobada.');
      p.nota = texto(cambio.nota, 'Nota', LARGO_MAXIMO, true);
      if (!p.nota) delete p.nota;
      delete p.respuesta;
      p.estado = 'abierta';
      break;
    case 'cerrar':
      if (p.estado === 'cerrada') throw invalido('Ya está cerrada.');
      p.estado = 'cerrada';
      p.cerrada = { por: usuario, fecha };
      break;
    case 'reabrir':
      if (cerradaEnBase) throw invalido('Ya está aplicada en la web y no se puede reabrir aquí.');
      if (p.estado !== 'cerrada') throw invalido('Solo se puede reabrir lo que está cerrado.');
      delete p.cerrada;
      delete p.respuesta;
      p.estado = 'abierta';
      break;
  }
  return p;
}

export function createEstadoModelosStore({
  file, historyFile = file.replace(/\.json$/i, '') + '-history.jsonl', technicians, base,
  logger = console, ahora = () => new Date().toISOString(), nuevoId = randomUUID
}) {
  let cola = Promise.resolve();

  async function leer() {
    try {
      const datos = JSON.parse(await fs.readFile(file, 'utf8'));
      const lista = datos?.pendientes;
      if (datos?.formato === 1 && Array.isArray(lista) && lista.every(guardadaValida)
        && new Set(lista.map(p => p.id)).size === lista.length) return lista;
      logger.warn('El fichero de estado de los modelos tiene un formato desconocido.');
    } catch (e) {
      if (e.code === 'ENOENT') return [];
      logger.warn('No se pudo leer el estado de los modelos: ' + e.message);
    }
    return null;
  }

  async function getSnapshot() {
    const guardadas = await leer();
    return guardadas ? { pendientes: juntarPendientes(base, guardadas) }
      : { pendientes: juntarPendientes(base, []), ilegible: true };
  }

  function guardar(datos, accion, preparar) {
    const resultado = cola.then(async () => {
      const guardadas = await leer();
      if (!guardadas) throw error('ILEGIBLE', 'No se puede leer el estado de los modelos. Revisa el fichero antes de guardar.');
      const usuario = texto(datos?.usuario, 'Soy').toUpperCase();
      if (!technicians.includes(usuario)) throw invalido('Elige tu nombre en «Soy».');
      const fecha = new Date(ahora()).toISOString();
      const pendiente = preparar(guardadas, usuario, fecha);
      const { id, estado, version, respuesta, nota, cerrada } = pendiente;
      const cambio = pendiente.creada ? pendiente : { id, estado, version, respuesta, nota, cerrada };
      // Se actualiza la lista del disco, incluidas las preguntas retiradas del repositorio.
      const indice = guardadas.findIndex(p => p.id === id);
      if (indice < 0) guardadas.push(cambio);
      else guardadas[indice] = cambio;
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.mkdir(path.dirname(historyFile), { recursive: true });
      await writeFileAtomic(file, JSON.stringify({ formato: 1, pendientes: guardadas }, null, 2) + '\n');
      await fs.appendFile(historyFile, JSON.stringify({ usuario, fecha, accion, pendiente }) + '\n');
      return pendiente;
    });
    cola = resultado.catch(() => {});
    return resultado;
  }

  function crear(datos) {
    return guardar(datos, 'crear', (guardadas, usuario, fecha) => {
      const modelo = texto(datos.modelo, 'Modelo');
      if (!existeModelo(modelo)) throw invalido('Elige un modelo de la lista.');
      const ocupados = new Set([...base, ...guardadas].map(p => p.id));
      let id = 'web-' + nuevoId();
      while (ocupados.has(id)) id = 'web-' + randomUUID();
      return { id, modelo, tipo: 'duda', pregunta: texto(datos.pregunta, 'Pregunta'),
        creada: { por: usuario, fecha }, estado: 'abierta', version: 1 };
    });
  }

  function cambiar(id, datos) {
    return guardar(datos, datos?.accion, (guardadas, usuario, fecha) => {
      const actual = juntarPendientes(base, guardadas).find(p => p.id === id);
      if (!actual) throw error('NOT_FOUND', 'No se encuentra ese pendiente. Recarga la lista.');
      return aplicar(actual, datos, usuario, fecha, base.find(p => p.id === id)?.cerrada);
    });
  }

  return { getSnapshot, crear, cambiar };
}
