import { anchoArial } from '../domain/corteLona/texto.js';
import type { PiezaPuerta } from './tipos.ts';

/** Caja en cm. El margen cubre la diferencia de métricas entre el TEXT de máquina y el MTEXT de plano. */
export function rotuloEnCajaAbrigo(valor:string,x:number,y:number,ancho:number,alto:number){
  const h=Math.min(ancho*.92/anchoArial(valor,1),alto*.74);
  return {valor,x:x+ancho/2,y:y+alto/2-.075*h,h};
}

// Aire (Iván, 23/12/2026) entre los rótulos y el contorno, y entre una indicación y la siguiente, en letras.
const AIRE_LADOS=.06, AIRE_ENTRE=1.1;
/** Una fila centrada, toda con la misma letra: la mayor que cabe en `alto` sin llegar a los lados. */
function filaAbrigo(valores:string[],x:number,centro:number,ancho:number,alto:number){
  const anchos=valores.map(v=>anchoArial(v,1)), total=anchos.reduce((s,a)=>s+a,0)+AIRE_ENTRE*(valores.length-1);
  const h=Math.min(alto,ancho*(1-2*AIRE_LADOS)/total);
  let a=x+(ancho-total*h)/2;
  return valores.map((valor,i)=>{
    const r={valor,x:a+anchos[i]*h/2,y:centro-.075*h,h};
    a+=(anchos[i]+AIRE_ENTRE)*h;
    return r;
  });
}

function componerAbrigo(p:PiezaPuerta){
  const rotulos:ReturnType<typeof rotuloEnCajaAbrigo>[]=[];
  let x=0,w=p.ancho,h=p.alto;
  const cantidad=`X ${p.cantidad}`, of=`OF: ${p.of}`;
  let nota=p.abrigo?.nota??'';
  if(p.circulosMarca?.length){
    // MARCA DERECHO va entre los cuatro puntos. Reservar el rectángulo inscrito en el trapecio
    // deja libre el ollao en cualquiera de las dos manos, incluso al girarlas en el rollo.
    const corto=Math.min(...p.contorno.filter(([a])=>a>0).map(([a])=>a));
    w=corto-1;
    const altoLibre=h/2-5.5;
    if(w<=101 && altoLibre<1){
      // Si apenas cabe la franja, repartir su interior entre las indicaciones, lejos de los puntos.
      x=1;
      w=Math.min(w-1,98);
      rotulos.push(rotuloEnCajaAbrigo('MARCA DERECHO',x+w*.03,h*.1,w*.39,h*.8));
      x+=w*.45;
      w*=.55;
    }else{
      rotulos.push(rotuloEnCajaAbrigo('MARCA DERECHO',6,h/2-4.5,88,9));
      if((w-101)*h>w*altoLibre){
        x=101;
        w-=x;
      }else{
        h=altoLibre;
      }
    }
    nota='OLLAO GRANDE EN ESQUINA';
  }
  // `centro` y `alto` en partes del alto de la pieza: siempre queda aire arriba, abajo y entre los dos renglones.
  const fila=(valores:string[],centro:number,alto:number)=>rotulos.push(...filaAbrigo(valores,x,centro*h,w,alto*h));
  if(p.nombre==='E') fila([p.nombre,cantidad,of],.5,.62);
  else if(nota){
    fila([p.nombre,cantidad,of],.67,.32);
    fila([nota],.25,.22);
  }else{
    fila([of],.717,.30);
    fila([p.nombre,cantidad],.283,.30);
  }
  return rotulos;
}

export function rotulosAbrigo(p:PiezaPuerta){
  // Un rectángulo puede venir con el lado corto primero en el pedido.
  const vertical=!p.circulosMarca?.length && p.alto>p.ancho;
  const base=vertical?{...p,ancho:p.alto,alto:p.ancho}:p;
  return componerAbrigo(base).map(r=>vertical
    ? {...r,x:p.ancho-r.y,y:r.x,giro:90}
    : {...r,giro:0});
}
