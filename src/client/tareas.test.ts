import { expect, it } from 'vitest';
import { conTarea, empezarTarea, tareasEnCurso } from './tareas';

it('la tarea se ve mientras dura y desaparece al terminar', async () => {
  let resolver!: (v: string) => void;
  const hecho = conTarea('Generando el PDF', 'AR2606153', () => new Promise<string>(r => { resolver = r; }));
  expect(tareasEnCurso.leer()).toMatchObject([{ titulo: 'Generando el PDF', detalle: 'AR2606153' }]);
  resolver('listo');
  expect(await hecho).toBe('listo');
  expect(tareasEnCurso.leer()).toEqual([]);
});

it('si falla también se quita, y el error sigue su camino', async () => {
  await expect(conTarea('Guardando', undefined, async () => { throw new Error('sin red'); })).rejects.toThrow('sin red');
  expect(tareasEnCurso.leer()).toEqual([]);
});

it('dos a la vez no se pisan y terminar dos veces no rompe nada', () => {
  let avisos = 0;
  const dejar = tareasEnCurso.suscribir(() => { avisos++; });
  const una = empezarTarea('Guardando');
  const otra = empezarTarea('Leyendo RPS', '  ');
  una(); una();
  expect(tareasEnCurso.leer()).toMatchObject([{ titulo: 'Leyendo RPS', detalle: undefined }]);
  otra(); dejar();
  expect(avisos).toBe(4);
});
