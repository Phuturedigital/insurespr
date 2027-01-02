import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright } from './load-playwright.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  const path=resolve(root,'.'+url.pathname);
  if(!path.startsWith(root+sep)) {res.writeHead(403).end();return;}
  try {const bytes=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'}).end(bytes);}
  catch {res.writeHead(404).end();}
});
await new Promise((resolve)=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const { chromium }=loadPlaywright();
const browser=await chromium.launch({headless:true});
const titles={
 'index.html':['See more. Live stronger.','X-rays, scans and medicals in Randburg'],
 'scanning.html':['Understand your body beyond the scale','Body and bone scans'],
 'xray.html':['See what is happening inside your body','X-rays in Randburg'],
 'workforce.html':['The right health assessment for the work people do','Workplace medicals for employers'],
 'book.html':['Request an appointment','Request an appointment']
};
try {
  for(const [width,height] of [[1440,900],[390,844],[320,740],[768,1024]]) {
    const mobile=width<=860;
    const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
    await ctx.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
    const page=await ctx.newPage();
    for(const [file,headings] of Object.entries(titles)) {
      await page.goto(base+'/'+file,{waitUntil:'domcontentloaded'});
      const heading=await page.locator('main h1').innerText();
      assert.equal(heading,headings[mobile?1:0],file+' correct heading '+width);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,file+' no horizontal page overflow '+width);
      const order=await page.locator('main > section[data-patient-mobile-order]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.patientMobileOrder)));
      if(mobile) assert.deepEqual(order,order.slice().sort((a,b)=>a-b),file+' mobile DOM order');
      if(!mobile && file==='index.html') assert.deepEqual(order,[0,1,2],file+' patient guide desktop order');
      const image=page.locator('main > section').first().locator('img').first();
      await image.scrollIntoViewIfNeeded();
      assert.ok(await image.evaluate(img=>img.complete && img.naturalWidth>0),file+' hero artwork loads');
      if(file==='index.html'&&mobile) {
        const rows=await page.locator('#choose-your-route .route-title').evaluateAll(nodes=>nodes.map(node=>{const i=node.querySelector('.route-icon').getBoundingClientRect(),h=node.querySelector('.card-title').getBoundingClientRect();return i.right<=h.left+1&&Math.abs((i.top+i.height/2)-(h.top+h.height/2))<2;}));
        assert.equal(rows.length,3);assert.ok(rows.every(Boolean),'icons aligned beside headings');
        const order=await page.locator('#nav-links > a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
        assert.ok(order.indexOf('spr.html')>order.indexOf('workforce.html'),'SPR after service areas');
        const sprArt=await page.locator('.guide-spr-art').boundingBox(), sprHeading=await page.locator('#spr-intro-title').boundingBox();
        assert.ok(sprHeading.y>=sprArt.y+sprArt.height-1,'SPR illustration precedes centred mobile heading');
        const heroActions=await page.locator('.guide-hero-action-row .btn').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
        const heroArt=await page.locator('.guide-home-art').boundingBox();
        assert.equal(heroActions.length,2);
        assert.ok(heroActions[0].top>=heroArt.y+heroArt.height-1&&Math.abs(heroActions[0].top-heroActions[1].top)<2&&heroActions[0].right<=heroActions[1].left,'homepage visit actions aligned below the illustration');
        const availability=new URL(await page.locator('.guide-hero-action-row .btn--ghost').getAttribute('href'));
        assert.equal(availability.hostname,'wa.me');
        assert.match(availability.searchParams.get('text'),/appointment times are available/i);

      }
      if(file==='index.html'&&mobile) {
        const shortcuts=await page.locator('#choose-your-route .route-card').evaluateAll(as=>as.map(a=>({rect:a.getBoundingClientRect().toJSON()})));
        assert.equal(shortcuts.length,3);
        assert.ok(shortcuts.every(a=>a.rect.height>=44&&a.rect.left>=0&&a.rect.right<=width), 'three usable illustrated mobile service routes');
      }
      if(file==='index.html') {
        assert.equal(await page.locator('.desktop-quick-actions').isVisible(),!mobile,'desktop quick actions only on desktop');
        assert.equal(new URL(await page.locator('.desktop-quick-chat').getAttribute('href')).hostname,'wa.me');
        {
          const trigger = mobile ? page.locator('.guide-hero-action-row .btn--primary') : page.locator('.desktop-quick-book');
          await trigger.click();
          await page.locator('dialog[open]').waitFor({state:'visible'});
          const frame=page.frameLocator('dialog iframe');
          await frame.locator('[data-calendar-grid] button').first().waitFor({state:'visible'});
          const metrics=await frame.locator('.booking-request-panel').evaluate(el=>({padding:parseFloat(getComputedStyle(el).paddingLeft),width:innerWidth,scroll:document.documentElement.scrollWidth}));
          assert.ok(metrics.padding>=12,'appointment sheet has inset content at '+width);
          assert.ok(metrics.width>=metrics.scroll,'appointment sheet has no horizontal overflow '+width);
          const calendar=await frame.locator('.request-schedule-column').boundingBox();
          const contact=await frame.locator('.request-details-column').boundingBox();
          if(mobile) assert.ok(contact.y>calendar.y,'mobile date and details stack');
          else assert.ok(Math.abs(contact.y-calendar.y)<6 && contact.x>calendar.x,'desktop date and details sit side by side');
          assert.equal(await frame.locator('.service-faq-section').isVisible(),false,'appointment popup excludes FAQ');
          await page.locator('dialog .booking-dialog-bar button').click();
        }
        assert.equal(await page.locator('.hero-art-controls').isVisible(),!mobile,'hero switching desktop only');
        assert.equal(await page.locator('.editorial-faq-list details').count(),5); assert.equal(await page.locator('.editorial-faq-list .faq-chevron').count(),5); if(mobile) assert.equal(await page.locator('.editorial-faq-list .guide-topic-toggle').count(),0,'FAQ chevrons differ from service disclosures');
        if(!mobile){const scenes=['care-guide-welcome-20270102b.webp','care-guide-foot-20270102.webp','care-guide-osteoporosis-20270102.webp','care-guide-workplace-20270102.webp'];for(const [i,name] of scenes.entries()){await page.locator('[data-art-index="'+i+'"]').click(); await page.waitForFunction(name=>document.querySelector('.guide-home-art img').currentSrc.endsWith(name),name); await page.locator('.guide-home-art img').evaluate(el=>el.decode());}}
      }
      if(['xray.html','scanning.html','workforce.html'].includes(file)){
        assert.ok(await page.locator('.desktop-guide-list').isVisible(),'illustrated service explanations visible at every screen size');
        assert.equal(await page.locator('.guide-service-guide details').count(),0,'service information is visible without disclosures'); assert.ok(await page.locator('.desktop-guide-topic figure img').first().isVisible()); if(mobile){const positions=await page.locator('.desktop-guide-topic').first().evaluate(el=>({art:el.querySelector('figure').getBoundingClientRect().toJSON(),copy:el.querySelector('.desktop-topic-copy').getBoundingClientRect().toJSON()}));assert.ok(positions.art.right<=positions.copy.left+1,'compact side by side mobile service illustration');}
        assert.equal(await page.locator('.editorial-faq-list details').count(),5); assert.equal(await page.locator('.editorial-faq-list .faq-chevron').count(),5); if(mobile) assert.equal(await page.locator('.editorial-faq-list .guide-topic-toggle').count(),0,'FAQ chevrons differ from service disclosures');
      }
      if(file==='scanning.html') {
        assert.equal(await page.locator('.guide-service-guide .desktop-guide-topic').count(),3);
      }
    }
    if(mobile) {
      await page.goto(base+'/xray.html');
      const xrayTopics=page.locator('.guide-service-guide .desktop-guide-topic');
      assert.equal(await xrayTopics.count(),6);
      assert.equal(await page.locator('.guide-service-guide details').count(),0);
      assert.ok(await xrayTopics.filter({hasText:'Injury or pain'}).locator('figure img').isVisible());
      const travel=xrayTopics.filter({hasText:'Travel or study overseas'});
      assert.match(await travel.locator('.service-detail .patient-mobile-copy').innerText(),/destinations or institutions/);
      assert.ok(await travel.locator('figure img').isVisible());
      assert.ok(page.url().endsWith('/xray.html'));
      await page.goto(base+'/index.html');
      await page.locator('#choose-your-route a[href="scanning.html"]').click();
      const scanTopics=page.locator('.guide-service-guide .desktop-guide-topic');
      assert.equal(await scanTopics.count(),3);
      assert.match(await scanTopics.nth(0).locator('.service-detail .patient-mobile-copy').innerText(),/fat, lean tissue/);
      assert.match(await scanTopics.nth(1).locator('.service-detail .patient-mobile-copy').innerText(),/fracture risk/);
      assert.equal(await page.locator('.guide-service-guide details').count(),0);
      assert.ok(page.url().endsWith('/scanning.html'));
      await page.goto(base+'/dxa-bone-density.html');
      assert.equal(await page.locator('.service-hero .btn-row').isVisible(),false,'mobile service intro avoids repeated booking buttons');
      assert.ok(await page.locator('.mobile-quick-actions .mobile-quick-action--primary').isVisible());
      await page.goto(base+'/spr.html');
      assert.equal(await page.locator('.guide-process-illustrated img').count(),4);
      assert.equal(await page.locator('.spr-page-hero .btn-row').count(),0);
      assert.equal(await page.locator('.guide-spr-pillars .desktop-guide-topic').count(),3);
      assert.ok(await page.locator('.guide-spr-pillars .desktop-guide-topic').nth(2).locator('figure img').isVisible());
      assert.equal(await page.locator('.guide-spr-pillars details').count(),0);
      await page.goto(base+'/book.html',{waitUntil:'domcontentloaded'});
      await page.locator('[data-request-calendar]').waitFor({state:'visible'});
      const day=page.locator('[data-calendar-grid] button:not([disabled])').first();
      const preferred=await day.getAttribute('data-day');await day.click();
      await page.locator('[data-time="10:00"]').click();
      const callbackLinks=await page.locator('[data-callback-whatsapp]').evaluateAll(links=>links.map(link=>link.href));
      assert.ok(callbackLinks.length>=1);
      assert.ok(callbackLinks.every(href=>href===callbackLinks[0]),'all generic WhatsApp actions use the same non-identifying draft');
      const link=new URL(callbackLinks[0]);
      assert.equal(link.hostname,'wa.me');
      assert.equal(link.pathname,'/27834507861');
      assert.match(link.searchParams.get('text'),/Preferred time: 10:00/);
      assert.match(link.searchParams.get('text'),/not a confirmed appointment/);
      assert.match(link.searchParams.get('text'),new RegExp(preferred));
      assert.doesNotMatch(link.searchParams.get('text'),/DXA|bone|diagnosis|medical aid/i);
      assert.ok(await page.locator('#callback-first-name').isVisible());
      assert.ok(await page.locator('#callback-last-name').isVisible());
      assert.ok(await page.locator('#callback-phone').isVisible());
      assert.ok(await page.locator('#callback-payment').isVisible());
      // Never open WhatsApp, never submit a booking or invoke any provider.
    }
    if(width===1440||width===390){
      const linked=new Set();
      for(const hub of ['xray.html','scanning.html','workforce.html']){
        await page.goto(base+'/'+hub);
        const links=await page.locator('.guide-reference-links .visual-reference-link').evaluateAll(els=>els.map(el=>({href:el.getAttribute('href'),icon:!!el.querySelector('.reference-icon')})));
        assert.ok(links.every(link=>link.icon),'all reference links have bespoke icons');
        links.forEach(link=>linked.add(link.href));
      }
      assert.equal(linked.size,16,'all 16 unique detailed service routes available');
      for(const file of linked){
        const response=await page.goto(base+'/'+file);
        assert.equal(response.status(),200,file+' valid linked page');
        assert.equal(await page.locator('main h1').count(),1,file+' single heading');
        assert.ok(await page.locator('.detail-back-link').isVisible(),file+' return path visible');
        const art=page.locator('.service-hero .care-illustration img');
        await art.scrollIntoViewIfNeeded();await art.evaluate(img=>img.decode());
        assert.ok(await art.isVisible(),file+' illustration visible');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,file+' no horizontal overflow at '+width);
        assert.equal(await page.locator('.editorial-faq-list details').count(),5,file+' five FAQs');
        await page.locator('.editorial-faq-list details summary').first().click();
        assert.equal(await page.locator('.editorial-faq-list details[open]').count(),1,file+' FAQ opens');
        assert.equal(await page.locator('.foot-bottom .footer-legal-nav a').count(),2,file+' compact legal links');
        assert.equal(await page.locator('.compact-foot-contact a').count(),4,file+' four contact actions');
        assert.equal(await page.locator('.compact-foot-navigation nav').count(),1,file+' one directory');
      }
      console.log('✓ All 16 linked layouts and FAQs verified at '+width+'px');
      // Protect the complete clinical-art family against old cached and responsive-only variants.
      const expectedClinicalArt={
  "index.html": [
    "care-guide-welcome-20270102b.webp",
    "care-step-act-20270102.webp",
    "care-step-measure-20270102.webp",
    "care-workforce-20270102b.webp",
    "care-step-understand-20270102.webp"
  ],
  "spr.html": [
    "care-spr-performance-20270102b.webp",
    "care-step-measure-20270102.webp",
    "care-step-understand-20270102.webp",
    "care-step-act-20270102.webp",
    "care-step-review-20270102.webp",
    "care-spr-strength-20270102b.webp",
    "care-spr-prevention-20270102b.webp",
    "care-spr-recovery-20270102b.webp"
  ],
  "about.html": [
    "care-accessible-consult-20270102b.webp"
  ],
  "xray.html": [
    "care-xray-20270102b.webp",
    "care-guide-foot-20270102.webp",
    "care-guide-travel-20270102.webp",
    "care-guide-chest-20270102.webp",
    "care-guide-follow-up-20270102.webp",
    "care-step-act-20270102.webp",
    "care-employer-xray-20270102b.webp"
  ],
  "primary-healthcare-x-ray.html": [
    "care-step-act-20270102.webp"
  ],
  "musculoskeletal-x-ray.html": [
    "care-guide-foot-20270102.webp"
  ],
  "chest-x-ray.html": [
    "care-guide-chest-20270102.webp"
  ],
  "orthopaedic-follow-up-x-ray.html": [
    "care-guide-follow-up-20270102.webp"
  ],
  "visa-chest-x-ray.html": [
    "care-guide-travel-20270102.webp"
  ],
  "workforce.html": [
    "care-workforce-20270102b.webp",
    "care-occupational-check-20270102b.webp",
    "care-employer-xray-20270102b.webp",
    "care-inclusive-employer-20270102b.webp"
  ],
  "workplace-medicals.html": [
    "care-guide-workplace-20270102.webp"
  ],
  "workplace-chest-x-ray.html": [
    "care-employer-xray-20270102b.webp"
  ],
  "scanning.html": [
    "care-scan-20270102b.webp",
    "care-guide-body-composition-20270102.webp",
    "care-step-measure-20270102.webp",
    "care-guide-osteoporosis-20270102.webp"
  ],
  "dxa-bone-density.html": [
    "care-step-measure-20270102.webp"
  ],
  "dxa-body-composition.html": [
    "care-guide-body-composition-20270102.webp"
  ],
  "osteoporosis-care.html": [
    "care-guide-osteoporosis-20270102.webp"
  ],
  "runner-athlete-bone-health.html": [
    "care-guide-runner-20270102.webp"
  ],
  "menopause-bone-health.html": [
    "care-guide-midlife-20270102.webp"
  ],
  "treatment-related-bone-health.html": [
    "care-treatment-consult-20270102b.webp"
  ],
  "post-fracture-bone-health.html": [
    "care-guide-fracture-20270102.webp"
  ],
  "body-composition-progress.html": [
    "care-step-understand-20270102.webp"
  ],
  "long-term-condition-bone-health.html": [
    "care-inclusive-bone-health-20270102b.webp"
  ],
  "book.html": [
    "care-reception-20270102b.webp"
  ],
  "contact.html": [
    "care-contact-coordinator-20270102b.webp"
  ],
  "privacy.html": []
};
      const observed={};
      for(const [file,expected] of Object.entries(expectedClinicalArt)){
        await page.goto(base+'/'+file,{waitUntil:'domcontentloaded'});
        const images=page.locator('main img[src*="care-"]');
        const sourceNames=await images.evaluateAll(els=>els.map(el=>new URL(el.currentSrc||el.src).pathname.split('/').at(-1)));
        assert.deepEqual(sourceNames,expected,file+' exact clinical art sources at '+width+'px');
        const unexpectedBackgrounds=await page.locator('main *').evaluateAll(els=>els.flatMap(el=>[getComputedStyle(el).backgroundImage,getComputedStyle(el,'::before').backgroundImage,getComputedStyle(el,'::after').backgroundImage]).filter(s=>/url\(/i.test(s)));
        assert.ok(unexpectedBackgrounds.every(s=>!(/assets\//i.test(s))),file+' no hidden alternate background artwork at '+width+'px');
        const visible=[];
        for(const im of await images.all()){
          if(await im.isVisible()){
            await im.scrollIntoViewIfNeeded(); await im.evaluate(el=>el.decode());
            assert.ok(await im.evaluate(el=>el.complete&&el.naturalWidth===788&&el.naturalHeight===532),file+' approved full art loads at '+width+'px');
            visible.push(await im.evaluate(el=>new URL(el.currentSrc).pathname.split('/').at(-1)));
          }
        }
        observed[file]=visible;
      }
      console.log('✓ Clinical artwork currentSrc inventory '+width+'px '+JSON.stringify(observed));

    }
    console.log('✓ Patient flow, headings, illustrations, no horizontal overflow at '+width+'px');
    await ctx.close();
  }
  const rotating=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  await rotating.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const rotatingPage=await rotating.newPage();await rotatingPage.goto(base+'/index.html');
  await rotatingPage.waitForFunction(()=>document.querySelector('[data-art-index="1"]').getAttribute('aria-pressed')==='true',{},{timeout:15000});
  await rotatingPage.locator('.hero-art-play').click();
  assert.equal(await rotatingPage.locator('.hero-art-play').innerText(),'Play');
  await rotatingPage.locator('[data-art-index="3"]').click();
  await rotatingPage.waitForFunction(()=>document.querySelector('.guide-home-art img').src.includes('care-guide-workplace-20270102.webp'));
  await rotatingPage.setViewportSize({width:390,height:844});
  await rotatingPage.waitForFunction(()=>document.querySelector('.guide-home-art img').src.includes('care-guide-welcome-20270102b.webp'));
  assert.equal(await rotatingPage.locator('.hero-art-controls').isVisible(),false);
  await rotating.close();
  console.log('Desktop artwork rotates, can be paused and resets to mobile illustration');
  // Confirm the mobile reordering also reverses when an existing browser widens.
  const c=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const page=await c.newPage(); await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
  await page.setViewportSize({width:1440,height:900});
  await page.waitForFunction(()=>document.querySelectorAll('main > section[data-patient-mobile-order]')[1].dataset.patientMobileOrder==='1');
  assert.equal(await page.locator('main h1').innerText(),titles['index.html'][0]);
  await c.close();
  console.log('✓ Desktop message and source order restored on resize');
} finally {
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
