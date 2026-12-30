import { expect, it } from 'vitest';
import { juntarPendientes } from './juntar.ts';
import { existeModelo } from './modelos.ts';
import base from './pendientes.json' with { type: 'json' };
import { LARGO_MAXIMO } from './tipos.ts';

it('la lista de partida tiene identificadores únicos, modelos conocidos y textos válidos', () => {
  expect(new Set(base.map(p => p.id)).size).toBe(base.length);
  for (const p of base) {
    expect(p.id.trim()).toBeTruthy();
    expect(existeModelo(p.modelo), p.id).toBe(true);
    expect(['duda', 'falta']).toContain(p.tipo);
    expect(p.pregunta.trim()).toBeTruthy();
    for (const texto of [p.pregunta, p.mientras, p.cerrada?.como]) {
      if (texto != null) expect(texto.length).toBeLessThanOrEqual(LARGO_MAXIMO);
    }
  }
});

it('respeta el cierre y el texto del repositorio, y añade solo las nuevas por fecha', () => {
  const cerrada = { fecha: '2026-12-30', como: 'Aplicado' };
  const respuesta = { texto: 'Sí', por: 'ANA', fecha: '2026-12-29' };
  const nueva = fecha => ({ ...base[0], id: 'web-' + fecha, creada: { por: 'ANA', fecha }, estado: 'abierta', version: 1 });
  const cambios = { id: base[0].id, estado: 'contestada', version: 2, respuesta };
  const lista = [{ ...base[0], cerrada }, base[1]];
  expect(juntarPendientes(lista, [nueva('2026-12-29'), cambios, { ...cambios, id: 'antigua' }, nueva('2026-12-28')]))
    .toEqual([{ ...lista[0], estado: 'cerrada', version: 2, respuesta },
      { ...lista[1], estado: 'abierta', version: 0 }, nueva('2026-12-28'), nueva('2026-12-29')]);
  expect(cambios.estado).toBe('contestada');
});
