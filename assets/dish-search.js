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
  let dishState = { items: [], query: '', visible: 12, pending: 0, failed: 0, cached: 0 };
  let publicSnapshotPromise = null;
  const liveMenuCache = new Map();
  let catalogIdentity = '';
  let renderedDishCards = '';

  // Verified additions are stored separately from the large historical index,
  // preserving prior public source fields and requiring the exact base revision.
  function mergeVerifiedBeverageSearchSnapshot(base, delta) {
    if (!base?.restaurants || delta?.schema!=='afghan-eats-public-beverage-search-v1' || delta.baseVerifiedAt!==base.verifiedAt || !Number.isFinite(Date.parse(delta.verifiedAt)) || Date.parse(delta.verifiedAt)<Date.parse(base.verifiedAt) || !Array.isArray(delta.menus) || delta.menus.length!==16) return base;
    const restaurants={...base.restaurants}, seen=new Set();
    for (const scope of delta.menus) {
      const id=String(scope.restaurantId||''), prev=restaurants[id];
      if (!prev || seen.has(id) || prev.route!==scope.route || prev.listedCount!==scope.expectedListedCount || prev.restaurantUpdatedAt!==scope.expectedRestaurantUpdatedAt || !Array.isArray(prev.items) || !Array.isArray(scope.items)) return base;
      seen.add(id);
      const rows=new Map(prev.items.map(x=>[x.id,x]));
      if (rows.size!==prev.items.length) return base;
      const changed=new Set();
      for (const edit of scope.items) {
        const item=edit?.next, itemId=String(item?.id||'');
        if (!itemId || changed.has(itemId) || typeof item.name!=='string' || typeof item.name_dari!=='string' || ![10,20,30,40,50].includes(item.price) || (item.photoBaseline?.path||'') || (item.photoBaseline?.fingerprint||'') || Object.keys(item).some(k=>!['id','name','name_dari','price','description','description_dari','updated_at','photoBaseline'].includes(k))) return base;
        changed.add(itemId);
        const old=rows.get(itemId);
        if (edit.expected===null) {
          if (old) return base; rows.set(itemId,item);
        } else {
          if (!old || ['id','name','name_dari','price','updated_at'].some(k=>(old[k]??null)!==(edit.expected[k]??null))) return base;
          rows.set(itemId,{...old,name:item.name,name_dari:item.name_dari,price:item.price,updated_at:item.updated_at});
        }
      }
      if (rows.size!==scope.itemCount || scope.listedCount-prev.listedCount!==rows.size-prev.items.length) return base;
      restaurants[id]={...prev,listedCount:scope.listedCount,restaurantUpdatedAt:scope.restaurantUpdatedAt,items:[...rows.values()]};
    }
    return {...base,verifiedAt:delta.verifiedAt,restaurants};
  }

  function loadPublicSearchSnapshot() {
    if (publicSnapshotPromise) return publicSnapshotPromise;
    const request = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const options={signal:controller.signal,headers:{Accept:'application/json'}};
        const deltaWork=fetch('/data/public-beverage-search-delta.json?v=20261231-v1',options).then(r=>r.ok?r.json():null).catch(()=>null);
        const response = await fetch('/data/public-dish-search-index.json?v=20261230-current-v1', options);
        const data = response.ok ? await response.json() : null;
        const base=data?.schema === 'afghan-eats-public-dish-search-v1' && data.restaurants && typeof data.restaurants === 'object' && Number.isFinite(Date.parse(data.verifiedAt)) ? data : null;
        return base?mergeVerifiedBeverageSearchSnapshot(base,await deltaWork):null;
      } catch { return null; }
      finally { clearTimeout(timer); }
    })();
    publicSnapshotPromise = request;
    request.then(data => { if (!data && publicSnapshotPromise === request) publicSnapshotPromise = null; });
    return request;
  }

  function liveListing(restaurant) {
    return Boolean(restaurant?._browse_menu_preview || ((!restaurant?.status || restaurant.status === 'active')
      && (restaurant?.public_menu_item_count != null || restaurant?.menu_preview_item_count != null || restaurant?.menu_item_count != null)));
  }

  function visibleListing(restaurant) {
    return restaurant && (!['archived','hidden','deleted','rejected','declined','suspended','disabled','inactive'].some(
      state => [restaurant.status, restaurant.application_status, restaurant.partner_application_status].some(value => String(value || '').toLowerCase().trim() === state)
    )) && !restaurant.archived_at && !restaurant.is_archived && !restaurant.hidden && !restaurant.is_hidden
      && (typeof isCustomerVisibleRestaurant !== 'function' || isCustomerVisibleRestaurant(restaurant));
  }

  function indexEntry(restaurant, snapshot) {
    if (!snapshot?.restaurants) return null;
    const id = String(restaurant?.id || '');
    if (snapshot.restaurants[id]) return { id, ...snapshot.restaurants[id], verifiedAt:snapshot.verifiedAt };
    // Explicit legacy aliases were matched to the current public listing by
    // exact restaurant name, never by similarity of dish name.
    for (const [canonical, entry] of Object.entries(snapshot.restaurants)) {
      if (entry.aliases?.includes(id) && String(entry.name).toLowerCase().trim() === String(restaurant?.name || '').toLowerCase().trim()) {
        return { id: canonical, ...entry, verifiedAt:snapshot.verifiedAt };
      }
    }
    return null;
  }

  function matchesSnapshotRevision(entry, restaurant) {
    if (!entry || !Array.isArray(entry.items)) return false;
    if (!liveListing(restaurant)) return true;
    const count = restaurant.public_menu_item_count ?? restaurant.menu_preview_item_count ?? restaurant.menu_item_count;
    const route = restaurant._browse_menu_preview ? 'restaurants.getBrowseMenu' : 'restaurants.getMenu';
    return entry.id === String(restaurant.id) && entry.route === route
      && Number(count) === Number(entry.listedCount)
      && (!restaurant.updated_at || restaurant.updated_at === entry.restaurantUpdatedAt);
  }

  function snapshotAge(entry) { return Date.now()-Date.parse(entry?.verifiedAt); }
  const FRESH_SNAPSHOT_MS=24*60*60*1000;
  // Older reviewed results are temporary and explicitly marked; never
  // display an obsolete revision or an indefinitely stale menu.
  const MAX_CACHED_SNAPSHOT_MS=7*FRESH_SNAPSHOT_MS;

  async function exactLiveMenu(restaurant) {
    if (typeof trpcQuery !== 'function') return null;
    const route = restaurant._browse_menu_preview ? 'restaurants.getBrowseMenu' : 'restaurants.getMenu';
    const key = JSON.stringify([restaurant.id,route,restaurant.public_menu_item_count ?? restaurant.menu_preview_item_count ?? restaurant.menu_item_count,restaurant.updated_at]);
    let cached = liveMenuCache.get(key);
    if (!cached || Date.now()-cached.at>120000) {
      const pending = Promise.resolve().then(() => trpcQuery(route,{restaurantId:restaurant.id})).then(menu => Array.isArray(menu?.items) ? menu.items : null).catch(() => null);
      cached={at:Date.now(),pending};
      liveMenuCache.set(key,cached);
      pending.then(items => { if (!items && liveMenuCache.get(key)?.pending === pending) liveMenuCache.delete(key); });
    }
    return await cached.pending;
  }

  async function resolveSearchMenus() {
    const rows = typeof restaurants !== 'undefined' && Array.isArray(restaurants) ? restaurants.filter(visibleListing) : [];
    const snapshot = await loadPublicSearchSnapshot();
    const menus = new Map(), pending = [];
    for (const restaurant of rows) {
      if (Array.isArray(restaurant._aePublishedMenuItems)) {
        menus.set(restaurant,{items:restaurant._aePublishedMenuItems});
        continue;
      }
      const entry = indexEntry(restaurant,snapshot);
      const sameRevision=matchesSnapshotRevision(entry,restaurant);
      const age=snapshotAge(entry);
      if (sameRevision && Number.isFinite(age) && age<=FRESH_SNAPSHOT_MS) {
        menus.set(restaurant,{items:entry.items,snapshotId:entry.id});
      } else if (liveListing(restaurant)) {
        // Show the last reviewed identity/price/photo set immediately only
        // for a matching current listing, with an explicit updating notice.
        // A changed revision is never displayed from an old snapshot.
        if (sameRevision && Number.isFinite(age) && age<=MAX_CACHED_SNAPSHOT_MS)
          menus.set(restaurant,{items:entry.items,snapshotId:entry.id,cached:true});
        pending.push(restaurant);
      } else if (entry) {
        if (sameRevision && Number.isFinite(age) && age<=MAX_CACHED_SNAPSHOT_MS)
          menus.set(restaurant,{items:entry.items,snapshotId:entry.id,cached:age>FRESH_SNAPSHOT_MS});
      } else {
        menus.set(restaurant,{items:restaurant._items||[]});
      }
    }
    return {menus,pending};
  }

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
      image: raw?.searchImage || '',
      frame: raw?.searchFrame || null,
      representative: raw?.searchRepresentative === true
    };
  }

  function dishResultMarkup(dish) {
    const fa = currentLanguage() === 'fa';
    const name = fa && dish.nameDari ? dish.nameDari : dish.name;
    const restaurantName = fa && dish.restaurantNameDari ? dish.restaurantNameDari : dish.restaurantName;
    const media = dish.image
      ? `<div class="smart-card-media ae-food-frame${dish.frame ? ' ae-restaurant-brand-frame' : ''}" ${dish.frame ? dish.frame.attributes : ''}>${dish.frame ? dish.frame.overlays : ''}<img data-menu-photo="true" src="${esc(dish.image)}" alt="${esc(name)}" loading="lazy" decoding="async"></div>`
      : '';
    const price = dish.price > 0 ? (fa ? `${dish.price.toLocaleString('fa-AF')} افغانی` : `؋ ${dish.price.toLocaleString('en-US')}`) : (fa ? 'قیمت در حال تأیید است' : 'Price needs confirmation');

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

  function paintDishResults() {
    const host = document.getElementById('dishResults');
    if (!host) return;
    host.setAttribute('aria-live', 'polite');
    host.setAttribute('aria-busy', dishState.pending ? 'true' : 'false');
    const dishes = dishState.items;
    const query = dishState.query;
    const fa = currentLanguage() === 'fa';
    if (!query) {
      renderedDishCards = '';
      host.innerHTML = '';
      host.hidden = true;
      return;
    }
    host.hidden = false;
    const progress = dishState.pending
      ? (fa ? 'منوهای فعلی در حال بررسی‌اند؛ نتایج ممکن است تغییر کنند.' : 'Checking current menus; results may update.')
      : dishState.failed || dishState.cached
        ? (fa ? 'به‌روزرسانی بعضی منوها ممکن نشد؛ نتایج ممکن است کامل یا تازه نباشند.' : 'Some menus could not refresh; results may be incomplete or out of date.')
        : '';
    const notice = progress ? '<p class="ae-photo-note ae-search-photo-note" data-dish-search-freshness role="status">'+esc(progress)+'</p>' : '';
    if (!dishes.length) {
      renderedDishCards = '';
      if (notice) {
        host.innerHTML=notice;
        return;
      }
      if (typeof aePublishedFoodKey === 'function' && aePublishedFoodKey(query)) {
        // The restaurant grid is authoritative for a category; local dish cards are optional.
        host.innerHTML = '';
        host.hidden = true;
        return;
      }
      const message = fa ? 'غذای مطابق پیدا نشد؛ جستجوی دیگری را امتحان کنید.' : 'No matching dishes. Try another search.';
      host.innerHTML = `<p class="dish-search-empty" role="status">${esc(message)}</p>`;
      return;
    }
    const total = dishes.length;
    const visible = Math.min(dishState.visible, total);
    const summary = fa
      ? `نمایش ${visible.toLocaleString('fa-AF')} از ${total.toLocaleString('fa-AF')} غذای مطابق`
      : `Showing ${visible} of ${total} matching dishes`;
    const more = visible < total
      ? `<button type="button" class="btn btn-light dish-load-more" data-dish-load-more>${fa ? `نمایش ${Math.min(12, total - visible).toLocaleString('fa-AF')} غذای بیشتر` : 'Load more dishes'}</button>`
      : '';
    const shown = dishes.slice(0, visible);
    const note = shown.some(dish => dish.image && dish.representative)
      ? `<p class="ae-photo-note ae-search-photo-note" data-representative-search-note>${fa ? 'برخی عکس‌ها نمونهٔ غذا هستند؛ شکل واقعی سرو ممکن است متفاوت باشد.' : 'Some dish photos are representative; actual servings may differ.'}</p>` : '';
    const cards = shown.map(dishResultMarkup).join('') + more;
    const nextMarkup = '<div class="dish-search-summary" role="status" data-dish-visible="'+visible+'" data-dish-total="'+total+'">'+esc(summary)+'</div>'
      + '<p class="ae-photo-note ae-search-photo-note" data-dish-search-freshness role="status"'+(progress?'':' hidden')+'>'+esc(progress)+'</p>'+note+cards;
    const signature=[query,summary,note,cards].join('|');
    const existing=host.querySelector?.('[data-dish-search-freshness]');
    if(signature===renderedDishCards && existing){
      existing.hidden=!progress;
      existing.textContent=progress;
      return; // Avoid remounting decoded images or disrupting a tap on an unchanged card.
    }
    renderedDishCards=signature;
    host.innerHTML=nextMarkup;
    if (typeof host.querySelector === 'function') {
      host.querySelector('[data-dish-load-more]')?.addEventListener('click', () => {
        dishState.visible = Math.min(total, dishState.visible + 12);
        paintDishResults();
      });
    }
  }

  function renderDishResults(items, query, state = {}) {
    const dishes = (Array.isArray(items) ? items : []).map(normalizeDish).filter(dish => dish.name && dish.restaurantId);
    const nextQuery=String(query||'');
    dishState = { items:dishes, query:nextQuery, visible:dishState.query===nextQuery?dishState.visible:12, pending:state.pending||0, failed:state.failed||0, cached:state.cached||0 };
    paintDishResults();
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

  function localDishMatches(query, menus) {
    const needle = aeNormalizeFoodSearch(query);
    const food = typeof aePublishedFoodKey === 'function' && aePublishedFoodKey(query);
    const source = typeof restaurants !== 'undefined' && Array.isArray(restaurants) ? restaurants : [];
    if (needle.length < 2 || !source.length) return [];
    const results = [];
    for (const restaurant of source) {
      if (!visibleListing(restaurant)) continue;
      if (window.aeBrowseAreaMatchesRestaurant && !window.aeBrowseAreaMatchesRestaurant(restaurant)) continue;
      const resolved = menus?.get(restaurant);
      if (menus && !resolved) continue;
      const routeId = resolved?.snapshotId || restaurant?.slug || restaurant?.public_slug || restaurant?.id;
      for (const item of resolved?.items || restaurant?._aePublishedMenuItems || restaurant?._items || []) {
        if (!item || item.archived_at || item.is_archived || item.status === 'archived') continue;
        const hay = aeNormalizeFoodSearch(`${item?.name || ''} ${item?.name_dari || ''} ${item?.description || ''} ${item?.description_dari || ''}`);
        if (food ? !aePublishedFoodItemMatches(item, food) : !hay.includes(needle)) continue;
        results.push({
          ...item,
          searchSnapshotId: resolved?.snapshotId || '',
          searchOriginId: String(restaurant.id || ''),
          restaurantId: routeId,
          restaurantName: restaurant?.name || '',
          restaurantNameDari: restaurant?.name_dari || ''
        });
      }
    }
    return results;
  }

  async function renderSafeResults(items, query, requestId, input, state = {}) {
    const rows = (Array.isArray(items) ? items : []).filter(raw => {
      const dish = normalizeDish(raw);
      return dish.name && dish.restaurantId;
    });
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
      const selected = !manifest ? null : raw.searchSnapshotId ? photo?.selectSnapshot?.(raw,raw.searchSnapshotId,manifest) : photo?.select?.(raw,candidates,manifest);
      return {...raw, searchImage: selected?.src || '', searchFrame: selected?.frame || null, searchRepresentative: selected?.representative === true};
    }), query, state);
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
        const ids = new Set([String(normalizeDish(raw).restaurantId),String(raw.searchOriginId||'')]);
        return rows.some(row => [row.id, row.slug, row.public_slug].some(value => value != null && ids.has(String(value)))
          && window.aeBrowseAreaMatchesRestaurant(row));
      });
    };
    const alt = alternateTerm(query);
    try {
      if (typeof loadData === 'function' && typeof restaurants !== 'undefined' && !restaurants.length) {
        await loadData();
        if (!current()) return;
      }
      const {menus,pending} = await resolveSearchMenus();
      if (!current()) return;
      let failed=0,remaining=pending.length;
      const paint=async ()=>{
        if(!current())return;
        let results=eligible(localDishMatches(query,menus));
        if(!results.length&&alt)results=eligible(localDishMatches(alt,menus));
        await renderSafeResults(results,query,requestId,input,{
          pending:remaining,failed,cached:[...menus.values()].filter(menu=>menu.cached).length
        });
      };
      // Show current/static/last-reviewed results first; then replace each
      // bounded batch with authoritative read-only menus. No cold search
      // waits for every restaurant before rendering an initial result.
      await paint();
      for(let i=0;i<pending.length&&current();i+=4){
        await Promise.all(pending.slice(i,i+4).map(async restaurant=>{
          const items=await exactLiveMenu(restaurant);
          if(items!==null)menus.set(restaurant,{items});
          else failed++;
          remaining--;
        }));
        await paint();
      }
    } catch (error) {
      if (error?.name === 'AbortError' || !current()) return;
      // Do not reintroduce the stale restaurant seeds when authoritative menu resolution fails.
      await renderSafeResults([], query, requestId, input);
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
    if (typeof window.addEventListener === 'function') window.addEventListener('ae:catalog-rendered', () => {
      const identity = (typeof restaurants !== 'undefined' && Array.isArray(restaurants) ? restaurants : []).map(r=>[r.id,r._browse_menu_preview||false,r.public_menu_item_count??null,r.updated_at??null].join(':')).join('|');
      if (identity===catalogIdentity) return;
      catalogIdentity=identity;
      if (String(input.value||'').trim().length>=2) scheduleSearch();
    });
  }

  window.AfghanEatsDishSearch = {
    runSearch,
    scheduleSearch,
    mergeVerifiedBeverageSearchSnapshot,
    categoryTerms: CATEGORY_TERMS
  };

  document.addEventListener('DOMContentLoaded', init);
})();


