// Solo contra la instancia aislada; la propia ayuda comprueba /api/health antes de abrirla.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { empezarPedido, irAPortada, openApp, pick, empezarPuerta, partePuerta, cortePuerta, campoPuerta } from '../.claude/skills/running-toldos-testar/drive.mjs';
import { MODELOS_PUERTAS } from '../src/puertas/calcular.ts';

const destino='tmp/ui-audit/puertas-fase1';
await fs.mkdir(destino,{recursive:true});
const resultados=[];
for(const viewport of [{width:1280,height:720},{width:1600,height:1000}]) {
  const {browser,page,errors}=await openApp(viewport, { launchArgs: ['--disable-gpu'] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    await empezarPuerta(page);
    const llenar = (nombre, valor) => campoPuerta(page, nombre, valor);
    async function comun(codigo,of,frente,alto,modelo) {
      await partePuerta(page, 'Medidas');
      await pick(page,'Tipo de puerta',MODELOS_PUERTAS[modelo],page.locator('.puertas-pantalla'));
      for(const [k,v] of [['Número de pedido de Puertas',codigo],['OF de puerta',of],['Frente (mm)',frente],['Alto (mm)',alto],['Color de puerta','AZUL 5002']]) await llenar(k,v);
      await partePuerta(page, 'Otros ajustes');
      for(const [k,v] of [['Rollo de lona (mm)',300],['Rollo transparente (mm)',140]]) await llenar(k,v);
      await llenar('Rollo de saco (mm)',300);
      await partePuerta(page, 'Medidas');
    }
    async function capturar(modelo,pedido) {

      await page.getByLabel(/^Confirmado con el dibujo/).check();
      await cortePuerta(page);
      await page.locator('.puertas-pantalla .puerta-corte-resumen svg[role=img]').first().waitFor();
      assert.deepEqual(await page.locator('.puerta-avisos .es-error').allInnerTexts(), [], modelo);
      for(const tema of ['claro','oscuro']) {
        const temaActual=await page.locator('html').getAttribute('data-theme');
        if((tema==='oscuro')!==(temaActual==='dark')) await page.getByRole('button',{name:tema==='oscuro'?'Pasar a modo oscuro':'Pasar a modo claro',exact:true}).click();
        const base=`${destino}/${modelo}-${tema}-${viewport.width}x${viewport.height}`;
        await page.getByRole('button',{name:'Alzado',exact:true}).click();
        await page.locator('.puerta-config-alzado').evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.screenshot({path:`${base}-alzado.png`});
        await page.getByRole('button',{name:'Corte',exact:true}).click();
        await page.locator('.puertas-pantalla .puerta-corte-resumen').evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.screenshot({path:`${base}-corte.png`});
        resultados.push({modelo,pedido,tema,...viewport,capturas:[`${base}-alzado.png`,`${base}-corte.png`]});
      }
    }
    // Caso prioritario de Iván: todavía sin DWG ni corte manual, se configura desde el PDF.
    await comun('AR2605134','0233175',212,360,'PUERTAENR');
    await llenar('Cantidad de puertas iguales',3);
    await partePuerta(page, 'Ventanas');
    for(const [k,v] of [['T · desde arriba al eje (mm)',169],['D · entre ejes (mm)',60],['Margen lateral m (mm)',6]]) await llenar(k,v);
    await partePuerta(page, 'E.T.');
    for(const [i,altura] of [60,131,191].entries()) {await page.getByRole('button',{name:'Añadir entrada',exact:true}).click();await llenar(`Eje tubo ${i+1} (mm)`,altura);}
    await partePuerta(page, 'Otros ajustes');
    await capturar('principal-AR2605134','AR2605134');
    await page.getByRole('button',{name:'Añadir puerta',exact:true}).click();
    await page.getByRole('group',{name:'Puertas del pedido',exact:true}).getByRole('button').first().click();
    await page.getByRole('button',{name:'Quitar puerta',exact:true}).click();
    // AR2604638: cotas 60, 71, 60, 123 desde abajo; ventanal T=123, D=60.
    await comun('AR2604638','0232309',172,314,'PUERTAENR');
    await llenar('Color de puerta','BLANCO 9016');
    await partePuerta(page, 'Ventanas');
    for(const [k,v] of [['T · desde arriba al eje (mm)',123],['D · entre ejes (mm)',60],['Margen lateral m (mm)',6]]) await llenar(k,v);
    await partePuerta(page, 'E.T.');
    for(const [i,altura] of [60,131,191].entries()) {await page.getByRole('button',{name:'Añadir entrada',exact:true}).click();await llenar(`Eje tubo ${i+1} (mm)`,altura);}
    await partePuerta(page, 'Otros ajustes');
    await capturar('enrollable','AR2604638');
    await page.getByLabel('Bolsillo · solo marcas, si lo pide el dibujo',{exact:true}).check();
    await llenar('Distancia del bolsillo al borde (mm)',20);
    await llenar('Ancho del bolsillo (mm)',30);
    await llenar('Altura superior del bolsillo desde el bajo terminado (mm)',66.25);
    await capturar('bolsillo-opcional','AR2604638 · variante con bolsillo solicitado');
    await page.getByLabel('Bolsillo · solo marcas, si lo pide el dibujo',{exact:true}).uncheck();
    // AR2604725: RPS lo llama apilable; mandan el PDF y el plano de enrollable, con entrada extra.
    await page.getByRole('button',{name:'Añadir puerta',exact:true}).click();
    await page.getByRole('group',{name:'Puertas del pedido',exact:true}).getByRole('button').first().click();
    await page.getByRole('button',{name:'Quitar puerta',exact:true}).click();
    await comun('AR2604725','0232504',474,430,'PUERTAENR');
    await llenar('Color de puerta','GRIS 7038');
    await partePuerta(page, 'Ventanas');
    for(const [k,v] of [['T · desde arriba al eje (mm)',239],['D · entre ejes (mm)',60],['Margen lateral m (mm)',11]]) await llenar(k,v);
    await partePuerta(page, 'E.T.');
    for(const [i,altura] of [60,131,191,241].entries()) {await page.getByRole('button',{name:'Añadir entrada',exact:true}).click();await llenar(`Eje tubo ${i+1} (mm)`,altura);}
    await partePuerta(page, 'Otros ajustes');
    // La discrepancia se recibe de RPS. Ya no se edita el artículo en el formulario.
    const peticion = page.waitForRequest('**/api/puertas/corte/vista-previa');
    await cortePuerta(page);
    const pedido = (await peticion).postDataJSON();
    const puerta = { ...pedido.elementos[0].input, articuloOrigen: 'PUERTAPLE' };
    await page.route('**/api/puertas/rps-pedido?*', route => route.fulfill({ json: { pedido: {
      numero: pedido.orderCode, fecha: '2026-11-10', cliente: { codigo: '', nombre: 'Portanova' }, puertas: [puerta], avisos: [],
    } } }), { times: 1 });
    await page.getByRole('button',{name:'Traer de RPS'}).click();
    await page.getByRole('button',{name:'Traer pedido',exact:true}).click();
    await capturar('referencia-AR2604725','AR2604725');
    assert.match(await page.getByRole('region',{name:'Comprobaciones de puerta'}).innerText(),/En RPS pone PUERTAPLE/);
    // AR2604724: tres ventanas, tubo pequeño, cadena de diez tubos y empate en el sexto.
    await page.getByRole('button',{name:'Añadir puerta',exact:true}).click();
    await page.getByRole('group',{name:'Puertas del pedido',exact:true}).getByRole('button').first().click();
    await page.getByRole('button',{name:'Quitar puerta',exact:true}).click();
    await comun('AR2604724','0232505',500,575,'PUERTAPLE');
    await partePuerta(page, 'E.T.');
    await llenar('Pie hasta primer eje (mm)',37);await llenar('Cabecera hasta último eje (mm)',70);
    await llenar('Pasos entre tubos (mm)',Array(9).fill('52').join('; '));
    await partePuerta(page, 'Saco');
    await llenar('Saco útil del pedido (mm)',8);
    await partePuerta(page, 'Ventanas');
    await pick(page, 'Tramo de la ventana', /^Entre tubo 3 y 4 /, page);
    for(const [k,v] of [['Desde la izquierda, la primera (mm)',53],['Ancho de la ventana (mm)',106],['Alto de la ventana (mm)',32],['Cuántas iguales seguidas',3],['Separación entre ellas (mm)',38]]) await llenar(k,v);
    await page.getByRole('button',{name:'Añadir',exact:true}).click();
    await partePuerta(page, 'E.T.');
    await llenar('Cintas del dibujo','290 120 1310 120');
    await capturar('apilable','AR2604724');
    // El corte previo cambia al editar: no debe presentarse como vigente.
    await partePuerta(page, 'Medidas');
    await llenar('Color de puerta','AZUL 5005');
    assert.equal(await page.locator('.puerta-corte-resumen svg[role=img]').count(), 0, 'al editar se retira el corte anterior');
    await llenar('Color de puerta','AZUL 5002');
    // AR2604764: huecos de 35 × 40, cristal 39 × 44; origen de corte a 12 del bajo terminado.
    await page.getByRole('button',{name:'Añadir puerta',exact:true}).click();
    await page.getByRole('group',{name:'Puertas del pedido',exact:true}).getByRole('button').first().click();
    await page.getByRole('button',{name:'Quitar puerta',exact:true}).click();
    await comun('AR2604764','0232528',110,263,'PUERTAUTO');
    await partePuerta(page, 'Ventanas');
    for(const [k,v] of [['Desde la izquierda, la primera (mm)',15],['Desde abajo (mm)',140],['Ancho de la ventana (mm)',35],['Alto de la ventana (mm)',40],['Cuántas iguales seguidas',2],['Separación entre ellas (mm)',10]]) await llenar(k,v);
    await page.getByRole('button',{name:'Añadir',exact:true}).click();
    await capturar('autorreparable','AR2604764');
    // Cambiar de producto y volver conserva el configurador en memoria.
    await empezarPedido(page, 'Toldos', 'Arzúa Pro');
    await irAPortada(page);
    await page.getByRole('button',{name:/^Seguir con AR2604764/}).click();
    await partePuerta(page, 'Medidas');
    assert.equal(await page.getByLabel('OF de puerta',{exact:true}).inputValue(),'0232528');
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
await fs.writeFile(`${destino}/verificacion.json`,JSON.stringify({resultados,errores:[]},null,2));
console.log(`${resultados.length} combinaciones verificadas; ${resultados.length*2} capturas en ${destino}.`);
