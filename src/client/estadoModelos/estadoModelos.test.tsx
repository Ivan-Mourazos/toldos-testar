import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existeModelo } from '../../estadoModelos/modelos.ts';
import type { EstadoModelos, Pendiente } from '../../estadoModelos/tipos.ts';
import { fabricOnlyModelNames, fullAwningModelNames } from '../../domain/modelBehavior.js';
import { idEstado, InicioProductos } from '../components/InicioProductos';
import { ModelPickerDialog } from '../components/ModelPickerDialog';
import { clientesInicioPuertas } from '../components/clientesInicioPuertas';
import { herramientaDeEnlace } from '../enlacePedido';
import { modelosInicio } from '../modelosInicio';
import { EstadoModelosView } from './EstadoModelosView';
import { gruposModelos, porRevisar, textoEstado, textoPendientes, vivasDe } from './lista';
import { conPendiente, EstadoModelosContexto, type EstadoModelosCliente } from './useEstadoModelos';

const cosa = (cambios: Partial<Pendiente> = {}): Pendiente => ({ id: 'Q-1', modelo: 'toldos:IRIS', tipo: 'duda', pregunta: '¿De dónde sale el ancho?', mientras: 'Usa las diagonales.', estado: 'abierta', version: 0, ...cambios });
const respuesta = { texto: 'Del frente medido.', por: 'JAIME', fecha: '2026-12-30T10:00:00.000Z' };
const datos = (estado: EstadoModelos | null, error = ''): EstadoModelosCliente => ({ estado, error, cargar: vi.fn(), crear: vi.fn(), cambiar: vi.fn() });
const pagina = (pendientes: Pendiente[], usuario = 'JAIME', extra: Partial<EstadoModelos> = {}) =>
  renderToStaticMarkup(<EstadoModelosView datos={datos({ pendientes, ...extra })} usuario={usuario} modeloInicial="toldos:IRIS" />);
const picker = (estado: EstadoModelos | null) => renderToStaticMarkup(<EstadoModelosContexto.Provider value={{ estado, abrir: () => undefined }}>
  <ModelPickerDialog workType="FULL_AWNING" models={['IRIS', 'XACOBEO']} onSelect={() => undefined} onClose={() => undefined} />
</EstadoModelosContexto.Provider>);

afterEach(() => vi.unstubAllGlobals());

describe('la lista', () => {
  it('todos los modelos del selector tienen su sitio en el estado', () => {
    const todos = [...(fullAwningModelNames as string[]), ...(fabricOnlyModelNames as string[])];
    const opciones = (['toldos', 'cortinas', 'remolques', 'piscinas', 'estandar'] as const).flatMap((c) => modelosInicio(c, todos).flatMap((g) => g.modelos));
    expect(opciones.length).toBeGreaterThan(20);
    for (const opcion of opciones) expect(existeModelo(idEstado(opcion)), opcion.nombre).toBe(true);
    for (const f of clientesInicioPuertas('')) expect(existeModelo(`puertas:${f.id}`), f.nombre).toBe(true);
  });
  it('lo contestado y lo aprobado siguen contando; lo cerrado no', () => {
    const pendientes = [cosa(), cosa({ id: 'Q-2', estado: 'contestada' }), cosa({ id: 'Q-3', estado: 'aprobada' }), cosa({ id: 'Q-4', estado: 'cerrada' })];
    expect(vivasDe({ pendientes }, 'toldos:IRIS')).toHaveLength(3);
    expect(vivasDe(null, 'toldos:IRIS')).toEqual([]);
    expect(porRevisar(pendientes).map((p) => p.id)).toEqual(['Q-2']);
    expect([textoPendientes(1), textoPendientes(2)]).toEqual(['1 cosa pendiente', '2 cosas pendientes']);
    expect(textoEstado(cosa({ tipo: 'falta' }))).toBe('Falta hacerlo en la web');
  });
  it('filtra por estado y busca sin acentos', () => {
    const ids = (filtro: Parameters<typeof gruposModelos>[1], texto = '') => gruposModelos([cosa()], filtro, texto).flatMap((g) => g.filas.map((f) => f.id));
    expect(ids('pendientes')).toEqual(['toldos:IRIS']);
    expect(ids('listos')).not.toContain('toldos:IRIS');
    expect(ids('listos')).not.toContain('estudio:carpas');
    expect(ids('todos')).toContain('estudio:carpas');
    expect(ids('todos', 'baqueton')).toEqual(['remolques:baqueton']);
  });
  it('lo guardado sustituye a lo anterior y lo nuevo se añade', () => {
    expect(conPendiente({ pendientes: [cosa()] }, cosa({ version: 1, estado: 'contestada' })).pendientes).toMatchObject([{ version: 1 }]);
    expect(conPendiente({ pendientes: [cosa()] }, cosa({ id: 'N-1' })).pendientes).toHaveLength(2);
  });
  it('el enlace abre solo las herramientas conocidas', () => {
    expect([herramientaDeEnlace('?herramienta=modelos'), herramientaDeEnlace('?herramienta=cmt'), herramientaDeEnlace('?herramienta=otra')]).toEqual(['modelos', 'cmt', null]);
  });
});

describe('la marca del selector', () => {
  it('dice qué falta y dónde contestarlo; lo listo no lleva nada', () => {
    const html = picker({ pendientes: [cosa(), cosa({ id: 'Q-2', estado: 'contestada', pregunta: 'Otra' })] });
    expect(html).toContain('Iris: 2 cosas pendientes');
    expect(html).toContain('¿De dónde sale el ancho?');
    expect(html).not.toContain('La contesta');
    expect(html).toContain('Pulsa para contestarlas en «Estado de los modelos»');
    expect(html.match(/class="marca-pendiente"/g)).toHaveLength(1);
  });
  it('con muchas enseña tres y cuántas quedan', () => {
    const html = picker({ pendientes: Array.from({ length: 9 }, (_, i) => cosa({ id: `Q-${i}` })) });
    expect(html.match(/¿De dónde sale el ancho\?/g)).toHaveLength(3);
    expect(html).toContain('Y 6 más.');
  });
  it('sin servidor el selector sale igual, sin marcas', () => {
    expect(picker(null)).toContain('Iris');
    expect(picker(null)).not.toContain('pendiente');
    const inicio = renderToStaticMarkup(<InicioProductos producto="toldos" onChange={() => undefined} onModelo={() => undefined} pedidos={{}} puertas disabled={false} disponibles={['IRIS']} />);
    expect(inicio).toContain('Toldos');
  });
});

describe('la página', () => {
  it('enseña la duda, lo que hace la web y el botón de responder', () => {
    const html = pagina([cosa()]);
    for (const texto of ['¿De dónde sale el ancho?', 'Mientras tanto: usa las diagonales.', '>Responder<', '>Apuntar una duda<']) expect(html).toContain(texto);
    expect(html).not.toContain('Dar por buena');
  });
  it('la respuesta lleva quién la apuntó; solo Iván la da por buena', () => {
    const contestada = [cosa({ estado: 'contestada', version: 1, respuesta })];
    expect(pagina(contestada)).toContain('Lo apuntó Jaime el 30/12/2026');
    expect(pagina(contestada)).not.toContain('Dar por buena');
    const ivan = pagina(contestada, 'IVÁN');
    for (const texto of ['Dar por buena', 'Volver a preguntar', '1 respuesta por revisar']) expect(ivan).toContain(texto);
  });
  it('lo escrito se pinta como texto', () => {
    expect(pagina([cosa({ estado: 'contestada', respuesta: { ...respuesta, texto: '<img src=x>' } })])).toContain('&lt;img src=x&gt;');
  });
  it('sin servidor ofrece reintentar y con el fichero roto no deja guardar', () => {
    expect(renderToStaticMarkup(<EstadoModelosView datos={datos(null, 'No hay conexión con el servidor.')} usuario="JAIME" />)).toContain('Reintentar');
    const roto = pagina([cosa()], 'JAIME', { ilegible: true });
    expect(roto).toContain('No se han podido leer las respuestas guardadas');
    expect(roto).toMatch(/disabled=""[^>]*>Responder</);
  });
});
