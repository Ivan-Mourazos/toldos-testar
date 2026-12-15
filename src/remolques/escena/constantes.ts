// Medidas del render, en cm, sacadas de lo que hace el taller (docs/remolques/cierres-y-acabados.md).

/** Aro de latón niquelado del ollao. */
export const DIAMETRO_OLLAO = 2;
/** Del centro del ollao al borde de abajo de la lona. */
export const OLLAO_AL_BORDE = 2.5;
/** Del borde de abajo de la lona (o del faldón) al gancho del cajón. */
export const GANCHO_BAJO_BORDE = 8;
/** Bastilla (B.N.) del borde libre de la oreja o solapa de la recogida: de lo que sobra en el corte se
 *  ve la oreja útil, 3 cm menos. Como en ganado (Q-GANR02, Iván 04/11/2026: «13 cm por lado de corte son
 *  10 de oreja útil más 3 de BN»); con goma, 12 de corte y 9 de oreja (Iván, 15/12/2026: «las orejas son
 *  muy grandes… ponlo real»). Solo cambia el dibujo: el corte sigue con lo que sobra entero. */
export const BASTILLA_OREJA = 3;
/** Cuerda elástica perimetral de 6 mm. */
export const DIAMETRO_GOMA = 0.6;
/** Alto del cajón genérico; el del baquetón crece para que quepa el faldón. */
export const ALTO_CAJON = 40;
export const CAJON_BAJO_FALDON = 25;
/** Dobladillo de la bastilla de enfundar. */
export const BASTILLA = 5;
export const CREMALLERA_A_ESQUINA = 5;
export const CREMALLERA_BAJO_CIMA = 4;
/** Ancho con que se dibuja la banda de la cremallera: algo más que la de verdad, para que se vea en
 *  la hoja (Iván, 01/10/2026: la de 1 cm casi no se veía). */
export const ANCHO_CREMALLERA = 3;
export const ANCHO_VELCRO = 3;
/** Margen arriba y abajo de los puentes y los ganchos corazón. Su paso a lo alto es el de los
 *  ollaos del elemento (Iván, 30/09/2026: «pon una medida como ollaos y listo»). */
export const MARGEN_CIERRE = 10;
/** Ganchos corazón (foto tmp/fotos-remolques/REMOLQUE CON GANCHOS CORAZON 1.jpg): dos filas de ganchos
 *  remachados, una en la oreja y otra en el lateral, a esta distancia del borde libre de la oreja. */
export const CORAZON_A_BORDE = 3;
/** Placa del gancho corazón (ancho × alto) y su lengüeta, por donde pasa el cordón. */
export const CORAZON_PLACA = 5;
/** El cordón se anuda a esta distancia por debajo del primer gancho y cuelga un lazo de este largo. */
export const CORAZON_NUDO = 4;
export const CORAZON_LAZO = 8;
/** Recogida con goma, como en las fotos del taller (tmp/fotos-remolques/lona_camion_arquillada_tir_2.jpg,
 *  IMG_3934.PNG e IMG_3930.jpg): la oreja lleva 2 o 3 ollaos en su borde libre, en la parte baja de la
 *  pared, y de cada uno baja una goma larga en diagonal, cruzando la esquina, hasta un gancho del cajón
 *  en la cara del paño. Hasta 80 cm de pared, dos ollaos; si es más alta, tres. */
export const GOMA_ALTO_DOS_OLLAOS = 80;
/** Alturas de los ollaos de la oreja, en fracción del alto de la pared, de abajo arriba. */
export const GOMA_ALTURAS_DOS = [0.25, 0.5];
export const GOMA_ALTURAS_TRES = [0.2, 0.4, 0.6];
/** Iván, 30/09/2026: si es bastante alto se juntan en el gancho del centro; si es más bajo, van a
 *  los ganchos más cercanos. Desde esta pared (cm) todas las gomas de la esquina van al gancho del
 *  centro de la cara del paño, que comparten las dos esquinas de esa cara. */
export const ALTO_GOMA_AL_CENTRO = 100;
/** Si la goma perimetral ya tiene un gancho en la misma cara a menos de esto (cm) del que tocaría a
 *  la goma de la esquina, la goma acaba en ese y no se pone otro: dos ganchos casi juntos no los pone
 *  el taller. Vale también para los ganchos del pedido («Según ganchos»). Y un gancho perimetral a
 *  menos de esto del centro de la cara cuenta como de las dos mitades: lo comparten las dos esquinas. */
export const GANCHO_COMPARTIDO = 8;
/** Pared más baja: distancia de cada gancho a la esquina, a lo ancho del paño, del más cercano al más lejano. */
export const GOMA_GANCHO_A_ESQUINA = [30, 45, 60];
/** Con la pared baja, los ganchos cercanos nunca llegan al centro del paño: se quedan a esta distancia de él. */
export const GOMA_GANCHO_ANTES_DEL_CENTRO = 5;
/** Del borde libre de la oreja al centro de su ollao. */
export const OLLAO_EN_OREJA = 2.5;
/** Demasía del paño sin recogida, si Parámetros no trae «NO». */
export const DEMASIA_SIN_RECOGIDA = 3;
/** Margen de la ventana a la cubierta, el mismo que usa el dibujo técnico. */
export const MARGEN_VENTANA = 5;
/** Las cotas van a esta distancia de la lona y las etiquetas a esta del ollao o gancho. */
export const SEPARACION_COTA = 15;
/** Las cotas de la ventana van a esta distancia de su borde, sobre el paño de delante: lo justo para
 *  que las flechas no pisen el marco en la hoja. */
export const SEPARACION_COTA_VENTANA = 8;
export const SEPARACION_ETIQUETA = 6;

// Remolque genérico bajo la lona, solo para que se vea dónde está delante (lanza con enganche de
// bola y rueda jockey), dónde detrás (dos pilotos rojos, como en tmp/fotos-remolques/IMG_3930.jpg) y
// las ruedas. No está a escala de ningún pedido y no cambia ninguna medida de la lona ni del cajón.
/** Del frente del cajón al centro de la bola del enganche. */
export const LANZA_LARGO = 100;
/** Tubo cuadrado de la lanza, y de su eje al fondo del cajón. */
export const LANZA_SECCION = 6;
export const LANZA_BAJO_CAJON = 5;
/** Los tubos arrancan bajo el cajón, a esto del frente y del costado. */
export const LANZA_DENTRO = 40;
export const LANZA_A_COSTADO = 12;
/** Cabeza del enganche (largo × ancho × alto) sobre la bola de 50 mm. */
export const ENGANCHE = { largo: 22, ancho: 9, alto: 8 };
export const RADIO_BOLA = 2.5;
/** Rueda jockey: a esto de la bola, hacia el cajón. */
export const RUEDA_JOCKEY_RADIO = 9;
export const RUEDA_JOCKEY_ANCHO = 5;
export const RUEDA_JOCKEY_A_BOLA = 35;
/** Rueda de 13": neumático, llanta galvanizada y su ancho. */
export const RUEDA_RADIO = 28;
export const RADIO_LLANTA = 17;
export const RUEDA_ANCHO = 16;
/** Holgura entre el costado del cajón y el neumático, y del eje al fondo del cajón. */
export const RUEDA_FUERA_CAJON = 4;
export const EJE_BAJO_CAJON = 10;
/** El guardabarros tapa la rueda por arriba con esta holgura. */
export const GUARDABARROS_HOLGURA = 4;
/** Pilotos traseros: tamaño, distancia al costado y al fondo del cajón. */
export const PILOTO = { ancho: 20, alto: 11, fondo: 4, aEsquina: 6, sobreFondo: 5 };
/** Rótulos DELANTE y DETRÁS: a esta distancia de lo que rotulan. */
export const SEPARACION_ROTULO = 12;
