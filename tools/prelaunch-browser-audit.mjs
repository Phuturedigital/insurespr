import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { resolve,extname,sep,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright } from './load-playwright.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(root,'prelaunch-qa');await mkdir(out,{recursive:true});
const sitemap=await readFile(resolve(root,'sitemap.xml'),'utf8');
const paths=[...sitemap.matchAll(/<loc>https:\/\/www\.insuresprhealth\.co\.za\/(.*?)<\/loc>/g)].map(m=>(m[1]||'index')+'.html');
const mimes={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+sep))return res.writeHead(403).end();const data=await readFile(path);res.writeHead(200,{'Content-Type':mimes[extname(path)]||'application/octet-stream'}).end(data)}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const {chromium}=loadPlaywright();const browser=await chromium.launch({headless:true});const report=[];
try{
for(const [width,height] of [[1440,900],[390,844]]){
 const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
 await ctx.route('**/*',async r=>{let u=new URL(r.request().url());if(u.origin===base&&!u.pathname.startsWith('/api/'))return r.continue();return r.fulfill({status:200,contentType:'application/json',body:'{"intake_ready":false,"services":[]}'})});
 const page=await ctx.newPage();const failures=[];
 page.on('pageerror',err=>failures.push(err.message));page.on('requestfailed',req=>failures.push(req.url()+' '+req.failure()?.errorText));
 for(const file of paths){
  failures.length=0;const resp=await page.goto(base+'/'+file,{waitUntil:'load'});assert.equal(resp.status(),200,file);
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(async im=>{im.loading='eager';try{await im.decode()}catch{}}));});
  const result=await page.evaluate(()=>{
    const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'};
    const orphans=[];
    // Audit actual wrapped words in visible heading and introductory text; don't treat unavoidable short labels as defects.
    for(const e of document.querySelectorAll('main h1,main h2,main h3,main .lede,main .verification-note')){
      if(!visible(e))continue;const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);const lines=new Map();let n;
      while(n=walker.nextNode()){const txt=n.textContent;for(const m of txt.matchAll(/\S+/g)){const range=document.createRange();range.setStart(n,m.index);range.setEnd(n,m.index+m[0].length);const r=range.getBoundingClientRect();if(r.width>0&&r.height>0){const key=Math.round(r.top/4)*4;lines.set(key,[...(lines.get(key)||[]),m[0]])}}}
      const rows=[...lines.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);if(rows.length>=2&&rows.flat().length>=4&&rows.at(-1).length===1)orphans.push({tag:e.tagName,word:rows.at(-1)[0],text:e.innerText.slice(0,130)});
    }
    const images=[...document.images];
    return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,screenCount:+(document.documentElement.scrollHeight/innerHeight).toFixed(2),h1:document.querySelector('main h1')?.innerText,imageCount:images.length,badImages:images.filter(im=>!im.complete||!im.naturalWidth).map(im=>im.src),fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family),orphans};
  });
  assert.ok(!result.overflow,file+' horizontal overflow '+width);
  assert.equal(result.badImages.length,0,file+' broken images');assert.ok(result.h1,file+' heading');
  assert.ok(result.fonts.some(f=>f.includes('Outfit')),file+' local display font');
  assert.ok(result.fonts.some(f=>f.includes('IBM Plex Sans')),file+' local body font');
  assert.equal(failures.length,0,file+' page errors '+failures.join(';'));
  const faq=page.locator('.editorial-faq-list details');assert.equal(await faq.count(),5,file+' FAQs');
  await faq.first().locator('summary').click();assert.ok(await faq.first().evaluate(el=>el.open),file+' FAQ interaction');await faq.first().locator('summary').click();
  await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:resolve(out,file.replace('.html','')+'-'+width+'.png'),fullPage:true});
  report.push({page:file,...result});console.log('PASS '+file+' '+width+'px '+result.screenCount+' screens, '+result.imageCount+' images, '+result.orphans.length+' heading/intro final-word observations');
  for(const o of result.orphans)console.log('  wrap '+o.tag+' '+JSON.stringify(o.word)+' in '+JSON.stringify(o.text));
 }
 await page.goto(base+'/index.html');await page.locator('.guide-hero-action-row .btn--primary').click();
 const frame=page.frameLocator('dialog iframe');await frame.locator('[data-calendar-grid] button').first().waitFor({state:'visible'});
 await page.screenshot({path:resolve(out,'appointment-popup-'+width+'.png')});
 await ctx.close();
}
}finally{await browser.close();await new Promise(r=>server.close(r))}
await writeFile(resolve(out,'layout-report.json'),JSON.stringify(report,null,2));
console.log('Reviewed '+report.length+' mobile/desktop layouts with real local font rendering, plus desktop/mobile appointment dialogs.');
