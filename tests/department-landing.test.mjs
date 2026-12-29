import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const slugs = ['groceries', 'health-beauty', 'convenience', 'gifts', 'electronics', 'pet-supplies'];
const pages = Object.fromEntries(slugs.map(slug => [slug, read(`${slug}.html`)]));
const homepage = read('index.html');
const partnerPage = read('partner.html');
const cityScript = read('assets/cities.js');

test('each department has a complete bilingual, image-led landing page that remains closed to shoppers', () => {
  for (const slug of slugs) {
    const page = pages[slug];
    assert.match(page, /<body class="ae-premium premium-customer department-page">/, `${slug} uses the Afghan Eats site shell`);
    assert.match(page, new RegExp(`<link rel="canonical" href="https://afghaneats\\.net/${slug}">`), `${slug} has its canonical URL`);
    assert.match(page, new RegExp(`/assets/department-images/${slug}\\.jpg`), `${slug} uses its genuine category image`);
    assert.match(page, /Coming soon/);
    assert.match(page, /به‌زودی/);
    assert.match(page, /No public shops are listed yet/);
    assert.match(page, /Browsing is not open yet/);
    assert.match(page, /no retail order can be placed here/);
    assert.equal((page.match(/<article class="department-plan-card"/g) || []).length, 4);
    assert.equal((page.match(/class="department-hero"/g) || []).length, 1);
    assert.equal((page.match(/class="department-no-shops"/g) || []).length, 1);
    assert.doesNotMatch(page,/class="department-side-rail"/);
    for (let i=1; i<=4; i++) {
      const src=`assets/department-images/planned/${slug}-${i}.webp`;
      assert.ok(page.includes('/'+src),src);
      const bytes=readFileSync(new URL(src,root));
      assert.equal(bytes.toString('ascii',0,4),'RIFF',src);
      assert.equal(bytes.toString('ascii',8,12),'WEBP',src);
      assert.ok(bytes.length<35000,src);
    }
    assert.match(page, /Check application availability/);
    assert.doesNotMatch(page, /Applications are open|Apply as a shop owner/i, `${slug} does not presume its application gate is open`);
    const partnerTargets = [...page.matchAll(/href="(?:https:\/\/afghaneats\.net)?\/department-partner\.html([^\"]*)"/g)].map(match => match[1]);
    assert.ok(partnerTargets.length, `${slug} links business owners to the application availability page`);
    assert.ok(partnerTargets.every(query => query === `?department=${slug}`), `${slug} carries its selected department in every application link`);
    assert.match(page, /class="department-planned-title"/);
    assert.doesNotMatch(page, /\bAlcohol\b/i);
    assert.doesNotMatch(page, /fetch\s*\(|addToCart|data-product=|href="\/checkout"/i, `${slug} has no live shop or checkout behavior`);

    const peerNav = page.match(/<nav class="department-peer-nav"[\s\S]*?<\/nav>/)?.[0] ?? '';
    assert.match(peerNav, /href="\/restaurants"/);
    for (const peerSlug of slugs) assert.match(peerNav, new RegExp(`href="/${peerSlug}"`), `${slug} links to ${peerSlug} as a peer`);
    assert.equal((peerNav.match(/class="department-peer(?:\s|"|\[)/g) ?? []).length, 7, `${slug} has Restaurants plus six peer departments`);
  }
});

test('partner landing names Herat as the current service area without implying live delivery', () => {
  const kicker = partnerPage.match(/<span class="hero-kicker" data-service-area-paused="true">([\s\S]*?)<\/span><h1 class="en-copy"/)?.[1] ?? '';
  assert.match(kicker, /Current service area: Herat · Orders and delivery are paused/);
  assert.match(kicker, /ساحهٔ فعلی خدمات: هرات · ثبت سفارش و تحویل متوقف است/);
  assert.doesNotMatch(kicker, /Delivering across|Currently delivering/i);
  assert.match(cityScript, /kicker && kicker\.dataset\.serviceAreaPaused !== 'true'/);
});

test('homepage keeps all marketplace departments as peers and links each Coming soon tile', () => {
  const departmentNav = homepage.match(/<section id="departments"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(departmentNav, /<a [^>]*data-department="restaurants" href="\/restaurants"/);
  for (const slug of slugs) {
    assert.match(departmentNav, new RegExp(`<a [^>]*data-department="${slug}" href="/${slug}">`));
    assert.match(departmentNav, /Coming soon/);
    assert.doesNotMatch(departmentNav, new RegExp(`<button[^>]*data-department="${slug}"`));
  }
  assert.doesNotMatch(departmentNav, /data-department="alcohol"/i);
});

test('static route aliases and Render rewrites keep all six page URLs accessible', () => {
  const redirects = read('_redirects').split(/\r?\n/);
  const render = JSON.parse(read('render-static-config.json'));
  for (const slug of slugs) {
    assert.ok(redirects.includes(`/${slug} /${slug}.html 200`), `${slug} has a static redirect alias`);
    assert.ok(render.routes.some(route => route.type === 'rewrite' && route.source === `/${slug}` && route.destination === `/${slug}.html`), `${slug} has a Render rewrite`);
  }
});
test('coming-soon department pages are noindex, follow and excluded from the sitemap', () => {
  const sitemap = read('sitemap.xml');
  const sitemapUrls = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]));
  const departmentPages = readdirSync(root)
    .filter(name => name.endsWith('.html') && /class="[^"]*department-page/.test(read(name)))
    .sort();
  assert.deepEqual(departmentPages, slugs.map(slug => `${slug}.html`).sort(), 'only the six coming-soon department pages use the department landing shell');
  for (const slug of slugs) {
    assert.match(pages[slug], /<meta name="robots" content="noindex, follow">/, `${slug} is noindex, follow`);
    assert.ok(!sitemapUrls.has(`https://afghaneats.net/${slug}`), `${slug} is excluded from the sitemap`);
  }
});

test('department language toggle localizes accessible aria-label values', () => {
  let language = 'fa';
  const listenerMap = {};
  const labelElement = {
    dataset: { ariaEn: 'Marketplace departments', ariaFa: 'بخش‌های فروشگاه' },
    setAttribute(name, value) { this[name] = value; },
  };
  const button = {
    textContent: '',
    setAttribute(name, value) { this[name] = value; },
    addEventListener(name, listener) { listenerMap[name] = listener; },
  };
  const document = {
    documentElement: {},
    body: { classList: { toggle() {} } },
    querySelector(selector) { return selector === '[data-department-language]' ? button : null; },
    querySelectorAll() { return [labelElement]; },
  };
  const localStorage = {
    getItem() { return language; },
    setItem(key, value) { if (key === 'ae_lang') language = value; },
  };
  vm.runInNewContext(read('assets/department-landing.js'), { document, localStorage });
  assert.equal(document.documentElement.lang, 'fa');
  assert.equal(labelElement['aria-label'], 'بخش‌های فروشگاه');
  listenerMap.click();
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(labelElement['aria-label'], 'Marketplace departments');
});
