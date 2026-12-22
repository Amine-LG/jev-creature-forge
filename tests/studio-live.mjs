// One REAL UI/network run, then offline replay/edit checks. No intercepted responses.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
if(process.env.FORGE_LIVE!=='1')throw Error('Set FORGE_LIVE=1; one generation, backend cap 23 attempts');
const out=`artifacts/studio-${Date.now()}`;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage({viewport:{width:1536,height:960},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let paidPosts=0;page.on('request',r=>{if(r.method()==='POST')paidPosts++});
  await page.goto('http://127.0.0.1:8050');
  await page.waitForFunction(()=>window.CreatureForge?.state.schema);
  await page.locator('#prompt').fill('deep red dragon with matte black horns, transparent blue wings and pale gold eyes');
  await page.locator('#generate').click();
  await page.waitForFunction(()=>!window.CreatureForge.state.busy,null,{timeout:120000});
  const result=await page.evaluate(()=>{
    const s=window.CreatureForge.state;
    return {genome:s.genome,decisions:s.decisions,calls:s.calls,constraints:s.constraints};
  });
  assert.equal(result.genome.primary_color,'deep_red');
  assert.equal(result.genome.wing_color,'cobalt');
  assert.equal(result.genome.wing_surface,'glass');
  assert.equal(result.genome.horn_color,'black');
  assert.equal(result.genome.eye_color,'pale_gold');
  assert.ok(result.calls.length<=23 && result.calls.length>0);
  assert.ok(result.calls.every(c=>c.model==='jev-1.16.0'));
  await writeFile(`${out}/live-result.json`,JSON.stringify(result,null,2));
  await page.locator('#creature-stage [data-gene="head_ratio"]').first().click();
  assert.ok(await page.locator('#part-inspector').isVisible());
  await page.locator('#replay').click();
  await page.waitForFunction(()=>!window.CreatureForge.state.busy);
  assert.deepEqual(await page.evaluate(()=>window.CreatureForge.state.genome),result.genome);
  await page.locator('[data-tab="editor"]').click();
  await page.locator('[data-edit-gene="bulk"]').fill('3.1');
  await page.locator('[data-edit-gene="bulk"]').dispatchEvent('input');
  assert.equal(await page.evaluate(()=>window.CreatureForge.state.manual.bulk),3.1);
  assert.equal(paidPosts,1,'Replay and local sculpting must not call Jev');
  await page.locator('#reset-edits').click();
  await page.locator('[data-tab="genome"]').click();
  await page.screenshot({path:`${out}/studio.png`});
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log(`Real UI generation, regional locks, anatomy inspection, replay, local editing, mobile width: passed. ${out}`);
} finally {await browser.close();}
