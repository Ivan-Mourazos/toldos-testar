import { parentPort, workerData } from 'node:worker_threads';
import { cortePedido, type LineaBolsas } from './pedido.ts';

parentPort!.postMessage(cortePedido(workerData as LineaBolsas[]));
