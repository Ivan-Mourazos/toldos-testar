import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import './hoja.css';
import type { DatosHojaPedido } from '../../remolques/hoja/tipos.ts';
import { crearCapturador, type Capturador } from '../remolques/render/captura';
import { cargarDatosHoja } from './cargarHoja';
import { HojaPedido } from './HojaPedido';
import { prepararHoja, type HojaPreparada } from './prepararHoja';

// Hoja de taller de remolques (fase 4): página interna, sin la aplicación alrededor, que Chromium
// abre en el servidor para hacer el PDF. Avisa con window.hojaLista cuando todo está pintado, o
// deja el motivo en window.hojaError. Sin StrictMode: los datos se piden una sola vez.
const texto = (error: unknown) => (error instanceof Error ? error.message : String(error));
let raiz: ReturnType<typeof createRoot> | null = null;
const lista = () => { if (!window.hojaError) window.hojaLista = true; };
const fallar = (mensaje: string) => {
  if (window.hojaError) return;
  window.hojaError = mensaje;
  window.hojaLista = false;
  raiz?.render(<p className="hoja-error">{mensaje}</p>);
};

// Un fallo al pintar o fuera de React no puede quedarse en un «tiempo agotado» del servidor.
raiz = createRoot(document.getElementById('hoja')!, {
  onUncaughtError: (error) => fallar(`No se pudo pintar la hoja: ${texto(error)}`),
});
window.addEventListener('error', (evento) => fallar(`Error en la hoja: ${evento.message}`));
window.addEventListener('unhandledrejection', (evento) => fallar(`Error en la hoja: ${texto(evento.reason)}`));

function pintar(datos: DatosHojaPedido, capturador = crearCapturador()) {
  let hojas: HojaPreparada[];
  try {
    hojas = prepararHoja(datos, capturador);
  } finally {
    capturador.liberar();
  }
  raiz?.render(<HojaPedido hojas={hojas} onLista={lista} onError={fallar} />);
}

function cargar(): Promise<DatosHojaPedido> {
  // Solo con el servidor de desarrollo. MODE y no DEV: DEV sigue a NODE_ENV, y con
  // NODE_ENV=development en el .env un `vite build` metía la muestra (y su fixture) en dist;
  // MODE es siempre «production» en un build, así que la rama y su import desaparecen.
  if (import.meta.env.MODE === 'development') {
    const muestra = new URLSearchParams(window.location.search).get('muestra');
    if (muestra) return import('./muestraDev').then(({ datosMuestra }) => datosMuestra(muestra));
  }
  return cargarDatosHoja(window.location.search);
}

const noSePudo = (error: unknown) => fallar(`No se pudo preparar la hoja: ${texto(error)}`);

/**
 * Con `?espera=1` la página espera su pedido, y mientras tanto monta el 3D y las letras. El servidor se lo da con
 * `pintarHoja` cuando lo tenga, aunque aún no haya terminado de prepararse.
 */
async function esperarPedido() {
  let capturador: Capturador | null = null;
  let esperando = true;
  const montado = () => (capturador ??= crearCapturador());
  window.pintarHoja = (id) => {
    esperando = false;
    cargarDatosHoja(`?id=${encodeURIComponent(id)}`).then((datos) => pintar(datos, montado())).catch(noSePudo);
  };
  await Promise.all([400, 500, 600, 700].map((peso) => document.fonts.load(`${peso} 12pt "Geist Variable"`)));
  const { calentar } = await import('./calentar');
  await calentar(montado, () => esperando);
}

if (new URLSearchParams(window.location.search).has('espera')) esperarPedido().catch(noSePudo);
else cargar().then((datos) => pintar(datos)).catch(noSePudo);
