(() => {
  const group = document.querySelector('.ae-language-switch');
  if (!group) return;
  const current = () => document.documentElement.lang === 'fa' ? 'fa' : 'en';
  function sync() {
    group.querySelectorAll('[data-ae-language]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.aeLanguage === current())));
  }
  sync();
  group.addEventListener('click', event => {
    const button = event.target.closest('[data-ae-language]');
    if (!button || !group.contains(button) || button.dataset.aeLanguage === current()) return;
    // Preserve existing reload semantics (query, mode, baskets and route stay intact).
    if (typeof toggleLang === 'function') toggleLang();
  });
  window.addEventListener('pageshow', sync);
})();

