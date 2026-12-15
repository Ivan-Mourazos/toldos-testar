import { describe, expect, test } from 'vitest';
import { boxProfileIssue, boxProfileWarning, pickBoxProfileLength } from './boxAvailability.js';
import { calculateOrder } from './rules.js';

// Iván, 15/12/2026: un Coral Box en rojo vino 3005 daba error porque en ese color el perfil
// solo existe de 500. Que no bloquee: se reserva el largo en blanco para lacar y se avisa.
describe('perfil del cofre más largo que el del lacado', () => {
  test('toma el largo del blanco y avisa en lugar de dar error', () => {
    expect(pickBoxProfileLength('CORAL BOX', 'BU05', 540)).toBe(600);
    expect(boxProfileIssue('CORAL BOX', 'BU05', 'BURDEOS (R-03005)', 540)).toBeNull();
    expect(boxProfileWarning('CORAL BOX', 'BU05', 'BURDEOS (R-03005)', 540)).toContain('solo existe de 500 cm');
    expect(boxProfileWarning('CORAL BOX', 'BU05', 'BURDEOS (R-03005)', 480)).toBeNull();
  });

  test('si tampoco en blanco llega, sigue dando error', () => {
    expect(pickBoxProfileLength('CORAL BOX', 'BU05', 650)).toBeNull();
    expect(boxProfileIssue('CORAL BOX', 'BU05', 'BURDEOS (R-03005)', 650)).toContain('solo existe de 500 cm');
  });

  test('Coral Box burdeos de 560: reserva el perfil blanco de 600 para lacar, con aviso', () => {
    const result = calculateOrder({
      orderCode: 'AR-TEST', customer: 'CLIENTE TEST', technician: 'IVÁN', fabric: 'ACR VISON',
      structureColor: 'BURDEOS (R-03005)',
      awnings: [{
        of: '12345', model: 'CORAL BOX', units: 1, width: 560, projection: 250, valanceHeight: 20,
        device: 'MOTOR', placement: 'FRONTAL', wallType: 'DIRECTA A PARED', sensor: 'SIN SENSOR',
        structureColor: 'BURDEOS (R-03005)', machineSide: 'M.F.DER', valanceCurve: 'RECTA', rotFabric: 'NO', rotValance: 'NO'
      }]
    });
    const of = result.ofs[0];
    expect(of.calculation.valid).toBe(true);
    expect(of.materials.map(({ code }) => code)).toContain('PRBOX400BL16600C');
    const errors = result.diagnostics.filter((d) => d.level === 'error').map((d) => d.message);
    expect(errors).toEqual([]);
    const warnings = result.diagnostics.filter((d) => d.level === 'warn').map((d) => d.message).join(' ');
    expect(warnings).toContain('solo existe de 500 cm');
    expect(warnings).toContain('PRBOX400BL16600C');
  });
});
