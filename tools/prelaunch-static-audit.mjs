import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const origin='https://www.insuresprhealth.co.za';
const read=p=>readFileSync(resolve(root,p),'utf8');
const decode=s=>s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#(?:39|x27);/gi,"'").replace(/&ndash;/g,'–').replace(/&mdash;/g,'—');
const strip=s=>s.replace(/<!--[\s\S]*?-->/g,'').replace(/<template\b[\s\S]*?<\/template>/g,'');
const urls=[...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
const titles=new Set(),descriptions=new Set(),seenLinks=new Set(),errors=[];
const ensure=(ok,detail)=>{if(!ok)errors.push(detail)};
const targets=new Set();
function fileFor(url){let f=decodeURIComponent(url.pathname).replace(/^\/+/,'');if(!f)return 'index.html';if(!extname(f))f+='.html';return f}
function metadata(s,key,attr='name'){return s.match(new RegExp('<meta\\s+'+attr+'="'+key+'"\\s+content="([^"]*)"','i'))?.[1]}
function attrs(tag){return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map(x=>[x[1].toLowerCase(),decode(x[2])]))}
for(const u of urls){
 const canonical=new URL(u),f=fileFor(canonical);
 const source=read(f),body=strip(source);
 ensure(canonical.origin===origin,f+' canonical production host');
 ensure((body.match(/<h1(?:\s|>)/gi)||[]).length===1,f+' single H1');
 const title=decode(body.match(/<title>([\s\S]*?)<\/title>/i)?.[1]||'');
 const desc=decode(metadata(body,'description')||'');
 ensure(title.length>=20&&title.length<=75,f+' useful title length');
 ensure(desc.length>=65&&desc.length<=170,f+' useful description length');
 ensure(!titles.has(title),f+' duplicate title');titles.add(title);
 ensure(!descriptions.has(desc),f+' duplicate description');descriptions.add(desc);
 ensure(body.includes('lang="en-ZA"'),f+' locale');
 ensure(body.includes('rel="canonical" href="'+u+'"'),f+' exact canonical');
 ensure(metadata(body,'og:url','property')===u,f+' exact social URL');
 ensure(decode(metadata(body,'og:title','property')||'')===title,f+' social title matches');
 ensure(decode(metadata(body,'og:description','property')||'')===desc,f+' social description matches');
 ensure(decode(metadata(body,'twitter:title')||'')===title,f+' social title matches Twitter');
 ensure(decode(metadata(body,'twitter:description')||'')===desc,f+' social description matches Twitter');
 ensure(!/noindex/i.test(metadata(body,'robots')||''),f+' indexable public route');
 ensure(!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(body),f+' fonts are self-hosted');
 ensure(body.includes('/assets/favicon.svg?v=20270102-brand'),f+' brand SVG favicon');
 ensure(body.includes('/assets/favicon-48.png?v=20270102-brand'),f+' 48px search favicon');
 ensure(body.includes('/assets/apple-touch-icon.png?v=20270102-brand'),f+' iOS icon');
 ensure(!/Authoritative background:|Further reading:|Clinical and regulatory sources:/.test(body),f+' no visible editorial notes');
 ensure((body.match(/<details name="[^"]+-faq">/g)||[]).length===5,f+' five FAQ disclosures');
 const social=metadata(body,'og:image','property');
 ensure(!!social && (social ? existsSync(resolve(root,fileFor(new URL(social)))) : false),f+' social preview image exists');
 ensure(!!metadata(body,'og:image:alt','property'),f+' social image alt');
 const scripts=[...body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
 ensure(scripts.length>=1,f+' schema present');
 for(const m of scripts){try{const j=JSON.parse(m[1]);ensure(j['@context']==='https://schema.org',f+' schema context')}catch(e){errors.push(f+' invalid JSON-LD: '+e.message)}}
 for(const m of body.matchAll(/<img\b[^>]*>/gi)){const a=attrs(m[0]);ensure('alt' in a,f+' image missing alt attr');ensure(!!a.width&&!!a.height,f+' image missing dimensions '+a.src);if(a.src&&!/^data:/.test(a.src)){const url=new URL(a.src,canonical);if(url.origin===origin)ensure(existsSync(resolve(root,fileFor(url))),f+' image missing '+a.src)}}
 for(const m of body.matchAll(/<a\b[^>]*>/gi)){const href=attrs(m[0]).href;if(!href||/^(mailto:|tel:|javascript:|data:)/i.test(href))continue;const linked=new URL(href,canonical);if(linked.origin!==origin)continue;const target=fileFor(linked);seenLinks.add(linked.pathname+linked.hash);
 ensure(existsSync(resolve(root,target)),f+' broken internal '+href);if(existsSync(resolve(root,target))&&linked.hash&&target.endsWith('.html')) {const id=decodeURIComponent(linked.hash.slice(1));ensure(strip(read(target)).includes('id="'+id+'"'),f+' missing anchor '+href)}
 if(target.endsWith('.html'))targets.add(target);
 }
}
ensure(urls.length===25,'25 canonical pages');ensure(new Set(urls).size===urls.length,'unique sitemap URLs');
for(const u of urls){const f=fileFor(new URL(u));if(f!=='index.html')ensure(targets.has(f),f+' no internal link')}
const robots=read('robots.txt');ensure(robots.includes('Sitemap: '+origin+'/sitemap.xml'),'sitemap in robots');
for(const f of ['assets/favicon.svg','assets/favicon-48.png','assets/apple-touch-icon.png','favicon.ico'])ensure(existsSync(resolve(root,f))&&statSync(resolve(root,f)).size>0,f+' exists');
const config=JSON.parse(read('vercel.json'));
const headers=config.headers.flatMap(h=>h.headers??[]);
ensure(headers.some(x=>x.key==='Strict-Transport-Security'),'HSTS present');
ensure(headers.some(x=>x.key==='Content-Security-Policy'&&x.value.includes("font-src 'self'")&&x.value.includes("form-action 'self'")&&x.value.includes("frame-ancestors 'self'")),'CSP local fonts and secure form/frame rules');
for(const e of errors)console.log('FAIL '+e);
console.log('Technical SEO: '+urls.length+' canonical pages, '+titles.size+' unique titles/descriptions, '+seenLinks.size+' internal path/anchor targets. '+errors.length+' findings.');
assert.equal(errors.length,0,'prelaunch technical audit');
