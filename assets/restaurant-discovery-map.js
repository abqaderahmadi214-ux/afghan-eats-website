(function () {
  'use strict';

  const CENTER = { lat: 34.348, lng: 62.208 };
  const HERAT = { minLat: 34.0, maxLat: 34.5, minLng: 62.0, maxLng: 62.4 };
  const TILE = 256;
  const TILE_URL = 'https://tile.openstreetmap.org';
  const OSM_SOURCE_API = 'https://afghaneats-api.onrender.com/api/trpc/restaurantDiscoveryAgent.osmSources';
  const MAPS_SEARCH = 'https://www.google.com/maps/search/?api=1&query=';
  const MAPS_DIRECTIONS = 'https://www.google.com/maps/dir/?api=1&destination=';
  const listGrid = document.getElementById('restaurantGrid');
  const view = document.getElementById('restaurantDiscoveryMapView');
  const host = document.getElementById('restaurantDiscoveryMap');
  const list = document.getElementById('restaurantDiscoveryMapList');
  const status = document.getElementById('restaurantDiscoveryMapStatus');
  const count = document.getElementById('restaurantDiscoveryMapCount');
  if (!listGrid || !view || !host || !list || !status || !count) return;

  let catalog;
  let catalogTask;
  let partialCatalog = false;
  let osmRows = [];
  let includeOsm = true;
  let osmUnavailable = false;
  let osmToggle;
  let osmList;
  let active = '';
  let currentRows = [];
  let currentPins = [];
  let mapZoom = null;
  let tileKey = '';
  let tileSerial = 0;
  let tileFailures = 0;
  let tileLoading = 0;
  let tileTimeout;
  let pane;
  let pins;
  let details;
  let zoomIn;
  let zoomOut;
  let reset;
  let sizeObserver;
  let timer;

  const isFa = () => document.documentElement.lang === 'fa' || document.documentElement.dir === 'rtl';
  const copy = (en, fa) => isFa() ? fa : en;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const names = (s) => String(s || '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
  const format = (n) => new Intl.NumberFormat(copy('en', 'fa-AF')).format(n);
  const num = (v) => v == null || String(v).trim() === '' ? NaN : Number(v);
  const ids = (r) => [r?.id, r?.slug, r?.public_slug].map(x => String(x || '').trim()).filter(Boolean);
  const rowValue = (x) => x?.restaurant || x;
  const mapsSearch = (s) => MAPS_SEARCH + encodeURIComponent(s);
  const explore = () => mapsSearch(copy('restaurants in Herat Afghanistan', 'رستورانت‌ها در هرات افغانستان'));
  const nameSearch = (row) => mapsSearch(row.name + copy(', Herat, Afghanistan', '، هرات، افغانستان'));
  const menu = (row) => '/restaurant.html?id=' + encodeURIComponent(row.id);
  const directions = (row) => MAPS_DIRECTIONS + encodeURIComponent(row.location.lat + ',' + row.location.lng);
  const external = (href, label) => '<a target="_blank" rel="noopener noreferrer" href="' + esc(href) + '">' + esc(label) + '</a>';

  function verifiedLocation(location) {
    const lat = num(location?.lat), lng = num(location?.lng);
    // Legacy 'manual' marks the verification method, not where coordinates
    // came from. Do not cross-publish ambiguous or Places-derived coordinates.
    if (location?.accuracy !== 'verified' ||
        !['owner_supplied', 'afghan_eats_field_survey'].includes(location?.coordinate_provenance) || location?.place_id ||
        !Number.isFinite(lat) || !Number.isFinite(lng) || lat < HERAT.minLat || lat > HERAT.maxLat ||
        lng < HERAT.minLng || lng > HERAT.maxLng) return null;
    return { lat, lng };
  }

  async function loadCatalog() {
    if (catalog) return catalog;
    if (catalogTask) return catalogTask;
    catalogTask = Promise.allSettled([
      '/data/fallback-restaurants.json',
      '/data/researched-herat-restaurants.json',
      '/data/public-herat-directory.json',
      OSM_SOURCE_API
    ].map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error('Restaurant location catalog unavailable');
      const value = await response.json();
      if (path === OSM_SOURCE_API) {
        const result = value?.result?.data?.json ?? value?.result?.data;
        if (result?.license !== 'https://opendatacommons.org/licenses/odbl/1-0/' || !Array.isArray(result.data))
          throw new Error('OpenStreetMap source data invalid');
        return openPlaces(result.data);
      }
      if (!Array.isArray(value)) throw new Error('Restaurant location catalog invalid');
      return value.map(rowValue);
    })).then((entries) => {
      const [fallback, research, directory, osm] = entries.map(x => x.status === 'fulfilled' ? x.value : []);
      partialCatalog = entries.slice(0, 3).some(x => x.status === 'rejected');
      osmRows = osm;
      osmUnavailable = entries[3]?.status === 'rejected';
      const byName = new Map();
      fallback.forEach((r) => {
        if (!r?.name) return;
        const key = names(r.name);
        if (!byName.has(key)) byName.set(key, []);
        byName.get(key).push(r);
      });
      const locations = new Map();
      function add(r, position) {
        if (!position) return;
        ids(r).forEach((id) => {
          const prior = locations.get(id);
          if (!locations.has(id)) locations.set(id, position);
          else if (!prior || prior.lat !== position.lat || prior.lng !== position.lng) locations.set(id, null);
        });
      }
      // Exact, unique fallback match. Alias matches that point to different branches
      // are left unpinned rather than choosing whichever entry happens to be first.
      research.forEach(r => {
        const position = verifiedLocation(r?.location);
        if (!position) return;
        const keys = [r?.name, ...(Array.isArray(r?.aliases) ? r.aliases : [])].map(names).filter(Boolean);
        const matches = new Set(keys.flatMap(key => byName.get(key) || []));
        if (matches.size === 1) add([...matches][0], position);
      });
      directory.forEach(r => add(r, verifiedLocation(r?.location)));
      catalog = locations;
      return locations;
    }).finally(() => { catalogTask = null; });
    return catalogTask;
  }

  function openPlaces(records) {
    const byId = new Map();
    for (const record of records.slice(0, 100)) {
      const data = record?.independent_data;
      const source = String(record?.source_url || '');
      const match = /^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/(\d+)$/.exec(source);
      const lat = num(data?.lat), lng = num(data?.lng);
      const name = String(data?.name || data?.nameDari || '').trim().slice(0, 140);
      if (!match || !name || !Number.isFinite(lat) || !Number.isFinite(lng) ||
          lat < HERAT.minLat || lat > HERAT.maxLat || lng < HERAT.minLng || lng > HERAT.maxLng) continue;
      const id = 'osm:' + match[1] + '/' + match[2];
      if (!byId.has(id)) byId.set(id, { id, name, nameDari: String(data?.nameDari || '').trim().slice(0, 140), location: { lat, lng }, source, osm: true });
      if (byId.size >= 36) break;
    }
    return [...byId.values()];
  }

  function visibleRows() {
    const output = new Map();
    // Never fall back to all restaurants when current filters returned zero cards.
    // The grid is hidden by map mode CSS, but is still the canonical filtered result.
    for (const anchor of listGrid.querySelectorAll('a.restaurant-card-link')) {
      const card = anchor.closest('.restaurant-card');
      try {
        const url = new URL(anchor.href, location.origin);
        const id = url.searchParams.get('id');
        if (!id || url.origin !== location.origin || url.pathname !== '/restaurant.html' ||
            card?.hidden || anchor.hidden || output.has(id)) continue;
        const name = anchor.querySelector('h3')?.textContent?.trim();
        if (!name) continue;
        output.set(id, {
          id, name,
          location: catalog?.get(id) || null,
          preview: card?.classList.contains('directory-card') || card?.classList.contains('preview-card') ||
            card?.classList.contains('provisional-card')
        });
      } catch {}
    }
    return [...output.values()];
  }

  function showStatus() {
    const pending = !catalog || listGrid.getAttribute('aria-busy') === 'true';
    if (!currentPins.length && !tileFailures) {
      status.textContent = pending ? copy('Loading verified locations…', 'در حال بارگذاری موقعیت‌های تأییدشده…') :
        partialCatalog ? copy('Some location data could not load. The restaurant links still work.', 'بعضی موقعیت‌ها بارگذاری نشد. لینک‌های رستورانت‌ها همچنان فعال است.') :
        copy('No verified locations match the current filters. The list includes any unpinned matches.', 'با فیلترهای فعلی هیچ موقعیت تأییدشده‌ای پیدا نشد. نتایج بدون پین در فهرست آمده است.');
    } else if (tileFailures || tileLoading) {
      status.textContent = tileFailures
        ? copy('The street map is incomplete. Use the list or open directions in Google Maps.', 'نقشهٔ سرک‌ها کامل نشد. از فهرست یا مسیر در گوگل مپس استفاده کنید.')
        : copy('Loading the street map. Restaurant links are ready.', 'نقشهٔ سرک‌ها در حال بارگذاری است. لینک‌های رستورانت‌ها آماده است.');
    } else {
      status.textContent = copy('Select a pin or a restaurant in the list to see details.', 'برای دیدن جزئیات، پین یا رستورانت را از فهرست انتخاب کنید.');
      if (partialCatalog) status.textContent += ' ' + copy('Some location data could not load.', 'بعضی موقعیت‌ها بارگذاری نشد.');
    }
    status.dataset.state = 'ready';
  }

  function project(position, zoom) {
    const size = TILE * (2 ** zoom);
    const sin = Math.sin(position.lat * Math.PI / 180);
    return { x: (position.lng + 180) / 360 * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
  }

  function bounds(rows, zoom) {
    const positions = rows.map(r => project(r.location, zoom));
    const minX = Math.min(...positions.map(p => p.x)), maxX = Math.max(...positions.map(p => p.x));
    const minY = Math.min(...positions.map(p => p.y)), maxY = Math.max(...positions.map(p => p.y));
    return { width: maxX - minX, height: maxY - minY, center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 } };
  }

  function initialZoom(width, height) {
    if (currentPins.length < 2) return 14;
    for (let z = 15; z > 10; z -= 1) {
      const b = bounds(currentPins, z);
      if (b.width < width - 96 && b.height < height - 100) return z;
    }
    return 10;
  }

  function updateTiles(zoom, left, top, width, height) {
    const startX = Math.floor(left / TILE), endX = Math.floor((left + width - 1) / TILE);
    const startY = Math.floor(top / TILE), endY = Math.floor((top + height - 1) / TILE);
    const key = [zoom, startX, endX, startY, endY].join('/');
    if (key !== tileKey) {
      tileKey = key;
      clearTimeout(tileTimeout);
      const serial = ++tileSerial;
      tileFailures = 0;
      tileLoading = 0;
      const children = [];
      for (let y = startY; y <= endY; y++) for (let x = startX; x <= endX; x++) {
        const image = document.createElement('img');
        image.alt = '';
        image.decoding = 'async';
        image.draggable = false;
        image.referrerPolicy = 'strict-origin-when-cross-origin';
        image.style.left = ((x - startX) * TILE) + 'px';
        image.style.top = ((y - startY) * TILE) + 'px';
        tileLoading += 1;
        const settle = (ok) => {
          if (serial !== tileSerial) return;
          if (!ok) {
            tileFailures += 1;
            image.hidden = true;
          }
          tileLoading = Math.max(0, tileLoading - 1);
          if (!tileLoading) clearTimeout(tileTimeout);
          if (!view.hidden) showStatus();
        };
        image.onload = () => settle(true);
        image.onerror = () => settle(false);
        image.src = TILE_URL + '/' + zoom + '/' + x + '/' + y + '.png';
        children.push(image);
      }
      pane.replaceChildren(...children);
      tileTimeout = setTimeout(() => {
        if (serial !== tileSerial || !tileLoading) return;
        tileFailures += tileLoading;
        tileLoading = 0;
        if (!view.hidden) showStatus();
      }, 8500);
    }
    pane.style.transform = 'translate(' + (startX * TILE - left) + 'px,' + (startY * TILE - top) + 'px)';
  }

  function updateMap() {
    if (!pane || view.hidden || !host.clientWidth || !host.clientHeight) {
      if (pins) pins.replaceChildren();
      if (pane) {
        clearTimeout(tileTimeout);
        tileSerial += 1;
        tileKey = '';
        tileFailures = tileLoading = 0;
        pane.replaceChildren();
      }
      showStatus();
      return;
    }
    const width = host.clientWidth, height = host.clientHeight;
    const zoom = mapZoom ?? initialZoom(width, height);
    const selected = currentPins.find(r => r.id === active);
    const center = selected ? project(selected.location, zoom) : currentPins.length
      ? bounds(currentPins, zoom).center : project(CENTER, zoom);
    const left = Math.round(center.x - width / 2), top = Math.round(center.y - height / 2);
    const previousFocus = pins.contains(document.activeElement) ? document.activeElement.dataset.mapPin : '';
    updateTiles(zoom, left, top, width, height);
    let osCount = 0;
    let afCount = 0;
    pins.replaceChildren(...currentPins.flatMap(row => {
      const index = row.osm ? 'O' + format(++osCount) : format(++afCount);
      const p = project(row.location, zoom);
      const x = p.x - left, y = p.y - top;
      if (x < 18 || x > width - 18 || y < 26 || y > height - 26) return [];
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'ae-restaurant-pin' + (row.osm ? ' ae-osm-pin' : '') + (row.id === active ? ' active' : '');
      marker.dataset.mapPin = row.id;
      marker.style.left = x + 'px';
      marker.style.top = y + 'px';
      marker.title = row.name;
      marker.setAttribute('aria-label', row.name + (row.osm ? copy(' · OpenStreetMap discovery', ' · نتیجهٔ اوپن‌استریت‌مپ') : ''));
      marker.setAttribute('aria-pressed', String(row.id === active));
      marker.textContent = index;
      marker.addEventListener('click', () => select(row));
      return [marker];
    }));
    if (previousFocus) [...pins.children].find(el => el.dataset.mapPin === previousFocus)?.focus({ preventScroll: true });
    zoomIn.disabled = zoom >= 16;
    zoomOut.disabled = zoom <= 10;
    showStatus();
  }

  function updateList() {
    const previousFocus = list.contains(document.activeElement) ? document.activeElement.dataset.mapRoute : '';
    const mapped = currentRows.filter(row => row.location).length;
    const missing = currentRows.length - mapped;
    const pinnedLabel = format(mapped) + copy(' verified pins', ' پین تأییدشده');
    const unknownLabel = format(missing) + (partialCatalog
      ? copy(' without a loaded pin', ' بدون پین بارگذاری‌شده')
      : copy(' not pinned here', ' بدون پین در این نقشه'));
    count.textContent = !catalog || listGrid.getAttribute('aria-busy') === 'true'
      ? copy('Loading verified locations…', 'در حال بارگذاری موقعیت‌های تأییدشده…')
      : pinnedLabel + ' · ' + unknownLabel;
    const index = new Map(currentRows.filter(row => row.location).map((r, i) => [r.id, i + 1]));
    const root = list.querySelector('.ae-afghan-map-rows');
    root.innerHTML = currentRows.map(row => {
      const badge = row.preview ? copy('Browse only · no Afghan Eats orders', 'فقط برای مشاهده · بدون سفارش از افغان ایتس') :
        copy('Location listing · ordering not confirmed', 'نمایش موقعیت · سفارش تأیید نشده است');
      return '<article class="restaurant-map-list-item">' +
        (row.location ? '<button type="button" class="ae-map-select' + (row.id === active ? ' active' : '') + '" aria-pressed="' + (row.id === active) + '" data-map-route="' + esc(row.id) + '"><bdi>' + esc(format(index.get(row.id))) + '. ' + esc(row.name) + '</bdi></button>' :
          '<strong dir="auto">' + esc(row.name) + '</strong>') +
        '<span>' + esc(row.location ? badge : (partialCatalog
          ? copy('No loaded pin', 'پین بارگذاری نشد') : copy('Location not plotted here', 'موقعیت در این نقشه نشان داده نشده'))) + '</span>' +
        (!row.location && row.preview ? '<span>' + esc(badge) + '</span>' : '') +
        '<div class="ae-map-row-links"><a href="' + esc(menu(row)) + '">' + copy('View menu', 'دیدن منو') + '</a>' +
        external(row.location ? directions(row) : nameSearch(row),
          row.location ? copy('Directions', 'مسیر') : copy('Search name in Google Maps', 'جستجوی نام در گوگل مپس')) + '</div></article>';
    }).join('');
    list.querySelectorAll('[data-map-route]').forEach(button => {
      button.addEventListener('click', () => {
        const row = currentPins.find(r => r.id === button.dataset.mapRoute);
        if (row) select(row);
      });
      if (button.dataset.mapRoute === previousFocus) button.focus({ preventScroll: true });
    });
  }

  function updateOsmList() {
    osmList.hidden = !includeOsm;
    osmToggle.checked = includeOsm;
    if (!includeOsm) return;
    const previousFocus = osmList.contains(document.activeElement) ? document.activeElement.dataset.osmRoute : '';
    const heading = copy('OpenStreetMap discoveries', 'نتایج اوپن‌استریت‌مپ');
    const note = copy('Independent map listings, separate from the filters above. These are not order listings or restaurant-confirmed locations.', 'موقعیت‌های مستقل نقشه، جدا از فیلترهای بالا. این‌ها برای سفارش نیستند و موقعیت‌ها را رستورانت تأیید نکرده است.');
    osmList.innerHTML = '<h3>' + heading + '</h3><p>' + note + '</p>' +
      (!osmRows.length ? '<p>' + (osmUnavailable ? copy('Open map locations could not load. Try the direct Google Maps search.', 'موقعیت‌های نقشه بارگذاری نشد. جستجوی مستقیم گوگل مپس را امتحان کنید.') : copy('No open map locations loaded.', 'هیچ موقعیت نقشهٔ باز بارگذاری نشد.')) + '</p>' : '') +
      osmRows.map((row, i) => '<article class="restaurant-map-list-item"><button type="button" class="ae-map-select' +
        (row.id === active ? ' active' : '') + '" data-osm-route="' + esc(row.id) + '" aria-pressed="' + (row.id === active) +
        '"><bdi>O' + format(i + 1) + '. ' + esc(copy(row.name, row.nameDari || row.name)) + '</bdi></button>' +
        '<div class="ae-map-row-links">' + external(row.source, copy('View source', 'دیدن منبع')) + '</div></article>').join('');
    osmList.querySelectorAll('[data-osm-route]').forEach(button => {
      button.addEventListener('click', () => {
        const row = currentPins.find(r => r.id === button.dataset.osmRoute);
        if (row) select(row);
      });
      if (button.dataset.osmRoute === previousFocus) button.focus({ preventScroll: true });
    });
  }

  function updateDetails() {
    const row = currentPins.find(r => r.id === active);
    details.hidden = !row;
    if (!row) { details.replaceChildren(); return; }
    const label = row.osm ? copy('OpenStreetMap discovery · not orderable', 'نتیجهٔ اوپن‌استریت‌مپ · بدون سفارش') : '';
    details.innerHTML = '<div><strong dir="auto">' + esc(row.name) + '</strong>' +
      (label ? '<div>' + label + '</div>' : '') + '<div class="ae-map-row-links">' +
      (row.osm ? external(row.source, copy('View source in OpenStreetMap', 'دیدن منبع در اوپن‌استریت‌مپ')) : '<a href="' + esc(menu(row)) + '">' + copy('View menu', 'دیدن منو') + '</a>') +
      external(directions(row), copy('Directions in Google Maps', 'مسیر در گوگل مپس')) + '</div></div>';
  }

  function select(row) {
    active = row.id;
    updateList();
    updateOsmList();
    updateDetails();
    updateMap();
  }

  function sync() {
    if (view.hidden) return;
    currentRows = visibleRows();
    const oldIds = currentPins.map(row => row.id).join('|');
    currentPins = [...currentRows.filter(row => row.location), ...(includeOsm ? osmRows.map(row => ({ ...row, name: copy(row.name, row.nameDari || row.name) })) : [])];
    if (!currentPins.some(row => row.id === active)) active = '';
    if (!active && oldIds !== currentPins.map(row => row.id).join('|')) mapZoom = null;
    updateList();
    updateOsmList();
    updateDetails();
    zoomIn.hidden = zoomOut.hidden = reset.hidden = !currentPins.length;
    updateMap();
  }

  function init() {
    if (pane) return;
    const more = document.createElement('p');
    more.className = 'ae-map-more';
    more.innerHTML = external(explore(), copy('Search more Herat restaurants in Google Maps', 'رستورانت‌های بیشتر هرات را در گوگل مپس جستجو کنید')) +
      '<span>' + copy('External results are not Afghan Eats order listings.', 'نتایج بیرونی برای سفارش در افغان ایتس نیستند.') + '</span>';
    list.before(more);
    const toggleLabel = document.createElement('label');
    toggleLabel.className = 'ae-osm-toggle';
    toggleLabel.innerHTML = '<input type="checkbox"> ' + copy('Show OpenStreetMap discoveries', 'نمایش نتایج اوپن‌استریت‌مپ');
    osmToggle = toggleLabel.querySelector('input');
    osmToggle.checked = includeOsm;
    osmToggle.addEventListener('change', () => { includeOsm = osmToggle.checked; active = ''; mapZoom = null; sync(); });
    list.before(toggleLabel);
    osmList = document.createElement('section');
    osmList.className = 'ae-osm-discoveries';
    const afghanRows = document.createElement('div');
    afghanRows.className = 'ae-afghan-map-rows';
    list.append(afghanRows, osmList);
    host.innerHTML = '<div class="ae-map-tiles" aria-hidden="true"></div><div class="ae-map-pins"></div>' +
      '<div class="ae-map-controls" role="group"><button type="button" data-map-zoom="in">+</button><button type="button" data-map-zoom="out">−</button><button type="button" data-map-zoom="reset">↺</button></div>' +
      '<small class="ae-map-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></small>';
    host.setAttribute('aria-label', copy('Herat restaurant and independent discovery map', 'نقشهٔ رستورانت‌ها و مکان‌های مستقل هرات'));
    pane = host.querySelector('.ae-map-tiles');
    pins = host.querySelector('.ae-map-pins');
    zoomIn = host.querySelector('[data-map-zoom="in"]');
    zoomOut = host.querySelector('[data-map-zoom="out"]');
    reset = host.querySelector('[data-map-zoom="reset"]');
    host.querySelector('.ae-map-controls').setAttribute('aria-label', copy('Map controls', 'تنظیمات نقشه'));
    for (const [button, en, fa] of [[zoomIn, 'Zoom in', 'بزرگ‌نمایی'], [zoomOut, 'Zoom out', 'کوچک‌نمایی'], [reset, 'Show all matching pins', 'نمایش همهٔ پین‌های مطابق']]) {
      button.title = copy(en, fa);
      button.setAttribute('aria-label', copy(en, fa));
    }
    zoomIn.addEventListener('click', () => { mapZoom = Math.min(16, (mapZoom ?? initialZoom(host.clientWidth, host.clientHeight)) + 1); updateMap(); });
    zoomOut.addEventListener('click', () => { mapZoom = Math.max(10, (mapZoom ?? initialZoom(host.clientWidth, host.clientHeight)) - 1); updateMap(); });
    reset.addEventListener('click', () => { mapZoom = null; active = ''; sync(); });
    details = document.createElement('div');
    details.className = 'ae-map-details';
    details.hidden = true;
    details.setAttribute('aria-live', 'polite');
    host.after(details);
    if (typeof ResizeObserver === 'function') {
      sizeObserver = new ResizeObserver(() => { if (!view.hidden) updateMap(); });
      sizeObserver.observe(host);
    }
  }

  async function setView(mode) {
    const isMap = mode === 'map';
    document.body.classList.toggle('restaurant-map-mode', isMap);
    view.hidden = !isMap;
    document.querySelectorAll('[data-restaurant-view]').forEach(button => {
      const selected = button.dataset.restaurantView === mode;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('active', selected);
    });
    if (!isMap) return;
    if (partialCatalog || osmUnavailable) catalog = null;
    init();
    sync();
    await loadCatalog();
    sync();
  }

  function delayedSync() {
    if (view.hidden) return;
    clearTimeout(timer);
    timer = setTimeout(sync, 65);
  }

  document.querySelectorAll('[data-restaurant-view]').forEach(button => {
    button.addEventListener('click', () => { void setView(button.dataset.restaurantView || 'list'); });
  });
  new MutationObserver(delayedSync).observe(listGrid, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy', 'hidden']
  });
  window.addEventListener('ae:restaurantsrefreshed', delayedSync);
  document.addEventListener('ae:languagechange', delayedSync);
})();
