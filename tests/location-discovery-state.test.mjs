import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../assets/location-discovery.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../restaurants.html', import.meta.url), 'utf8');

function load(url, search, category) {
  const values = new Map([['ae_address', 'separate delivery address']]);
  let assigned;
  const handlers = {};
  const elements = {
    aeLocationArea: { value: '' },
    aeLocationBrowseForm: {
      querySelector: () => null,
      addEventListener: (event, fn) => { handlers[event] = fn; }
    },
    aeClearLocationBrowseArea: { addEventListener: (event, fn) => { handlers[event] = fn; } },
    aeLocationBrowseStatus: { dataset: {} },
    aeAreaContext: { hidden: true },
    search: { value: search }
  };
  const ctx = {
    URL, URLSearchParams, restaurants: [],
    aeNormalizeDiscoveryText: value => String(value).toLowerCase().trim(),
    window: { AE_DISH_CATEGORY: category, location: Object.assign(new URL(url), { assign: v => { assigned = new URL(v, url); } }) },
    localStorage: { setItem: (k,v) => values.set(k,v), getItem: k => values.get(k), removeItem: k => values.delete(k) },
    document: { readyState: 'complete', documentElement: { lang: 'en' }, getElementById: key => elements[key] ?? null }
  };
  runInNewContext(source,ctx);
  return { elements, handlers, values, get target() { return assigned; } };
}

test('restaurant search precedes the optional area filter and delivery address stays secondary', () => {
  assert.ok(html.indexOf('id="search"') < html.indexOf('id="aeAreaDisclosure"'));
  assert.ok(html.indexOf('id="restaurantGrid" class=') < html.indexOf('id="aeBrowseAreaTrigger"'));
  assert.match(html, /<details id="aeAreaDisclosure"[^>]*><summary>/);
  assert.match(html, /<label for="aeLocationArea"/);
  assert.equal((html.match(/id="aeBrowseAreaTrigger"/g) ?? []).length, 1);
});

test('applying an area keeps the active category and current search, not stale URL values', () => {
  const state = load('https://afghaneats.net/restaurants?c=afghan&q=old', 'Shah', 'kebab');
  state.elements.aeLocationArea.value = 'Gulha Circle';
  state.handlers.submit({ preventDefault() {} });
  assert.equal(state.target.searchParams.get('area'), 'Gulha Circle');
  assert.equal(state.target.searchParams.get('q'), 'Shah');
  assert.equal(state.target.searchParams.get('c'), 'kebab');
  assert.equal(state.values.get('ae_address'), 'separate delivery address');
});

test('clearing an area does not reapply removed browse filters or remove the delivery address', () => {
  const state = load('https://afghaneats.net/restaurants?area=Gulha&c=afghan&q=old', '', '');
  state.handlers.click();
  assert.equal(state.target.search, '');
  assert.equal(state.values.has('ae_browse_area'), false);
  assert.equal(state.values.get('ae_address'), 'separate delivery address');
});

test('the browsing-area message is hidden until an area is selected', () => {
  const empty = load('https://afghaneats.net/restaurants', '', undefined);
  const selected = load('https://afghaneats.net/restaurants?area=Gulha', '', undefined);
  assert.equal(empty.elements.aeAreaContext.hidden, true);
  assert.equal(selected.elements.aeAreaContext.hidden, false);
});

test('public and active menu prices spell out Afghani in Dari without changing English prices', () => {
  const app = readFileSync(new URL('../assets/app.js', import.meta.url), 'utf8');
  const menuPrice = app.slice(app.indexOf('function menuMoney'), app.indexOf('function publicMenuItemMarkup'));
  const i18n = { lang: 'fa', money: amount => '؋ ' + amount, t: () => 'price pending' };
  runInNewContext(menuPrice,i18n);
  assert.match(i18n.publicMenuPrice({ price: 150 }), /۱۵۰ افغانی/);
  assert.match(i18n.publicMenuPrice({ price_sizes: [150, 200] }), /۱۵۰ افغانی \/ ۲۰۰ افغانی/);
  i18n.lang = 'en';
  assert.equal(i18n.publicMenuPrice({ price: 150 }), '؋ 150');
  assert.match(app, /price>0\?menuMoney\(price\)/);
});
