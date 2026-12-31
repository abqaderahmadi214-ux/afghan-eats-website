(() => {
  'use strict';

  const MANIFEST_URL = '/data/menu-item-images.json?v=20261230-brand-v1';
  const BEVERAGE_MANIFEST_URL = '/data/public-beverage-image-manifest.json?v=20261231-v1';
  const FETCH_TIMEOUT_MS = 3500;
  const showPhotoComingSoon = typeof document !== 'undefined'
    && document.currentScript?.hasAttribute?.('data-dish-photo-coming-soon') === true;
  const SERVING_REFERENCE = '/assets/menu-item-images/templated/generic/serving-reference.webp';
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

  function isGenericDishImage(value) {
    const path = imagePath(value);
    return path.startsWith(ASSET_PREFIX + 'templated/generic/')
      || path === SERVING_REFERENCE
      || path.startsWith(ASSET_PREFIX + 'generic/');
  }

  function isDeadFirebaseImageUrl(value) {
    try {
      return new URL(String(value || '')).hostname === 'firebasestorage.googleapis.com';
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

  // The approved Parmis design: authentic local logo (or an honest name-only
  // fallback), an individually verified palette, and one Afghan Eats wordmark.
  function brandForRestaurant(manifest, ids) {
    const candidates = (ids || []).filter(Boolean).map(String);
    const brands = manifest?.brands || {};
    const found = candidates.map(id => brands[id]).find(Boolean) || Object.values(brands).find(row =>
      Array.isArray(row?.aliases) && row.aliases.some(alias => candidates.includes(String(alias))));
    if (!found || !Array.isArray(found.colors) || found.colors.length !== 3 ||
      !found.colors.every(color => /^#[0-9a-f]{6}$/i.test(color))) return null;
    const logo = typeof found.logo === 'string' && /^\/assets\/restaurant-logos\/menu-brands\/[a-z0-9-]+\.png$/.test(found.logo) ? found.logo : '';
    return { name: String(found.name || ''), colors: found.colors, logo, shape: found.shape === 'wide' ? 'wide' : 'circle', status: found.status === 'profile-match' && logo ? 'profile-match' : 'unverified' };
  }

  function brandFrameParts(brand, mediaKind, mask) {
    if (!brand || !['cutout', 'light-photo', 'photo', 'masked', 'foreground'].includes(mediaKind)) return null;
    const usesMask = ['masked','foreground'].includes(mediaKind);
    if (usesMask && (typeof mask !== 'string' || !/^\/assets\/menu-photo-masks\/[a-f0-9]{16}\.svg$/.test(mask))) return null;
    const [center, mid, edge] = brand.colors;
    const styles = `--ae-brand-center:${center};--ae-brand-mid:${mid};--ae-brand-edge:${edge};${usesMask ? `--ae-photo-mask:url('${mask}');` : ''}`;
    const name = escapeHtml(brand.name);
    const logo = brand.logo ? `<span class="ae-dish-restaurant-logo${brand.shape === 'wide' ? ' ae-dish-logo-wide' : ''}" role="img" aria-label="${name}" style="background-image:url('${brand.logo}')"></span>`
      : `<span class="ae-dish-restaurant-name" dir="auto">${name}</span>`;
    return { attributes: `data-brand-photo="${mediaKind}" data-brand-status="${brand.status}"${usesMask ? ` data-brand-mask="${mask}"` : ''} style="${styles}"`,
      overlays: `${logo}<span class="ae-dish-afghan-eats" lang="en" dir="ltr">Afghan Eats</span>` };
  }

  function applyMenuItemImages(menu, restaurantId, manifest) {
    if (!menu || typeof menu !== 'object' || !Array.isArray(menu.items)
      || manifest?.version !== 1 || !manifest.restaurants || typeof manifest.restaurants !== 'object') return menu;
    const restaurant = manifest.restaurants[String(restaurantId ?? '')];
    if (!restaurant?.items || typeof restaurant.items !== 'object') return menu;
    let changed = false;
    const items = menu.items.map((item) => {
      if (!item || typeof item !== 'object' || item.id == null || item.name == null) return item;
      const hold = restaurant.held_items?.[String(item.id)];
      if (hold?.item_name === item.name && matchesImageBaseline(item, hold)) {
        changed = true;
        return { ...item, image_url: '', _menuSourceImageSuppressed: true,
          _menuImagePresentation: { kind: 'unavailable', src: '', pendingReview: true } };
      }
      const fallback = restaurant.owner_image_fallbacks?.[String(item.id)];
      if (item.image_url && fallback?.item_name === item.name && validImageSrc(fallback.src) && !isGenericDishImage(fallback.src) && matchesImageBaseline(item, fallback)) {
        changed = true;
        return { ...item, _menuImagePresentation: { kind: 'illustration', src: fallback.src, ownerFallback: true } };
      }
      const mapping = restaurant.items[String(item.id)];
      if (!mapping || typeof mapping !== 'object' || mapping.item_name !== item.name
        || !['original', 'illustration'].includes(mapping.kind) || !validImageSrc(mapping.src)
        || isGenericDishImage(mapping.src) || !matchesImageBaseline(item, mapping)) return item;
      changed = true;
      return {
        ...item,
        image_url: mapping.src,
        _menuImagePresentation: {
          kind: mapping.kind,
          src: mapping.src,
          photoFrame: mapping.photo_frame || '',
          brandMedia: mapping.brand_media || '',
          brandMask: mapping.brand_mask || '',
          restaurantBrand: brandForRestaurant(manifest, [restaurantId]),
          pendingReview: mapping.pending_recipe_review === true,
          source_url: typeof mapping.source_url === 'string' && /^https:\/\//i.test(mapping.source_url) ? mapping.source_url : '',
          source_label: typeof mapping.source_label === 'string' ? mapping.source_label : '',
        },
      };
    });
    return changed ? { ...menu, items } : menu;
  }

  // Identical packaged beverages deliberately reuse one product photo. Keep their
  // associations separate from ordinary dish-photo uniqueness audits. Fail closed
  // if the ordinary photo/hold baseline changed, or the beverage mapping is invalid.
  function mergeBeverageImageManifest(manifest, beverage) {
    if (manifest?.version !== 1 || beverage?.schema !== 'afghan-eats-public-beverage-images-v1'
      || !Array.isArray(beverage.entries) || beverage.entries.length > 1000) return manifest;
    const restaurants = { ...manifest.restaurants };
    // Reconcile only the exact previously approved generic-soda label. Do not
    // rewrite or publish the complete ordinary photo manifest.
    for (const row of Array.isArray(beverage.legacyLabels) ? beverage.legacyLabels.slice(0, 2) : []) {
      const rid=String(row?.restaurantId||''), id=String(row?.itemId||''), base=restaurants[rid], prev=base?.items?.[id];
      if (!prev || prev.item_name!==row.expectedName || typeof row.nextName!=='string' || !['Small Soft Drink','Large Soft Drink'].includes(row.nextName)) continue;
      restaurants[rid]={...base,items:{...base.items,[id]:{...prev,item_name:row.nextName}}};
    }
    const seen = new Set();
    for (const row of beverage.entries) {
      const restaurantId = String(row?.restaurantId || '');
      const itemId = String(row?.itemId || '');
      const key = String(row?.key || '');
      const mapping = row?.mapping;
      const base = restaurants[restaurantId];
      const scope = JSON.stringify([restaurantId, itemId]);
      if (!base?.items || !restaurantId || !itemId || seen.has(scope)
        || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)
        || mapping?.src !== ASSET_PREFIX + 'beverages/' + key + '.webp'
        || mapping.kind !== 'illustration' || mapping.reviewed !== true
        || mapping.brand_media !== 'cutout' || typeof mapping.item_name !== 'string'
        || typeof mapping.expected_image_path !== 'string'
        || typeof mapping.expected_image_fingerprint !== 'string'
        || JSON.stringify(base.items[itemId] ?? null) !== JSON.stringify(row.expectedMapping ?? null)
        || JSON.stringify(base.held_items?.[itemId] ?? null) !== JSON.stringify(row.expectedHeld ?? null)) continue;
      const heldItems = { ...base.held_items };
      delete heldItems[itemId];
      restaurants[restaurantId] = { ...base, items: { ...base.items, [itemId]: mapping }, held_items: heldItems };
      seen.add(scope);
    }
    return { ...manifest, restaurants };
  }

  function loadMenuImageManifest() {
    if (manifestPromise) return manifestPromise;
    const request = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const beverageRequest = fetch(BEVERAGE_MANIFEST_URL, {
          signal: controller.signal, headers: { Accept: 'application/json' }
        }).then(result => result.ok ? result.json() : null).catch(() => null);
        const response = await fetch(MANIFEST_URL, { signal: controller.signal, headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(`Image manifest request failed (${response.status})`);
        const data = await response.json();
        if (data?.version !== 1 || !data.restaurants || typeof data.restaurants !== 'object') {
          throw new Error('Unsupported menu image manifest');
        }
        return mergeBeverageImageManifest(data, await beverageRequest);
      } catch (error) {
        console.warn('[Afghan Eats] Menu image manifest unavailable; leaving unverified pictures blank.', error?.message || error);
        return null;
      } finally {
        clearTimeout(timer);
      }
    })();
    manifestPromise = request;
    request.then(data => {
      if (!data && manifestPromise === request) manifestPromise = null;
    });
    return request;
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
      if (isDeadFirebaseImageUrl(item.image_url)) {
        changed = true;
        return { ...item, image_url: '', _menuSourceImageSuppressed: true, _deadFirebaseDishImageSuppressed: true };
      }
      const scope = manifest?.restaurants?.[String(restaurantId ?? '')];
      const mapping = scope?.items?.[String(item.id)] || scope?.held_items?.[String(item.id)];
      if (mapping && !matchesImageBaseline(item, mapping)) return item;
      if (mapping && mapping.item_name !== item.name) {
        changed = true;
        return { ...item, image_url: '', _menuSourceImageSuppressed: true };
      }
      const text = [item.description, item.description_dari].filter(Boolean).join(' ');
      if (stripLegacyImageProvenance(text) === text.replace(/\s{2,}/g, ' ').trim()) return item;
      changed = true;
      return { ...item, image_url: '', _menuSourceImageSuppressed: true };
    });
    return changed ? { ...menu, items } : menu;
  }

  function classifyMenuIllustration() {
    // A keyword or category is not a visual verification of a particular dish.
    return '';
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
    const shown = new Set();
    const items = menu.items.map((item) => {
      if (!item || typeof item !== 'object' || !item.image_url) return item;
      const path = imagePath(item.image_url);
      // Reviewed pictures have unique asset paths. A stale generic or repeated
      // source cannot be used for a different dish when a manifest is missing.
      const invalid = isDeliveryAppDishImage(item.image_url)
        || isDeadFirebaseImageUrl(item.image_url) || isGenericDishImage(item.image_url)
        || shown.has(path);
      if (!invalid) { shown.add(path); return item; }
      changed = true;
      return { ...item, image_url: '', _menuSourceImageSuppressed: true,
        _menuImagePresentation: { kind: 'unavailable', src: '', pendingReview: true } };
    });
    return changed ? { ...menu, items } : menu;
  }

  function escapeHtml(value) {
    return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
  }

  function imageLabelMarkup(presentation, language = typeof lang === 'string' ? lang : 'en') {
    return '';
  }

  function servingCardMarkup(item, restaurant = {}, language = typeof lang === 'string' ? lang : 'en') {
    const dari = language === 'fa';
    const title = dari ? (item?.name_dari || item?.name) : item?.name;
    const brand = dari ? (restaurant.name_dari || restaurant.name) : (restaurant.name || restaurant.name_dari);
    const status = dari ? 'شیوهٔ سرو تأیید نشده' : 'Serving not verified';
    const id = String(restaurant.id || '');
    const theme = SERVING_THEMES[id] ?? [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 6;
    return `<div class="menu-serving-card" data-theme="${theme}"><strong class="menu-serving-brand" title="${escapeHtml(brand)}" dir="auto">${escapeHtml(brand)}</strong><svg class="menu-serving-picture" viewBox="0 0 320 180" role="img" aria-label="${escapeHtml(title)}: ${escapeHtml(status)}" focusable="false" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="312" height="172" rx="24" fill="var(--serving-accent)" fill-opacity=".12"/><ellipse cx="160" cy="99" rx="106" ry="51" fill="#fbf8f1" stroke="var(--serving-accent)" stroke-width="7"/><ellipse cx="160" cy="94" rx="87" ry="36" fill="var(--serving-ink)" fill-opacity=".1" stroke="var(--serving-ink)" stroke-width="3"/><path d="M105 106c25 20 85 20 110 0" fill="none" stroke="var(--serving-accent)" stroke-width="5" stroke-linecap="round"/><circle cx="132" cy="83" r="5" fill="var(--serving-accent)"/><circle cx="159" cy="76" r="5" fill="var(--serving-accent)"/><circle cx="186" cy="84" r="5" fill="var(--serving-accent)"/></svg><strong class="menu-serving-credit">Afghan Eats<span>${status}</span></strong></div>`;
  }

  function withServingFallback(markup, item, restaurant) {
    const template = `<template data-serving-fallback>${servingCardMarkup(item, restaurant)}</template>`;
    return markup.replace('</div><div class="menu-item-copy">', template + '</div><div class="menu-item-copy">');
  }

  function photoComingSoonMarkup(hidden = false, language = typeof lang === 'string' ? lang : 'en') {
    const dari = language === 'fa';
    const status = dari ? 'عکس موجود نیست' : 'Photo unavailable';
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
    if (!presentation) {
      return item?.image_url && !item?._menuSourceImageSuppressed
        ? markup.replace('<img ', '<img data-menu-photo="true" ')
        : markup;
    }
    const branded = presentation.src.endsWith('.webp') && ['shabha-', 'mawlana-', 'fifty-', 'parmis-', 'food-box-', 'sar-ashpaz-', 'darbar-herat-', 'jaspin-branded-', 'uranus-branded-', 'mahtab-branded-', 'lala-omid-branded-', 'jumeirah-branded-', 'istanbul-branded-', 'mrburger-branded-', 'padehda-branded-', 'shah-branded-', 'maza-branded-', 'char-fasl-branded-', 'char-fasl-ghalib-branded-', 'navid-branded-'].some(prefix => presentation.src.startsWith(ASSET_PREFIX + prefix));
    const menuPhotoAttrs = 'data-menu-photo="true" ';
    let image = markup.replace('<img ', branded ? `<img data-menu-image-src="true" data-branded-cutout ${menuPhotoAttrs}` : `<img data-menu-image-src="true" ${menuPhotoAttrs}`);
    const parts = brandFrameParts(presentation.restaurantBrand, presentation.brandMedia, presentation.brandMask);
    if (parts && image.includes('<img ')) {
      image = image.replace('class="menu-item-media ae-food-frame"', `class="menu-item-media ae-food-frame ae-restaurant-brand-frame" ${parts.attributes}`)
        .replace('<img ', `${parts.overlays}<img `);
    } else if (presentation.photoFrame === 'shah' && image.includes('<img ')) {
      const name = restaurant?.name || restaurant?.name_dari || 'Afghan Eats';
      image = image.replace('class="menu-item-media ae-food-frame"', 'class="menu-item-media ae-food-frame ae-reviewed-photo-frame"')
        .replace('<img ', `<span class="ae-photo-brand" dir="auto">${escapeHtml(name)}</span><span class="ae-photo-credit" lang="en">Afghan Eats</span><img `);
    }
    return image;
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
    if (!value || isDeliveryAppDishImage(value) || isDeadFirebaseImageUrl(value) || isGenericDishImage(value)) return '';
    const src = String(value);
    const rootRelative = src.startsWith('/') && !src.startsWith('//') && !src.includes('\\');
    return rootRelative || validImageSrc(src) ? src : '';
  }

  function dishSearchSelection(raw, restaurantIds, manifest) {
    const empty = { src: '', frame: null, representative: false };
    if (!raw || typeof raw !== 'object') return empty;
    const item = {...raw, id: raw.id ?? raw.item_id ?? raw.dish_id ?? raw.itemId,
      name: raw.name || raw.name_dari || raw.title || '', image_url: raw.image_url || raw.imageUrl || ''};
    const rowIds = [...new Set((restaurantIds || []).filter(Boolean).map(String))];
    let matchedId = rowIds[0];
    let candidate = item;
    for (const id of rowIds) {
      const mapped = applyMenuItemImages({items: [item]}, id, manifest).items[0];
      if (mapped !== item) { matchedId = id; candidate = mapped; break; }
    }
    const p = candidate._menuImagePresentation;
    if (p?.pendingReview) return empty;
    const safe = suppressMenuReferenceImages({items: [candidate]}, matchedId, manifest).items[0];
    const src = p?.ownerFallback && isDeadFirebaseImageUrl(candidate.image_url) ? safeSearchImage(p.src) : safeSearchImage(safe.image_url);
    if (!src) return empty;
    return { src, frame: brandFrameParts(p?.restaurantBrand, p?.brandMedia, p?.brandMask),
      representative: p?.kind === 'illustration' && src === p.src };
  }

  // Static search records contain the observed image path and opaque URL
  // fingerprint, never signed source URLs. Only an exact approved mapping can
  // yield a photo; a held/unmapped item remains text-only.
  function snapshotDishSearchSelection(raw, restaurantId, manifest) {
    const empty = { src: '', frame: null, representative: false };
    if (!raw || manifest?.version !== 1) return empty;
    const scope = manifest.restaurants?.[String(restaurantId || '')];
    const mapping = scope?.items?.[String(raw.id || '')];
    const baseline = raw.photoBaseline;
    if (!mapping || scope?.held_items?.[String(raw.id)] || !baseline
      || mapping.item_name !== raw.name || mapping.pending_recipe_review === true
      || !['original', 'illustration'].includes(mapping.kind)
      || !mapping.src?.startsWith(ASSET_PREFIX) || !validImageSrc(mapping.src)
      || isGenericDishImage(mapping.src)) return empty;
    if (!Object.prototype.hasOwnProperty.call(mapping, 'expected_image_path')
      || mapping.expected_image_path !== baseline.path
      || (Object.prototype.hasOwnProperty.call(mapping, 'expected_image_fingerprint')
        && mapping.expected_image_fingerprint !== baseline.fingerprint)
      || Object.prototype.hasOwnProperty.call(mapping, 'expected_image_url')
      || (Object.prototype.hasOwnProperty.call(mapping, 'expected_updated_at')
        && mapping.expected_updated_at !== raw.updated_at)) return empty;
    return { src: mapping.src,
      frame: brandFrameParts(brandForRestaurant(manifest, [restaurantId]), mapping.brand_media, mapping.brand_mask),
      representative: mapping.kind === 'illustration' };
  }

  function dishSearchImage(raw, ids, manifest) {
    return dishSearchSelection(raw, ids, manifest).src;
  }

  function addRepresentativePhotoNote(content, items, language = typeof lang === 'string' ? lang : 'en') {
    if (!content || !Array.isArray(items) || !items.some(i => i?._menuImagePresentation?.kind === 'illustration' && !i._menuImagePresentation.pendingReview)) return;
    if (content.querySelector?.('[data-representative-photo-note]')) return;
    const note = language === 'fa'
      ? 'برخی عکس‌ها نمونهٔ غذا هستند؛ شکل واقعی سرو ممکن است متفاوت باشد.'
      : 'Some dish photos are representative; actual servings may differ.';
    content.insertAdjacentHTML?.('afterbegin', '<p class="ae-photo-note" data-representative-photo-note>' + escapeHtml(note) + '</p>');
  }
  globalThis.addRepresentativePhotoNote = addRepresentativePhotoNote;

  function dishSearchFrame(raw, ids, manifest) {
    return dishSearchSelection(raw, ids, manifest).frame;
  }
  globalThis.AfghanEatsSearchDishImages = Object.freeze({ load: loadMenuImageManifest, image: dishSearchImage, safe: safeSearchImage, frame: dishSearchFrame, select: dishSearchSelection, selectSnapshot: snapshotDishSearchSelection });
  globalThis.applyMenuItemImages = applyMenuItemImages;
  globalThis.menuImageLabelMarkup = imageLabelMarkup;
  globalThis.hideMenuImageBadgeOnError = hideMenuImageBadgeOnError;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      mergeBeverageImageManifest, applyMenuItemImages, imageLabelMarkup, stripLegacyImageProvenance, validImageSrc, isDeadFirebaseImageUrl, suppressMenuReferenceImages,
      imagePath, imageFingerprint, classifyMenuIllustration, fillMissingMenuIllustrations, servingCardMarkup, isGenericDishImage, dishSearchImage, brandForRestaurant, brandFrameParts, dishSearchFrame, dishSearchSelection, snapshotDishSearchSelection,
    };
  }

  // If a small presentation mask fails on a weak connection, never show an
  // invisible photo or the obsolete branded poster. Keep dish text accessible;
  // the next render attempts the mask again. The probe shares browser caching.
  const maskRequests = new Map();
  function verifyLoadedMask(event) {
    const image = event?.target;
    if (typeof Image !== 'function' || !image?.matches?.('img[data-menu-photo]')) return;
    const frame = image.closest?.(':is([data-brand-photo="masked"],[data-brand-photo="foreground"])');
    const path = frame?.dataset?.brandMask;
    if (!path || !/^\/assets\/menu-photo-masks\/[a-f0-9]{16}\.svg$/.test(path)) return;
    let request = maskRequests.get(path);
    if (!request) {
      request = new Promise(resolve => {
        const probe = new Image();
        probe.onload = () => resolve(true);
        probe.onerror = () => resolve(false);
        probe.src = path;
      });
      maskRequests.set(path, request);
      request.then(ok => { if (!ok && maskRequests.get(path) === request) maskRequests.delete(path); });
    }
    request.then(ok => {
      if (ok || !frame.isConnected || !image.isConnected || frame.dataset.brandMask !== path) return;
      image.hidden = true;
      frame.classList.add('ae-brand-mask-unavailable');
      const placeholder = frame.querySelector('.media-fallback');
      if (placeholder) placeholder.hidden = false;
      else frame.hidden = true;
    });
  }
  if (typeof document !== 'undefined') document.addEventListener('load', verifyLoadedMask, true);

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
      return decorateMarkup(originalPublicMenuItemMarkup(itemForImageRender(item), ...args), item, args[0] || globalThis.currentRestaurant);
    };
  }
  if (typeof document !== 'undefined') document.addEventListener('error', hideMenuImageBadgeOnError, true);
})();
