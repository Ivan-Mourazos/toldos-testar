import { expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pasarAProduccion, prepararPlanoProduccion } from './produccion.js';

it('registra el error de disco y conserva los pasos sin mostrar la ruta', async () => {
  const fallo = Object.assign(new Error('EACCES /mnt/privado'), { code: 'EACCES' });
  const registro = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const respuesta = await pasarAProduccion([
      { nombre: 'PDF', preparar: async () => ({ status: 200, cuerpo: {} }) },
      { nombre: 'Plano', preparar: async () => ({ status: 200, ejecutar: async () => { throw fallo; } }) },
    ]);
    expect(respuesta.cuerpo.error).toBe('Hecho: PDF · Falta: Plano. Comprueba el acceso a las carpetas.');
    expect(registro).toHaveBeenCalledWith('Falló el paso de producción', 'Plano', fallo);
  } finally {
    registro.mockRestore();
  }
});

it('comprueba todos los pasos antes de escribir y manda a la máquina al final', async () => {
  const llamadas = [];
  const finalizar = vi.fn(() => llamadas.push('cerrar'));
  const pasos = ['PDF', 'Plano', 'DXF y CMT a la máquina'].map(nombre => ({ nombre, preparar: async () => {
    llamadas.push(`comprobar ${nombre}`);
    return { status: 200, cuerpo: {}, ejecutar: async () => { llamadas.push(nombre); return { status: 200, cuerpo: {} }; }, ...(nombre === 'PDF' ? { finalizar } : {}) };
  } }));
  expect(await pasarAProduccion(pasos)).toMatchObject({ status: 200, cuerpo: { hechos: ['PDF', 'Plano', 'DXF y CMT a la máquina'] } });
  expect(llamadas).toEqual(['comprobar PDF', 'comprobar Plano', 'comprobar DXF y CMT a la máquina', 'PDF', 'Plano', 'DXF y CMT a la máquina', 'cerrar']);
});

it('una pregunta del último paso no escribe nada', async () => {
  const escribir = vi.fn();
  const respuesta = await pasarAProduccion([
    { nombre: 'PDF', preparar: async () => ({ status: 200, cuerpo: {}, ejecutar: escribir }) },
    { nombre: 'DXF y CMT a la máquina', preparar: async () => ({ status: 409, cuerpo: { needsConfirmation: true } }) },
  ]);
  expect(respuesta).toMatchObject({ status: 409, cuerpo: { paso: 'DXF y CMT a la máquina', needsConfirmation: true } });
  expect(escribir).not.toHaveBeenCalled();
});

it('un fallo dice qué salió y qué falta, sin cerrar la entrega', async () => {
  const finalizar = vi.fn();
  const respuesta = await pasarAProduccion([
    { nombre: 'PDF', preparar: async () => ({ status: 200, cuerpo: {}, finalizar }) },
    { nombre: 'DXF y CMT a la máquina', preparar: async () => ({ status: 200, cuerpo: {}, ejecutar: async () => { throw new Error('Máquina sin permiso'); } }) },
  ]);
  expect(respuesta).toMatchObject({ status: 500, cuerpo: { parcial: true, hechos: ['PDF'], pendientes: ['DXF y CMT a la máquina'], error: expect.stringContaining('Máquina sin permiso') } });
  expect(finalizar).not.toHaveBeenCalled();
});

it('comprueba todos los planos revisados de un pedido y no los vuelve a dibujar', async () => {
  await fs.mkdir(path.resolve('tmp'), { recursive: true });
  const raiz = await fs.mkdtemp(path.resolve('tmp/produccion-planos-'));
  const planos = ['azul.dwg', 'blanco.dwg'].map(filename => ({ filename, plano: path.join(raiz, filename) }));
  const preparar = vi.fn(), escribir = vi.fn();
  try {
    await fs.writeFile(planos[0].plano, 'retoques de ZWCAD');
    const entrada = { confirmado: { ...planos[0], planos }, preparar, escribir };
    await expect(prepararPlanoProduccion(entrada)).rejects.toThrow(/blanco.dwg/);
    await fs.writeFile(planos[1].plano, 'segunda tela');
    expect(await prepararPlanoProduccion(entrada)).toMatchObject({ status: 200, cuerpo: { files: [
      { filename: 'azul.dwg', savedPath: planos[0].plano }, { filename: 'blanco.dwg', savedPath: planos[1].plano },
    ] } });
    expect(preparar).not.toHaveBeenCalled();
    expect(escribir).not.toHaveBeenCalled();
  } finally { await fs.rm(raiz, { recursive: true, force: true }); }
});
