import { describe, expect, it, vi } from 'vitest';
import { recordarResultados } from './recordarResultados.js';

describe('recordarResultados', () => {
  it('hace una vez cada clave, también si se pide a la vez', async () => {
    const recordar = recordarResultados(5), hacer = vi.fn(async () => 'pdf');
    expect(await Promise.all([recordar('a', hacer), recordar('a', hacer)])).toEqual(['pdf', 'pdf']);
    expect(await recordar('a', hacer)).toBe('pdf');
    expect(hacer).toHaveBeenCalledTimes(1);
    await recordar('b', hacer);
    expect(hacer).toHaveBeenCalledTimes(2);
  });

  it('un fallo no se recuerda', async () => {
    const recordar = recordarResultados(5);
    await expect(recordar('a', async () => { throw new Error('cola llena'); })).rejects.toThrow('cola llena');
    expect(await recordar('a', async () => 'ya')).toBe('ya');
  });

  it('al pasar del máximo suelta el que hace más que no se usa', async () => {
    const recordar = recordarResultados(2), hechos = [];
    const pedir = (clave) => recordar(clave, async () => { hechos.push(clave); return clave; });
    for (const clave of ['a', 'b', 'a', 'c', 'a', 'b']) await pedir(clave);
    expect(hechos).toEqual(['a', 'b', 'c', 'b']);
  });
});
