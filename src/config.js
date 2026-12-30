import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? value : fallback;
}

function booleanFromEnv(name, fallback = false) {
  const value = String(process.env[name] ?? '').trim().toLowerCase();
  if (!value) return fallback;
  return ['1', 'true', 'yes', 'on', 'si', 'sí'].includes(value);
}

const workflowSettingsFile = process.env.WORKFLOW_SETTINGS_FILE || path.resolve('.toldos-testar-settings.json');
const ruleParametersFile = process.env.RULE_PARAMETERS_FILE || path.join(path.dirname(workflowSettingsFile), 'rule-parameters.json');
const remolquesParametersFile = process.env.REMOLQUES_PARAMETERS_FILE || path.join(path.dirname(ruleParametersFile), 'remolques-parameters.json');

export const config = {
  host: process.env.HOST || '127.0.0.1',
  port: numberFromEnv('PORT', 4400),
  fileWritesEnabled: booleanFromEnv('ENABLE_FILE_WRITES'),
  odaFileConverter: process.env.ODA_FILE_CONVERTER || '',
  // Raíz sin año; solo se lee AUTOCAD/MATERIAL PARA STOCK.dwg.
  oficinaTecnicaDirectory: process.env.OFICINA_TECNICA_DIRECTORY || '',
  corteDirectoEnabled: booleanFromEnv('CORTE_DIRECTO_ENABLED'),
  corteMaquinaDxfDirectory: process.env.CORTE_MAQUINA_DXF_DIRECTORY || '',
  corteMaquinaCmtDirectory: process.env.CORTE_MAQUINA_CMT_DIRECTORY || '',
  corteLonaBotDirectory: process.env.CORTE_LONA_BOT_DIRECTORY || '',
  corteLonaPlanoDirectory: process.env.CORTE_LONA_PLANO_DIRECTORY || '',
  corteLonaDxfDirectory: process.env.CORTE_LONA_DXF_DIRECTORY || '',
  corteBorradoresDirectory: process.env.CORTE_BORRADORES_DIRECTORY || '',
  corteBorradoresRed: process.env.CORTE_BORRADORES_RED || '',
  heraEnabled: booleanFromEnv('ENABLE_HERA', !isProduction),
  // Puertas activas también en el servidor (Iván, 24/10/2026: «habilita las puertas»); ENABLE_PUERTAS=0 las vuelve a pausar.
  puertasEnabled: booleanFromEnv('ENABLE_PUERTAS', true),
  // Piscinas y su reserva en RPS, activas también en el servidor (Iván, 22/12/2026: «activa todo»); a 0 se pausan por separado.
  piscinasEnabled: booleanFromEnv('ENABLE_PISCINAS', true),
  piscinasReservaEnabled: booleanFromEnv('ENABLE_PISCINAS_RESERVA', true),
  legacyExportsEnabled: booleanFromEnv('ENABLE_LEGACY_EXPORTS', !isProduction),
  exportDirectory: process.env.EXPORT_DIRECTORY || '',
  orderArchiveRoot: process.env.ORDER_ARCHIVE_ROOT || '',
  reviewDirectory: process.env.REVIEW_DIRECTORY || '',
  planteamientosDirectory: process.env.PLANTEAMIENTOS_DIRECTORY || '',
  rpsUploadDirectory: process.env.RPS_UPLOAD_DIRECTORY || process.env.EXPORT_DIRECTORY || '',
  rpsPlanteamientosDirectory: process.env.RPS_PLANTEAMIENTOS_DIRECTORY || '',
  // Hoja de taller de remolques (fase 4): las carpetas de la web vieja (RUTA_PLANTEAMIENTOS y
  // RUTA_OFICINA_TECNICA/<año>), como plantillas con {YYYY}. La configuración guardada prevalece.
  remolquesPlanteamientosDirectory: process.env.REMOLQUES_PLANTEAMIENTOS_DIRECTORY || '',
  remolquesOficinaTecnicaDirectory: process.env.REMOLQUES_OFICINA_TECNICA_DIRECTORY || '',
  // Pedidos de remolques (fase 5): la carpeta interna donde la web guarda un JSON por pedido,
  // pendiente o generado. No es la compartida: va junto a la configuración, con copia de seguridad.
  remolquesRevisionDirectory: process.env.REMOLQUES_REVISION_DIRECTORY || '',
  // Borradores (diseño 01/10/2026): carpeta interna donde la web guarda los pedidos a medias de toldos
  // y remolques, un JSON por pedido. No es la compartida: va junto a la configuración.
  draftsDirectory: process.env.DRAFTS_DIRECTORY || '',
  workflowSettingsFile,
  estadoModelosFile: process.env.ESTADO_MODELOS_FILE || path.join(path.dirname(workflowSettingsFile), 'estado-modelos.json'),
  // Parámetros comunes a todos los puestos: junto a la configuración del flujo,
  // que en producción vive en /var/lib/toldos-testar.
  ruleParametersFile,
  // Parámetros de cálculo de remolques (solo lectura en la fase 2a): junto a los comunes.
  // Si el fichero no existe, valen los del código.
  remolquesParametersFile,
  // Fichas de cliente de remolques (fase 3): junto a sus parámetros. Si no existe, se crea la
  // primera vez con lo que había por cliente en los parámetros.
  remolquesClientesFile: process.env.REMOLQUES_CLIENTES_FILE || path.join(path.dirname(remolquesParametersFile), 'remolques-clientes.json'),
  // Aprobación leída de CoordinaOT (diseño 29/09/2026). Sin las dos, «Generar archivos»
  // queda bloqueado: nunca se genera sin aprobación comprobada.
  coordinaUrl: process.env.COORDINA_URL || '',
  coordinaClave: process.env.COORDINA_CLAVE || '',
  // Página de telas del planteamiento en HTML, impresa con el Chromium de la hoja de
  // remolques. TELAS_HTML=0 vuelve a la de pdfkit. Por defecto, activa.
  telasHtml: process.env.TELAS_HTML !== '0',
  // Dibujos de confección SVG dentro de esa misma impresión. =0 conserva pdfkit.
  dibujosHtml: process.env.DIBUJOS_HTML !== '0',
  // Página de estructura de cada toldo en HTML, impresa junto a la de telas.
  // ESTRUCTURA_HTML=0 vuelve a la de pdfkit. Por defecto, activa.
  estructuraHtml: process.env.ESTRUCTURA_HTML !== '0',
  // Una página de la hoja de remolques con el 3D ya montado, esperando al siguiente PDF. Solo en producción: en
  // desarrollo Vite recarga las páginas. HOJA_PREPARADA=0 la quita (gasta memoria de Chromium mientras espera).
  hojaPreparada: isProduction && process.env.HOJA_PREPARADA !== '0',
  db: {
    server: process.env.DB_SERVER || '192.168.0.124',
    port: numberFromEnv('DB_PORT', 1433),
    user: process.env.DB_USER || '',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'RPSNext',
    company: process.env.DB_COMPANY || '001'
  }
};
