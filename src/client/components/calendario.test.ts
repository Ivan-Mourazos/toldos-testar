import { describe, expect, it } from 'vitest';
import {
  anoDe,
  calcularPosicionPopover,
  diaSemanaLunes,
  diasDelMes,
  esIsoValida,
  etiquetaAccesibleDia,
  finSemana,
  formatearFechaMostrar,
  hoyIso,
  inicioSemana,
  leerFechaEscrita,
  mesDe,
  moverDiaPorTecla,
  nombreMes,
  primerDiaDelMes,
  primeroDe,
  semanasDelMes,
  sumarDias,
  sumarMeses,
} from './calendario';

describe('aritmética de calendario', () => {
  it('calcula los días del mes incluyendo bisiestos y seculares', () => {
    expect(diasDelMes(2026, 1)).toBe(31);
    expect(diasDelMes(2026, 4)).toBe(30);
    expect(diasDelMes(2026, 2)).toBe(28);
    expect(diasDelMes(2024, 2)).toBe(29);
    expect(diasDelMes(1900, 2)).toBe(28);
    expect(diasDelMes(2000, 2)).toBe(29);
  });

  it('valida fechas ISO sin aceptar días imposibles', () => {
    expect(esIsoValida('2026-12-22')).toBe(true);
    expect(esIsoValida('2024-02-29')).toBe(true);
    expect(esIsoValida('2026-02-29')).toBe(false);
    expect(esIsoValida('2026-02-31')).toBe(false);
    expect(esIsoValida('2026-04-31')).toBe(false);
    expect(esIsoValida('2026-13-01')).toBe(false);
    expect(esIsoValida('22/12/2026')).toBe(false);
    expect(esIsoValida('')).toBe(false);
  });

  it('suma y resta días cruzando meses, años y bisiestos', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-01-01', -1)).toBe('2025-12-31');
    expect(sumarDias('2024-02-28', 1)).toBe('2024-02-29');
    expect(sumarDias('2024-02-29', 1)).toBe('2024-03-01');
    expect(sumarDias('2026-02-28', 1)).toBe('2026-03-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('suma y resta meses ajustando el fin de mes (31 de enero + 1 mes) y el cambio de año', () => {
    expect(sumarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(sumarMeses('2024-01-31', 1)).toBe('2024-02-29');
    expect(sumarMeses('2026-03-31', -1)).toBe('2026-02-28');
    expect(sumarMeses('2024-03-31', -1)).toBe('2024-02-29');
    expect(sumarMeses('2026-12-15', 1)).toBe('2027-01-15');
    expect(sumarMeses('2026-01-15', -1)).toBe('2025-12-15');
    expect(sumarMeses('2024-02-29', 12)).toBe('2025-02-28');
    expect(sumarMeses('2026-06-10', -12)).toBe('2025-06-10');
  });

  it('la semana empieza en lunes (0) y termina en domingo (6)', () => {
    // 2026-12-21 es lunes, 2026-12-22 es martes, 2026-12-27 es domingo.
    expect(diaSemanaLunes('2026-12-21')).toBe(0);
    expect(diaSemanaLunes('2026-12-22')).toBe(1);
    expect(diaSemanaLunes('2026-12-27')).toBe(6);
    expect(inicioSemana('2026-12-22')).toBe('2026-12-21');
    expect(finSemana('2026-12-22')).toBe('2026-12-27');
    expect(inicioSemana('2026-12-27')).toBe('2026-12-21');
    expect(finSemana('2026-12-21')).toBe('2026-12-27');
  });

  it('semanasDelMes devuelve siempre 6 filas de lunes a domingo con los días vecinos', () => {
    // Febrero 2021 (28 días, empieza en lunes): aun cabiendo en 4 filas, devuelve 6.
    const feb2021 = semanasDelMes('2021-02-10');
    expect(feb2021).toHaveLength(6);
    for (const fila of feb2021) {
      expect(fila).toHaveLength(7);
      expect(diaSemanaLunes(fila[0].iso)).toBe(0);
      expect(diaSemanaLunes(fila[6].iso)).toBe(6);
    }
    expect(feb2021[0][0]).toEqual({ iso: '2021-02-01', delMes: true });
    expect(feb2021[3][6]).toEqual({ iso: '2021-02-28', delMes: true });
    expect(feb2021[4][0]).toEqual({ iso: '2021-03-01', delMes: false });

    // Noviembre 2026 empieza en domingo: la primera fila arranca el lunes 26 de octubre.
    const nov2026 = semanasDelMes('2026-11-15');
    expect(nov2026).toHaveLength(6);
    expect(nov2026[0][0]).toEqual({ iso: '2026-10-26', delMes: false });
    expect(nov2026[0][6]).toEqual({ iso: '2026-11-01', delMes: true });
    expect(nov2026[5][0]).toEqual({ iso: '2026-11-30', delMes: true });
    expect(nov2026[5][1]).toEqual({ iso: '2026-12-01', delMes: false });
  });

  it('formatea cabeceras, valor visible, fecha local de hoy y etiqueta accesible', () => {
    expect(nombreMes('2026-12-22')).toBe('Diciembre de 2026');
    expect(nombreMes('2026-01-01')).toBe('Enero de 2026');
    expect(anoDe('2026-12-22')).toBe(2026);
    expect(mesDe('2026-12-22')).toBe(12);
    expect(primeroDe(2026, 3)).toBe('2026-03-01');
    expect(primerDiaDelMes('2026-12-22')).toBe('2026-12-01');
    expect(formatearFechaMostrar('2026-12-22')).toBe('22/12/2026');
    expect(formatearFechaMostrar('')).toBe('');
    expect(formatearFechaMostrar('no-es-fecha')).toBe('');
    expect(etiquetaAccesibleDia('2026-12-22')).toBe('martes, 22 de diciembre de 2026');
    expect(hoyIso(new Date(2026, 0, 5, 0, 15, 0))).toBe('2026-01-05');
  });
});

describe('leerFechaEscrita', () => {
  const hoy = '2026-12-22';

  it('acepta los formatos habituales de escritura a mano', () => {
    expect(leerFechaEscrita('22/12/2026', hoy)).toBe('2026-12-22');
    expect(leerFechaEscrita('22-12-26', hoy)).toBe('2026-12-22');
    expect(leerFechaEscrita('22/12/26', hoy)).toBe('2026-12-22');
    expect(leerFechaEscrita('22.12.2026', hoy)).toBe('2026-12-22');
    expect(leerFechaEscrita('221226', hoy)).toBe('2026-12-22');
    expect(leerFechaEscrita('22122026', hoy)).toBe('2026-12-22');
    expect(leerFechaEscrita('22/12', hoy)).toBe('2026-12-22');
    expect(leerFechaEscrita('5/3', hoy)).toBe('2026-03-05');
    expect(leerFechaEscrita('5-3-26', hoy)).toBe('2026-03-05');
    expect(leerFechaEscrita(' 01/01/2027 ', hoy)).toBe('2027-01-01');
    expect(leerFechaEscrita('2026-12-22', hoy)).toBe('2026-12-22');
  });

  it('devuelve cadena vacía si el campo está en blanco', () => {
    expect(leerFechaEscrita('', hoy)).toBe('');
    expect(leerFechaEscrita('   ', hoy)).toBe('');
  });

  it('respeta los años bisiestos y rechaza fechas imposibles', () => {
    expect(leerFechaEscrita('29/02/2024', hoy)).toBe('2024-02-29');
    expect(leerFechaEscrita('290224', hoy)).toBe('2024-02-29');
    expect(leerFechaEscrita('29/02/2000', hoy)).toBe('2000-02-29');
    expect(leerFechaEscrita('29/02/1900', hoy)).toBeNull();
    expect(leerFechaEscrita('29/02/2026', hoy)).toBeNull();
    expect(leerFechaEscrita('29/02', hoy)).toBeNull();
    expect(leerFechaEscrita('31/02/2026', hoy)).toBeNull();
    expect(leerFechaEscrita('31/02', hoy)).toBeNull();
    expect(leerFechaEscrita('310226', hoy)).toBeNull();
    expect(leerFechaEscrita('31/04/2026', hoy)).toBeNull();
    expect(leerFechaEscrita('00/12/2026', hoy)).toBeNull();
    expect(leerFechaEscrita('15/13/2026', hoy)).toBeNull();
    expect(leerFechaEscrita('32/01/2026', hoy)).toBeNull();
    expect(leerFechaEscrita('mañana', hoy)).toBeNull();
    expect(leerFechaEscrita('22/12/202', hoy)).toBeNull();
    expect(leerFechaEscrita('22122', hoy)).toBeNull();
  });
});

describe('teclado y posición del calendario', () => {
  it('mueve el foco con flechas, RePág/AvPág e Inicio/Fin', () => {
    expect(moverDiaPorTecla('2026-12-22', 'ArrowLeft')).toBe('2026-12-21');
    expect(moverDiaPorTecla('2026-12-22', 'ArrowRight')).toBe('2026-12-23');
    expect(moverDiaPorTecla('2026-12-22', 'ArrowUp')).toBe('2026-12-15');
    expect(moverDiaPorTecla('2026-12-22', 'ArrowDown')).toBe('2026-12-29');
    expect(moverDiaPorTecla('2026-01-31', 'PageDown')).toBe('2026-02-28');
    expect(moverDiaPorTecla('2026-03-31', 'PageUp')).toBe('2026-02-28');
    expect(moverDiaPorTecla('2026-12-22', 'Home')).toBe('2026-12-21');
    expect(moverDiaPorTecla('2026-12-22', 'End')).toBe('2026-12-27');
    expect(moverDiaPorTecla('2026-12-22', 'Tab')).toBeNull();
  });

  it('abre hacia abajo si cabe y hacia arriba si no cabe, sin salirse de los lados', () => {
    const ventana = { ancho: 1280, alto: 720 };
    const abajo = calcularPosicionPopover(
      { left: 100, right: 240, top: 120, bottom: 152, width: 140 },
      ventana,
      { ancho: 268, alto: 300 },
    );
    expect(abajo).toEqual({ left: 100, top: 156, haciaArriba: false });

    const arriba = calcularPosicionPopover(
      { left: 100, right: 240, top: 560, bottom: 592, width: 140 },
      ventana,
      { ancho: 268, alto: 300 },
    );
    expect(arriba).toEqual({ left: 100, bottom: 164, haciaArriba: true });

    const bordeDerecho = calcularPosicionPopover(
      { left: 1180, right: 1260, top: 100, bottom: 132, width: 80 },
      ventana,
      { ancho: 268, alto: 300 },
    );
    expect(bordeDerecho.left).toBe(1280 - 268 - 8);
  });
});
