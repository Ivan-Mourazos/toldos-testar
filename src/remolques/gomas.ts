import { esGomaPerimetral, gomaDesdeArticulo, GOMAS_SEED, ordenarGomas, type Goma } from "./calc/goma.ts";
import { getRpsPool } from "./rps/pool.ts";

// Gomas elásticas de RPS para la goma perimetral (diseño del 17/12/2026). Solo lectura, como
// materiales.ts: caché de 1 h y, si RPS no responde, la última caché o la copia de reserva.

const CACHE_MS = 60 * 60 * 1000;
let cache: { data: Goma[]; at: number } | null = null;

export type OrigenGomas = "rps" | "semilla";

export function filasAGomas(rows: Array<{ CodArticle: string; Description: string; Unidad: string | null }>): Goma[] {
  return ordenarGomas(rows.flatMap((r) => {
    const codigo = String(r.CodArticle ?? "").trim();
    const descripcion = String(r.Description ?? "").trim();
    if (!codigo || !esGomaPerimetral(descripcion, String(r.Unidad ?? ""))) return [];
    const goma = gomaDesdeArticulo(codigo, descripcion);
    return goma ? [goma] : [];
  }));
}

export async function getGomasConOrigen(): Promise<{ gomas: Goma[]; origen: OrigenGomas }> {
  const deCache = () => cache ? { gomas: cache.data, origen: "rps" as const } : { gomas: GOMAS_SEED, origen: "semilla" as const };
  if (cache && Date.now() - cache.at < CACHE_MS) return deCache();
  const poolPromise = getRpsPool();
  if (!poolPromise) return deCache(); // RPS sin configurar
  try {
    const pool = await poolPromise;
    const res = await pool.request().query(`
      SELECT a.CodArticle, a.Description, mu.CodMeasureUnit AS Unidad
      FROM STKArticle a
      LEFT JOIN GENMeasureUnit mu ON mu.IDMeasureUnit = a.IDUnitQuantityWarehouse AND mu.CodCompany = a.CodCompany
      WHERE a.CodCompany = '001'
        AND (a.InactiveDate IS NULL OR a.InactiveDate > GETDATE())
        AND a.Description LIKE 'GOMA ELASTICA%'`);
    const data = filasAGomas(res.recordset);
    if (data.length === 0) return deCache();
    cache = { data, at: Date.now() };
    return deCache();
  } catch {
    return deCache();
  }
}
