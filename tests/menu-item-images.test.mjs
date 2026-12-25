import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {existsSync, readFileSync} from 'node:fs';

const require = createRequire(import.meta.url);
const {
  applyMenuItemImages, imageLabelMarkup, imagePath, imageFingerprint,
  classifyMenuIllustration, fillMissingMenuIllustrations, servingCardMarkup,
} = require('../assets/menu-item-images.js');
const script = readFileSync('assets/menu-item-images.js', 'utf8');
const app = readFileSync('assets/app.js', 'utf8');
const poster = '/assets/menu-item-images/demo-poster.webp';
const photo = '/assets/menu-item-images/demo-photo.webp';

function mapping(extra = {}) {
  return {
    version: 1,
    restaurants: {
      'restaurant-exact': {
        name: 'Test Restaurant',
        items: {
          'item-exact': {
            item_name: 'Kabuli Pulao',
            kind: 'original',
            src: photo,
            source_url: 'https://example.com/dish',
            source_label: 'Restaurant Instagram',
            expected_image_url: poster,
            ...extra,
          },
        },
      },
    },
  };
}

function rendererContext({fetchImpl = async () => ({ok: true, json: async () => mapping()}), menu = {categories: [{id: 'cat'}], items: [{id: 'item-exact', name: 'Kabuli Pulao', description: 'The image is the original menu page, not an individual dish photo.', image_url: poster, price: 100, is_available: true}]} } = {}) {
  const listeners = [];
  const context = {
    console: {warn() {}},
    fetch: fetchImpl,
    AbortController,
    URL,
    setTimeout,
    clearTimeout,
    lang: 'en',
    esc: (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;'),
    money: (value) => `؋ ${value}`,
    t: (key) => key,
    resilientImageMarkup: (value) => value ? `<img src="${value}"><div class="premium-menu-placeholder media-fallback" hidden>Photo not added</div>` : '<div class="premium-menu-placeholder media-fallback">Photo not added</div>',
    publicMenuPrice: () => '؋ 100',
    document: {addEventListener: (...args) => listeners.push(args)},
    listeners,
    getMenu: async () => menu,
  };
  context.globalThis = context;
  const menuMoneyStart = app.indexOf('function menuMoney(');
  const menuMoneyEnd = app.indexOf('function publicMenuPrice(', menuMoneyStart);
  vm.runInNewContext(app.slice(menuMoneyStart, menuMoneyEnd), context);
  const partnerStart = app.indexOf('function orderingAvailable(');
  const partnerEnd = app.indexOf('function applyLang(', partnerStart);
  assert.ok(partnerStart >= 0 && partnerEnd > partnerStart);
  vm.runInNewContext(app.slice(partnerStart, partnerEnd), context);
  const helpersStart = app.indexOf('function itemPriceConfirmed(');
  const helpersEnd = app.indexOf('function publicMenuItemMarkup(', helpersStart);
  assert.ok(helpersStart >= 0 && helpersEnd > helpersStart);
  vm.runInNewContext(app.slice(helpersStart, helpersEnd), context);
  const start = app.indexOf('function publicMenuItemMarkup(');
  const end = app.indexOf('async function initRestaurantPage()', start);
  assert.ok(start >= 0 && end > start);
  vm.runInNewContext(app.slice(start, end).replace(/function directoryContactMarkup\([\s\S]*$/, ''), context);
  const menuStart = app.indexOf('function menuItemMarkup(');
  const menuEnd = app.indexOf('async function initRestaurantPage()', menuStart);
  vm.runInNewContext(app.slice(menuStart, menuEnd), context);
  const previewPublicMarkup = context.publicMenuItemMarkup;
  context.publicMenuItemMarkup = function publicMenuItemMarkupWithPreviewAvailability(item) {
    const markup = previewPublicMarkup(item);
    if (item?.is_available !== false) return markup;
    return markup
      .replace('class="menu-item public-menu-item premium-menu-card"', 'class="menu-item public-menu-item premium-menu-card menu-item-unavailable"')
      .replace('</div></article>', '<span class="ae-soldout">Temporarily unavailable</span></div></article>');
  };
  vm.runInNewContext(script, context);
  return context;
}

test('mapping requires exact restaurant ID, item ID, item name, and expected image baseline', () => {
  const original = {id: 'item-exact', name: 'Kabuli Pulao', image_url: poster, is_available: false};
  const menu = {categories: [{id: 'cat'}], items: [original]};
  assert.equal(applyMenuItemImages(menu, 'restaurant-wrong', mapping()), menu);
  assert.equal(applyMenuItemImages(menu, 'restaurant-exact', mapping({item_name: 'Kabuli Pulao (large)'})), menu);
  assert.equal(applyMenuItemImages(menu, 'restaurant-exact', mapping({expected_image_url: '/new-owner-photo.webp'})), menu);
  assert.equal(original.image_url, poster);
});

test('opaque URL fingerprint protects a same-path owner photo update without storing its query', () => {
  const oldUrl = 'https://cdn.example.com/menu/dish.jpg?v=baseline';
  const manifest = mapping();
  const entry = manifest.restaurants['restaurant-exact'].items['item-exact'];
  delete entry.expected_image_url;
  entry.expected_image_path = imagePath(oldUrl);
  entry.expected_image_fingerprint = imageFingerprint(oldUrl);
  const oldItem = {id: 'item-exact', name: 'Kabuli Pulao', image_url: oldUrl};
  const applied = applyMenuItemImages({items: [oldItem]}, 'restaurant-exact', manifest);
  assert.equal(applied.items[0].image_url, photo);
  const updatedItem = {...oldItem, image_url: 'https://cdn.example.com/menu/dish.jpg?v=owner-upload'};
  const updatedMenu = {items: [updatedItem]};
  assert.strictEqual(applyMenuItemImages(updatedMenu, 'restaurant-exact', manifest), updatedMenu);
  assert.equal(updatedItem.image_url, 'https://cdn.example.com/menu/dish.jpg?v=owner-upload');
  assert.match(entry.expected_image_fingerprint, /^[a-f0-9]{16}$/);
  assert.doesNotMatch(JSON.stringify(manifest), /\?v=baseline/);
});

test('image merge preserves all source rows, category data, availability, price, and text', () => {
  const original = {id: 'item-exact', name: 'Kabuli Pulao', description: 'Rice', image_url: poster, is_available: false, is_popular: true, price: 300, sort_order: 9};
  const other = {id: 'other', name: 'Mantu', image_url: '', is_available: true, price: 100};
  const menu = {categories: [{id: 'cat', name: 'Main'}], items: [original, other]};
  const result = applyMenuItemImages(menu, 'restaurant-exact', mapping());
  assert.notEqual(result, menu);
  assert.equal(result.items.length, menu.items.length);
  assert.deepEqual(result.categories, menu.categories);
  assert.strictEqual(result.items[1], other);
  assert.equal(result.items[0].image_url, photo);
  assert.equal(result.items[0]._menuImagePresentation.kind, 'original');
  for (const field of ['id', 'name', 'description', 'is_available', 'is_popular', 'price', 'sort_order']) {
    assert.equal(result.items[0][field], original[field], `${field} must not change`);
  }
  assert.equal(original.image_url, poster);
  assert.equal(original._menuImagePresentation, undefined);
});

test('new live rows with no image receive a relevant local illustration, with no source mutation', () => {
  const item = {id: 'new-live-item', name: 'Ashak', image_url: '', description: 'A traditional dumpling', is_available: false, price: 250};
  const source = {categories: [{id: 'dumplings', name: 'Afghan'}], items: [item]};
  const result = fillMissingMenuIllustrations(source);
  assert.notStrictEqual(result, source);
  assert.equal(result.items[0].image_url, '/assets/menu-item-images/mantu-dumplings.webp');
  assert.equal(result.items[0]._menuImagePresentation.kind, 'illustration');
  assert.equal(result.items[0].description, item.description);
  assert.equal(item.image_url, '');
  assert.equal(item.price, 250);
});

test('manifest kind controls image labels while source metadata remains in the data', () => {
  const original = applyMenuItemImages({items: [{id: 'item-exact', name: 'Kabuli Pulao', image_url: poster}]}, 'restaurant-exact', mapping());
  assert.equal(original.items[0].image_url, photo);
  assert.equal(original.items[0]._menuImagePresentation.kind, 'original');
  assert.equal(original.items[0]._menuImagePresentation.source_url, 'https://example.com/dish');
  assert.equal(original.items[0]._menuImagePresentation.source_label, 'Restaurant Instagram');
  assert.equal(imageLabelMarkup(original.items[0]._menuImagePresentation), '');
  assert.doesNotMatch(imageLabelMarkup(original.items[0]._menuImagePresentation), /Photo source|https:\/\/example\.com\/dish/);
  const illustration = applyMenuItemImages({items: [{id: 'item-exact', name: 'Kabuli Pulao', image_url: poster}]}, 'restaurant-exact', mapping({kind: 'illustration'}));
  const presentation = illustration.items[0]._menuImagePresentation;
  const dari = imageLabelMarkup(presentation, 'fa');
  assert.equal(dari, '');
  assert.doesNotMatch(dari, /Illustration/);
  const label = imageLabelMarkup(presentation, 'en');
  assert.equal(label, '');
  assert.doesNotMatch(label, /تصویر نمونه|Illustration|data-menu-image-label/);
  assert.equal((label.match(/data-menu-image-label/g) || []).length, 0);
});

test('dish illustration classifier selects specific food assets and a safe fallback', () => {
  assert.equal(classifyMenuIllustration({name: 'Special Pizza'}), '/assets/menu-item-images/generic-pizza.webp');
  assert.equal(classifyMenuIllustration({name: 'Chicken Wings'}), '/assets/menu-item-images/chicken-wings.webp');
  assert.equal(classifyMenuIllustration({name: 'Qabili with Lamb'}), '/assets/menu-item-images/qabuli-rice.webp');
  assert.equal(classifyMenuIllustration({name: 'Unrecognized dish'}), '/assets/menu-item-images/generic-stew.webp');
});

test('failed mapped image leaves a useful card and hides its image labels', async () => {
  const ctx = rendererContext();
  const menu = await ctx.getMenu({id: 'restaurant-exact'});
  const item = menu.items[0];
  const markup = ctx.menuItemMarkup(item, {id: 'restaurant-exact'});
  assert.match(markup, /data-menu-image-src/);
  assert.match(markup, /premium-menu-placeholder media-fallback/);
  assert.doesNotMatch(markup, /data-menu-image-label/);
  let hidden = false;
  const event = {target: {
    hasAttribute: (name) => name === 'data-menu-image-src',
    closest: () => ({querySelectorAll: () => [{set hidden(value) { hidden = value; }}]}),
  }};
  ctx.listeners.find(([type]) => type === 'error')[1](event);
  assert.equal(hidden, true);
  assert.match(markup, /premium-menu-placeholder/);
});

test('replaced-image provenance is suppressed only in markup, never in live item data', async () => {
  const original = {id: 'item-exact', name: 'Kabuli Pulao', description: 'The image is the original menu page, not an individual dish photo. A fragrant rice dish.', image_url: poster, price: 100};
  const ctx = rendererContext({menu: {items: [original]}, fetchImpl: async () => ({ok: true, json: async () => mapping({kind: 'illustration'})})});
  const menu = await ctx.getMenu({id: 'restaurant-exact'});
  const markup = ctx.menuItemMarkup(menu.items[0], {id: 'restaurant-exact'});
  assert.doesNotMatch(markup, /original menu page, not an individual dish photo/i);
  assert.match(markup, /A fragrant rice dish/);
  assert.doesNotMatch(markup, />Illustration</);
  assert.doesNotMatch(markup, /data-menu-image-label/);
  assert.equal(original.description, 'The image is the original menu page, not an individual dish photo. A fragrant rice dish.');
});

test('unavailable browse menu items stay browse-only with no Add button or cart controls', async () => {
  const ctx = rendererContext();
  const browse = await ctx.getMenu({id: 'restaurant-exact', _browse_menu_preview: true});
  const unavailable = {...browse.items[0], is_available: false};
  const publicMarkup = ctx.publicMenuItemMarkup(unavailable);
  assert.doesNotMatch(publicMarkup, /<button|Add|openItem/);
  assert.match(publicMarkup, /menu-item-unavailable/);
  assert.doesNotMatch(publicMarkup, /cart|checkout/i);
  const regularMarkup = ctx.menuItemMarkup(unavailable, {id: 'restaurant-exact'});
  assert.match(regularMarkup, /<button[^>]*disabled/);
  assert.match(regularMarkup, /Temporarily unavailable/);
});

test('manifest failure still hides a known menu poster and uses an illustration without mutating live data', async () => {
  const item = {id: 'item-exact', name: 'Kabuli Pulao', image_url: poster, is_available: false, price: 300, description: '1 kg. The image is the original menu page, not an individual dish photo.'};
  const source = {items: [item]};
  const ctx = rendererContext({menu: source, fetchImpl: async () => {throw new Error('offline');}});
  const result = await ctx.getMenu({id: 'restaurant-exact'});
  assert.notStrictEqual(result, source);
  assert.equal(result.items[0].image_url, '/assets/menu-item-images/qabuli-rice.webp');
  assert.equal(result.items[0]._menuImagePresentation.kind, 'illustration');
  assert.equal(result.items[0].is_available, false);
  assert.equal(result.items[0].price, 300);
  assert.equal(item.image_url, poster);
  assert.doesNotMatch(ctx.publicMenuItemMarkup(result.items[0]), />Illustration</);
  assert.doesNotMatch(ctx.publicMenuItemMarkup(result.items[0]), /data-menu-image-label/);
  assert.match(ctx.publicMenuItemMarkup(result.items[0]), /1 kg/);
  assert.doesNotMatch(ctx.publicMenuItemMarkup(result.items[0]), /original menu page/);
});

test('known posters on newly added rows are illustrated, while a later owner photo still wins', async () => {
  const description = 'The image is the original menu page, not an individual dish photo.';
  const changed = {id: 'item-exact', name: 'Kabuli Pulao', image_url: '/uploads/new-owner-photo.webp', description};
  const added = {id: 'new-live-item', name: 'Ashak', image_url: poster, description, is_available: false};
  const ctx = rendererContext({menu: {items: [changed, added]}});
  const result = await ctx.getMenu({id: 'restaurant-exact'});
  assert.strictEqual(result.items[0], changed);
  assert.equal(result.items[0].image_url, '/uploads/new-owner-photo.webp');
  assert.equal(result.items[1].image_url, '/assets/menu-item-images/mantu-dumplings.webp');
  assert.equal(result.items[1]._menuImagePresentation.kind, 'illustration');
  assert.equal(added.image_url, poster);
});

test('published manifest and sanitized audit cover all current restaurants and every menu item', () => {
  const manifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));
  const audit = JSON.parse(readFileSync('tests/fixtures/current-menu-image-audit.json', 'utf8'));
  const serialized = JSON.stringify(manifest);
  assert.equal(Object.keys(manifest.restaurants).length, 27);
  assert.equal(audit.restaurants.length, 27);
  const auditItems = audit.restaurants.flatMap((restaurant) => restaurant.items.map((item) => ({...item, restaurantId: restaurant.id})));
  assert.equal(auditItems.length, 1094);
  const states = auditItems.reduce((acc, item) => (acc[item.image_state] = (acc[item.image_state] || 0) + 1, acc), {});
  assert.deepEqual(states, {missing: 562, 'replaced-menu-image': 303, 'preserved-live-photo': 35, 'replaced-reference': 177, 'replaced-directory-photo': 17});
  const kinds = {original: 0, illustration: 0};
  const checkedAssets = new Set();
  let testedMissingImages = 0;
  for (const restaurantAudit of audit.restaurants) {
    const restaurant = manifest.restaurants[restaurantAudit.id];
    assert.ok(restaurant, `Missing current restaurant ${restaurantAudit.name}`);
    const sourceItems = [];
    const expectedMappedIds = new Set();
    for (const item of restaurantAudit.items) {
      const entry = restaurant.items[item.id];
      if (item.image_state === 'preserved-live-photo') {
        assert.equal(entry, undefined, `${item.name} must keep its genuine uploaded photo`);
        const ownerPhoto = {id: item.id, name: item.name, image_url: '/uploads/owner-photo.webp'};
        const ownerMenu = {items: [ownerPhoto]};
        assert.strictEqual(applyMenuItemImages(ownerMenu, restaurantAudit.id, manifest), ownerMenu);
        continue;
      }
      assert.ok(entry, `Missing menu image mapping: ${restaurantAudit.name} / ${item.name}`);
      assert.equal(entry.item_name, item.name);
      assert.equal(entry.kind, item.presentation_kind);
      assert.ok(['original', 'illustration'].includes(entry.kind));
      assert.ok(Object.prototype.hasOwnProperty.call(entry, 'expected_image_path'));
      assert.doesNotMatch(entry.expected_image_path, /[?#]/);
      assert.equal(Object.prototype.hasOwnProperty.call(entry, 'expected_image_url'), false);
      kinds[entry.kind] += 1;
      expectedMappedIds.add(item.id);
      if (item.image_state === 'missing') {
        assert.equal(entry.expected_image_path, '');
        assert.equal(Object.prototype.hasOwnProperty.call(entry, 'expected_image_fingerprint'), false);
        sourceItems.push({id: item.id, name: item.name, image_url: '', is_available: false, is_popular: true, price: 317, category_id: 'preserved-category', description: 'Preserved live description', sort_order: 17});
        testedMissingImages += 1;
      } else {
        assert.ok(entry.expected_image_path.startsWith('/'));
        assert.match(entry.expected_image_fingerprint, /^[a-f0-9]{16}$/);
      }
      if (entry.kind === 'original' && item.id === '21d55abc-2eff-4b80-aebc-e21e4500e926') assert.equal(entry.source_url, '');
      else if (entry.kind === 'original') assert.match(entry.source_url, /^https:\/\//);
      assert.doesNotMatch(JSON.stringify(entry), /[?&]token=/i);
      if (!checkedAssets.has(entry.src)) {
        assert.ok(existsSync('.' + entry.src), `Required menu image missing: ${entry.src}`);
        const bytes = readFileSync('.' + entry.src);
        assert.ok(bytes.length > 1024, entry.src);
        if (entry.src.endsWith('.webp')) {
          assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
          assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
        } else {
          assert.deepEqual([...bytes.subarray(0, 2)], [0xff, 0xd8], `Expected JPEG: ${entry.src}`);
        }
        checkedAssets.add(entry.src);
      }
    }
    assert.deepEqual(Object.keys(restaurant.items).sort(), [...expectedMappedIds].sort());
    if (sourceItems.length) {
      const live = {categories: [{id: 'preserved-category'}], items: sourceItems};
      const before = structuredClone(live);
      const result = applyMenuItemImages(live, restaurantAudit.id, manifest);
      assert.equal(result.items.length, before.items.length);
      assert.deepEqual(live, before);
      assert.strictEqual(result.categories, live.categories);
      result.items.forEach((item, index) => {
        const {image_url, _menuImagePresentation, ...unchanged} = item;
        const {image_url: previousImage, ...original} = before.items[index];
        assert.deepEqual(unchanged, original);
        assert.equal(item.is_available, false);
        assert.equal(item._menuImagePresentation.kind, restaurant.items[item.id].kind);
        assert.equal(item.image_url, restaurant.items[item.id].src);
      });
    }
  }
  assert.deepEqual(kinds, {original: 2, illustration: 1057});
  assert.equal(testedMissingImages, 562);
  assert.equal(checkedAssets.size, 891);
  assert.doesNotMatch(serialized, /[?&]token=/i);
});

test('promotional poster assets are replaced by relevant labeled illustrations', () => {
  const manifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));
  const audit = JSON.parse(readFileSync('tests/fixtures/current-menu-image-audit.json', 'utf8'));
  const replacements = [
    ['Food Box Restaurant', 'Food Box Special Pizza (Small)', 'food-box-food-box-special-pizza-small.webp'],
    ['Food Box Restaurant', 'Food Box Special Pizza (Medium)', 'food-box-food-box-special-pizza-medium.webp'],
    ['Food Box Restaurant', 'Food Box Special Pizza (Large)', 'food-box-food-box-special-pizza-large.webp'],
    ['Food Box Restaurant', 'Kabuli Biryani', 'food-box-kabuli-biryani.webp'],
    ['Food Box Restaurant', 'Arabic Tray for Two', 'food-box-arabic-tray-for-two.webp'],
    ['Parmis Restaurant', 'Parmis Special Pizza (Big)', 'parmis-parmis-special-pizza-big.webp'],
  ];
  const removedPosterFiles = [
    'food-box-restaurant-food-box-special-pizza-small-1e301dbd.jpg',
    'food-box-restaurant-kabuli-biryani-e52dba4a.jpg',
    'food-box-restaurant-arabic-tray-for-two-b7bff281.jpg',
    'parmis-restaurant-parmis-special-pizza-big-1b793f27.jpg',
  ];
  for (const [restaurantName, itemName, imageFile] of replacements) {
    const restaurant = audit.restaurants.find((row) => row.name === restaurantName);
    const item = restaurant?.items.find((row) => row.name === itemName);
    assert.ok(item, `Missing audit row: ${restaurantName} / ${itemName}`);
    const entry = manifest.restaurants[restaurant.id].items[item.id];
    assert.equal(entry.kind, 'illustration');
    assert.equal(entry.src, `/assets/menu-item-images/${imageFile}`);
    assert.equal(entry.source_url, '');
    assert.equal(entry.source_label, 'AI-generated illustration; not an actual restaurant photo');
    const label = imageLabelMarkup({kind: entry.kind, source_url: entry.source_url, source_label: entry.source_label});
    assert.equal(label, '');
    assert.equal((label.match(/data-menu-image-label/g) || []).length, 0);
  }
  for (const filename of removedPosterFiles) {
    assert.equal(existsSync(`assets/menu-item-images/${filename}`), false);
    assert.equal(JSON.stringify(manifest).includes(filename), false);
  }
});

test('Parmis branded cutouts render without image labels and display without a size gate', async () => {
  const manifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));
  const id = '8213b74f-3680-44c8-871a-783302bffbf5';
  const entries = Object.entries(manifest.restaurants[id].items);
  const generated = entries.filter(([, entry]) => entry.kind === 'illustration');
  assert.equal(generated.length, 87);
  const hd = generated.filter(([, entry]) => entry.src.startsWith('/assets/menu-item-images/hd/'));
  assert.equal(hd.length, 4);
  assert.equal(new Set(generated.map(([, entry]) => entry.src)).size, generated.length);
  for (const [, entry] of generated) {
    assert.match(entry.src, /^\/assets\/menu-item-images\/(?:hd\/)?parmis-.*\.webp$/);
  }

  const [itemId, sample] = generated.find(([, entry]) => !entry.src.startsWith('/assets/menu-item-images/hd/'));
  const menu = {items: [{id: itemId, name: sample.item_name, image_url: null}]};
  const ctx = rendererContext({menu, fetchImpl: async () => ({ok: true, json: async () => manifest})});
  const result = await ctx.getMenu({id});
  assert.equal(result.items[0].image_url, sample.src);
  const english = ctx.publicMenuItemMarkup(result.items[0]);
  assert.match(english, /data-branded-cutout/);
  assert.match(english, /data-menu-photo="true"/);
  assert.doesNotMatch(english, /data-media-min-width|data-media-min-height|visibility:hidden/);
  assert.doesNotMatch(english, />Illustration</);
  assert.doesNotMatch(english, /data-menu-image-label/);
  assert.doesNotMatch(english, /AI-generated|Chicken option shown/);
  ctx.lang = 'fa';
  const dari = ctx.publicMenuItemMarkup(result.items[0]);
  assert.doesNotMatch(dari, />تصویر نمونه</);
  assert.doesNotMatch(dari, /data-menu-image-label/);
  assert.doesNotMatch(dari, /هوش مصنوعی/);

  const [hdItemId, hdSample] = hd[0];
  const hdMenu = {items: [{id: hdItemId, name: hdSample.item_name, image_url: null}]};
  const hdCtx = rendererContext({menu: hdMenu, fetchImpl: async () => ({ok: true, json: async () => manifest})});
  const hdResult = await hdCtx.getMenu({id});
  const hdMarkup = hdCtx.publicMenuItemMarkup(hdResult.items[0]);
  assert.match(hdMarkup, /data-menu-photo="true"/);
  assert.doesNotMatch(hdMarkup, /data-media-min-width|data-media-min-height|visibility:hidden/);
  assert.doesNotMatch(hdMarkup, /data-branded-cutout/);
});

test('Shah keeps exact 74-item baseline and renders displayed imagery without labels', async () => {
  const manifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));
  const expected = JSON.parse(readFileSync('tests/fixtures/shah-menu-items.json', 'utf8'));
  const restaurant = manifest.restaurants['shah-restaurant-herat'];
  assert.equal(restaurant.name, 'Shah Restaurant Herat');
  assert.equal(Object.keys(restaurant.items).length, 74);
  assert.deepEqual(Object.keys(restaurant.items).sort(), expected.map((item) => item.id).sort());
  for (const item of expected) {
    const entry = restaurant.items[item.id];
    assert.equal(entry.item_name, item.name);
    assert.equal(entry.expected_image_path, imagePath(item.image_url));
    assert.equal(entry.kind, 'illustration');
    assert.equal(entry.source_url, '');
    assert.equal(entry.source_label, item.id === 'shah-chicken-fingers' ? '' : 'AI-generated illustration; not an actual restaurant photo');
    if (item.id === 'shah-chicken-fingers') {
      assert.equal(entry.src, '/assets/menu-item-images/hd/shah-restaurant-herat-chicken-fingers.webp');
    }
  }

  const liveMenu = {categories: [{id: 'shah-kebab'}], items: expected.map((item) => ({
    ...item, image_url: item.image_url, is_available: false, is_popular: true, price: 321,
  }))};
  const ctx = rendererContext({menu: liveMenu, fetchImpl: async () => ({ok: true, json: async () => manifest})});
  const decorated = await ctx.getMenu({id: 'shah-restaurant-herat'});
  assert.equal(decorated.items.length, 74);
  assert.deepEqual(decorated.categories, liveMenu.categories);
  for (const item of decorated.items) {
    const entry = restaurant.items[item.id];
    assert.equal(item.image_url, entry.src);
    assert.equal(item._menuImagePresentation.kind, entry.kind);
    assert.equal(item._menuImagePresentation.source_url, entry.source_url);
    assert.equal(item._menuImagePresentation.source_label, entry.source_label);
    assert.equal(item.is_available, false);
    assert.equal(item.is_popular, true);
    assert.equal(item.price, 321);
  }
  const label = imageLabelMarkup(decorated.items.find((item) => item._menuImagePresentation.kind === 'illustration')._menuImagePresentation);
  assert.equal(label, '');
  assert.equal((label.match(/data-menu-image-label/g) || []).length, 0);
});

test('Shah mappings leave renamed items and changed owner photos untouched', () => {
  const manifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));
  const entry = manifest.restaurants['shah-restaurant-herat'].items['shah-special-pizza'];
  const renamed = {id: 'shah-special-pizza', name: 'Owner-renamed pizza', image_url: null};
  const ownerPhoto = {id: 'shah-special-pizza', name: entry.item_name, image_url: '/uploads/shah-owner-photo.webp'};
  const renamedMenu = {items: [renamed]};
  const ownerMenu = {items: [ownerPhoto]};
  assert.strictEqual(applyMenuItemImages(renamedMenu, 'shah-restaurant-herat', manifest), renamedMenu);
  assert.strictEqual(applyMenuItemImages(ownerMenu, 'shah-restaurant-herat', manifest), ownerMenu);
  assert.equal(renamed.image_url, null);
  assert.equal(ownerPhoto.image_url, '/uploads/shah-owner-photo.webp');
});

test('all known obsolete poster-image notes are removed only from image presentation text', () => {
  const {stripLegacyImageProvenance} = require('../assets/menu-item-images.js');
  const notes = [
    'Image is a SOURCE-MENU REFERENCE crop, not a dish photo.',
    'تصویر مرجع منو است، نه عکس غذا.',
    'The image is the source-menu photograph, not an individual dish photo.',
    'Menu-source reference image only; no dish photograph supplied.',
    'Image is the restaurant’s supplied menu reference, not an individual dish photo.',
    'The image is the original menu page, not an individual dish photo.',
    'Image shows the source menu poster, not an individual dish photo.',
  ];
  for (const note of notes) {
    assert.equal(stripLegacyImageProvenance('1 kg (یک کیلو) ' + note), '1 kg (یک کیلو)');
    assert.equal(stripLegacyImageProvenance('Owner-provided menu. ' + note + ' Dish details remain.'),
      'Owner-provided menu. Dish details remain.');
  }
});

test('Parmis tries a reviewed fallback only for the exact owner image and item name', () => {
  const original = 'https://example.com/owner.webp?v=1';
  const fallback = {item_name: 'Chelo Gardan', src: photo, expected_image_path: '/owner.webp', expected_image_fingerprint: imageFingerprint(original)};
  const data = {version: 1, restaurants: {parmis: {items: {}, owner_image_fallbacks: {dish: fallback}}}};
  const row = {id: 'dish', name: 'Chelo Gardan', image_url: original};
  const item = applyMenuItemImages({items: [row]}, 'parmis', data).items[0];
  assert.equal(item.image_url, original);
  assert.equal(item._menuImagePresentation.src, photo);
  for (const changed of [{...row, image_url: original + '2'}, {...row, name: 'Updated name'}]) {
    const menu = {items: [changed]};
    assert.strictEqual(applyMenuItemImages(menu, 'parmis', data), menu);
  }
});

test('Darbar keeps all 80 live items with 55 distinct branded images and holds eight ambiguous recipes', () => {
  const manifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));
  const audit = JSON.parse(readFileSync('tests/fixtures/current-menu-image-audit.json', 'utf8'));
  const id = 'd6003f47-34b0-4b36-9aa9-d7b684da3fd1';
  const rows = Object.values(manifest.restaurants[id].items);
  const images = rows.filter(({src}) => /\/darbar-herat-.+-[a-f0-9]{8}\.webp$/.test(src));
  assert.equal(audit.restaurants.find(restaurant => restaurant.id === id).items.length, 80);
  assert.equal(images.length, 55);
  assert.equal(new Set(images.map(image => image.src)).size, 55);
  assert.equal(rows.filter(row => row.pending_recipe_review).length, 8);
  assert.equal(rows.filter(row => row.kind === 'original').length, 0);
  assert.equal(rows.filter(({src}) => src.startsWith('/assets/menu-item-images/hd/darbar-herat-restaurant-')).length, 2);
  assert.equal(audit.restaurants.find(restaurant => restaurant.id === id)
    .items.filter(item => item.image_state === 'preserved-live-photo').length, 15);
  const uploaded = {id: '5da53ac4-ad9a-49a2-bda9-3328fe355e63', name: 'Negin Dar Kebab', image_url: '/uploads/updated-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items: [uploaded]}, id, manifest).items[0], uploaded);
});

test('Jaspin uses eight original illustration assets with no third-party dish image attribution', () => {
  const {restaurants} = JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
  const items = Object.values(restaurants['jaspin-burger-pizza'].items);
  assert.equal(items.length, 8);
  assert.equal(new Set(items.map(({src})=>src)).size, 8);
  for (const entry of items) {
    assert.equal(entry.kind, 'illustration');
    assert.equal(entry.source_url, '');
    assert.match(entry.src, /^\/assets\/menu-item-images\/jaspin-branded-.+\.webp$/);
    assert.ok(existsSync('.' + entry.src));
  }
});

test('Uranus uses unique illustrations and retains recipe uncertainty flags', () => {
 const manifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));
 const id = 'f0c6fbb1-7e3c-4989-b745-feefa717cc2b';
 const items = Object.entries(manifest.restaurants[id].items);
 const ready = items.filter(([,entry])=>!entry.pending_recipe_review);
 assert.equal(items.length, 62);
 assert.equal(ready.length, 43);
 assert.equal(new Set(ready.map(([,entry])=>entry.src)).size, 43);
 assert.equal(items.length - ready.length, 19);
 const map = manifest.restaurants[id].items;
 for (const [itemId, slug] of [
   ['26552d29-1e78-42af-b152-6cb2f2c08647', 'mardin-kabab'],
   ['8f3a4ac9-7dd2-4b8b-bf81-c0e112693d78', 'lahmacun-plain-kasarli'],
 ]) {
   const entry = map[itemId];
   assert.equal(entry.src, '/assets/menu-item-images/uranus-branded-' + slug + '.webp');
   assert.equal(entry.pending_recipe_review, undefined);
   assert.ok(existsSync('.' + entry.src));
   assert.ok(entry.expected_image_path && entry.expected_image_fingerprint);
 }
 for (const [id,entry] of items) {
   assert.equal(entry.source_url, '');
   if (!entry.pending_recipe_review) assert.match(entry.src, /^\/assets\/menu-item-images\/uranus-branded-/);
   const updated = {id,name:entry.item_name,image_url:'/uploads/replacement-from-owner.webp'};
   assert.strictEqual(applyMenuItemImages({items:[updated]}, 'f0c6fbb1-7e3c-4989-b745-feefa717cc2b', manifest).items[0], updated);
 }
});

test('New Mahtab Shinwari maps 14 branded pictures and holds the unverified Qabeli serving', () => {
 const manifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));
 const restaurantId = 'fe1d445c-0f51-4236-93f5-d552a94badcf';
 const map = manifest.restaurants[restaurantId].items;
 assert.equal(Object.values(map).length, 15);
 const ready=Object.values(map).filter(entry=>!entry.pending_recipe_review);
 assert.equal(ready.length, 14);
 assert.equal(new Set(ready.map(entry=>entry.src)).size, 14);
 assert(ready.every(entry=>entry.src.startsWith('/assets/menu-item-images/mahtab-branded-')));
 assert.deepEqual(Object.values(map).filter(entry=>entry.pending_recipe_review).map(entry=>entry.item_name),['Qabeli Palaw (Single)']);
 for (const [id, entry] of Object.entries(map)) {
   const newOriginal = {id,name:entry.item_name,image_url:'/uploads/new-owner-dish.webp'};
   assert.strictEqual(applyMenuItemImages({items:[newOriginal]},restaurantId,manifest).items[0],newOriginal);
 }
});

test('Lala Omid maps 16 original assets with seven held dish images and never overwrites a new owner photo', () => {
 const {restaurants} = JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
 const directory = JSON.parse(readFileSync('data/public-herat-directory.json','utf8')).find(({restaurant})=>restaurant.id==='lala-omid-fast-food');
 const id=directory.restaurant.id;
 const mapped=restaurants[id].items;
 assert.equal(directory.restaurant.listing_mode,'directory');
 assert.equal(directory.restaurant.status,'pending');
 assert.equal(Object.keys(mapped).length,23);
 const ready=Object.values(mapped).filter(entry=>!entry.pending_recipe_review);
 assert.equal(ready.length,16);
 assert.equal(new Set(ready.map(entry=>entry.src)).size,16);
 assert(ready.every(entry=>/^\/assets\/menu-item-images\/(?:hd\/)?lala-omid-.*\.webp$/.test(entry.src)));
 assert.equal(directory.items.filter(item=>item.image_url?.includes('mizbanapp')).length,5);
 assert.deepEqual(Object.keys(mapped).filter(key=>mapped[key].pending_recipe_review).sort(), ["lala-extra-special-pizza","lala-four-seasons-pizza","lala-mixed-pizza","lala-soup","lala-special-burger","lala-special-fries","lala-special-pasta"]);
 for (const item of directory.items) {
   const original={...item,image_url:'/uploads/approved-owner-dish.webp'};
   assert.strictEqual(applyMenuItemImages({items:[original]},id,{version:1,restaurants}).items[0],original);
   const updated=applyMenuItemImages({items:[item]},id,{version:1,restaurants}).items[0];
   assert.equal(updated._menuImagePresentation.pendingReview,Boolean(mapped[item.id].pending_recipe_review));
   assert.deepEqual(updated.price_sizes,item.price_sizes);
   assert.equal(updated.price,item.price);
   assert.equal(updated.name_dari,item.name_dari);
   assert.equal(updated.image_url,mapped[item.id].src);
 }
});

test('Jumeirah replaces or neutralizes seven exact delivery-app images, not a new owner photo', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
 const directory=JSON.parse(readFileSync('data/public-herat-directory.json','utf8')).find(x=>x.restaurant.id==='jumeirah-fast-food-herat');
 const actual=applyMenuItemImages(directory,'jumeirah-fast-food-herat',manifest);
  const changed=actual.items.filter((item,i)=>item!==directory.items[i] && directory.items[i].image_url);
  assert.equal(actual.items.length,56);
  assert.equal(changed.length,7);
  assert.equal(changed.filter(item=>item._menuImagePresentation.pendingReview).length,2);
  assert.equal(changed.filter(item=>item.image_url.startsWith('/assets/menu-item-images/hd/jumeirah-fast-food-')).length,7);
 for(const row of changed) {
   const original={...row,image_url:'/uploads/reviewed-owner.webp'};
   assert.strictEqual(applyMenuItemImages({items:[original]},'jumeirah-fast-food-herat',manifest).items[0],original);
 }
});

test('Serving art names the restaurant and does not claim a verified dish photo', () => {
 const item={name:'Special <platter>',name_dari:'سینی مخصوص'};
 const restaurant={id:'jumeirah-fast-food-herat',name:'Jumeirah & Afghan',name_dari:'فست‌فود جمیرا'};
 const en=servingCardMarkup(item,restaurant,'en');
 const fa=servingCardMarkup(item,restaurant,'fa');
 assert.match(en,/class="menu-serving-picture"[^>]*viewBox="0 0 320 180" role="img" aria-label="Special &lt;platter&gt;: Serving not verified"/);
 assert.doesNotMatch(en,/<img|serving-reference[.]webp/);
 assert.match(en,/Special &lt;platter&gt;: Serving not verified/);
 assert.match(en,/Jumeirah &amp; Afghan/);
 assert.match(fa,/فست‌فود جمیرا/);
 assert.match(fa,/شیوهٔ سرو تأیید نشده/);
 assert.match(fa,/Afghan Eats/);
 assert.doesNotMatch(en,/Illustration|Restaurant photo/);
});

test('The 23 individually pictured Jumeirah teas, juices and shakes preserve menu fields and future photos', () => {
  const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
  const id='jumeirah-fast-food-herat';
  const directory=JSON.parse(readFileSync('data/public-herat-directory.json','utf8')).find(x=>x.restaurant.id===id);
  const rows=Object.entries(manifest.restaurants[id].items).filter(([,value])=>value.expected_image_path==='' && !value.pending_recipe_review && /(?:-tea|-juice|-shake|-milk|-milkshake|-mocktail|mojito|lemonade|-blue-curacao)[.]webp$/.test(value.src) && !value.src.endsWith('-vip-tea.webp'));
  assert.equal(rows.length,23);
  assert.equal(new Set(rows.map(([,value])=>value.src)).size,23);
  for(const [dishId,value] of rows){
    const dish=directory.items.find(item=>item.id===dishId);
    const result=applyMenuItemImages({items:[dish]},id,manifest).items[0];
    assert.equal(result.name,value.item_name);
    assert.equal(result.price,dish.price);
    assert(!result._menuImagePresentation.pendingReview);
    assert.equal(result.image_url,value.src);
    const later={...dish,image_url:'/uploads/verified-jumeirah-owner.webp'};
    assert.strictEqual(applyMenuItemImages({items:[later]},id,manifest).items[0],later);
  }
});

test('Delivery-app dish assets use a neutral serving card when an approved mapping is missing or stale', () => {
  const directory=JSON.parse(readFileSync('data/public-herat-directory.json','utf8'));
  const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
  for(const [id,count] of [['jumeirah-fast-food-herat',7],['lala-omid-fast-food',5],['50-50-restaurant',5]]) {
    const source=directory.find(x=>x.restaurant.id===id);
    const rows=source.items.filter(i=>/https:\/\/(?:[^/.]+\.)?mizbanapp\.com\//i.test(i.image_url||''));
    assert.equal(rows.length,count);
    for(const item of rows) {
      const normal=fillMissingMenuIllustrations(applyMenuItemImages({items:[item]},id,manifest)).items[0];
      assert.notEqual(normal.image_url,item.image_url);
      const changed={...item,image_url:item.image_url+'?source=updated'};
      const variants=[item,changed,{...item,image_url:'https://cdn.loqma.delivery/assets/item.webp?rev=2'}];
      for(const variant of variants) {
        const preview=fillMissingMenuIllustrations({items:[variant]}).items[0];
        assert.equal(preview.image_url,'/assets/menu-item-images/serving-reference.webp');
        assert.equal(preview._menuImagePresentation.pendingReview,true);
        assert.equal(preview.price,variant.price);
        assert.deepEqual(preview.price_sizes,variant.price_sizes);
        assert.equal(preview.description,variant.description);
        assert.equal(preview.name,variant.name);
      }
      const owner={...item,image_url:'https://photos.example.test/mizbanapp.com/owner-dish.webp'};
      assert.strictEqual(fillMissingMenuIllustrations({items:[owner]}).items[0],owner);
    }
  }
});

test('Jumeirah links every reviewed food card and keeps unverified servings neutral', () => {
  const id='jumeirah-fast-food-herat';
  const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
  const directory=JSON.parse(readFileSync('data/public-herat-directory.json','utf8')).find(x=>x.restaurant.id===id);
  const food={"jumeirah-special-croissant":"hd/jumeirah-fast-food-special-croissant.webp","jumeirah-mini-pizza":"jumeirah-branded-evidence-mini-chicken-pizza.webp","jumeirah-ashak":"jumeirah-branded-ashak.webp","jumeirah-cheese-pasta":"jumeirah-branded-cheese-pasta.webp","jumeirah-cheeseburger":"jumeirah-branded-cheeseburger.webp","jumeirah-chicken-pizza":"jumeirah-branded-chicken-pizza.webp","jumeirah-double-cheeseburger":"jumeirah-branded-double-cheeseburger.webp","jumeirah-double-pack":"jumeirah-branded-double-pack.webp","jumeirah-hot-dog":"jumeirah-branded-hot-dog.webp","jumeirah-indian-momos":"jumeirah-branded-indian-momos.webp","jumeirah-lebanese-shawarma":"jumeirah-branded-lebanese-shawarma.webp","jumeirah-mushroom-burger":"jumeirah-branded-mushroom-burger.webp","jumeirah-plain-burger":"jumeirah-branded-plain-burger.webp","jumeirah-plain-zinger":"jumeirah-branded-plain-zinger.webp","jumeirah-sausage-sandwich":"jumeirah-branded-sausage-sandwich.webp","jumeirah-single-pack":"jumeirah-branded-single-pack.webp","jumeirah-special-pack":"jumeirah-branded-special-pack.webp","jumeirah-steak-pizza":"jumeirah-branded-steak-pizza.webp","jumeirah-triple-pack":"jumeirah-branded-triple-pack.webp","jumeirah-vegetable-pizza":"jumeirah-branded-vegetable-pizza.webp","jumeirah-vip-tea":"jumeirah-branded-vip-tea.webp"};
  const held=new Set(["jumeirah-special-mantu","jumeirah-special-burger","jumeirah-wrapped-burger","jumeirah-special-zinger","jumeirah-special-pizza","jumeirah-cold-sandwich"]);
  const live=applyMenuItemImages(directory,id,manifest);
  assert.equal(live.items.length,56);
  assert.equal(live.items.filter(x=>x._menuImagePresentation.pendingReview).length,8);
  for (const [i,after] of live.items.entries()) {
    const before=directory.items[i];
    if(food[after.id]) {
      assert.equal(after.image_url,'/assets/menu-item-images/'+food[after.id]);
      assert.equal(after._menuImagePresentation.pendingReview,false);
    }
    if(held.has(after.id)) {
      assert.equal(after.image_url,'/assets/menu-item-images/serving-reference.webp');
      assert.equal(after._menuImagePresentation.pendingReview,true);
    }
    const {image_url:resultImage, _menuImagePresentation, ...rest}=after;
    const {image_url:oldImage, ...original}=before;
    assert.deepEqual(rest,original);
    if(food[after.id]||held.has(after.id)){
      const owner={...before,image_url:'/uploads/reviewed-jumeirah.webp'};
      assert.strictEqual(applyMenuItemImages({items:[owner]},id,manifest).items[0],owner);
    }
  }
});

test('Jumeirah omits placeholder art and keeps all menu copy in English and Dari', () => {
  const id='jumeirah-fast-food-herat';
  const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
  const directory=JSON.parse(readFileSync('data/public-herat-directory.json','utf8')).find(x=>x.restaurant.id===id);
  const menu=applyMenuItemImages(directory,id,manifest);
  for (const language of ['en','fa']) {
    const ctx=rendererContext({menu});
    ctx.lang=language;
    ctx.currentRestaurant=directory.restaurant;
    const cards=menu.items.map(item=>ctx.publicMenuItemMarkup(item));
    assert.equal(cards.length,56);
    assert.equal(cards.filter(html=>html.includes('data-menu-text-only')).length,8);
    assert.equal(cards.filter(html=>html.includes('data-menu-photo="true"')).length,48);
    assert.equal(cards.filter(html=>html.includes('data-branded-cutout')).length,43);
    assert.equal(cards.filter(html=>html.includes('src="/assets/menu-item-images/hd/jumeirah-fast-food-') && html.includes('data-menu-photo="true"')).length,5);
    assert.equal(cards.filter(html=>html.includes('data-generated-picture-note')).length,0);
    assert.equal(cards.filter(html=>html.includes(language==='fa'?'نوع مرغ':'Chicken option shown')).length,0);
    assert(cards.every(html=>!html.includes('menu-serving-card')&&!html.includes('data-serving-fallback')));
    for (const [i,item] of menu.items.entries()) {
      if(!item._menuImagePresentation.pendingReview)continue;
      const html=cards[i], title=(language==='fa'&&item.name_dari)||item.name;
      assert(html.includes(ctx.esc(title)),item.id);
      assert.match(html,/class="price menu-price"/);
      assert.doesNotMatch(html,/<img|class="menu-item-media"|menu-photo-placeholder/);
      assert.match(ctx.menuItemMarkup(item,directory.restaurant),/data-menu-text-only/);
    }
    ctx.currentRestaurant={id:'restaurant-with-neutral-serving-art',name:'Restaurant with neutral serving art'};
    assert.match(ctx.publicMenuItemMarkup(menu.items.find(x=>x._menuImagePresentation.pendingReview)),/menu-serving-card/);
  }
});

test('Istanbul has eight distinct dish-specific images and two text-only unverified pizzas', () => {
 const id='3468d9fe-52be-41a5-9a24-8b0279cb4ff8';
 const restaurant={id,name:'Istanbul Doner & Pizza House'};
 const realItems=[{"id":"2c10b164-4d0a-4eca-a8d6-52b3656737a2","name":"Et Pizza (Meat Pizza)","name_dari":"پیتزا گوشت","category_id":"ccb50b62-955c-4eeb-8a3b-dfebb3df1b4e","price":250},{"id":"cd6ac12e-1137-469a-b709-4d2d4af3154b","name":"Iskender Kebab","name_dari":"کباب اسکندر","category_id":"e5a3b714-6569-406b-bd7a-eaa1660b56f2","price":250},{"id":"da4bca56-594f-4d20-b663-c6a75ec56810","name":"Simple Chicken Doner with Lavash","name_dari":"دونر مرغ ساده با لواش","category_id":"b28bd4ba-21fc-4405-a651-c4b5ccde2218","price":100},{"id":"fb586dda-bc7a-4c30-b0d1-fc7483aedc6e","name":"Double Meat Doner with Lavash","name_dari":"دونر گوشت دوبل با لواش","category_id":"b28bd4ba-21fc-4405-a651-c4b5ccde2218","price":150},{"id":"cd2a88c8-b464-495c-b39b-45cee1c4207d","name":"Chef Special Pizza","name_dari":"پیتزا مخصوص سرآشپز","category_id":"ccb50b62-955c-4eeb-8a3b-dfebb3df1b4e","price":300},{"id":"7101bbc4-62d4-41a1-972e-4c79b17db929","name":"Adana Kebab","name_dari":"کباب آدانا","category_id":"e5a3b714-6569-406b-bd7a-eaa1660b56f2","price":180},{"id":"5165c723-da13-47fc-bbd2-62541e18f074","name":"Shish Kebab","name_dari":"شیش کباب","category_id":"e5a3b714-6569-406b-bd7a-eaa1660b56f2","price":220},{"id":"dad74a17-b40c-44b8-874e-3cef39daeda0","name":"Mixed Family Pizza","name_dari":"پیتزا مخلوط خانوادگی","category_id":"ccb50b62-955c-4eeb-8a3b-dfebb3df1b4e","price":400},{"id":"42faba3a-53a2-4d9a-aab5-aa3ba381410a","name":"Special Doner Box","name_dari":"باکس دونر مخصوص","category_id":"b28bd4ba-21fc-4405-a651-c4b5ccde2218","price":200},{"id":"dd6201df-fbf7-48d9-9e79-f99319229e8a","name":"Kosh Bashla Pideh","name_dari":"پیده کوش باشلا","category_id":"ccb50b62-955c-4eeb-8a3b-dfebb3df1b4e","price":250}];
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
 assert.equal(realItems.length,10);
 const menu=applyMenuItemImages({items:realItems},id,manifest);
 const ctx=rendererContext({menu});
 ctx.currentRestaurant=restaurant;
 for (const language of ['en','fa']) {
  ctx.lang=language;
  const decorated=menu.items.map(item=>ctx.publicMenuItemMarkup(item));
  assert.equal(decorated.filter(x=>x.includes('data-menu-text-only')).length,2);
  assert.equal(decorated.filter(x=>x.includes('data-branded-cutout')).length,8);
  assert(decorated.every(x=>!x.includes('menu-serving-card')));
 }
 const pictured=[];
 for(const [i,item] of menu.items.entries()){
  const {image_url,_menuImagePresentation,...rest}=item;
  assert.deepEqual(rest,realItems[i]);
  if(_menuImagePresentation.pendingReview){
    assert(['Chef Special Pizza','Mixed Family Pizza'].includes(item.name));
    assert.doesNotMatch(ctx.publicMenuItemMarkup(item),/<img|menu-item-media|menu-photo-placeholder/);
  } else {
    assert.match(image_url,/^\/assets\/menu-item-images\/istanbul-branded-/);
    pictured.push(image_url);
  }
  const genuine={...realItems[i],image_url:'/uploads/istanbul-owner.webp'};
  assert.strictEqual(applyMenuItemImages({items:[genuine]},id,manifest).items[0],genuine);
 }
 assert.equal(new Set(pictured).size,8);
});

test('Mr Burger exact media baselines, unique images, text-only dishes, and owner precedence',()=>{
 const id='mr-burger-herat', restaurant={id,name:'Mr Burger Herat',name_dari:'مستر برگر هرات'};
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
 const map=manifest.restaurants[id].items;
 const items=Object.entries(map).map(([id,m])=>({id,name:m.item_name,description:'Example preserved menu description',price:100,image_url:'https://afghaneats-api.onrender.com'+m.expected_image_path,is_available:true,category_id:'same-category'}));
 assert.equal(items.length,50);
 const result=applyMenuItemImages({items},id,manifest);
 const ctx=rendererContext({menu:result});ctx.currentRestaurant=restaurant;
 const shown=new Set();
 for(let i=0;i<items.length;i++){
   const before=items[i], entry=map[before.id], row=result.items[i];
   const {image_url:oldImage,...unchanged}=before;
   const {image_url,_menuImagePresentation,...rest}=row;
   assert.deepEqual(rest,unchanged);
   assert.equal(image_url,entry.src);
   assert.equal(_menuImagePresentation.pendingReview,Boolean(entry.pending_recipe_review));
   assert.equal(imageFingerprint(oldImage),entry.expected_image_fingerprint);
   if(!entry.pending_recipe_review){
    assert.match(entry.src,/mrburger-branded-/);
    shown.add(entry.src);
   }
   const updated={...before,image_url:'https://afghaneats-api.onrender.com/media/restaurant/new-owner-file'};
   assert.strictEqual(applyMenuItemImages({items:[updated]},id,manifest).items[0],updated);
 }
 assert.equal(shown.size,35);
 for(const language of ['en','fa']){
  ctx.lang=language;
  const cards=result.items.map(item=>ctx.publicMenuItemMarkup(item));
  assert.equal(cards.filter(x=>x.includes('data-menu-text-only')).length,15);
  assert.equal(cards.filter(x=>x.includes('data-branded-cutout')).length,35);
  assert.equal(cards.filter(x=>x.includes('data-generated-picture-note')).length,0);
  assert(cards.every(x=>!x.includes('menu-serving-card')));
 }
});

test('Padehda named Qabuli and Chalaw dishes use distinct branded pictures', () => {
 const {restaurants}=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
 const id='9b3eed54-f239-4d6c-9cc9-9bf10bee3413',map=restaurants[id].items;
 const entries=[["2f6ce697-bbd5-4dd5-9aba-2e584657e891","qabuli-lamb-neck"],["8357b380-d8c5-4795-9b40-b880ef5c26b2","qabuli-lamb-shank"],["d2b64c45-b8c0-4f5a-ba0d-2b81d7220c3f","qabuli-chicken-kebab"],["8ca69c9f-a0f0-4c8b-ba31-ae82eeb2b682","qabuli-chicken-leg"],["93db74f0-7f40-443f-a988-e64bd75c998e","qabuli-koobideh-kebab"],["21bc89f2-7ba2-4976-ac09-2ec6b6832ab8","chalaw-lamb-neck"],["da615acd-9881-47c6-af10-4c22816b92fb","chalaw-lamb-shank"],["2436c9f7-04b0-4f09-9aef-b089afc110d0","chalaw-chicken-kebab"],["c4735b0a-66a3-4d2a-aa15-7ca2181a0b17","chalaw-chicken-leg"],["a3c5f83a-d414-40a4-8db2-2ba2b97bc743","chalaw-koobideh-kebab"]];
 assert.equal(Object.keys(map).length,76);
 assert.equal(new Set(Object.values(map).map(x=>x.src)).size,36);
 for(const [dish,slug] of entries){
   const entry=map[dish];assert.equal(entry.src,'/assets/menu-item-images/padehda-branded-'+slug+'.webp');
   assert.equal(entry.source_url,'');assert.equal(entry.kind,'illustration');assert.ok(existsSync('.'+entry.src));
   assert.ok(entry.expected_image_path && entry.expected_image_fingerprint);
   const owner={id:dish,name:entry.item_name,image_url:'/uploads/future-real-owner-picture.webp'};
   assert.strictEqual(applyMenuItemImages({items:[owner]},id,{restaurants}).items[0],owner);
 }
});

test('Padehda named kebabs and sides have their own guarded branded pictures', () => {
 const {restaurants}=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
 const id='9b3eed54-f239-4d6c-9cc9-9bf10bee3413',map=restaurants[id].items;
 const entries=[["6ab10ee1-c8ef-4f42-b80a-b81b9fafbb18","whole-lamb-neck"],["2e344a75-b90f-4a7e-8c9b-14a5167990e2","lamb-shank"],["14cd0412-0565-4ccf-b5fc-2d6f3bfc7773","mixed-kebab-two-skewers"],["7765db34-65df-49f1-9bfb-4dca8f4435ab","grilled-chicken-wings"],["b8ea29b7-fc15-45ad-964c-7d39e56da66e","chicken-kebab"],["b97d5f2e-8d42-4bd3-9c1a-9ae0ea9c1d73","chicken-leg"],["2a3b2497-f9de-4023-a202-223f26fe3019","koobideh-kebab"],["c52fb81e-31cf-47ab-8f1b-58ce55c35289","grilled-tomato"],["1fdd44f7-d15e-4361-938b-63a1de2bc954","doogh"],["acb0ea31-b7a1-488a-96b3-47ffb617dc47","firni"],["0b70a857-43b3-40aa-9e82-8d010f6c9fc2","large-yogurt"],["4bd64b69-9b55-4175-979e-b509e698aa03","small-yogurt"]];
 for(const [dish,slug] of entries){
   const entry=map[dish];assert.equal(entry.src,'/assets/menu-item-images/padehda-branded-'+slug+'.webp');
   assert.equal(entry.source_url,'');assert.equal(entry.kind,'illustration');assert.ok(existsSync('.'+entry.src));
   assert.ok(entry.expected_image_path && entry.expected_image_fingerprint);
   const owner={id:dish,name:entry.item_name,image_url:'/uploads/future-real-owner-picture.webp'};
   assert.strictEqual(applyMenuItemImages({items:[owner]},id,{restaurants}).items[0],owner);
 }
});

test('Padehda named Kichiri dishes and Abrisham Kebab have their own guarded branded pictures', () => {
 const {restaurants}=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
 const id='9b3eed54-f239-4d6c-9cc9-9bf10bee3413',map=restaurants[id].items;
 const entries=[["423c82fa-e6a7-4022-a2b5-6e7e67be5b00","kichiri-lamb-neck"],["5a98a233-7731-4dd3-af0a-0cf67c13c7d3","kichiri-lamb-shank"],["081113bb-59b3-4ef4-b572-3cdb3b4df12f","kichiri-chicken-kebab"],["ed61b55c-87cb-4175-ae9f-33683feae9d8","kichiri-chicken-leg"],["c3246b61-0be6-40d7-8b80-7b6f8d595691","kichiri-koobideh-kebab"],["bbeb5804-9427-47d3-91ff-d274755390a9","abrisham-kebab"]];
 for(const [dish,slug] of entries){
   const entry=map[dish];assert.equal(entry.src,'/assets/menu-item-images/padehda-branded-'+slug+'.webp');
   assert.equal(entry.source_url,'');assert.equal(entry.kind,'illustration');assert.ok(existsSync('.'+entry.src));
   assert.ok(entry.expected_image_path && entry.expected_image_fingerprint);
   const owner={id:dish,name:entry.item_name,image_url:'/uploads/future-real-owner-picture.webp'};
   assert.strictEqual(applyMenuItemImages({items:[owner]},id,{restaurants}).items[0],owner);
 }
});

test('Shah replaces only reviewed references and missing images for newly branded dishes', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')),id='shah-restaurant-herat',m=manifest.restaurants[id].items;
 const entries=[["shah-lamb-shoulder-tandoori","tandoori-lamb-shoulder","reviewed-mismatched-reference"],["shah-tandoori-chicken","whole-tandoori-chicken","reviewed-mismatched-reference"],["shah-qabili-neck","qabili-lamb-neck","blank"],["shah-qabili-mahiche","qabili-lamb-shank","blank"],["shah-kichiri-neck","kichiri-lamb-neck","blank"],["shah-kichiri-mahiche","kichiri-lamb-shank","blank"]];
 for(const [key,slug,guard] of entries){
   const entry=m[key];assert.equal(entry.src,'/assets/menu-item-images/shah-branded-'+slug+'.webp');
   assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
   if(guard==='blank')assert.equal(entry.expected_image_path,'');
   else {assert(entry.expected_image_path.startsWith('/media/restaurant/'));assert.match(entry.expected_image_fingerprint,/^[a-f0-9]{16}$/);}
   const owner={id:key,name:entry.item_name,image_url:'/uploads/new-shah-owner-photo.webp'};
   assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Maza Biryani uses its own pictures and preserves future owner photos', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')), id='maza-biryani-herat';
 for(const [key,slug] of [["17cc6b64-a824-4d76-9ea2-b25452ce777e","chicken-biryani"],["954f46ff-6c47-4413-9715-5cf162f3dc5e","samosa-single"],["e664f39d-78ae-4657-b4a0-6793fa891799","plain-fries"]]) {
  const entry=manifest.restaurants[id].items[key];
  assert.equal(entry.src,'/assets/menu-item-images/maza-branded-'+slug+'.webp');assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
  assert.match(entry.expected_image_path,/^\/v0\/b\//);assert.match(entry.expected_image_fingerprint,/^[a-f0-9]{16}$/);
  const owner={id:key,name:entry.item_name,image_url:'/uploads/replacement-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Maza Biryani karahi sizes use distinct pictures and preserves future owner photos', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')), id='maza-biryani-herat';
 for(const [key,slug] of [["987afaa3-1c1d-44a2-ae2b-69b7c4a461ad","chicken-karahi-kilo"],["2ac3c066-72d4-4b0f-a95c-b3100c2297fc","chicken-karahi-single"],["439acd76-6316-45dc-bc34-2eff1d12dd12","lamb-karahi-kilo"],["78a4c0b8-5734-4535-bf73-b071a38d99ba","lamb-karahi-half-kilo"]]) {
  const entry=manifest.restaurants[id].items[key];
  assert.equal(entry.src,'/assets/menu-item-images/maza-branded-'+slug+'.webp');assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
  assert.match(entry.expected_image_path,/^\/v0\/b\//);assert.match(entry.expected_image_fingerprint,/^[a-f0-9]{16}$/);
  const owner={id:key,name:entry.item_name,image_url:'/uploads/replacement-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Char Fasl uses its own pictures and preserves future owner photos', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')), id='d490f576-1690-42c9-a548-c58831a07b9c';
 for(const [key,slug] of [["b9bf8ece-664f-41ea-8bff-e87e8288580e","shishlik-with-rice"],["914d1a62-3c61-4358-ace0-a7b9320fabbf","koobideh-with-rice"],["13ee5c27-0641-4c92-93fe-96f1c1a5154b","qabili-mutton-for-two"]]) {
  const entry=manifest.restaurants[id].items[key];
  assert.equal(entry.src,'/assets/menu-item-images/char-fasl-branded-'+slug+'.webp');assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
  assert.equal(entry.expected_image_path,'');assert(!entry.expected_image_fingerprint);
  const owner={id:key,name:entry.item_name,image_url:'/uploads/replacement-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Char Fasl Food Complex reuses no menu crop when a scoped original picture exists', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')), id='char-fasl-food-complex';
 for(const [key,slug] of [["b891e6f3-438f-457b-9696-d827c3ccdfd7","challow-murgh"],["4fe5dab4-bb62-4429-a8c1-36b18180b647","qabili-murgh"],["6a7f6bea-2ef4-46db-a015-4630400b2965","biryani-murgh"],["3abc8e25-a39a-45f7-995f-04db4d08f79f","saffron-tea"],["d98da1cd-6775-43a1-b3d2-3b1bb8b703e0","green-tea"],["062b14ce-598e-4f87-8d62-5d91b5901035","black-tea"]]) {
  const entry=manifest.restaurants[id].items[key];
  assert.equal(entry.src,'/assets/menu-item-images/char-fasl-ghalib-branded-'+slug+'.webp');assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
  assert.match(entry.expected_image_path,/^\/v0\/b\//);assert.match(entry.expected_image_fingerprint,/^[a-f0-9]{16}$/);
  const owner={id:key,name:entry.item_name,image_url:'/uploads/replacement-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Char Fasl Food Complex rice and kebab pictures preserve future owner uploads', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')), id='char-fasl-food-complex';
 for(const [key,slug] of [["29f8f435-9310-401a-a9aa-17b33bd39f4d","barberry-rice-chicken"],["67eb1a26-1913-4925-af48-705d83a2f77f","chelo-kofta"],["964c27ea-534f-4606-8527-3faa0d0cb9cd","plain-koobideh"],["d312e40e-a8f0-4a3a-8edb-667559884fe9","chelow-koobideh-sada"]]) {
  const entry=manifest.restaurants[id].items[key];
  assert.equal(entry.src,'/assets/menu-item-images/char-fasl-ghalib-branded-'+slug+'.webp');assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
  assert.match(entry.expected_image_path,/^\/v0\/b\//);assert.match(entry.expected_image_fingerprint,/^[a-f0-9]{16}$/);
  const owner={id:key,name:entry.item_name,image_url:'/uploads/replacement-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Char Fasl Food Complex third picture batch preserves future owner uploads', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')), id='char-fasl-food-complex';
 for(const [key,slug] of [["b2a02045-19a8-40c6-8314-e048bdd999b8","shirazi-salad"],["c9b941b2-fd0b-4a13-9412-a5028d791950","chelo-qormeh-sabzi"],["d7f0a914-8cdc-4dff-afc1-70d2010924e7","plain-qabili"],["e8b438b6-de7d-4db5-965c-647008afec27","plain-joojeh-kebab"],["eaaec6c1-34bc-427d-9212-4c0219bc228d","chelow-juj-plain"],["b16cbd2e-8a1d-4e32-a0b7-50e2f08a03a2","bal-kebab"],["29cb4ba4-d5db-410c-a2d5-94275237b748","cheeseburger"]]) {
  const entry=manifest.restaurants[id].items[key];
  assert.equal(entry.src,'/assets/menu-item-images/char-fasl-ghalib-branded-'+slug+'.webp');assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
  assert.match(entry.expected_image_path,/^\/v0\/b\//);assert.match(entry.expected_image_fingerprint,/^[a-f0-9]{16}$/);
  const owner={id:key,name:entry.item_name,image_url:'/uploads/replacement-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Navid’s four named tandoori cuts preserve future owner uploads', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')), id='a0af9735-5ea0-4dde-aa44-0c5fbb208c2b';
 for(const [key,slug] of [["abe3562f-feac-41b0-831a-a2adb40e402d","sheep-hind-leg-tandoori"],["614c483d-1540-4d9c-85af-0aa9e9c56573","sheep-forequarter-tandoori"],["4ef092d8-466a-404b-a00b-bece7936e391","sheep-neck-tandoori"],["e304ff35-c835-4bdd-8953-f437d00d8ec2","sheep-ribs-tandoori"]]) {
  const entry=manifest.restaurants[id].items[key];
  assert.equal(entry.src,'/assets/menu-item-images/navid-branded-'+slug+'.webp');assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
  assert.match(entry.expected_image_path,/^\/v0\/b\//);assert.match(entry.expected_image_fingerprint,/^[a-f0-9]{16}$/);
  const owner={id:key,name:entry.item_name,image_url:'/uploads/replacement-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Navid rice, dumpling and kebab pictures preserve future owner uploads', () => {
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8')), id='a0af9735-5ea0-4dde-aa44-0c5fbb208c2b';
 for(const [key,slug] of [["01a85a45-0fd2-4fd9-88cb-a714e2caa61c","mantu"],["f1e86341-5d89-4d1f-9234-8071bb272306","plain-qabili"],["3054ee9a-7bd9-4d1a-b648-44f2c4d5f790","chicken-biryani"],["cb58610b-beeb-4320-ac8d-9f3d4e5886da","mutton-biryani"],["d8a0dfcd-5d5d-4aff-b14a-c6680228c1b8","joojeh-kebab"],["fda0645c-7487-4f88-87aa-9bf93622f113","chelo-joojeh"],["b4a90156-6a86-4f9f-b8ca-33454db02783","koobideh-kebab"],["5f1789e6-caaa-4302-870d-38cdca852bf0","chelo-koobideh"]]) {
  const entry=manifest.restaurants[id].items[key];
  assert.equal(entry.src,'/assets/menu-item-images/navid-branded-'+slug+'.webp');assert.equal(entry.kind,'illustration');assert.equal(entry.source_url,'');assert.ok(existsSync('.'+entry.src));
  assert.match(entry.expected_image_path,/^\/v0\/b\//);assert.match(entry.expected_image_fingerprint,/^[a-f0-9]{16}$/);
  const owner={id:key,name:entry.item_name,image_url:'/uploads/replacement-owner-photo.webp'};
  assert.strictEqual(applyMenuItemImages({items:[owner]}, id, manifest).items[0],owner);
 }
});

test('Darbar shows only its eight unverified dishes text-only in both languages and keeps owner photos', () => {
 const id='d6003f47-34b0-4b36-9aa9-d7b684da3fd1';
 const aliases=[id,'darbar-herat'];
 const manifest=JSON.parse(readFileSync('data/menu-item-images.json','utf8'));
 const held=Object.entries(manifest.restaurants[id].items).filter(([,row])=>row.pending_recipe_review);
 assert.equal(held.length,8);
 const pictured=Object.entries(manifest.restaurants[id].items).find(([,row])=>row.src.includes('/darbar-herat-')&&!row.pending_recipe_review);
 assert(pictured);
 for(const restaurantId of aliases)for(const lang of ['en','fa']){
   const ctx=rendererContext({});
   const restaurant={id:restaurantId,name:'Darbar Herat',name_dari:'دربار هرات'};
   ctx.currentRestaurant=restaurant;ctx.lang=lang;
   for(const [itemId,row] of held){
     const item={id:itemId,name:row.item_name,name_dari:'عنوان غذا',price:170,description:'Original dish details',image_url:row.src,_menuImagePresentation:{kind:row.kind,src:row.src,pendingReview:true}};
     for(const html of [ctx.publicMenuItemMarkup(item),ctx.menuItemMarkup(item,restaurant)]){
       assert.match(html,/data-menu-text-only/);assert.match(html,/menu-price/);assert.match(html,/Original dish details/);
       assert.doesNotMatch(html,/<img|menu-serving-card|menu-serving-picture|data-serving-fallback|menu-item-media/);
     }
     const owner={...item,image_url:'/uploads/new-darbar-owner-photo.webp'};delete owner._menuImagePresentation;
     assert.strictEqual(applyMenuItemImages({items:[owner]},id,manifest).items[0],owner);
     assert.doesNotMatch(ctx.publicMenuItemMarkup(owner),/data-menu-text-only/);
     assert.match(ctx.publicMenuItemMarkup(owner),/new-darbar-owner-photo/);
   }
   const [itemId,row]=pictured;
   const known={id:itemId,name:row.item_name,price:170,image_url:row.src,_menuImagePresentation:{kind:row.kind,src:row.src,pendingReview:false}};
   assert.match(ctx.publicMenuItemMarkup(known),/data-branded-cutout/);
   assert.doesNotMatch(ctx.publicMenuItemMarkup(known),/data-menu-text-only/);
 }
});
