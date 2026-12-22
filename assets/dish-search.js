(function () {
  'use strict';

  const CATEGORY_TERMS = {
    afghan: ['afghan', 'traditional', 'herati', 'qabuli', 'qabili', 'kabuli', 'biryani', 'afghan rice', 'افغانی', 'سنتی', 'هراتی', 'قابلی', 'کابلی', 'بریانی', 'پلو'],
    'rice-dishes': ['qabili', 'qabuli', 'kabuli', 'biryani', 'rice', 'pulao', 'pilaf', 'قابلی', 'کابلی', 'بریانی', 'برنج', 'پلو'],
    kebab: ['kebab', 'kabob', 'koobideh', 'doner', 'grilled meat', 'کباب', 'کوبیده', 'دونر'],
    pizza: ['pizza', 'پیتزا'],
    burgers: ['burger', 'hamburger', 'cheeseburger', 'برگر'],
    desserts: ['dessert', 'sweets', 'fruit', 'vanilla', 'ice cream', 'bakery', 'دسر', 'شیرینی', 'میوه', 'وانیل', 'بستنی'],
    iftar: ['iftar', 'ramadan', 'افطار', 'رمضان'],
    'family-platter': ['family platter', 'family', 'platter', 'خانوادگی', 'سینی', 'پلاتر'],
    catering: ['catering', 'event', 'events', 'کترینگ', 'محفل', 'مهمانی'],
    sweets: ['sweets', 'dessert', 'bakery', 'شیرینی', 'دسر']
  };

  let timer = null;
  let requestController = null;
  let requestSequence = 0;

  function esc(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function currentLanguage() {
    return localStorage.getItem('ae_lang') === 'fa' ? 'fa' : 'en';
  }

  function normalizeDish(raw) {
    const restaurant = raw?.restaurant || {};
    return {
      id: raw?.id ?? raw?.itemId ?? raw?.item_id ?? '',
      name: raw?.name || raw?.name_dari || raw?.title || '',
      nameDari: raw?.name_dari || raw?.nameFa || '',
      restaurantName: raw?.restaurantName || raw?.restaurant_name || restaurant?.name || '',
      restaurantNameDari: raw?.restaurantNameDari || raw?.restaurant_name_dari || restaurant?.name_dari || '',
      restaurantId: raw?.restaurantId || raw?.restaurant_id || restaurant?.slug || restaurant?.public_slug || restaurant?.id || '',
      price: Number(raw?.price || 0),
      image: raw?.searchImage || ''
    };
  }

  function dishResultMarkup(dish) {
    const fa = currentLanguage() === 'fa';
    const name = fa && dish.nameDari ? dish.nameDari : dish.name;
    const restaurantName = fa && dish.restaurantNameDari ? dish.restaurantNameDari : dish.restaurantName;
    const media = dish.image
      ? `<div class="smart-card-media"><img src="${esc(dish.image)}" alt="${esc(name)}" loading="lazy" decoding="async"></div>`
      : '';
    const price = dish.price > 0 ? (fa ? `${dish.price.toLocaleString('fa-AF')} افغانی` : `؋ ${dish.price.toLocaleString('en-US')}`) : (fa ? 'قیمت هنگام سفارش' : 'Price at restaurant');

    const target = dish.id ? '&amp;dish=' + encodeURIComponent(dish.id) : '&amp;find=' + encodeURIComponent(name);
    return `<a class="smart-card dish-result-card" href="/restaurant.html?id=${encodeURIComponent(dish.restaurantId)}${target}">
      ${media}
      <div class="smart-card-content">
        <div class="smart-card-title"><h3 dir="auto">${esc(name)}</h3><b dir="ltr">${esc(price)}</b></div>
        <div class="tagline" dir="auto">${esc(restaurantName || (fa ? 'رستورانت هرات' : 'Herat restaurant'))}</div>
        <span class="smart-reason">${fa ? 'مشاهده در منو' : 'View on menu'}</span>
      </div>
    </a>`;
  }

  function renderDishResults(items, query) {
    const host = document.getElementById('dishResults');
    if (!host) return;
    host.setAttribute('aria-live', 'polite');
    host.setAttribute('aria-busy', 'false');
    const dishes = (Array.isArray(items) ? items : []).map(normalizeDish).filter(dish => dish.name && dish.restaurantId).slice(0, 12);
    if (!query) {
      host.innerHTML = '';
      host.hidden = true;
      return;
    }
    host.hidden = false;
    if (!dishes.length) {
      const message = currentLanguage() === 'fa' ? 'غذای مطابق پیدا نشد؛ جستجوی دیگری را امتحان کنید.' : 'No matching dishes. Try another search.';
      host.innerHTML = `<p class="dish-search-empty" role="status">${esc(message)}</p>`;
      return;
    }
    host.innerHTML = dishes.map(dishResultMarkup).join('');
  }

  // Some public menus list a dish in only one language. Keep the customer's
  // query on screen and use a translated term only when there is no match.
  function alternateTerm(query) {
    const key = aeNormalizeFoodSearch(query);
    const pairs = [
      ['kebab', 'کباب'], ['qabuli', 'قابلی'], ['mantu', 'منتو'], ['pizza', 'پیتزا'],
      ['karahi', 'کرایی'], ['burger', 'برگر'], ['doner', 'دونر'], ['ice cream', 'بستنی']
    ];
    for (const [en, fa] of pairs) {
      if (key === fa) return en;
      if (key === en) return fa;
    }
    return '';
  }

  function localDishMatches(query) {
    const needle = aeNormalizeFoodSearch(query);
    const source = typeof restaurants !== 'undefined' && Array.isArray(restaurants) ? restaurants : [];
    if (needle.length < 2 || !source.length) return [];
    const results = [];
    for (const restaurant of source) {
      if (typeof isCustomerVisibleRestaurant === 'function' && !isCustomerVisibleRestaurant(restaurant)) continue;
      if (window.aeBrowseAreaMatchesRestaurant && !window.aeBrowseAreaMatchesRestaurant(restaurant)) continue;
      const routeId = restaurant?.slug || restaurant?.public_slug || restaurant?.id;
      for (const item of restaurant?._items || []) {
        if (!item || item.archived_at || item.is_archived || item.status === 'archived') continue;
        const hay = aeNormalizeFoodSearch(`${item?.name || ''} ${item?.name_dari || ''} ${item?.description || ''} ${item?.description_dari || ''}`);
        if (!hay.includes(needle)) continue;
        results.push({
          ...item,
          restaurantId: routeId,
          restaurantName: restaurant?.name || '',
          restaurantNameDari: restaurant?.name_dari || ''
        });
        if (results.length >= 12) return results;
      }
    }
    return results;
  }

  async function fetchDishResults(query, signal) {
    const base = String(window.AFGHAN_EATS_CONFIG?.apiBaseUrl || '').replace(/\/$/, '');
    if (!base) throw new Error('Dish API is not configured');

    const response = await fetch(`${base}/api/dishes?q=${encodeURIComponent(query)}`, {
      headers: { Accept: 'application/json' },
      signal
    });
    if (!response.ok) throw new Error(`Dish search unavailable (${response.status})`);
    const data = await response.json();
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.dishes)) return data.dishes;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  }

  async function renderSafeResults(items, query, requestId, input) {
    const rows = (Array.isArray(items) ? items : []).filter(raw => {
      const dish = normalizeDish(raw);
      return dish.name && dish.restaurantId;
    }).slice(0, 12);
    const photo = window.AfghanEatsSearchDishImages;
    const manifest = rows.length && photo ? await photo.load().catch(() => null) : null;
    if (requestId !== requestSequence || query !== String(input?.value || '').trim()) return;
    const directory = typeof restaurants !== 'undefined' && Array.isArray(restaurants) ? restaurants : [];
    renderDishResults(rows.map(raw => {
      const rawRestaurant = raw?.restaurant || {};
      const ids = [normalizeDish(raw).restaurantId, raw?.restaurant_id, rawRestaurant.id, rawRestaurant.slug, rawRestaurant.public_slug].filter(Boolean).map(String);
      const match = directory.find(r => [r?.id, r?.slug, r?.public_slug].some(v => v != null && ids.includes(String(v))));
      const candidates = [...ids, match?.id, match?.slug, match?.public_slug];
      // If the policy module is unavailable, never fall back to unreviewed search image URLs.
      return {...raw, searchImage: manifest && photo ? photo.image(raw, candidates, manifest) : ''};
    }), query);
  }

  async function runSearch() {
    const input = document.getElementById('search');
    const query = String(input?.value || '').trim();
    const requestId = ++requestSequence;
    requestController?.abort();
    requestController = null;

    if (typeof window.advancedRestaurantSearch === 'function') window.advancedRestaurantSearch();
    if (query.length < 2) {
      renderDishResults([], '');
      return;
    }

    const controller = new AbortController();
    requestController = controller;
    const host = document.getElementById('dishResults');
    if (host) {
      host.hidden = false;
      host.setAttribute('aria-busy', 'true');
    }

    const current = () => requestId === requestSequence && query === String(input?.value || '').trim();
    const eligible = results => {
      if (!window.aeBrowseAreaSelected?.()) return results;
      const rows = typeof restaurants !== 'undefined' && Array.isArray(restaurants) ? restaurants : [];
      return results.filter(raw => {
        const id = String(normalizeDish(raw).restaurantId);
        return rows.some(row => [row.id, row.slug, row.public_slug].some(value => value != null && String(value) === id)
          && window.aeBrowseAreaMatchesRestaurant(row));
      });
    };
    const alt = alternateTerm(query);
    try {
      let results = await fetchDishResults(aeNormalizeDiscoveryText(query), controller.signal);
      if (!current()) return;
      if (!results.length && typeof loadData === 'function' && typeof restaurants !== 'undefined' && !restaurants.length) {
        await loadData();
        if (!current()) return;
      }
      results = eligible(results);
      if (!results.length) results = localDishMatches(query);
      if (!results.length && alt) {
        results = localDishMatches(alt);
        if (!results.length) {
          const translated = await fetchDishResults(alt, controller.signal);
          if (!current()) return;
          results = eligible(translated);
        }
      }
      await renderSafeResults(results, query, requestId, input);
    } catch (error) {
      if (error?.name === 'AbortError' || !current()) return;
      const local = localDishMatches(query);
      await renderSafeResults(local.length || !alt ? local : localDishMatches(alt), query, requestId, input);
    } finally {
      if (requestId === requestSequence && host) host.setAttribute('aria-busy', 'false');
    }
  }

  function scheduleSearch() {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 250);
  }

  function setCategory(button) {
    document.querySelectorAll('[data-dish-category]').forEach(chip => {
      const active = chip === button;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    window.AE_DISH_CATEGORY = button?.dataset.dishCategory || '';
    if (typeof window.advancedRestaurantSearch === 'function') window.advancedRestaurantSearch();
    scheduleSearch();
  }

  function init() {
    const input = document.getElementById('search');
    if (!input) return;

    const initialQuery = new URLSearchParams(location.search).get('q') || '';
    if (initialQuery && !input.value) input.value = initialQuery;

    input.addEventListener('input', scheduleSearch);
    document.querySelectorAll('[data-dish-category]').forEach(chip => {
      chip.addEventListener('click', () => setCategory(chip));
    });

    const all = document.querySelector('[data-dish-category=""]');
    if (all) setCategory(all);
    if (initialQuery) scheduleSearch();
  }

  window.AfghanEatsDishSearch = {
    runSearch,
    scheduleSearch,
    categoryTerms: CATEGORY_TERMS
  };

  document.addEventListener('DOMContentLoaded', init);
})();

