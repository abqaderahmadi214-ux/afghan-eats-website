// Filter in place. Keep the original merchant markup, photos and order controls.
window.mountMenuFinder = function mountMenuFinder(content, items) {
  const browser = content.querySelector('.menu-category-browser');
  if (!browser || !items.length) return;
  const fa = document.documentElement.lang === 'fa';
  const normalize = aeNormalizeFoodSearch;
  const labels = new Map(items.filter(item => item.id != null).map(item => [String(item.id),
    normalize([item.name, item.name_dari, item.description, item.description_dari].join(' '))]));
  const tabs = Array.from(browser.querySelectorAll('.menu-category-option'));
  const groups = Array.from(browser.querySelectorAll('.menu-category-panel'), (panel, i) => ({
    panel, tab: tabs[i], count: tabs[i]?.querySelector('small'),
    cards: Array.from(panel.querySelectorAll('[data-dish-id]'), card => ({
      card, id: card.dataset.dishId,
      text: labels.get(card.dataset.dishId) || normalize(card.querySelector('h3')?.textContent)
    }))
  }));
  if (!groups.length || groups.length !== tabs.length || !groups.some(group => group.cards.length)) return;
  const params = new URLSearchParams(location.search);
  const wanted = params.get('dish');
  const found = wanted && groups.flatMap(group => group.cards).find(entry => entry.id === wanted);
  const bar = document.createElement('div');
  bar.className = 'menu-finder';
  bar.innerHTML = '<div><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" maxlength="120" autocomplete="off"><button type="button"></button></div><p role="status"></p>';
  const input = bar.querySelector('input');
  const clear = bar.querySelector('button');
  const status = bar.querySelector('p');
  input.placeholder = fa ? 'جستجو در تمام منو' : 'Search the full menu';
  input.setAttribute('aria-label', input.placeholder);
  clear.textContent = fa ? 'پاک کردن' : 'Clear';
  browser.before(bar);
  const original = tabs.find(tab => tab.classList.contains('active')) || tabs[0];
  const restore = () => {
    if (params.has('dish') || params.has('find')) {
      params.delete('dish');
      params.delete('find');
      history.replaceState(history.state, '', location.pathname + '?' + params + location.hash);
    }
  };
  function filter(exact = false) {
    const query = normalize(input.value);
    const searching = exact || Boolean(query);
    let total = 0;
    let first = null;
    for (const group of groups) {
      let matches = 0;
      for (const entry of group.cards) {
        const show = exact ? entry === found : entry.text.includes(query);
        entry.card.classList.toggle('finder-hidden', !show);
        if (show) matches++;
      }
      group.tab.classList.toggle('finder-hidden', !matches);
      group.panel.classList.toggle('finder-hidden', !matches);
      group.panel.classList.toggle('finder-results', searching);
      if (matches && !first) first = group.tab;
      if (group.count) group.count.textContent = matches.toLocaleString(fa ? 'fa-AF' : 'en-US');
      total += matches;
    }
    clear.hidden = !input.value && !exact;
    browser.classList.toggle('finder-hidden', !total);
    const selected = tabs.find(tab => tab.classList.contains('active'));
    if (!searching) original.click();
    else if (first && (!selected || selected.classList.contains('finder-hidden'))) first.click();
    status.textContent = !searching ? '' : !total
      ? (fa ? 'غذایی پیدا نشد. نام دیگری را امتحان کنید.' : 'No dishes found. Try another name.')
      : fa ? `${total.toLocaleString('fa-AF')} غذا پیدا شد` : `${total} ${total === 1 ? 'dish' : 'dishes'} found`;
  }
  input.addEventListener('input', () => { restore(); filter(); });
  clear.addEventListener('click', () => { input.value = ''; restore(); filter(); input.focus(); });
  browser.addEventListener('keydown', event => {
    if (!event.target.matches('.menu-category-option')) return;
    const visible = tabs.filter(tab => !tab.classList.contains('finder-hidden'));
    const index = visible.indexOf(event.target);
    const moves = { ArrowUp: -1, ArrowDown: 1, ArrowRight: fa ? -1 : 1, ArrowLeft: fa ? 1 : -1 };
    if (!Object.hasOwn(moves, event.key) || index < 0) return;
    event.preventDefault();
    const next = visible[(index + moves[event.key] + visible.length) % visible.length];
    next.click();
    next.focus();
  });
  clear.hidden = true;
  if (found || params.get('find')) {
    input.value = found ? found.card.querySelector('h3').textContent : params.get('find').slice(0, 120);
    filter(Boolean(found));
    requestAnimationFrame(() => bar.scrollIntoView({ block: 'start' }));
  } else if (wanted) {
    status.textContent = fa ? 'این غذا در منوی فعلی پیدا نشد.' : 'This dish is no longer listed. Showing the full menu.';
  }
};
