import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('assets/app.js');

test('partner benefits and application are separate, with clear pathways and individual terms', () => {
  const page = read('partner.html'), application=read('partner-application.html');
  assert.doesNotMatch(page, /8–12%|۸–۱۲٪/);
  assert.doesNotMatch(application, /8–12%|۸–۱۲٪/);
  assert.match(page, /Start your partnership/);
  assert.match(page, /href="\/partner-application"/);
  assert.doesNotMatch(page, /<form\b|id="apply"|id="partner-tracking"/);
  assert.match(application, /Commission terms are confirmed with each restaurant during onboarding/);
  assert.match(application, /href="\/partner-onboarding"/);
  assert.match(application, /id="apply"/);
  assert.match(application, /id="partner-tracking"/);
  assert.match(application, /<link rel="canonical" href="https:\/\/afghaneats\.net\/partner-application">/);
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

test('privacy deletion covers customers, rider applicants and approved riders; about/terms name the operator', () => {
  assert.match(read('privacy.html'), /Afghan Eats customers, rider applicants and approved riders may request/);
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

test('reviewed dish sources and advertised restaurant-card renditions exist', () => {
  const manifest = JSON.parse(read('data/menu-item-images.json'));
  const ctx = vm.createContext({URL, location:{origin:'https://afghaneats.net'}});
  const start = app.indexOf('function renditionSrcset(');
  const end = app.indexOf('function resilientImageMarkup(',start);
  vm.runInContext(app.slice(start,end),ctx);
  const srcs = new Set(Object.values(manifest.restaurants || {}).flatMap(r=>Object.values(r.items || {}).map(i=>i.src)));
  assert.equal(srcs.size,1000);
  for(const src of srcs){
    assert.ok(src.startsWith('/assets/') && src.endsWith('.webp'),src);
    assert.ok(existsSync(new URL('../'+src.slice(1),import.meta.url)),src);
    assert.equal(ctx.renditionSrcset(src),'','do not advertise nonexistent dish rendition: '+src);
  }
  const cardStart=app.indexOf('const RESTAURANT_CARD_ILLUSTRATIONS=');
  const cardEnd=app.indexOf(';',cardStart);
  const cards = new Set([...app.slice(cardStart,cardEnd).matchAll(/'([^']+\.webp)'/g)].map(m=>m[1]));
  assert.ok(cards.size>=16);
  for(const src of cards){
    const advertised=ctx.renditionSrcset(src).split(', ').map(part=>part.split(' ')[0]);
    assert.equal(advertised.length,2);
    for(const url of advertised)assert.ok(existsSync(new URL('../'+url.slice(1),import.meta.url)),url);
  }
});

test('dead Firebase dish photos are suppressed in code without mapping to generic photos', async () => {
  const {createRequire} = await import('node:module');
  const require = createRequire(import.meta.url);
  const {suppressMenuReferenceImages, fillMissingMenuIllustrations, isDeadFirebaseImageUrl} = require('../assets/menu-item-images.js');
  const dead = 'https://firebasestorage.googleapis.com/v0/b/balmy-cirrus-410322.firebasestorage.app/o/restaurants%2F8213b74f-3680-44c8-871a-783302bffbf5%2Fmenu_item%2F92f0ccd3-ca6e-4739-b4b5-4dfb57e729f8.webp?alt=media&token=x';
  assert.equal(isDeadFirebaseImageUrl(dead), true);
  assert.equal(isDeadFirebaseImageUrl('/assets/menu-item-images/x.webp'), false);
  const item = {id: 'unmapped-dish', name: 'Unmapped Dish', description: 'Grilled dish', price: 250, image_url: dead};
  const suppressed = suppressMenuReferenceImages({items: [item]}, '8213b74f-3680-44c8-871a-783302bffbf5', null);
  assert.equal(suppressed.items[0].image_url, '');
  assert.equal(suppressed.items[0]._menuSourceImageSuppressed, true);
  assert.equal(suppressed.items[0].price, 250);
  assert.equal(suppressed.items[0].description, 'Grilled dish');
  assert.equal(item.image_url, dead, 'live item data must not be mutated');
  const filled = fillMissingMenuIllustrations(suppressed);
  assert.strictEqual(filled.items[0], suppressed.items[0], 'suppressed dead-Firebase dish must stay on the neutral placeholder, not a generic illustration');
  assert.equal(filled.items[0].image_url, '');
  assert.equal(filled.items[0]._menuImagePresentation, undefined);
  const src = read('assets/menu-item-images.js');
  assert.match(src, /firebasestorage\.googleapis\.com/);
  assert.match(src, /_deadFirebaseDishImageSuppressed/);
  assert.match(app, /!isDeadFirebaseMediaUrl\(value\)/, 'resilient markup must not emit dead Firebase img sources');
});

test('Darbar price-pending field-visit note is shown in Dari in Dari mode only', () => {
  const ctx = vm.createContext({lang: 'fa', URL, location: {origin: 'https://afghaneats.net'}});
  const start = app.indexOf("const PRICE_PENDING_FIELD_VISIT_EN=");
  const end = app.indexOf('function dishConfirmedDetailsMarkup(', start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext([
    app.slice(start, end),
    'globalThis.__t = {displayItemDescription, displayItemDescriptionIsTranslatedFallback};'
  ].join('\n'), ctx);
  const pending = {description: 'Price to be confirmed via field visit.', description_dari: null};
  assert.equal(ctx.__t.displayItemDescription(pending), 'قیمت پس از بررسی حضوری تأیید می‌شود.');
  assert.equal(ctx.__t.displayItemDescriptionIsTranslatedFallback(pending), true);
  assert.equal(ctx.__t.displayItemDescription({...pending, description_dari: 'توضیح دری موجود'}), 'توضیح دری موجود');
  assert.equal(ctx.__t.displayItemDescription({description: 'Grilled kebab with rice'}), 'Grilled kebab with rice');
  assert.equal(ctx.__t.displayItemDescriptionIsTranslatedFallback({description: 'Grilled kebab with rice'}), false);
  const en = vm.createContext({lang: 'en', URL, location: {origin: 'https://afghaneats.net'}});
  vm.runInContext([app.slice(start, end), ';globalThis.__t = displayItemDescription;'].join('\n'), en);
  assert.equal(en.__t(pending), 'Price to be confirmed via field visit.');
  assert.match(app, /desc=displayItemDescription\(it\)/);
  assert.equal((app.match(/desc=displayItemDescription\(it\)/g) || []).length, 2);
  assert.doesNotMatch(read('data/menu-item-images.json'), /قیمت پس از بررسی حضوری تأیید می‌شود/);
});
