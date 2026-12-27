import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const appSource = read('../assets/app.js');
const listingSource = read('../assets/restaurant-listing-review.js');
const fallbackDirectory = JSON.parse(read('../data/fallback-restaurants.json')).map(entry => entry.restaurant ?? entry);
const origin = 'https://afghaneats.net';

function appAndListingHarness() {
  const context = {
    URL,
    location: {origin},
    lang: 'en',
    esc: value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;'),
    copy: (en, fa) => en,
    t: key => key === 'illustrative' ? 'Illustration' : key,
    displayName: row => row?.name || 'Restaurant',
    HTMLImageElement: class HTMLImageElement {},
    document: {
      addEventListener() {},
      body: {classList: {contains: name => name === 'restaurants-page'}},
    },
  };
  context.window = context;
  vm.createContext(context);

  // Execute the production media map/helpers, including browseRestaurantMedia,
  // rather than reimplementing their image-candidate or label behavior here.
  const helperStart = appSource.indexOf('function safeMediaUrl(');
  const helperEnd = appSource.indexOf('function restaurantCard(', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, 'production restaurant media helpers should be present');
  const provisionalStart = appSource.indexOf('function isConfirmedPartner(');
  const provisionalEnd = appSource.indexOf('function listingKind(', provisionalStart);
  vm.runInContext(appSource.slice(provisionalStart, provisionalEnd) + appSource.slice(helperStart, helperEnd), context, {filename: 'assets/app.js'});

  // A minimal card shell lets the actual listing wrapper replace media and
  // decorate the card, while its media implementation is the app helper above.
  context.restaurantCard = restaurant => `<article><div class="restaurant-image">${context.browseRestaurantMedia(restaurant)}</div><div class="restaurant-body"><h3>${context.displayName(restaurant)}</h3><div class="tagline"></div><div class="browse-card-meta"></div></div></article>`;
  const listingStart = listingSource.indexOf('  function patchListingCardRendering() {');
  const listingEnd = listingSource.indexOf('  function deliveryQuoteFor(', listingStart);
  assert.ok(listingStart >= 0 && listingEnd > listingStart, 'production listing card override should be present');
  const rowStart = listingSource.indexOf('  function isProvisionalRow(');
  const rowEnd = listingSource.indexOf('  function updateFilterAvailability(', rowStart);
  vm.runInContext(`${listingSource.slice(rowStart, rowEnd)}${listingSource.slice(listingStart, listingEnd)}\npatchListingCardRendering();`, context, {filename: 'assets/restaurant-listing-review.js'});
  return context;
}

function firstImageTag(markup) {
  const match = markup.match(/<img\b[^>]*>/);
  return match?.[0] || '';
}

function attribute(tag, name) {
  const value = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
  return value?.replaceAll('&quot;', '"').replaceAll('&#039;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&') ?? '';
}

function simulateLoadedImage(context, markup, dimensions, label) {
  const tag = firstImageTag(markup);
  assert.ok(tag, 'mapped restaurant should render an image candidate');
  const img = vm.runInContext('new HTMLImageElement()', context);
  const fallbackJson = attribute(tag, 'data-media-fallbacks') || '[]';
  Object.assign(img, {
    dataset: {
      restaurantPhoto: 'true',
      restaurantIllustrationSrc: attribute(tag, 'data-restaurant-illustration-src'),
      mediaFallbacks: fallbackJson,
    },
    src: attribute(tag, 'src'),
    currentSrc: attribute(tag, 'src'),
    naturalWidth: dimensions.width,
    naturalHeight: dimensions.height,
    parentElement: {querySelector: selector => selector === '[data-restaurant-image-label]' ? label : null},
    style: {removeProperty() {}},
  });
  context.handleMediaLoad({target: img});
  return img;
}

const mappedRestaurants = [
  {
    id: 'dee417e2-7c95-4b4a-8683-0034cec2dccc',
    name: 'Shabha-ye Tehran',
    illustration: '/assets/restaurant-card-illustrations/shabha-ye-tehran-restaurant.webp',
    // A live cover photo that previously displayed before the size gate.
    cover_image_url: 'https://photos.example/shabha-low-resolution.webp',
  },
  {
    // Live directory identity confirmed as Char Fasl's UUID; the repository's
    // fallback directory record associates its restaurant with this slug.
    id: 'd490f576-1690-42c9-a548-c58831a07b9c',
    slug: 'char-fasl-restaurant',
    name: 'Char Fasl Restaurant',
    illustration: '/assets/restaurant-card-illustrations/char-fasl-restaurant.webp',
  },
];

test('mapped production IDs retain their exact HD cover as a fallback without any image label', () => {
  const context = appAndListingHarness();
  const charFaslSeed = fallbackDirectory.find(restaurant => restaurant.slug === 'char-fasl-restaurant');
  assert.equal(charFaslSeed?.name, 'Char Fasl Restaurant', 'the repository directory metadata should identify the slug used with Char Fasl’s live UUID');
  assert.equal(charFaslSeed?.cover_image_url || '', '', 'the repository seed confirms Char Fasl has no original cover');
  assert.equal(charFaslSeed?.logo_url || '', '', 'the repository seed confirms Char Fasl has no logo source');
  for (const restaurant of mappedRestaurants) {
    const expectedUrl = new URL(restaurant.illustration, origin).href;
    assert.equal(context.restaurantIllustrationSrc({id: restaurant.id}), restaurant.illustration, `${restaurant.name} exact-ID app mapping`);
    assert.ok(existsSync(new URL(`..${restaurant.illustration}`, import.meta.url)), `${restaurant.illustration} should be a checked-in HD asset`);

    const markup = context.restaurantCard({...restaurant, listing_mode: 'directory'});
    const image = firstImageTag(markup);
    assert.ok(image, `${restaurant.name} should have an image candidate`);
    assert.equal(attribute(image, 'data-restaurant-illustration-src'), expectedUrl, `${restaurant.name} must carry its exact mapped illustration identity`);
    assert.doesNotMatch(markup, /data-restaurant-image-label/, `${restaurant.name} should render without an illustration label`);
    assert.doesNotMatch(markup, />Illustration<\/span>/, `${restaurant.name} should render without an illustration badge`);

    const candidates = JSON.parse(attribute(image, 'data-media-fallbacks') || '[]');
    if (restaurant.cover_image_url) {
      assert.equal(attribute(image, 'src'), restaurant.cover_image_url, 'keep the existing cover photo first');
      assert.ok(candidates.includes(expectedUrl), `${restaurant.name} must retain its own HD cover as an error fallback`);
      const label = {hidden: true};
      const loadedCover = simulateLoadedImage(context, markup, {width: 640, height: 480}, label);
      assert.equal(loadedCover.src, restaurant.cover_image_url, `${restaurant.name} cover must display after loading without a size gate`);
      assert.equal(loadedCover.dataset.aeHdVerified, 'true');
      assert.equal(label.hidden, true, `${restaurant.name} should not show an illustration label once displayed`);
      loadedCover.currentSrc = expectedUrl;
      loadedCover.naturalWidth = 1920;
      loadedCover.naturalHeight = 1280;
      context.handleMediaLoad({target: loadedCover});
      assert.equal(label.hidden, true, `${restaurant.name} should not show an illustration label for its HD cover`);
    } else {
      assert.equal(attribute(image, 'src'), expectedUrl, `${restaurant.name} with no original image should start on its exact HD cover`);
      assert.deepEqual(candidates, [], `${restaurant.name} should not have unrelated guessed fallbacks`);
      const label = {hidden: true};
      const loaded = simulateLoadedImage(context, markup, {width: 1920, height: 1280}, label);
      assert.equal(loaded.dataset.aeHdVerified, 'true');
      assert.equal(label.hidden, true, `${restaurant.name} should not show an illustration label for its displayed HD cover`);
    }
  }
});

test('an unmapped listing gets no guessed restaurant cover and falls back to the neutral vector art', () => {
  const context = appAndListingHarness();
  const unmapped = {id: 'unmapped-live-restaurant-987', name: 'Unmapped Restaurant', listing_mode: 'directory'};
  assert.equal(context.restaurantIllustrationSrc(unmapped), '');
  assert.deepEqual(Array.from(context.mediaCandidates(unmapped)), []);

  const markup = context.restaurantCard(unmapped);
  assert.equal(firstImageTag(markup), '', 'an unmapped listing without a source must not get an image URL guessed from its name');
  assert.doesNotMatch(markup, /restaurant-card-illustrations|data-restaurant-illustration-src|data-restaurant-image-label/);
  assert.match(markup, /<div class="ae-restaurant-profile-cover ae-restaurant-profile-cover--card media-fallback">/);
  assert.match(markup, /<svg class="ae-restaurant-profile-art" viewBox="0 0 1120 630"/);
  assert.match(markup, /Afghan Eats/);
});
