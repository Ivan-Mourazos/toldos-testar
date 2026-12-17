import sql from "mssql";
import { getRpsPool } from "./pool.ts";
import { interpretarLineaRps, type FilaLineaRps } from "./interpretar-linea.ts";
import { normalizarNumeroPedidoRps } from "./numero-pedido.ts";
import type { PedidoRps } from "./types.ts";

const fechaIso = (value: Date | null): string | null => value ? value.toISOString().slice(0, 10) : null;

/**
 * La cabecera y todas las líneas del pedido tal como vienen de RPS (solo SELECT). Remolques se queda con las
 * suyas (pedidoRpsPorNumero); puertas, con las de artículo de puerta (22/10/2026).
 */
export async function filasPedidoRps(numero: string): Promise<(Omit<PedidoRps, "lineas"> & { filas: FilaLineaRps[] }) | null> {
  const normalizado = normalizarNumeroPedidoRps(numero);
  if (!/^[A-Z]{2}\d{5,}$/.test(normalizado)) return null;
  const poolPromise = getRpsPool();
  if (!poolPromise) throw new Error("La conexión de RPS no está configurada.");
  const pool = await poolPromise;

  const cabeceraResult = await pool.request()
    .input("numero", sql.VarChar(50), normalizado)
    .query(`SELECT TOP 1 o.IDOrder, o.CodOrder AS numero, o.OrderDate AS fecha,
        o.ReceptionDemandDate AS fechaSalida,
        c.CodCustomer AS codigo,
        LTRIM(RTRIM(COALESCE(NULLIF(c.CompanyName, ''), c.Description))) AS nombre,
        NULLIF(LTRIM(RTRIM(cc.Alias)), '') AS alias
      FROM dbo.FACOrderSL o
      INNER JOIN dbo.FACCustomer c ON c.IDCustomer = o.IDCustomer
      LEFT JOIN dbo._FACCustomer_Custom cc ON cc.IDCustomer = c.IDCustomer
      WHERE o.CodCompany = '001'
        AND REPLACE(REPLACE(UPPER(o.CodOrder), '.', ''), ' ', '') = @numero
      ORDER BY o.OrderDate DESC`);
  const cabecera = cabeceraResult.recordset[0] as {
    IDOrder: string;
    numero: string;
    fecha: Date | null;
    fechaSalida: Date | null;
    codigo: string;
    nombre: string;
    alias: string | null;
  } | undefined;
  if (!cabecera) return null;

  const lineasResult = await pool.request()
    .input("idOrder", sql.VarChar(255), cabecera.IDOrder)
    .query(`SELECT l.IDOrderLine, l.NumLine, l.Description, l.Comment, l.Quantity,
        article.CodArticle, mo.CodManufacturingOrder,
        tipoRotulacion.Rotulado,
        tipoRotulacion.DescripcionTipoRotulacion AS TipoRotulacion,
        lineaCustom.TextoRotulacion
      FROM dbo.FACOrderLineSL l
      LEFT JOIN dbo.STKArticle article ON article.IDArticle = l.IDArticle
      LEFT JOIN dbo.CPRManufacturingOrder mo ON mo.IDManufacturingOrder = l.IDManufacturingOrder
      LEFT JOIN dbo._FACOrderLineSL_Custom lineaCustom ON lineaCustom.IDOrderLine = l.IDOrderLine
      LEFT JOIN dbo._TipoRotulacion tipoRotulacion
        ON tipoRotulacion.IDTipoRotulacion = lineaCustom.IDTipoRotulacion
      WHERE l.IDOrder = @idOrder
      ORDER BY l.NumLine`);
  return {
    numero: String(cabecera.numero).trim(),
    fecha: fechaIso(cabecera.fecha),
    fechaSalida: fechaIso(cabecera.fechaSalida),
    cliente: {
      codigo: String(cabecera.codigo).trim(),
      nombre: String(cabecera.nombre).trim(),
      alias: cabecera.alias?.trim() || null,
    },
    filas: lineasResult.recordset as FilaLineaRps[],
  };
}

export async function pedidoRpsPorNumero(numero: string): Promise<PedidoRps | null> {
  const pedido = await filasPedidoRps(numero);
  if (!pedido) return null;
  const { filas, ...cabecera } = pedido;
  const lineas = filas.map(interpretarLineaRps).filter((linea): linea is NonNullable<typeof linea> => linea !== null);
  // Goma perimetral (17/12/2026): las líneas de goma no son elementos, pero dicen qué goma lleva.
  const gomasPedido = filas.map((fila) => (fila.CodArticle ?? "").trim().toUpperCase()).filter((codigo) => codigo.startsWith("GOMA"));
  return { ...cabecera, lineas, gomasPedido };
}
