import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { escenaDePrueba } from './casos-prueba';
import { piezasChasisDetallado } from './chasis';
import { crearSueloContacto, crearSueloTaller } from './entornoTaller';
import { construirMallas, liberarGrupo } from './mallas';
import { crearMaterialesPantalla, liberarMaterialesPantalla } from './materiales';

const caja = (geo: THREE.BufferGeometry) => {
  geo.computeBoundingBox();
  return geo.boundingBox!;
};

describe('entorno de taller y chasis detallado en pantalla', () => {
  const escena = escenaDePrueba();

  it('las ruedas detalladas apoyan en el suelo y todas las piezas quedan dentro de la caja y bajo el cajón', () => {
    const piezas = piezasChasisDetallado(escena.chasis);
    const neumaticos = piezas.filter((p) => p.material === 'neumatico');
    expect(neumaticos).toHaveLength(3);
    for (const n of neumaticos) expect(caja(n.geometria).min.y).toBeCloseTo(escena.chasis.suelo, 1);

    const [x0, y0, z0] = escena.caja.min;
    const [x1, , z1] = escena.caja.max;
    for (const p of piezas) {
      const b = caja(p.geometria);
      expect(b.min.x).toBeGreaterThanOrEqual(x0 - 1.5);
      expect(b.max.x).toBeLessThanOrEqual(x1 + 1.5);
      expect(b.min.y).toBeGreaterThanOrEqual(y0 - 1e-4);
      expect(b.max.y).toBeLessThan(0);
      expect(b.min.z).toBeGreaterThanOrEqual(z0 - 1e-4);
      expect(b.max.z).toBeLessThanOrEqual(z1 + 1e-4);
    }
    expect(piezas.some((p) => p.material === 'acero')).toBe(true);
    expect(piezas.some((p) => p.material === 'llanta')).toBe(true);
    expect(piezas.some((p) => p.material === 'buje')).toBe(true);
  });

  it('mantiene el color exacto de la lona, chapa galvanizada clara y acero/llanta metálicos', () => {
    const pack = crearMaterialesPantalla(escena.color, { texturas: false });
    const lona = pack.base.lona as THREE.MeshPhysicalMaterial;
    expect(lona.color.getHex()).toBe(new THREE.Color(escena.color).getHex());

    const chapa = pack.base.chapa as THREE.MeshStandardMaterial;
    expect(chapa.metalness).toBeGreaterThanOrEqual(0.55);
    expect(chapa.color.r).toBeGreaterThan(0.5);
    expect((pack.extra.acero as THREE.MeshStandardMaterial).metalness).toBeGreaterThanOrEqual(0.7);
    expect((pack.extra.llanta as THREE.MeshStandardMaterial).metalness).toBeGreaterThanOrEqual(0.8);
    expect((pack.base.piloto as THREE.MeshPhysicalMaterial).emissiveIntensity).toBeGreaterThan(0.4);

    const grupo = construirMallas(escena, pack.base, { extra: pack.extra });
    let mallasAcero = 0;
    grupo.traverse((o) => { if (o instanceof THREE.Mesh && o.material === pack.extra.acero) mallasAcero += 1; });
    expect(mallasAcero).toBeGreaterThan(0);

    liberarGrupo(grupo);
    liberarMaterialesPantalla(pack);
  });

  it('el suelo de taller y la sombra de contacto se colocan bajo el remolque y adaptan claro/oscuro', () => {
    const taller = crearSueloTaller(false);
    const contacto = crearSueloContacto();
    taller.actualizar(escena, false);
    contacto.actualizar(escena, false);

    expect(taller.malla.position.y).toBeLessThan(escena.caja.min[1]);
    expect(contacto.malla.position.y).toBeLessThan(escena.caja.min[1]);
    expect(taller.fondo(false)).not.toBe(taller.fondo(true));
    // En claro el horizonte HDR es claramente más luminoso que en oscuro.
    expect(taller.colorHorizonte(false).r).toBeGreaterThan(taller.colorHorizonte(true).r * 10);

    taller.actualizarTema(true);
    contacto.actualizarTema(true);
    taller.liberar();
    contacto.liberar();
  });
});
