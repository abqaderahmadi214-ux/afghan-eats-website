import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';

const app = readFileSync('assets/app.js', 'utf8');
const menuManifest = JSON.parse(readFileSync('data/menu-item-images.json', 'utf8'));

function webpDimensions(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const chunk = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const data = offset + 8;
    if (chunk === 'VP8X') {
      return {
        width: 1 + buffer[data + 4] + (buffer[data + 5] << 8) + (buffer[data + 6] << 16),
        height: 1 + buffer[data + 7] + (buffer[data + 8] << 8) + (buffer[data + 9] << 16),
      };
    }
    if (chunk === 'VP8L') {
      const b1 = buffer[data + 1], b2 = buffer[data + 2], b3 = buffer[data + 3], b4 = buffer[data + 4];
      return {
        width: 1 + b1 + ((b2 & 0x3f) << 8),
        height: 1 + ((b2 & 0xc0) >> 6) + (b3 << 2) + ((b4 & 0x0f) << 10),
      };
    }
    if (chunk === 'VP8 ') {
      return {
        width: buffer.readUInt16LE(data + 6) & 0x3fff,
        height: buffer.readUInt16LE(data + 8) & 0x3fff,
      };
    }
    offset = data + size + (size % 2);
  }
  throw new Error('WebP frame dimensions were not found');
}

function jpegDimensions(buffer) {
  assert.equal(buffer[0], 0xff);
  assert.equal(buffer[1], 0xd8);
  const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  for (let offset = 2; offset + 9 < buffer.length;) {
    if (buffer[offset] !== 0xff) { offset++; continue; }
    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (offset + 4 > buffer.length) break;
    const length = buffer.readUInt16BE(offset + 2);
    if (startOfFrame.has(marker)) return {height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7)};
    offset += 2 + length;
  }
  throw new Error('JPEG frame dimensions were not found');
}

function appContext() {
  const start = app.indexOf('function safeMediaUrl(');
  const end = app.indexOf('function restaurantCard(', start);
  assert.ok(start >= 0 && end > start);
  const context = {
    URL,
    location: {origin: 'https://afghaneats.net'},
    esc: (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('"', '&quot;'),
    t: (key) => key === 'illustrative' ? 'Illustration' : key,
    displayName: (row) => row.name,
    document: {addEventListener() {}},
    HTMLImageElement: class HTMLImageElement {},
  };
  vm.createContext(context);
  vm.runInContext(app.slice(start, end), context);
  return context;
}

function menuImageContext() {
  const context = {URL};
  vm.createContext(context);
  vm.runInContext(readFileSync('assets/menu-item-images.js', 'utf8'), context);
  return context;
}

test('all 1,006 reviewed menu images exist with exact paths and retained/held dish policy', () => {
  // Formerly protected legacy mappings: retained dish IDs must keep their exact
  // reviewed source, while unverified or off-inventory records must stay held.
  const retained = [
    ["d6003f47-34b0-4b36-9aa9-d7b684da3fd1", "b5353674-0e4e-4211-9778-f35aa541a63d", "/assets/menu-item-images/templated/darbar/darbar-herat-restaurant-koobideh-kebab.webp", null],
    ["d6003f47-34b0-4b36-9aa9-d7b684da3fd1", "ed8d8061-e1f2-4b72-ab15-0dbf7b96581a", "/assets/menu-item-images/templated/darbar/darbar-herat-restaurant-qabili-gosht.webp", null],
    ["e1a8fde0-af6f-473d-b50a-4f3ee9cbbbe2", "b5766be7-30f1-44fc-8769-da011c696f4d", "/assets/menu-item-images/hd/food-box-restaurant-fried-chicken-2-pieces.webp", null],
    ["d273c5f8-d994-4f29-8f1b-fd36851d42d1", "7e9af416-4433-477d-bf54-94c1683149bb", "/assets/menu-item-images/hd/mawlana-restaurant-oven-qabili-for-four.webp", null],
    ["d273c5f8-d994-4f29-8f1b-fd36851d42d1", "21d55abc-2eff-4b80-aebc-e21e4500e926", "/assets/menu-item-images/hd/mawlana-kichiri-tandoori-shoulder-platter.webp", null],
    ["8213b74f-3680-44c8-871a-783302bffbf5", "65c01db9-ff87-4f98-a1a0-f0e9db0d2159", "/assets/menu-item-images/hd/parmis-restaurant-royal-burger-special.webp", null],
    ["8213b74f-3680-44c8-871a-783302bffbf5", "e2d4cd38-0820-4a5d-89e9-fc8ef875e7a5", "/assets/menu-item-images/hd/parmis-restaurant-local-platter.webp", null],
    ["8213b74f-3680-44c8-871a-783302bffbf5", "0378a73c-490a-4347-8d73-18fdbf570661", "/assets/menu-item-images/hd/parmis-restaurant-qabeli-with-mahicha.webp", null],
    ["8213b74f-3680-44c8-871a-783302bffbf5", "e2e01ed5-9530-4a95-a01d-ad6811f8fd7e", "/assets/menu-item-images/hd/parmis-restaurant-qabeli-with-meat.webp", null],
    ["1327d332-053d-4702-a5d7-05abd85fa73c", "5af4d500-4d3c-41ad-a0bd-157fe99cb6dd", null, "not_in_current_menu_review"],
    ["50-50-restaurant", "fifty-coffee-glass-dessert", "/assets/menu-item-images/hd/50-50-restaurant-coffee-glass-dessert.webp", null],
    ["50-50-restaurant", "fifty-pineapple-glass-dessert", "/assets/menu-item-images/hd/50-50-restaurant-pineapple-glass-dessert.webp", null],
    ["50-50-restaurant", "fifty-chocolate-glass-dessert", "/assets/menu-item-images/hd/50-50-restaurant-chocolate-glass-dessert.webp", null],
    ["50-50-restaurant", "fifty-banana-glass-dessert", "/assets/menu-item-images/hd/50-50-restaurant-banana-glass-dessert.webp", null],
    ["lala-omid-fast-food", "lala-mixed-pizza", null, "no_specific_photo"],
    ["lala-omid-fast-food", "lala-chicken-pizza", "/assets/menu-item-images/hd/lala-omid-chicken-pizza.webp", null],
    ["lala-omid-fast-food", "lala-chicken-bbq-pizza", "/assets/menu-item-images/hd/lala-omid-chicken-bbq-pizza.webp", null],
    ["lala-omid-fast-food", "lala-chicken-stroganoff-pizza", "/assets/menu-item-images/hd/lala-omid-chicken-stroganoff-pizza.webp", null],
    ["lala-omid-fast-food", "lala-pepperoni-pizza", "/assets/menu-item-images/hd/lala-omid-pepperoni-pizza.webp", null],
    ["jumeirah-fast-food-herat", "jumeirah-special-cake", null, "no_specific_photo"],
    ["jumeirah-fast-food-herat", "jumeirah-vanilla-cake", "/assets/menu-item-images/hd/jumeirah-fast-food-vanilla-cake.webp", null],
    ["jumeirah-fast-food-herat", "jumeirah-chocolate-cream-cake", "/assets/menu-item-images/hd/jumeirah-fast-food-chocolate-cream-cake.webp", null],
    ["jumeirah-fast-food-herat", "jumeirah-nescafe-cake", "/assets/menu-item-images/hd/jumeirah-fast-food-nescafe-cake.webp", null],
    ["jumeirah-fast-food-herat", "jumeirah-chocolate-cake", "/assets/menu-item-images/hd/jumeirah-fast-food-chocolate-cake.webp", null],
    ["jumeirah-fast-food-herat", "jumeirah-sweet-cake", "/assets/menu-item-images/reviewed/jumeirah-sweet-cake.webp", null],
    ["jumeirah-fast-food-herat", "jumeirah-special-croissant", "/assets/menu-item-images/hd/jumeirah-fast-food-special-croissant.webp", null],
    ["1327d332-053d-4702-a5d7-05abd85fa73c", "365dfac3-27ee-4fbc-b6bd-3b721f95e926", null, "not_in_current_menu_review"],
    ["50-50-restaurant", "fifty-mango-glass-dessert", "/assets/menu-item-images/hd/50-50-restaurant-mango-glass-dessert.webp", null],
    ["50-50-restaurant", "fifty-orange-glass-dessert", "/assets/menu-item-images/hd/50-50-restaurant-orange-glass-dessert.webp", null],
  ];
  for (const [restaurantId, itemId, src, reason] of retained) {
    const scope=menuManifest.restaurants[restaurantId];
    assert.ok(scope, restaurantId);
    if(src){
      assert.equal(scope.items[itemId]?.src,src,restaurantId+' / '+itemId);
      assert.equal(scope.held_items?.[itemId],undefined);
    }else{
      assert.equal(scope.items?.[itemId],undefined);
      assert.equal(scope.held_items?.[itemId]?.reason,reason);
    }
  }
  const reviewed = JSON.parse(readFileSync('tests/fixtures/reviewed-menu-image-audit.json','utf8'));
  const audited=new Map(reviewed.restaurants.flatMap(r=>r.items.map(i=>[r.id+' / '+i.id,i])));
  const checked=new Set();
  for(const [restaurantId,restaurant] of Object.entries(menuManifest.restaurants)){
    for(const [itemId,item] of Object.entries(restaurant.items||{})){
      const record=audited.get(restaurantId+' / '+itemId);
      assert.ok(record?.review_status.startsWith('accepted_'),restaurantId+' / '+itemId);
      assert.equal(item.item_name,record.name);
      assert.equal(item.src,record.src);
      assert.equal(item.pending_recipe_review,undefined);
      assert.ok(['illustration','original'].includes(item.kind));
      assert.doesNotMatch(item.src,/\/templated\/generic\//);
      assert.ok(!checked.has(item.src),'duplicate source '+item.src);
      checked.add(item.src);
      const {width,height}=webpDimensions(readFileSync('.'+item.src));
      assert.ok(width>0&&height>0,item.src);
      // Do not upscale or discard genuine, visually reviewed historical artwork
      // solely to enforce a new HD label. New generated files have their own
      // larger source size; true HD derivatives retain the prior dimension gate.
      if(item.src.includes('/reviewed/'))assert.ok(Math.max(width,height)>=960&&Math.min(width,height)>=480,item.src);
      if(item.src.includes('/templated/')||item.src.includes('/hd/'))assert.ok(Math.max(width,height)>=1280&&Math.min(width,height)>=720,item.src);
      if(item.kind==='illustration'){
        assert.equal(item.source_url,'');
        assert.equal(item.source_label,'Representative food photograph; serving not restaurant-verified');
      }
    }
  }
  assert.equal(checked.size,1006);
});

test('hosted HD covers replace the broken Mawlana and Parmis cover URLs', () => {
  const ctx = appContext();
  const mawlana = {id: 'd273c5f8-d994-4f29-8f1b-fd36851d42d1', name: 'Mawlana Restaurant', cover_image_url: 'https://img5.findglocal.com/873/733/1368888688737337.jpg'};
  assert.equal(ctx.mediaCandidates(mawlana)[0], 'https://afghaneats.net/assets/restaurant-covers/mawlana-restaurant-cover.webp');
  const parmis = {id: '8213b74f-3680-44c8-871a-783302bffbf5', name: 'Parmis Restaurant', cover_image_url: 'https://firebasestorage.googleapis.com/v0/b/balmy-cirrus-410322.firebasestorage.app/o/restaurants%2F8213b74f-3680-44c8-871a-783302bffbf5%2Frestaurant_cover%2F02841c8e-67cf-4f50-9e82-a73b77b30011.webp?alt=media&token=x'};
  assert.equal(ctx.mediaCandidates(parmis)[0], 'https://afghaneats.net/assets/restaurant-covers/parmis-restaurant-cover.webp');
  for (const name of ['mawlana-restaurant-cover.webp', 'parmis-restaurant-cover.webp']) {
    const {width, height} = webpDimensions(readFileSync(`assets/restaurant-covers/${name}`));
    assert.ok((width >= 1280 && height >= 720) || (width >= 720 && height >= 1280), `${name}: ${width}x${height}`);
  }
});

test('Orange Glass Dessert uses its exact HD mapping without changing menu facts or exposing source text', () => {
  const ctx = menuImageContext();
  const item = {
    id: 'fifty-orange-glass-dessert',
    name: 'Orange Glass Dessert',
    description: 'Fresh orange juice, cold and naturally refreshing.',
    price: 90,
    image_url: '',
  };
  const mapped = ctx.applyMenuItemImages({items: [item]}, '50-50-restaurant', menuManifest).items[0];
  assert.equal(mapped.image_url, '/assets/menu-item-images/hd/50-50-restaurant-orange-glass-dessert.webp');
  assert.equal(mapped.name, item.name);
  assert.equal(mapped.description, item.description);
  assert.equal(mapped.price, item.price);
  assert.equal(mapped._menuImagePresentation.kind, 'illustration');
  assert.equal(mapped._menuImagePresentation.source_url, '');
  assert.equal(mapped._menuImagePresentation.source_label, 'Representative food photograph; serving not restaurant-verified');
});

test('restaurant cover illustrations are exact-ID HD fallbacks without image labels', () => {
  const ctx = appContext();
  const id = 'char-fasl-restaurant';
  const illustration = 'https://afghaneats.net/assets/restaurant-card-illustrations/char-fasl-restaurant.webp';
  const row = {id, name: 'Char Fasl Restaurant', cover_image_url: 'https://restaurant.example/low.webp'};
  const values = ctx.mediaCandidates(row);
  assert.equal(values.at(-1), illustration);
  const markup = ctx.browseRestaurantMedia(row);
  assert.match(markup, /data-restaurant-photo="true"/);
  assert.doesNotMatch(markup, /data-media-min-width|data-media-min-height|visibility:hidden/);
  assert.match(markup, /data-restaurant-illustration-src="https:\/\/afghaneats\.net\/assets\/restaurant-card-illustrations\/char-fasl-restaurant\.webp"/);
  assert.doesNotMatch(markup, /data-restaurant-image-label/);
  assert.doesNotMatch(markup, />Illustration</);

  const label = {hidden: true};
  const image = new ctx.HTMLImageElement();
  Object.assign(image, {
    dataset: {restaurantPhoto: 'true', mediaMinWidth: '1280', mediaMinHeight: '720', restaurantIllustrationSrc: illustration},
    naturalWidth: 2496,
    naturalHeight: 1664,
    currentSrc: illustration,
    src: illustration,
    parentElement: {querySelector: (selector) => selector === '[data-restaurant-image-label]' ? label : null},
    style: {removeProperty() {}},
  });
  ctx.handleMediaLoad({target: image});
  assert.equal(image.dataset.aeHdVerified, 'true');
  assert.equal(label.hidden, true);

  image.currentSrc = 'https://restaurant.example/verified-hd.webp';
  ctx.handleMediaLoad({target: image});
  assert.equal(label.hidden, true);
});

test('new restaurant cover illustrations resolve only for their exact live IDs', () => {
  const ctx = appContext();
  const expected = {
    'a0af9735-5ea0-4dde-aa44-0c5fbb208c2b': '/assets/restaurant-card-illustrations/navid-restaurant.webp',
    '9b3eed54-f239-4d6c-9cc9-9bf10bee3413': '/assets/restaurant-card-illustrations/padehda-restaurant.webp',
    'd3008f38-f9a4-4b1c-b8d5-e39be529fb5f': '/assets/restaurant-card-illustrations/sar-ashpaz.webp',
    'dee417e2-7c95-4b4a-8683-0034cec2dccc': '/assets/restaurant-card-illustrations/shabha-ye-tehran-restaurant.webp',
    'f0c6fbb1-7e3c-4989-b745-feefa717cc2b': '/assets/restaurant-card-illustrations/uranus-restaurant.webp',
  };
  for (const [id, src] of Object.entries(expected)) assert.equal(ctx.restaurantIllustrationSrc({id}), src, id);
});

test('restaurant and menu images display after loading at any size', () => {
  const ctx = appContext();
  for (const type of ['restaurantPhoto', 'menuPhoto']) {
    const image = new ctx.HTMLImageElement();
    Object.assign(image, {
      dataset: {[type]: 'true'},
      naturalWidth: 420,
      naturalHeight: 348,
      hidden: false,
      style: {removeProperty() {}},
    });
    ctx.handleMediaLoad({target: image});
    assert.equal(image.dataset.aeHdVerified, 'true');
    assert.equal(image.hidden, false);
  }
});

test('restaurant-card illustration manifest files are all present and HD', () => {
  const root = 'assets/restaurant-card-illustrations';
  const allFiles = readdirSync(root).filter((name) => name.endsWith('.webp'));
  const files = allFiles.filter((name) => !name.endsWith('-768.webp'));
  assert.equal(files.length, 16);
  assert.equal(allFiles.filter((name) => name.endsWith('-768.webp')).length, 16); // Phase 6 mobile renditions
  for (const name of files) {
    const {width, height} = webpDimensions(readFileSync(join(root, name)));
    assert.ok((width >= 1280 && height >= 720) || (width >= 720 && height >= 1280), `${name}: ${width}x${height}`);
  }
});
