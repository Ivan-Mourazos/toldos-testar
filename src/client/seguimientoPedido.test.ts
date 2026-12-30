import { describe, expect, it } from 'vitest';
import { crearSeguimiento } from './seguimientoPedido';

describe('saber si alguien ha tocado el pedido', () => {
  it('sin haber cargado nada, lo que haya cuenta como trabajo', () => {
    const s = crearSeguimiento();
    s.alPintar({ numero: 'AR1' });
    expect(s.sinTocar()).toBe(false);
  });

  it('lo que se rellena solo después de cargar no cuenta', () => {
    const s = crearSeguimiento();
    s.alCargar();
    s.alPintar({ numero: 'AR1' });
    s.alPintar({ numero: 'AR1', tela: 'propuesta de RPS' });
    expect(s.sinTocar()).toBe(true);
    s.alInteractuar();
    expect(s.sinTocar()).toBe(true);
  });

  it('un cambio de la persona cuenta, y deshacerlo a mano lo deja sin tocar', () => {
    const s = crearSeguimiento();
    s.alCargar();
    s.alPintar({ frente: 300 });
    s.alInteractuar();
    s.alPintar({ frente: 350 });
    s.alInteractuar();
    expect(s.sinTocar()).toBe(false);
    s.alPintar({ frente: 300 });
    expect(s.sinTocar()).toBe(true);
  });

  it('cargar otro pedido empieza de cero, y lo recuperado con «Deshacer» es trabajo', () => {
    const s = crearSeguimiento();
    s.alCargar();
    s.alPintar({ frente: 300 });
    s.alInteractuar();
    s.alPintar({ frente: 350 });
    s.alCargar();
    s.alPintar({ frente: 400 });
    expect(s.sinTocar()).toBe(true);
    s.marcarTocado();
    s.alInteractuar();
    expect(s.sinTocar()).toBe(false);
  });
});
