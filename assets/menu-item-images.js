(() => {
  'use strict';

  const MANIFEST_URL = '/data/menu-item-images.json?v=20261204-darbar-text-only';
  const FETCH_TIMEOUT_MS = 3500;
  const showPhotoComingSoon = typeof document !== 'undefined'
    && document.currentScript?.hasAttribute?.('data-dish-photo-coming-soon') === true;
  const SERVING_REFERENCE = '/assets/menu-item-images/serving-reference.webp';
  const SERVING_THEMES = {
    'd6003f47-34b0-4b36-9aa9-d7b684da3fd1': 0,
    'fe1d445c-0f51-4236-93f5-d552a94badcf': 1,
    '8213b74f-3680-44c8-871a-783302bffbf5': 2,
    'parmis-restaurant': 2,
    'f0c6fbb1-7e3c-4989-b745-feefa717cc2b': 3,
    'lala-omid-fast-food': 4,
    'jumeirah-fast-food-herat': 5,
  };
  const ASSET_PREFIX = '/assets/menu-item-images/';
  const ILLUSTRATION_LABEL = 'AI-generated illustration; not an actual restaurant photo';
  let manifestPromise = null;

  function normalizedImageUrl(value) {
    return value == null || value === '' ? '' : String(value);
  }

  function imagePath(value) {
    if (!value) return '';
    try {
      return new URL(String(value), 'https://afghan-eats.invalid').pathname;
    } catch {
      return String(value).split(/[?#]/, 1)[0];
    }
  }

  // A compact opaque guard lets us detect a changed signed image URL without
  // committing its query string (which may contain an access token).
  function imageFingerprint(value) {
    if (!value) return '';
    const text = String(value);
    let first = 0x811c9dc5;
    let second = 0x9e3779b9;
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);
      first = Math.imul(first ^ code, 0x01000193) >>> 0;
      second = Math.imul(second ^ code, 0x85ebca6b) >>> 0;
    }
    return first.toString(16).padStart(8, '0') + second.toString(16).padStart(8, '0');
  }

  function validImageSrc(value) {
    if (typeof value !== 'string' || !value) return false;
    if (value.startsWith(ASSET_PREFIX)) {
      return !value.split('/').includes('..') && !/[\\?#]/.test(value.slice(ASSET_PREFIX.length));
    }
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }

  function matchesImageBaseline(item, mapping) {
    if (Object.prototype.hasOwnProperty.call(mapping, 'expected_image_url')
      && normalizedImageUrl(item.image_url) !== normalizedImageUrl(mapping.expected_image_url)) return false;
    if (Object.prototype.hasOwnProperty.call(mapping, 'expected_image_path')
      && imagePath(item.image_url) !== mapping.expected_image_path) return false;
    if (Object.prototype.hasOwnProperty.call(mapping, 'expected_image_fingerprint')
      && imageFingerprint(item.image_url) !== mapping.expected_image_fingerprint) return false;
    if (Object.prototype.hasOwnProperty.call(mapping, 'expected_updated_at')
      && item.updated_at !== mapping.expected_updated_at) return false;
    return true;
  }

  function applyMenuItemImages(menu, restaurantId, manifest) {
    if (!menu || typeof menu !== 'object' || !Array.isArray(menu.items)
      || manifest?.version !== 1 || !manifest.restaurants || typeof manifest.restaurants !== 'object') return menu;
    const restaurant = manifest.restaurants[String(restaurantId ?? '')];
    if (!restaurant?.items || typeof restaurant.items !== 'object') return menu;
    let changed = false;
    const items = menu.items.map((item) => {
      if (!item || typeof item !== 'object' || item.id == null || item.name == null) return item;
      const fallback = restaurant.owner_image_fallbacks?.[String(item.id)];
      if (item.image_url && fallback?.item_name === item.name && validImageSrc(fallback.src) && matchesImageBaseline(item, fallback)) {
        changed = true;
        return { ...item, _menuImagePresentation: { kind: 'illustration', src: fallback.src, ownerFallback: true } };
      }
      const mapping = restaurant.items[String(item.id)];
      if (!mapping || typeof mapping !== 'object' || mapping.item_name !== item.name
        || !['original', 'illustration'].includes(mapping.kind) || !validImageSrc(mapping.src)
        || !matchesImageBaseline(item, mapping)) return item;
      changed = true;
      return {
        ...item,
        image_url: mapping.src,
        _menuImagePresentation: {
          kind: mapping.kind,
          src: mapping.src,
          pendingReview: mapping.pending_recipe_review === true,
          source_url: typeof mapping.source_url === 'string' && /^https:\/\//i.test(mapping.source_url) ? mapping.source_url : '',
          source_label: typeof mapping.source_label === 'string' ? mapping.source_label : '',
        },
      };
    });
    return changed ? { ...menu, items } : menu;
  }

  function loadMenuImageManifest() {
    if (manifestPromise) return manifestPromise;
    manifestPromise = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const response = await fetch(MANIFEST_URL, { signal: controller.signal, headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(`Image manifest request failed (${response.status})`);
        const data = await response.json();
        if (data?.version !== 1 || !data.restaurants || typeof data.restaurants !== 'object') {
          throw new Error('Unsupported menu image manifest');
        }
        return data;
      } catch (error) {
        console.warn('[Afghan Eats] Menu image manifest unavailable; using safe dish illustrations where needed.', error?.message || error);
        return null;
      } finally {
        clearTimeout(timer);
      }
    })();
    return manifestPromise;
  }

  function stripLegacyImageProvenance(text) {
    return String(text || '')
      .replace(/(?:^|\s)The image is the original menu page, not an individual dish photo\.?/gi, ' ')
      .replace(/(?:^|\s)The image is a menu page, not an individual dish photo\.?/gi, ' ')
      .replace(/(?:^|\s)This is the original menu page, not an individual dish photo\.?/gi, ' ')
      .replace(/(?:^|\s)Image is a SOURCE-MENU REFERENCE crop, not a dish photo\.?/gi, ' ')
      .replace(/(?:^|\s)تصویر مرجع منو است، نه عکس غذا\.?/g, ' ')
      .replace(/(?:^|\s)The image is the source-menu photograph, not an individual dish photo\.?/gi, ' ')
      .replace(/(?:^|\s)Menu-source reference image only; no dish photograph supplied\.?/gi, ' ')
      .replace(/(?:^|\s)Image is the restaurant[’']s supplied menu reference, not an individual dish photo\.?/gi, ' ')
      .replace(/(?:^|\s)Image shows the source menu poster, not an individual dish photo\.?/gi, ' ')
      .replace(/\s{2,}/g, ' ').trim();
  }

  function suppressMenuReferenceImages(menu, restaurantId, manifest) {
    if (!Array.isArray(menu?.items)) return menu;
    let changed = false;
    const items = menu.items.map((item) => {
      if (!item?.image_url || item._menuImagePresentation) return item;
      const mapping = manifest?.restaurants?.[String(restaurantId ?? '')]?.items?.[String(item.id)];
      if (mapping && !matchesImageBaseline(item, mapping)) return item;
      const text = [item.description, item.description_dari].filter(Boolean).join(' ');
      if (stripLegacyImageProvenance(text) === text.replace(/\s{2,}/g, ' ').trim()) return item;
      changed = true;
      return { ...item, image_url: '', _menuSourceImageSuppressed: true };
    });
    return changed ? { ...menu, items } : menu;
  }

  function classifyMenuIllustration(item, categories = []) {
    const category = categories.find((row) => String(row?.id) === String(item?.category_id));
    const text = [item?.name, item?.name_dari, item?.description, item?.description_dari, category?.name, category?.name_dari]
      .filter(Boolean).join(' ').toLowerCase();
    const rules = [
      [/pizza|پیتزا/, 'generic-pizza.webp'],
      [/lahmacun|lahmajoun/, 'lahmacun.webp'],
      [/pide|پیده/, 'pide.webp'],
      [/döner|doner|دونر|shawarma|شاورما/, 'turkish-doner.webp'],
      [/black burger|بلک برگر/, 'black-burger.webp'],
      [/double burger|دبل برگر/, 'double-burger.webp'],
      [/zinger burger|زینگر برگر/, 'zinger-chicken-burger.webp'],
      [/burger|برگر/, 'burger.webp'],
      [/biryani|بریانی/, 'biryani-rice.webp'],
      [/qabuli|qabeli|qabili|palaw|pulao|pulaw|pilaf|قابلی|پلو/, 'qabuli-rice.webp'],
      [/kichiri|khichdi|kichri|کیچری|کیچیری/, 'kichiri-rice.webp'],
      [/plain rice|برنج ساده|کته/, 'plain-rice.webp'],
      [/rice|برنج|چلو|پلو/, 'rice-with-accompaniment.webp'],
      [/mantu|مانتی|منتو|ashak|آشک/, 'mantu-dumplings.webp'],
      [/fried chicken|مرغ سوخاری|مرغ سرخ شده/, 'fried-chicken.webp'],
      [/chicken wings|\bwings\b|بال مرغ/, 'chicken-wings.webp'],
      [/chicken leg|leg piece|ران مرغ/, 'chicken-leg.webp'],
      [/whole chicken|chargha|چرغه|مرغ کامل/, 'whole-chicken.webp'],
      [/chicken fillet|\bfillet\b|فیله مرغ/, 'chicken-fillet.webp'],
      [/joojeh|chicken kebab|chicken kabab|کباب مرغ|جوجه کباب/, 'chicken-kebab.webp'],
      [/popcorn chicken|nugget|ناگت/, 'popcorn-chicken.webp'],
      [/\bchicken\b|مرغ/, 'chicken-leg.webp'],
      [/koobideh|kubideh|کوبیده/, 'koobideh-kebab.webp'],
      [/shishlik|shish kebab|شیشلیک/, 'tandoori-ribs.webp'],
      [/offal|jigar|جگر|قلوه/, 'offal-kebab.webp'],
      [/kebab|kabob|kabab|کباب/, 'grilled-meat-kebab.webp'],
      [/lamb shank|lamb neck|mahicha|maicha|shank|ماهیچه|گردن گوسفند|دست گوسفند/, 'lamb-shank.webp'],
      [/karahi|qorma|stew|qeymeh|qeema|قورمه|قیمه|کاری/, 'karahi.webp'],
      [/pot kebab|pot kabab|کباب دیگی/, 'pot-kabab.webp'],
      [/\bsteak\b|استیک/, 'steak.webp'],
      [/\bfish\b|ماهی/, 'fish.webp'],
      [/sandwich|ساندویچ/, 'sandwich.webp'],
      [/wrap|\broll\b|رول/, 'wrap-roll.webp'],
      [/pasta|پاستا|ماکارونی/, 'pasta.webp'],
      [/samosa|سمبوسه/, 'samosa.webp'],
      [/fries|french fries|chips|چپس|سیب زمینی سرخ کرده/, 'fries.webp'],
      [/soup|shorwa|ash soup|سوپ|شوربا|آش/, 'soup.webp'],
      [/salad|سالاد/, 'salad.webp'],
      [/doogh|دوش|دوغ/, 'doogh.webp'],
      [/yogurt|ماست/, 'yogurt.webp'],
      [/tea|coffee|chai|چای|قهوه/, 'hot-beverage.webp'],
      [/juice|smoothie|shake|شیک|آبمیوه|آب میوه/, 'blended-drink.webp'],
      [/cola|pepsi|soda|water|نوشابه|آب معدنی|نوشیدنی/, 'cold-drink.webp'],
      [/ice cream|icecream|بستنی/, 'ice-cream.webp'],
      [/cake|pastry|کیک|شیرینی/, 'cake-pastry.webp'],
      [/firni|rice pudding|pudding|فرنی|شیربرنج/, 'rice-pudding.webp'],
      [/fruit|میوه/, 'fruit-assortment.webp'],
      [/breakfast|صبحانه/, 'english-breakfast.webp'],
      [/egg|omelette|omelet|تخم مرغ|املت/, 'omelette.webp'],
      [/whole roast sheep|roast sheep|lamb shinwari|گوسفند بریان/, 'whole-roast-sheep.webp'],
      [/tray|platter|sharing|family|arabic|سینی|بشقاب مخصوص/, 'afghan-sharing-platter.webp'],
    ];
    for (const [pattern, asset] of rules) if (pattern.test(text)) return ASSET_PREFIX + asset;
    const categoryText = `${category?.name || ''} ${category?.name_dari || ''}`.toLowerCase();
    if (/beverage|drink|نوشیدنی|چای/.test(categoryText)) return ASSET_PREFIX + 'cold-drink.webp';
    if (/dessert|sweet|دسر|شیرینی/.test(categoryText)) return ASSET_PREFIX + 'cake-pastry.webp';
    if (/pizza|پیتزا/.test(categoryText)) return ASSET_PREFIX + 'generic-pizza.webp';
    if (/burger|برگر/.test(categoryText)) return ASSET_PREFIX + 'burger.webp';
    if (/rice|پلو|برنج|بریانی/.test(categoryText)) return ASSET_PREFIX + 'qabuli-rice.webp';
    if (/kebab|kabob|kabab|کباب/.test(categoryText)) return ASSET_PREFIX + 'grilled-meat-kebab.webp';
    if (/salad|سالاد/.test(categoryText)) return ASSET_PREFIX + 'salad.webp';
    if (/breakfast|صبحانه/.test(categoryText)) return ASSET_PREFIX + 'english-breakfast.webp';
    return ASSET_PREFIX + 'generic-stew.webp';
  }

  function isDeliveryAppDishImage(value) {
    if (!value) return false;
    try {
      const url = new URL(String(value), 'https://afghan-eats.invalid');
      const host = url.hostname.toLowerCase().replace(/\.$/, '');
      return ['mizbanapp.com', 'loqma.delivery'].some(domain => host === domain || host.endsWith('.' + domain));
    } catch {
      return false;
    }
  }

  function fillMissingMenuIllustrations(menu) {
    if (!Array.isArray(menu?.items)) return menu;
    let changed = false;
    const items = menu.items.map((item) => {
      if (!item || typeof item !== 'object') return item;
      // Healthy reviewed mappings win above. Never resurrect an older app dish picture
      // when a mapping fails to load or the original URL no longer matches its baseline.
      if (isDeliveryAppDishImage(item.image_url)) {
        changed = true;
        return {
          ...item,
          image_url: SERVING_REFERENCE,
          _menuImagePresentation: {
            kind: 'illustration', src: SERVING_REFERENCE, pendingReview: true,
            source_url: '', source_label: '',
          },
        };
      }
      if (item._menuImagePresentation || (item.image_url && !item._menuSourceImageSuppressed)) return item;
      const src = classifyMenuIllustration(item, menu.categories);
      changed = true;
      return {
        ...item,
        image_url: src,
        _menuImagePresentation: { kind: 'illustration', src, source_url: '', source_label: ILLUSTRATION_LABEL },
      };
    });
    return changed ? { ...menu, items } : menu;
  }

  function escapeHtml(value) {
    return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
  }

  function imageLabelMarkup(presentation, language = typeof lang === 'string' ? lang : 'en') {
    if (!presentation) return '';
    const dari = language === 'fa';
    if (presentation.kind === 'illustration') {
      const caption = dari ? 'تصویر نمونه' : 'Illustration';
      return `<span class="menu-image-presentation menu-image-illustration" data-menu-image-label>${caption}</span>`;
    }
    const sourceLabel = dari ? 'منبع عکس' : 'Photo source';
    const source = presentation.source_url
      ? `<a class="menu-image-source" data-menu-image-label href="${escapeHtml(presentation.source_url)}" title="${escapeHtml(presentation.source_label || sourceLabel)}" target="_blank" rel="noopener noreferrer">${sourceLabel}</a>`
      : '';
    return `<span class="menu-image-presentation menu-image-original" data-menu-image-label>${dari ? 'عکس رستورانت' : 'Restaurant photo'}</span>${source}`;
  }

  function servingCardMarkup(item, restaurant = {}, language = typeof lang === 'string' ? lang : 'en') {
    const dari = language === 'fa';
    const title = dari ? (item?.name_dari || item?.name) : item?.name;
    const brand = dari ? (restaurant.name_dari || restaurant.name) : (restaurant.name || restaurant.name_dari);
    const status = dari ? 'شیوهٔ سرو تأیید نشده' : 'Serving not verified';
    const id = String(restaurant.id || '');
    const theme = SERVING_THEMES[id] ?? [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 6;
    return `<div class="menu-serving-card" data-theme="${theme}"><strong class="menu-serving-brand" title="${escapeHtml(brand)}" dir="auto">${escapeHtml(brand)}</strong><img class="menu-serving-picture" decoding="async" loading="lazy" src="${SERVING_REFERENCE}" alt="${escapeHtml(title)}: ${status}"><strong class="menu-serving-credit">Afghan Eats<span>${status}</span></strong></div>`;
  }

  function withServingFallback(markup, item, restaurant) {
    const template = `<template data-serving-fallback>${servingCardMarkup(item, restaurant)}</template>`;
    return markup.replace('</div><div class="menu-item-copy">', template + '</div><div class="menu-item-copy">');
  }

  function photoComingSoonMarkup(hidden = false, language = typeof lang === 'string' ? lang : 'en') {
    const dari = language === 'fa';
    const status = dari ? 'عکس غذا به‌زودی' : 'Dish photo coming soon';
    return `<div class="menu-dish-photo-soon media-fallback" data-photo-coming-soon${hidden ? ' hidden' : ''}>
      <svg aria-hidden="true" focusable="false" viewBox="0 0 40 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 10h5l2-3h10l2 3h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2Z"/>
        <circle cx="17.5" cy="18" r="4.5"/><path d="M34 2v7m-3.5-3.5h7M36 13v4m-2-2h4"/>
      </svg>
      <small lang="en">Afghan Eats</small><strong lang="${dari ? 'fa' : 'en'}" dir="${dari ? 'rtl' : 'ltr'}">${status}</strong>
    </div>`;
  }

  function decorateMarkup(markup, item, restaurant) {
    const presentation = item?._menuImagePresentation;
    const textOnlyFallback = ['jumeirah-fast-food-herat', '3468d9fe-52be-41a5-9a24-8b0279cb4ff8', 'mr-burger-herat', 'darbar-herat', 'd6003f47-34b0-4b36-9aa9-d7b684da3fd1'].includes(restaurant?.id);
    if (showPhotoComingSoon) {
      // Keep the shared media fallback next to the image so real photos and
      // all their alternate sources still have priority.
      markup = markup.replace(/<div class="menu-photo-placeholder[^"]*"([^>]*)><span>[^<]*<\/span><\/div>/,
        (_, attributes) => photoComingSoonMarkup(/(?:^|\s)hidden(?:\s|$)/.test(attributes)));
      if (presentation?.pendingReview) return markup;
    } else if (textOnlyFallback) {
      markup = markup.replace('<article ', '<article data-menu-text-fallback ');
      if (presentation?.pendingReview) {
        return markup.replace(/<div class="menu-item-media">[\s\S]*?<\/div><div class="menu-item-copy">/,
          '<div class="menu-item-copy">').replace('data-menu-text-fallback ', 'data-menu-text-fallback data-menu-text-only ');
      }
    }
    if (presentation?.pendingReview) {
      return markup.replace(/<div class="menu-photo-placeholder[^>]*><span>[^<]*<\/span><\/div>/,
        servingCardMarkup(item, restaurant));
    }
    if (!showPhotoComingSoon && !textOnlyFallback) markup = withServingFallback(markup, item, restaurant);
    if (!presentation) return markup;
    const branded = presentation.src.endsWith('.webp') && ['shabha-', 'mawlana-', 'fifty-', 'parmis-', 'food-box-', 'sar-ashpaz-', 'darbar-herat-', 'jaspin-branded-', 'uranus-branded-', 'mahtab-branded-', 'lala-omid-branded-', 'jumeirah-branded-', 'istanbul-branded-', 'mrburger-branded-', 'padehda-branded-', 'shah-branded-', 'maza-branded-', 'char-fasl-branded-', 'char-fasl-ghalib-branded-', 'navid-branded-'].some(prefix => presentation.src.startsWith(ASSET_PREFIX + prefix));
    const image = markup.replace('<img ', branded ? '<img data-menu-image-src="true" data-branded-cutout ' : '<img data-menu-image-src="true" ');
    if (branded && presentation.kind === 'illustration') {
      if (['char-fasl-ghalib-branded-', 'navid-branded-', 'mrburger-branded-handmade-', 'jumeirah-branded-evidence-'].some(prefix => presentation.src.startsWith(ASSET_PREFIX + prefix))) {
        const note = typeof lang === 'string' && lang === 'fa' ? 'تصویر ساخته‌شده با هوش مصنوعی' : 'AI-generated picture';
        const choice = presentation.src.endsWith('/jumeirah-branded-evidence-mini-chicken-pizza.webp') ? (typeof lang === 'string' && lang === 'fa' ? ' · نوع مرغ' : ' · Chicken option shown') : '';
        return image.replace('<div class="menu-item-copy">', '<div class="menu-item-copy"><small class="menu-generated-picture-note" data-generated-picture-note>' + note + choice + '</small>');
      }
      return image;
    }
    return image
      .replace('</div><div class="menu-item-copy">', `${imageLabelMarkup(presentation)}</div><div class="menu-item-copy">`);
  }

  function itemForImageRender(item) {
    if (!item?._menuImagePresentation && !item?._menuSourceImageSuppressed) return item;
    return {
      ...item,
      image_url: item._menuImagePresentation?.pendingReview ? ''
        : item._menuImagePresentation?.ownerFallback ? [item.image_url, item._menuImagePresentation.src] : item.image_url,
      description: stripLegacyImageProvenance(item.description),
      description_dari: stripLegacyImageProvenance(item.description_dari),
    };
  }

  function hideMenuImageBadgeOnError(event) {
    const image = event?.target;
    const card = image?.closest?.('.menu-item');
    if (!card) return;
    if (image.hasAttribute('data-menu-image-src')) {
      card.querySelectorAll?.('[data-menu-image-label]')?.forEach((label) => { label.hidden = true; });
    }
    if (!image.hasAttribute?.('data-media-fallbacks')) return;
    const replacement = card.querySelector?.('template[data-serving-fallback]');
    const placeholder = card.querySelector?.('.menu-photo-placeholder');
    if (replacement && placeholder) queueMicrotask(() => {
      // app.js attempts any real alternate source first. Only replace the empty state.
      if (image.hidden && placeholder.isConnected && !placeholder.querySelector('.menu-serving-card')) {
        placeholder.replaceChildren(replacement.content.cloneNode(true));
        placeholder.removeAttribute('aria-label');
      }
    });
  }

  function safeSearchImage(value) {
    if (!value || isDeliveryAppDishImage(value) || imagePath(value) === SERVING_REFERENCE) return '';
    const src = String(value);
    const rootRelative = src.startsWith('/') && !src.startsWith('//') && !src.includes('\\');
    return rootRelative || validImageSrc(src) ? src : '';
  }

  function dishSearchImage(raw, restaurantIds, manifest) {
    if (!raw || typeof raw !== 'object') return '';
    const item = {...raw, id: raw.id ?? raw.item_id ?? raw.dish_id ?? raw.itemId,
      name: raw.name || raw.name_dari || raw.title || '', image_url: raw.image_url || raw.imageUrl || ''};
    const rowIds = [...new Set((restaurantIds || []).filter(Boolean).map(String))];
    let matchedId = rowIds[0];
    let candidate = item;
    for (const id of rowIds) {
      const mapped = applyMenuItemImages({items: [item]}, id, manifest).items[0];
      if (mapped !== item) { matchedId = id; candidate = mapped; break; }
    }
    if (candidate._menuImagePresentation?.pendingReview) return '';
    const safe = suppressMenuReferenceImages({items: [candidate]}, matchedId, manifest).items[0];
    return safeSearchImage(safe.image_url);
  }

  globalThis.AfghanEatsSearchDishImages = Object.freeze({ load: loadMenuImageManifest, image: dishSearchImage, safe: safeSearchImage });
  globalThis.applyMenuItemImages = applyMenuItemImages;
  globalThis.menuImageLabelMarkup = imageLabelMarkup;
  globalThis.hideMenuImageBadgeOnError = hideMenuImageBadgeOnError;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      applyMenuItemImages, imageLabelMarkup, stripLegacyImageProvenance, validImageSrc,
      imagePath, imageFingerprint, classifyMenuIllustration, fillMissingMenuIllustrations, servingCardMarkup,
    };
  }

  // The restaurants directory reads this module without changing menu functions or card hooks.
  if (typeof document !== 'undefined' && document.currentScript?.hasAttribute('data-search-menu-images')) return;

  if (typeof getMenu === 'function') {
    const originalGetMenu = getMenu;
    getMenu = async function getMenuWithImagePresentation(restaurant) {
      const liveMenu = await originalGetMenu(restaurant);
      try {
        const manifest = await loadMenuImageManifest();
        const mapped = manifest ? applyMenuItemImages(liveMenu, restaurant?.id, manifest) : liveMenu;
        const safe = suppressMenuReferenceImages(mapped, restaurant?.id, manifest);
        return fillMissingMenuIllustrations(safe);
      } catch (error) {
        console.warn('[Afghan Eats] Menu image decoration failed; keeping live menu text usable.', error?.message || error);
        return fillMissingMenuIllustrations(suppressMenuReferenceImages(liveMenu, restaurant?.id, null));
      }
    };
  }

  if (typeof menuItemMarkup === 'function') {
    const originalMenuItemMarkup = menuItemMarkup;
    menuItemMarkup = function menuItemMarkupWithImagePresentation(item, ...args) {
      return decorateMarkup(originalMenuItemMarkup(itemForImageRender(item), ...args), item, args[0] || globalThis.currentRestaurant);
    };
  }
  if (typeof publicMenuItemMarkup === 'function') {
    const originalPublicMenuItemMarkup = publicMenuItemMarkup;
    publicMenuItemMarkup = function publicMenuItemMarkupWithImagePresentation(item, ...args) {
      return decorateMarkup(originalPublicMenuItemMarkup(itemForImageRender(item), ...args), item, globalThis.currentRestaurant);
    };
  }
  if (typeof document !== 'undefined') document.addEventListener('error', hideMenuImageBadgeOnError, true);
})();
