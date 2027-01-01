// Reuse TankLab's lockfile and installed Playwright driver.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
const {chromium} = createRequire(new URL('../tanklab/package.json',import.meta.url))('playwright-core');
const built = new URL('./dist/index.html',import.meta.url);
const artifact = await readFile(built);
const prefix = '/rickcheng600-droid/';
const server = createServer((req,res) => {
  if (req.url !== prefix) return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(artifact);
});
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome'});
const errors = [];
const viewport = width => ({width,height:width < 600 ? 780 : 960});
async function pageFor(locale, offline){
  const page = await browser.newPage({locale,offline,viewport:viewport(1280),acceptDownloads:true});
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{
    if (/^https?:/.test(r.url()) && r.url() !== url) errors.push(r.url());
  });
  return page;
}
async function checkWidth(target){
  const excess = await target.evaluate(() => Math.max(document.documentElement.scrollWidth-innerWidth,document.body.scrollWidth-innerWidth));
  assert.ok(excess <= 1,'Page too wide by '+excess+'px');
}
async function download(page,button){
  const [file] = await Promise.all([page.waitForEvent('download'),button.click()]);
  return {name:file.suggestedFilename(),bytes:await readFile(await file.path())};
}
async function checkLab(page,id,locale){
  await page.locator('.start[href="#'+id+'"]').click();
  const lab = page.frameLocator('iframe');
  await lab.locator('html[lang="'+locale+'"]').waitFor({state:'attached'});
  if(id === 'tanklab'){
    await lab.locator('[data-scene="windup"]').click();
    assert.match(await lab.locator('#rowA').textContent(),/2\.12/);
    assert.match(await lab.locator('#rowB').textContent(),/13\.43/);
    assert.equal(await lab.locator('#pv').innerText(),'67.1%');
  } else {
    const count = () => lab.locator('#count').textContent();
    assert.equal(await count(),'6 / 10');
    await lab.locator('[data-scan="80"]').click();
    assert.equal(await count(),'9 / 10');
    await lab.locator('#phasePct').fill('25');
    assert.equal(await count(),'10 / 10');
    await lab.locator('#reset').click();
    await lab.locator('[data-scan="10"]').click();
    assert.equal(await count(),'10 / 10');
  }
  const csv = await download(page,lab.locator('#export'));
  assert.match(csv.name,/\.csv$/);
  assert.equal(csv.bytes.toString().trim().split('\n').length,id==='tanklab'?1802:11);
  await checkWidth(page.frames().find(f => f.url()==='about:srcdoc'));
  await lab.locator('#lang').click();
  assert.notEqual(await page.locator('html').getAttribute('lang'),locale);
  await page.locator('.bench-bar button').click();
  assert.ok(await page.locator('dialog #guide').isVisible());
  await page.keyboard.press('Escape');
  await page.locator('.bench-bar a').click();
  await page.locator('#home').waitFor();
  await page.locator('#language').click();
  assert.equal(await page.locator('html').getAttribute('lang'),locale);
  console.log(id,locale,'navigation, model results, language sync and CSV passed');
}
let url;
try{
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  url = 'http://127.0.0.1:'+server.address().port+prefix;
  const page = await pageFor('en-US',false);
  await page.goto(url);
  for (const locale of ['en','zh-CN']){
    if(locale==='zh-CN') await page.locator('#language').click();
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('lang'),locale);
    for (const width of [320,360,390,414,760,768,960,1024,1440]){
      await page.setViewportSize(viewport(width));
      await checkWidth(page);
      assert.ok(await page.locator('article').evaluateAll(cards=>cards.every(c=>
        [...c.querySelectorAll('a,h3,p')].every(x=>x.getBoundingClientRect().right<=c.getBoundingClientRect().right+1))));
    }
    console.log(locale,'homepage at 9 widths passed');
    await page.setViewportSize(viewport(locale==='en'?390:1280));
    for(const key of ['guide','about','licenses']){
      await page.locator('#home [data-open="'+key+'"]').click();
      assert.ok(await page.locator('dialog #'+key).isVisible());
      await page.locator('.close').click();
    }
    await page.locator('.pause').click();
    assert.ok(await page.locator('canvas').isVisible());
    await page.locator('.pause').click();
    for (const id of ['tanklab','pulsebench']) await checkLab(page,id,locale);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.ok(await page.locator('.pause').isHidden());
  await page.goto(url+'#pulsebench');
  await page.frameLocator('iframe').locator('#count').waitFor();
  await page.close();
  const offline = await pageFor('zh-CN',true);
  await offline.goto(built.href);
  await offline.locator('#language').click(); // Override the browser's language.
  for(const [id,name] of [['tanklab','TankLab.html'],['pulsebench','pulsebench.html']]){
    const file = await download(offline,offline.locator('[data-save="'+id+'"]'));
    assert.equal(file.name,name);
    assert.ok(file.bytes.equals(await readFile(new URL('../'+id+'/'+name,import.meta.url))));
    await checkLab(offline,id,'en');
  }
  assert.deepEqual(errors,[]);
  console.log('Offline downloads byte-identical. No unexpected HTTP requests or page errors.');
} finally {
  server.close();
  await browser.close();
}
