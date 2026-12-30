# Bolsas de elevación: diseño

Fecha: 30/12/2026. Aprobado por Iván ese día. Medidas y evidencia: [expediente](../../modelos/bolsas.md).

## Para qué

Las bolsas BR2, CAC y BN se cortan siempre igual, pero cada pedido pasa por Oficina Técnica. La web tiene que saber las
piezas de cada referencia, dar su corte individual y montar el corte de un pedido con varias bolsas.

## Decisiones

- Va dentro de **Estándar**, como «Bolsas». Se abre por número de pedido y lee de RPS referencia, cantidad y color.
- Lo que no es una bolsa conocida (por ejemplo, la lona Tramex) se avisa y queda fuera; no se inventa.
- CAC y BN tienen dos patrones. **Reforzado** (alto + 16, dos discos) si el cliente es EROM o Acciona, o si el número de
  pedido del cliente es `310` y siete cifras más. **Normal** (alto + 14,5, un disco) en el resto. La pantalla dice por
  qué lo ha elegido y se puede cambiar: Iván pide verificarlo con el pedido.
- BR2: piezas copiadas de los ficheros de la máquina. CAC y BN: piezas calculadas y contrastadas con esos ficheros y con
  los cortes fabricados.
- Corte del pedido: PVC por color en rollo de 3 m, cordura en rollo de 1,60, con el menor largo posible.
- **Son dos dibujos distintos** (Iván, 30/12/2026). En el **corte** manda el rollo: las piezas se giran y se juntan para
  gastar menos. En el **planteamiento** la pieza se dibuja de la forma que mejor se entienda ella y su confección: la
  bolsa de pie, con cintas, bastillas, fondo y cordura en su sitio. No hereda los giros del corte.
- Nada se escribe en `maqcorte` hasta que Iván haya revisado los ficheros y lo pida.

## Entregas

1. **Biblioteca:** piezas de cada referencia y su corte individual en DXF y CMT, contrastados.
2. **Pedido y hoja:** colocación en el rollo, planteamiento de confección de cada referencia (aparte del corte) y plano del corte. Se acepta si en los
   pedidos ya cortados salen las mismas piezas y no se gasta más rollo que la oficina.
3. **Pantalla y flujo:** lectura de RPS, patrón, vista previa, guardar, aprobar y mandar a la máquina.

Fuera por ahora: etiquetas, CT, CST y reserva de materiales. Las BR4 entraron en la biblioteca el 30/12/2026, a petición de Iván.

## Errores

- Referencia sin piezas conocidas: se dice cuál es y no se genera su corte.
- Dato deducido y no visto en ningún fichero ni pedido: sale como aviso de esa referencia.
