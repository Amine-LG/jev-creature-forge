// Authored geometry/UI fixtures only. No provider calls or credentials.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const out = `artifacts/responsive-${Date.now()}`;
await mkdir(out, {recursive:true});
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({reducedMotion:'reduce'});
  const errors = [], paid = [];
  const genome = {archetype:'dragon', anatomy_family:'dragon', body_plan:'quadruped',
    leg_count:'four', arm_count:'none', primary_color:'crimson', surface:'scales',
    head_shape:'angular', face_structure:'muzzle', head_ratio:2, neck_length:2,
    has_visible_eyes:true, eye_count:'two', has_horns:true, horn_style:'curved',
    has_wings:true, has_tail:true, wing_style:'bat', wing_count:'two', bulk:2};
  const events = [
    {type:'start',model:'jev-1.13.0'},
    {type:'constraints',constraints:{},warnings:[]},
    {type:'gene',gene:'body_plan',label:'Body plan',value:'quadruped',origin:'derived',
      primitive:'choice',wave_label:'Authored UI fixture',index:1,probabilities:{},
      evidence:'Authored test fixture, not a Jev result',genome},
    {type:'done',totals:{requests:0}},
  ];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(events => {
    const nativeFetch=window.fetch.bind(window), encoder=new TextEncoder();
    window.__forgeSubmissions=[];
    window.fetch=(input,init={})=>{
      const url=typeof input==='string'?input:input.url;
      if(!url.endsWith('/api/generate'))return nativeFetch(input,init);
      const payload=JSON.parse(init.body); window.__forgeSubmissions.push(payload);
      if(payload.prompt==='slow stop test') {
        const body=new ReadableStream({start(controller){
          controller.enqueue(encoder.encode(JSON.stringify({type:'start',model:'jev-1.13.0'})+'\n'));
          init.signal?.addEventListener('abort',()=>controller.error(new DOMException('Aborted','AbortError')),{once:true});
        }});
        return Promise.resolve(new Response(body,{status:200,headers:{'content-type':'application/x-ndjson'}}));
      }
      return Promise.resolve(new Response(events.map(e=>JSON.stringify(e)).join('\n')+'\n',{status:200,headers:{'content-type':'application/x-ndjson'}}));
    };
  }, events);
  await page.route('**/api/mutate', route => { paid.push('mutate'); return route.abort(); });
  await page.goto(process.env.FORGE_BASE_URL || 'http://127.0.0.1:8050');
  await page.waitForFunction(() => window.CreatureForge?.state.schema);
  assert.equal(await page.locator('#explore-plans, [data-mode], #property, #regenerate').count(), 0);
  assert.equal(await page.locator('[data-prompt]').count(),0);
  await page.locator('#prompt').fill('fixture dragon');

  for (const populated of [false, true]) {
    if (populated) {
      await page.locator('#generate').click();
      await page.waitForFunction(() => !window.CreatureForge.state.busy && window.CreatureForge.state.decisions.length===1);
      assert.deepEqual(await page.evaluate(()=>window.CreatureForge.state.genome), genome);
      assert.deepEqual(await page.evaluate(()=>Object.keys(window.__forgeSubmissions[0])), ['prompt'], 'UI does not enable experimental search');
    }
    for (const width of [320,390,768,800,801,900,980,981,1024,1440]) {
      await page.setViewportSize({width,height:850});
      await page.waitForTimeout(200);
      const layout = await page.evaluate(() => {
        const box = el => {const r=el.getBoundingClientRect(); return {left:r.left,right:r.right,width:r.width};};
        return {viewport:innerWidth,scroll:document.documentElement.scrollWidth,
          canvas:box(document.querySelector('.playground')),
          controls:box(document.querySelector('#controls'))};
      });
      assert(layout.scroll<=width, `${width}px: no horizontal page overflow`);
      assert(layout.canvas.right<=width+1, `${width}px: canvas is within window`);
      if(width<=980) assert(Math.abs(layout.canvas.width-width)<=1, `${width}px: stacked canvas fills width, not half a grid`);
      if(populated) {
        assert(layout.controls.left>=0 && layout.controls.right<=width+1, `${width}px: actions fit`);
        if([390,900].includes(width)) await page.screenshot({path:`${out}/${width}.png`,fullPage:true});
      }
    }
  }
  await page.locator('#replay').click();
  await page.waitForFunction(() => !window.CreatureForge.state.busy);
  assert.deepEqual(await page.evaluate(()=>window.CreatureForge.state.genome), genome);
  assert.equal(await page.evaluate(()=>window.__forgeSubmissions.length), 1, 'Replay makes no generation request');
  const beforeStop=await page.evaluate(()=>structuredClone(window.CreatureForge.state.genome));
  await page.locator('#prompt').fill('slow stop test');
  await page.locator('#generate').click();
  await page.waitForFunction(()=>window.CreatureForge.state.busy && document.querySelector('#generate span').textContent==='Stop');
  await page.locator('#generate').click();
  await page.waitForFunction(()=>!window.CreatureForge.state.busy);
  assert.deepEqual(await page.evaluate(()=>window.CreatureForge.state.genome),beforeStop,'Stop restores the last complete creature');
  assert.equal(await page.locator('#prompt').inputValue(),'fixture dragon','Stop restores the prompt matching that creature');
  assert.equal(await page.locator('#generate span').textContent(),'Forge creature');
  await page.locator('#zoom-in').click();
  assert.match(await page.locator('#creature-stage svg').getAttribute('style'),/scale\(1\.2\)/);
  await page.locator('#fit-view').click();
  assert.match(await page.locator('#creature-stage svg').getAttribute('style'),/scale\(1\)/);
  assert.deepEqual(paid, []);
  assert.deepEqual(errors, []);
  console.log(`Responsive UI, stop/restore, and canvas zoom/fit passed at 10 widths (320–1440px); zero Jev calls. ${out}`);
} finally { await browser.close(); }
