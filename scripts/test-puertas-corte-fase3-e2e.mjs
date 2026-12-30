// Comprobación de escritorio contra una instancia aislada: nunca usa el .env del taller.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { openApp, empezarPuerta, partePuerta, cortePuerta, campoPuerta } from '../.claude/skills/running-toldos-testar/drive.mjs';
import { muestrasCorte } from './contrastar-corte-puertas.mjs';

const destino='tmp/ui-audit/puertas-fase3';
await fs.mkdir(destino,{recursive:true});
const capturas=[];
for(const viewport of [{width:1280,height:720},{width:1600,height:1000}]) {
  const {browser,page,errors}=await openApp(viewport, { launchArgs: ['--disable-gpu'] });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    const llenar = (nombre, valor) => campoPuerta(page, nombre, valor);
    for(const m of muestrasCorte().filter(m=>m.codigo!=='AR2605038')) {
      await page.goto(process.env.TOLDOS_ISOLATED_URL||'http://127.0.0.1:4310');
      await empezarPuerta(page);
      const p=m.input;
      for(const [t,v] of [['Número de pedido de Puertas',m.codigo],['OF de puerta',p.of],['Frente (mm)',p.frente],['Alto (mm)',p.alto],['Color de puerta',p.color],['Cantidad de puertas iguales',p.cantidad]]) await llenar(t,v);
      await partePuerta(page, 'Otros ajustes');
      for(const [t,v] of [['Rollo de lona (mm)',300],['Rollo transparente (mm)',140]]) await llenar(t,v);
      await llenar('Rollo de saco (mm)',300);
      await partePuerta(page, 'Ventanas');
      for(const [t,v] of [['T · desde arriba al eje (mm)',p.enrollable.T],['D · entre ejes (mm)',p.enrollable.D],['Margen lateral m (mm)',p.enrollable.margen]]) await llenar(t,v);
      for(const [i,v] of (p.enrollable.ventanales??[]).entries()) {
        await page.getByRole('button',{name:'Añadir ventanal debajo',exact:true}).click();
        await llenar(`D · entre ejes ventanal ${i+2} (mm)`,v.D);
        await llenar(`Margen lateral ventanal ${i+2} (mm)`,v.margen);
      }
      await partePuerta(page, 'E.T.');
      for(const [i,t] of p.entradas.entries()) {
        await page.getByRole('button',{name:'Añadir entrada',exact:true}).click();
        await llenar(`Eje tubo ${i+1} (mm)`,t.altura);
      }
      await page.getByLabel(/^Confirmado con el dibujo/).check();
      const datos = await cortePuerta(page);
      assert.deepEqual(datos.avisos.filter(a=>a.nivel==='error'),[]);
      await page.locator('.puerta-corte-resumen svg[role=img]').first().waitFor();
      assert.equal(await page.locator('.puerta-avisos .es-error').count(),0);
      if(p.enrollable.ventanales?.length) {
        assert.equal(datos.resultados[0].piezas.filter(p=>/entre ventanales/.test(p.nombre)).length,2);
        const marcas = page.locator('.puerta-corte-resumen text.cmt-rotulador');
        assert.ok((await marcas.allTextContents()).some(t => /^a1$/.test(t)), JSON.stringify(await page.locator('.puerta-corte-resumen svg text').allTextContents()));
      }
      for(const tema of ['claro','oscuro']) {
        const actual=await page.locator('html').getAttribute('data-theme');
        if((tema==='oscuro')!==(actual==='dark'))await page.getByRole('button',{name:tema==='oscuro'?'Pasar a modo oscuro':'Pasar a modo claro',exact:true}).click();
        await page.locator('.puertas-pantalla .puerta-corte-resumen').evaluate(e=>e.scrollIntoView({block:'start'}));
        const archivo=`${destino}/${m.codigo}-${tema}-${viewport.width}x${viewport.height}.png`;
        await page.screenshot({path:archivo});capturas.push(archivo);
        if(p.enrollable.ventanales?.length&&viewport.width===1600) {
          const marca = page.locator('.puerta-corte-resumen text.cmt-rotulador').filter({ hasText: /^a1$/ }).first();
          await marca.scrollIntoViewIfNeeded();
          await page.locator('.puerta-corte-resumen svg[role=img]').first().screenshot({path:`${destino}/${m.codigo}-${tema}-detalle.png`});
        }
      }
    }
    assert.deepEqual(errors,[]);
    if(viewport.width===1600) {
      for(const m of muestrasCorte().filter(m=>m.codigo!=='AR2605134')) {
        // Estas láminas solo existen si antes se contrastaron copias locales de los DXF manuales.
        const html = await fs.readFile(`${destino}/${m.codigo}-comparacion.html`,'utf8').catch(error => {
          if (error.code !== 'ENOENT') throw error;
        });
        if (!html) { console.log('Sin lámina local de comparación', m.codigo); continue; }
        await page.setContent(html);
        await page.screenshot({path:`${destino}/${m.codigo}-comparacion.png`,fullPage:true});
      }
    }
  } finally {await browser.close();}
}
await fs.writeFile(`${destino}/capturas.json`,JSON.stringify(capturas,null,2));
console.log(JSON.stringify({capturas:capturas.length,destino}));
