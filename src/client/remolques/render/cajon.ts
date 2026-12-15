import * as THREE from 'three';
import type { Cajon } from '../../../remolques/escena/tipos.ts';
import type { Pieza } from './piezas';

/** Caja de chapa de y = −alto a y = 0, más ancha delante o detrás si el remolque va sesgado. */
export function geometriaCajon(c: Cajon, uvEnCm = false): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const t = pos.getZ(i) + 0.5;
    const semi = (c.anchoAtras + (c.anchoDelante - c.anchoAtras) * t) / 2;
    pos.setXYZ(i, pos.getX(i) * 2 * semi, (pos.getY(i) - 0.5) * c.alto, c.zDesde + c.largo * t);
  }
  geo.computeVertexNormals();
  if (uvEnCm) {
    // En BoxGeometry cada grupo de 4 vértices es una cara: ±X (laterales), ±Y (techo/suelo), ±Z (frente/trasera).
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < pos.count; i += 1) {
      const cara = Math.floor(i / 4);
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (cara < 2) uv.setXY(i, z, y);
      else if (cara < 4) uv.setXY(i, x, z);
      else uv.setXY(i, x, y);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

/** El cajón, liso: sin nervio ni perfil de arriba (Iván, 15/12/2026: «sin resaltos ni nada»). Los
 *  resaltos salían por fuera de la lona y de la goma: asomaban como una tira por la lona que baja
 *  por debajo de la base y escondían la goma de abajo. */
export function piezasCajon(c: Cajon, conBorde: boolean, { uvEnCm = false }: { uvEnCm?: boolean } = {}): Pieza[] {
  const piezas: Pieza[] = [{ geometria: geometriaCajon(c, uvEnCm), material: 'chapa' }];
  // La cubierta del baquetón es plana en y = 0, igual que la cara de arriba del cajón: con las
  // dos en el mismo plano el render parpadea (z-fighting). Se baja el cajón 3 mm.
  if (!conBorde) piezas.forEach((p) => p.geometria.translate(0, -0.3, 0));
  return piezas;
}
