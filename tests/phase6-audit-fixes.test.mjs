import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('assets/app.js');

test('partner page no longer states a bare commission percentage and explains both paths', () => {
  const page = read('partner.html');
  assert.doesNotMatch(page, /8–12%/);
  assert.doesNotMatch(page, /۸–۱۲٪/);
  assert.match(page, /Commission terms are confirmed with each restaurant during onboarding/);
  assert.match(page, /Start guided onboarding/);
  assert.match(page, /href="\/partner-onboarding"/);
  assert.match(page, /id="apply"/);
  assert.match(page, /<link rel="canonical" href="https:\/\/afghaneats\.net\/partner">/);
});

test('checkout and status pages carry canonical and OG metadata', () => {
  const checkout = read('checkout.html');
  assert.match(checkout, /<link rel="canonical" href="https:\/\/afghaneats\.net\/checkout">/);
  assert.match(checkout, /property="og:url" content="https:\/\/afghaneats\.net\/checkout"/);
  assert.match(checkout, /name="robots" content="noindex,follow"/);
  const status = read('status.html');
  assert.match(status, /<title>Service status \| Afghan Eats<\/title>/);
  assert.match(status, /<link rel="canonical" href="https:\/\/afghaneats\.net\/status">/);
  assert.match(status, /Consumer ordering is paused site-wide/);
  assert.match(status, /does not place an order while ordering is paused/);
});

test('status route is wired in redirects, Render config and sitemap', () => {
  assert.match(read('_redirects'), /^\/status \/status\.html 200$/m);
  const cfg = JSON.parse(read('render-static-config.json'));
  assert.ok(cfg.routes.some(r => r.source === '/status' && r.destination === '/status.html'));
  assert.match(read('sitemap.xml'), /<loc>https:\/\/afghaneats\.net\/status<\/loc>/);
});

test('restaurant.html static head no longer pins a generic canonical (JS sets ?id URL)', () => {
  const page = read('restaurant.html');
  assert.doesNotMatch(page, /<link rel="canonical" href="https:\/\/afghaneats\.net\/restaurant">/);
  assert.doesNotMatch(page, /property="og:url" content="https:\/\/afghaneats\.net\/restaurant"/);
  assert.match(app, /restaurant\?id=/);
});

test('dead Firebase media is suppressed instead of requested', () => {
  assert.match(app, /firebasestorage\.googleapis\.com/);
  assert.match(app, /isDeadFirebaseMediaUrl/);
  const hero = read('assets/hero-carousel.js');
  assert.match(hero, /firebasestorage\.googleapis\.com/);
});

test('menu-pending label uses backend count so API menus are not mislabeled', () => {
  assert.match(app, /function isMenuPendingRestaurant\(r\)\{const items=/);
  assert.match(app, /public_menu_item_count/);
  assert.match(app, /menuPending/);
  const ctx = vm.createContext({lang: 'en', URL, location: {origin: 'https://afghaneats.net'}});
  vm.runInContext([
    app.slice(app.indexOf('function hasPricedMenuItems('), app.indexOf('function listingLabel(')),
    'globalThis.__t = {isMenuPendingRestaurant, hasPricedMenuItems};'
  ].join('\n'), ctx);
  const pending = ctx.__t.isMenuPendingRestaurant;
  assert.equal(pending({_items: [], public_menu_item_count: 74}), false); // Shah: API menu exists
  assert.equal(pending({_items: [], public_menu_item_count: 0}), true); // static empty listing
  assert.equal(pending({_items: [{price: 0}], public_menu_item_count: 0}), true); // Qoqnoos: unpriced, backend count 0
  assert.equal(pending({_items: [{price: 100}], public_menu_item_count: 1}), false);
  assert.equal(pending({_items: [{price: 100}], public_menu_item_count: 80}), false); // partial seed, full API menu
});

test('pipe-combined category names split per language', () => {
  const ctx = vm.createContext({lang: 'fa', URL, location: {origin: 'https://afghaneats.net'}});
  const start = app.indexOf('function categoryDisplayName(');
  const end = app.indexOf('function browseAddButton(', start);
  vm.runInContext([
    'const CATEGORY_FA = {};',
    app.slice(start, end),
    'globalThis.__t = categoryDisplayName;'
  ].join('\n'), ctx);
  assert.equal(ctx.__t({name: 'Kabab | کباب'}), 'کباب');
  assert.equal(ctx.__t({name: 'Kabab | کباب', name_dari: 'کباب مخصوص'}), 'کباب مخصوص');
});

test('dish search never calls the removed /api/dishes route', () => {
  const src = read('assets/dish-search.js');
  assert.doesNotMatch(src, /api\/dishes/);
  assert.match(src, /Price needs confirmation/);
  assert.match(src, /قیمت در حال تأیید است/);
});

test('sort options that do nothing are disabled and labeled Coming soon', () => {
  const page = read('restaurants.html');
  for (const value of ['rating', 'fastest', 'min-order', 'fee']) {
    assert.match(page, new RegExp(`<option[^>]*value="${value}"[^>]*disabled`));
  }
  assert.match(read('assets/experience-v43.js'), /Reviews — Coming soon/);
});

test('unsourced hero ratings are hidden', () => {
  const src = read('assets/experience-v43.js');
  assert.match(src, /total_reviews/);
  assert.match(src, /source_label/);
});

test('groceries follows the shared department browse pattern', () => {
  const page = read('groceries.html');
  assert.match(page, /class="department-browse-layout"/);
  assert.match(page, /Browsing is not open yet/);
  assert.match(page, /department-partner\.html\?department=groceries/);
  assert.equal((page.match(/<article class="department-plan-card"/g) || []).length, 4);
});

test('department application page copy matches live gate reality', () => {
  const page = read('department-partner.html');
  assert.doesNotMatch(page, /Applications remain unavailable until a selected department gate is confirmed open/);
  assert.match(page, /public shop listings and ordering are not open yet/);
  const js = read('assets/department-partner.js');
  assert.match(js, /public listings and ordering are not open yet/);
});

test('privacy deletion covers customers and riders; about/terms name the operator', () => {
  assert.match(read('privacy.html'), /Afghan Eats customers and approved riders may request/);
  assert.match(read('about.html'), /Afghan Eats is operated by the Afghan Eats team in Herat, Afghanistan/);
  assert.match(read('terms.html'), /Afghan Eats is operated by the Afghan Eats team in Herat, Afghanistan/);
});

test('organizations RFQ form composes a mailto without a backend endpoint', () => {
  const page = read('organizations/index.html');
  assert.match(page, /<form id="ae-org-rfq-form"/);
  assert.match(page, /mailto:support@afghaneats\.net\?subject=/);
  assert.match(page, /data-rfq-label="Organization"/);
  assert.doesNotMatch(page, /no web form is submitted/i);
  assert.doesNotMatch(page, /trust\.supportCreate/);
});

test('768w renditions exist for manifest dish photos and card illustrations', () => {
  const manifest = JSON.parse(read('data/menu-item-images.json'));
  const srcs = new Set();
  for (const rv of Object.values(manifest.restaurants || {})) {
    for (const iv of Object.values(rv.items || {})) if (iv.src) srcs.add(iv.src);
  }
  let checked = 0;
  for (const src of srcs) {
    if (!src.startsWith('/assets/') || !src.endsWith('.webp')) continue;
    assert.ok(existsSync(new URL('../' + src.slice(1).replace(/\.webp$/, '-768.webp'), import.meta.url)), `missing rendition for ${src}`);
    checked++;
  }
  assert.ok(checked >= 200, `expected 200+ renditions checked, got ${checked}`);
  assert.match(app, /renditionSrcset/);
  assert.match(app, /768w/);
});
