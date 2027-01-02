import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://www.insuresprhealth.co.za';

const newServices = [
  ['musculoskeletal-x-ray', 'xray.html'],
  ['chest-x-ray', 'xray.html'],
  ['orthopaedic-follow-up-x-ray', 'xray.html'],
  ['workplace-chest-x-ray', 'workforce.html'],
  ['runner-athlete-bone-health', 'scanning.html'],
  ['menopause-bone-health', 'scanning.html'],
  ['treatment-related-bone-health', 'scanning.html'],
  ['post-fracture-bone-health', 'scanning.html'],
  ['body-composition-progress', 'scanning.html'],
  ['long-term-condition-bone-health', 'scanning.html'],
];

const text = (file) => readFileSync(join(ROOT, file), 'utf8');
const sitemap = text('sitemap.xml');
const home = text('index.html');

for (const [slug, hub] of newServices) {
  const file = `${slug}.html`;
  assert.ok(existsSync(join(ROOT, file)), `${file} must exist`);

  const html = text(file);
  const canonical = `${ORIGIN}/${slug}`;

  assert.match(html, new RegExp(`<body[^>]+data-service-slug=["']${slug}["']`), `${file} must expose its catalogue slug`);
  assert.ok(html.includes(`rel="canonical" href="${canonical}"`), `${file} must have the canonical URL`);
  assert.ok(html.includes(`property="og:url" content="${canonical}"`), `${file} must have the matching Open Graph URL`);
  assert.ok(html.includes('name="twitter:card"'), `${file} must have Twitter metadata`);
  const primaryRoute = slug === 'workplace-chest-x-ray'
    ? 'workforce.html#request-quote'
    : 'book.html';
  assert.ok(html.includes(primaryRoute), `${file} must route its primary request to the matching journey`);
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, `${file} must contain one H1`);
  assert.equal((html.match(/<dl class="faq-answer-list">/g) || []).length, 5, `${file} must contain five practical-answer groups`);
  assert.ok((html.match(/<dt>/g) || []).length >= 11, `${file} must answer at least 11 practical questions`);
  assert.match(html, /href="tel:\+27834507861"/, `${file} must expose the approved booking phone`);
  assert.match(html, /href="https:\/\/wa\.me\/27834507861\?text=/, `${file} must expose the approved WhatsApp route`);
  assert.match(html, /href="mailto:motselisi@bonevc\.co\.za"/, `${file} must expose the approved booking email`);

  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, `${file} must include JSON-LD`);
  for (const [, source] of scripts) JSON.parse(source);

  for (const [, source] of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/g)) {
    if (!source.startsWith('assets/')) continue;
    assert.ok(existsSync(join(ROOT, source)), `${file} references missing image ${source}`);
  }

  assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `${file} must be in sitemap.xml`);
  assert.ok(text(hub).includes(`href="${file}"`), `${hub} must link to ${file}`);
}

for (const slug of newServices.filter(([, hub]) => hub === 'scanning.html').map(([slug]) => slug)) {
  assert.ok(home.includes(`href="scanning.html"`) && text("scanning.html").includes(`href="${slug}.html"`), `homepage guide must link to the scan hub containing ${slug}`);
}

const visa = text('visa-chest-x-ray.html');
const xray = text('xray.html');
const primary = text('primary-healthcare-x-ray.html');
const athlete = text('runner-athlete-bone-health.html');
const bookingScript = text('production.js');

assert.match(visa, /not a South African visa requirement/i, 'administrative page must state the current South African position');
assert.ok(visa.includes('2024 Immigration Regulations amendment'), 'administrative page must cite the 2024 amendment');
assert.ok(visa.includes('DHA Directive 10 of 2026'), 'administrative page must cite the 2026 waiver');

for (const [label, html] of [['visa page', visa], ['X-Ray hub', xray], ['general X-Ray page', primary]]) {
  assert.doesNotMatch(html, /guaranteed walk-in examination/i, `${label} must not guarantee walk-in examinations`);
  assert.doesNotMatch(html, /no referral required/i, `${label} must not advertise referral-free exposure`);
  assert.doesNotMatch(html, /TB-free|guaranteed TB|diagnoses TB by X-ray/i, `${label} must not overclaim chest X-ray capability`);
}

assert.match(xray, /written, signed clinical request/i, 'X-Ray hub must explain the request requirement');
assert.match(primary, /written, signed request/i, 'general X-Ray page must explain the request requirement');
for (const route of ['musculoskeletal-x-ray.html', 'dxa-bone-density.html', 'body-composition-progress.html']) {
  assert.ok(athlete.includes(`href="${route}"`), `athlete pathway must visibly separate and link ${route}`);
}
for (const label of ['X-Ray examinations', 'DXA scans & bone services', 'Choose by health or performance need']) {
  assert.ok(bookingScript.includes(label), `booking selector must group the expanded catalogue under ${label}`);
}

for (const file of ['workforce.html', 'manage-booking.html']) {
  const html = text(file);
  for (const [, , block] of html.matchAll(/<(p|span)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const emailActions = [...block.matchAll(/href="mailto:([^"]+)"/g)].map((match) => match[1].toLowerCase());
    assert.equal(
      emailActions.length,
      new Set(emailActions).size,
      `${file} must not repeat the same email action inside one message block`
    );
  }
}

console.log(`Service expansion contract passed for ${newServices.length} new Johannesburg routes.`);

// Editorial image and icon consistency contract. No visible per-image illustration label.
const editorialAssets = [
  "care-guide-chest-20270102.webp",
  "care-guide-workplace-20270102.webp",
  "care-step-measure-20270102.webp",
  "care-guide-body-composition-20270102.webp",
  "care-guide-foot-20270102.webp",
  "care-reception-20270102b.webp",
  "care-guide-midlife-20270102.webp",
  "care-inclusive-employer-20270102b.webp"
];
const editorialPages = [
  "index.html",
  "spr.html",
  "about.html",
  "xray.html",
  "primary-healthcare-x-ray.html",
  "musculoskeletal-x-ray.html",
  "chest-x-ray.html",
  "orthopaedic-follow-up-x-ray.html",
  "visa-chest-x-ray.html",
  "workforce.html",
  "workplace-medicals.html",
  "workplace-chest-x-ray.html",
  "scanning.html",
  "dxa-bone-density.html",
  "dxa-body-composition.html",
  "osteoporosis-care.html",
  "runner-athlete-bone-health.html",
  "menopause-bone-health.html",
  "treatment-related-bone-health.html",
  "post-fracture-bone-health.html",
  "body-composition-progress.html",
  "long-term-condition-bone-health.html",
  "book.html",
  "contact.html",
  "privacy.html",
  "manage-booking.html",
  "404.html"
];
const canonicalIcons = new Map([...text('tools/icons.svg').matchAll(/<symbol id="([^"]+)"[\s\S]*?<\/symbol>/g)].map(match => [match[1], match[0]]));
for (const file of editorialPages) {
  const html = text(file);
  assert.doesNotMatch(html, /class="care-art-note"/, `${file} must not repeat decorative illustration labels`);
  const icons = new Map([...html.matchAll(/<symbol id="([^"]+)"[\s\S]*?<\/symbol>/g)].map(match => [match[1], match[0]]));
  for (const [name, icon] of icons) {
    if (canonicalIcons.has(name)) assert.equal(icon, canonicalIcons.get(name), `${file}: ${name} must match the canonical icon`);
  }
  for (const [, name] of html.matchAll(/<use href="#([^"]+)"/g)) assert.ok(icons.has(name), `${file}: ${name} must resolve`);
  for (const [, src, alt] of html.matchAll(/<img src="assets\/(care-[^"]+)" alt="([^"]+)"/g)) {
    assert.ok(existsSync(join(ROOT, 'assets', src)), `${file}: image ${src} missing`);
    assert.match(alt, /illustrat/i, `${file}: keep a meaningful illustration description in alt text`);
  }
}
for (const asset of editorialAssets) {
  assert.ok(existsSync(join(ROOT, 'assets', asset)), `${asset} must exist`);
  assert.ok(editorialPages.some(file => text(file).includes(`src="assets/${asset}"`)), `${asset} must appear in the publication`);
}
for (const file of ['book.html','contact.html','workforce.html']) {
  const html = text(file);
  assert.match(html, /class="form-gate-actions"/, `${file}: direct help links must remain visible when secure intake is unavailable`);
  assert.match(html, /<fieldset class="js-form-gate" data-form-gate disabled inert>/, `${file}: secure intake must still start fail-closed`);
}

// Public callback routing is generic; images below the hero are all illustrative.
const photographicAssets = new Set(['performance-dxa.webp','strong.webp','prevent.webp','reclaim.webp','workforce-team.webp','workforce-med.webp','nurse.webp']);
for (const file of editorialPages) {
 const html=text(file);
 assert.doesNotMatch(html,/href="book\.html\?service=/,file+' must not pass a health route in the booking URL');
 const main=html.match(/<main\b[\s\S]*?<\/main>/)?.[0]||'';
 for (const section of main.split(/(?=<section\b)/).slice(2)) {
   for (const [,src] of section.matchAll(/<img\b[^>]*src="assets\/([^"]+)"/g)) {
     assert.ok(!photographicAssets.has(src),file+' contains a photo below its hero: '+src);
   }
 }
}
for (const asset of ["care-spr-performance-20270102b.webp","care-spr-strength-20270102b.webp","care-spr-prevention-20270102b.webp","care-spr-recovery-20270102b.webp","care-employer-xray-20270102b.webp","care-occupational-check-20270102b.webp","care-guide-osteoporosis-20270102.webp","care-contact-coordinator-20270102b.webp"]) {
 assert.ok(existsSync(join(ROOT,'assets',asset)),asset+' must exist');
 assert.ok(editorialPages.some(file=>text(file).includes('src="assets/'+asset+'"')),asset+' must be rendered');
}

// The owner selected the Body & Bone Scan illustrated hero as the visual reference.
// Every service and key information page now opens with a spot illustration;
// the landing page also uses an illustrated hero.
const illustratedHeroPages = [
  'about.html','book.html','contact.html','spr.html','xray.html','scanning.html','workforce.html',
  'dxa-bone-density.html','dxa-body-composition.html','osteoporosis-care.html',
  'runner-athlete-bone-health.html','menopause-bone-health.html','treatment-related-bone-health.html',
  'post-fracture-bone-health.html','body-composition-progress.html','long-term-condition-bone-health.html',
  'primary-healthcare-x-ray.html','musculoskeletal-x-ray.html','chest-x-ray.html',
  'orthopaedic-follow-up-x-ray.html','visa-chest-x-ray.html','workplace-chest-x-ray.html','workplace-medicals.html'
];
for(const file of illustratedHeroPages) {
  const html = text(file);
  const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0] || '';
  const first = main.match(/<section\b[\s\S]*?<\/section>/)?.[0] || '';
  assert.match(first, /service-hero/, file+' opens with an illustrated service hero');
  assert.match(first, /class="[^"]*care-illustration[^"]*"[^>]*><img src="assets\/care-/,file+' hero art must not crop or use a photo');
  for(const [,src] of main.matchAll(/<img\b[^>]*src="assets\/([^"]+)"/g)) {
    assert.match(src,/^care-/ ,file+' contains a non-illustration: '+src);
    assert.ok(existsSync(join(ROOT,'assets',src)),file+' missing '+src);
  }
}
assert.match(home, /class="guide-home-art"><img src="assets\/care-guide-welcome-20270102b.webp"/, 'Homepage has illustrated patient guide hero');
assert.doesNotMatch(home, /class="hero-slide/, 'No photographic slides retained');
for(const name of ['care-step-act-20270102.webp','care-guide-runner-20270102.webp','care-treatment-consult-20270102b.webp','care-guide-fracture-20270102.webp']) {
  assert.ok(illustratedHeroPages.some(file=>text(file).includes('src="assets/'+name+'"')),name+' rendered in relevant context');
}
console.log('Illustrated hero and all-illustration contract passed');

for(const url of [...sitemap.matchAll(/<loc>https:\/\/www\.insuresprhealth\.co\.za\/(.*?)<\/loc>/g)]) {const file=(url[1]||'index')+'.html';const html=text(file);const details=[...html.matchAll(/<div class="editorial-faq-list">([\s\S]*?)<\/div><\/div>/g)];assert.ok(details.length>=1,file+' FAQ section');assert.equal((html.match(/<details name="[^"]+-faq">/g)||[]).length,5,file+' exactly five FAQ disclosures');}
