import { describe, expect, test } from 'vitest';
import { controlLabel, diagnosticLabel, legacyModelName, rpsModelName } from './controlLabels';

describe('nombres de modelo contrastados con RPS', () => {
  test('los avisos muestran modelos y dispositivos sin alterar referencias ni descripciones de tela', () => {
    expect(diagnosticLabel('ÁGATA BOX no válido con MOTOR y PRT-07.')).toBe('Ágata Box no válido con motor y PRT-07.');
    const literal = 'Tela no encontrada en el catálogo: "HERA BLANCO".';
    expect(diagnosticLabel(literal)).toBe(literal);
  });
  test.each([
    ['BLANCO', 'Blanco tráfico brillo 9016'],
    ['BLANCO 9016 MATE TEXT.', 'Blanco tráfico textura 9016-9416'],
    ['MARFIL BLANCO OSTRA 1013 TEXT.', 'Blanco ostra textura 1013-1413'],
    ['BLANCO ALUMINIO 9006 TEXT.', 'Aluminio blanco textura 9006-9406'],
    ['BLANCO ALUMINIO 99006', 'Aluminio blanco 9006-99006'],
    ['BLANCO MATE 9003', 'Blanco mate 9003'],
    // Los pedidos nuevos guardan el nombre del desplegable en mayúsculas.
    ['BLANCO TRÁFICO BRILLO 9016', 'Blanco tráfico brillo 9016'],
    ['BLANCO TRÁFICO TEXTURA 9016-9416', 'Blanco tráfico textura 9016-9416'],
    ['BLANCO PURO BRILLO 9010', 'Blanco puro brillo 9010'],
    ['BLANCO OSTRA TEXTURA 1013-1413', 'Blanco ostra textura 1013-1413'],
    ['BLANCO OSTRA MATE 1013-1113', 'Blanco ostra mate 1013-1113'],
    ['ALUMINIO BLANCO TEXTURA 9006-9406', 'Aluminio blanco textura 9006-9406'],
    ['ALUMINIO BLANCO 9006-99006', 'Aluminio blanco 9006-99006']
  ])('un aviso con el lacado %s lo nombra como el desplegable', (lacado, label) => {
    expect(diagnosticLabel(`Lacado ${lacado}: estas piezas no existen en ese color.`)).toBe(`Lacado ${label}: estas piezas no existen en ese color.`);
  });
  test.each([['E.T. PLATANERO', 'E.T. platanero'], ['PARED CON SATE', 'Pared con SATE'], ['IVAN / JAIME', 'Iván / Jaime']])('%s conserva siglas y nombres', (value, label) => {
    expect(controlLabel(value)).toBe(label);
  });
  test.each([
    ['ARZUA PRO', 'Arzúa Pro', 'AROND-350 (LLAZA)'],
    ['GALICIA', 'Galicia', 'MODELO GALICIA'],
    ['XACOBEO', 'Xacobeo', 'ART 250 (LLAZA)'],
    ['PUNTO RECTO', 'Punto Recto', 'PUNTO RECTO'],
    ['MONOBLOCK 350', 'Monoblock 350', 'MONOBLOC 350 (LLAZA)'],
    ['MAXISCREEM', 'Diana vertical', 'MAXISSCREEN'],
    ['CORTINA', 'Cortina', 'CORTINA UNIVERSAL'],
    ['CAMBIO CORTINA', 'Cambio de cortina', 'CAMBIO DE TELA A TOLDO CORTINA'],
    ['CAMBIO TELA', 'Cambio de tela', 'CAMBIO DE TELA A TOLDO DE FACHADA'],
    ['ENROLLABLE', 'Enrollable', 'LONA PARA PUERTA ENROLLABLE'],
    ['BAMBALINA', 'Bambalina', 'BAMBALINA NUEVA'],
    ['SOLAPAS', 'Solapas', 'SOLAPA CON VELCRO PARA TOLDOS CORTINA'],
    ['CAMBIO ANTICA', 'Cambio Antica', 'CAMBIO DE TELA A TOLDO ANTICA'],
    ['HERA', 'Hera', 'SCREEN ROLL-SYSTEM'],
    ['SELENA', 'Selena', 'STOR-21 (LLAZA)'],
    ['IRIS', 'Iris', 'SCREENY (BAT)'],
    ['ANTICA', 'Antica', 'ANTICA'],
    ['AMBAR BOX', 'Ámbar Box', 'MICROBOX'],
    ['AGATA BOX', 'Ágata Box', 'MODULBOX'],
    ['PERLA BOX', 'Perla Box', 'STORBOX S-300'],
    ['CORAL BOX', 'Coral Box', 'STORBOX 400'],
    ['CUARZO BOX', 'Cuarzo Box', 'STORBOX 250']
  ])('%s muestra nombre actual y denominación RPS', (model, current, rps) => {
    expect(controlLabel(model)).toBe(current);
    expect(rpsModelName(model)).toBe(rps);
  });

  // Iván, 22/09/2026: el "antes …" solo si el modelo cambió de nombre; si repite
  // lo mismo o es la descripción del artículo, sobra.
  test.each(['CORTINA', 'CAMBIO CORTINA', 'SOLAPAS', 'CAMBIO TELA', 'CAMBIO ANTICA', 'ENROLLABLE', 'BAMBALINA', 'GALICIA', 'PUNTO RECTO', 'ANTICA'])(
    '%s no muestra "antes …"',
    (model) => expect(legacyModelName(model)).toBe('')
  );

  test.each([['AMBAR BOX', 'Microbox'], ['MAXISCREEM', 'Maxiscreen'], ['ARZUA PRO', 'Arond-350 (Llaza)']])(
    '%s, que cambió de nombre, sí lo muestra',
    (model, before) => expect(legacyModelName(model)).toBe(before)
  );
});
