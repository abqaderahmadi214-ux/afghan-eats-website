(() => {
  const input = document.querySelector('#aeHomeSearch');
  if (!input) return;
  const fa = localStorage.getItem('ae_lang') === 'fa';
  const links = Array.from(document.querySelectorAll('[data-query-fa]'));
  if (fa) links.forEach(link => {
    const url = new URL(link.href);
    url.searchParams.set('q', link.dataset.queryFa);
    link.href = url.href;
  });
  // Suggest matches from the same public catalogue used by the homepage.
  // Typing does not trigger network requests or save searches.
  const list = document.createElement('datalist');
  list.id = 'aeDiscoveryMatches';
  input.after(list);
  input.setAttribute('list', list.id);
  input.addEventListener('input', () => {
    list.replaceChildren();
    const normal = window.aeNormalizeFoodSearch || (text => text.trim().toLowerCase());
    const query = normal(input.value);
    if (query.length < 2) return;
    const values = new Set();
    function match(en, dari) {
      for (const value of fa ? [dari, en] : [en, dari]) {
        if (value && normal(value).includes(query)) values.add(value);
      }
    }
    links.forEach(link => match(new URL(link.href).searchParams.get('q'), link.dataset.queryFa));
    if (typeof restaurants !== 'undefined' && typeof isCustomerVisibleRestaurant === 'function') {
      for (const restaurant of restaurants) {
        if (!isCustomerVisibleRestaurant(restaurant)) continue;
        match(restaurant.name, restaurant.name_dari);
        if (values.size >= 6) break;
      }
    }
    for (const value of Array.from(values).slice(0, 6)) {
      const option = document.createElement('option');
      option.value = value;
      list.append(option);
    }
  });
})();
