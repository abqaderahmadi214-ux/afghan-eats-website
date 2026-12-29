(() => {
  'use strict';
  const group = document.querySelector('[data-ae-public-language]');
  const original = document.querySelector('[data-ae-original-language]');
  if (!group || !original) return;
  if (original.hasAttribute('data-ae-error-language')) {
    const apply = () => {
      const fa = localStorage.getItem('ae_lang') === 'fa';
      document.documentElement.lang = fa ? 'fa' : 'en';
      document.documentElement.dir = fa ? 'rtl' : 'ltr';
      document.body.classList.toggle('rtl', fa);
    };
    original.addEventListener('click', () => {
      localStorage.setItem('ae_lang', document.documentElement.lang === 'fa' ? 'en' : 'fa');
      apply();
    });
    apply();
  }
  function sync() {
    const language = document.documentElement.lang === 'fa' ? 'fa' : 'en';
    group.querySelectorAll('[data-ae-language]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.aeLanguage === language)));
  }
  group.addEventListener('click', event => {
    const button = event.target.closest('[data-ae-language]');
    if (!button || !group.contains(button) || button.getAttribute('aria-pressed') === 'true') return;
    original.click();
    sync();
  });
  new MutationObserver(sync).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  window.addEventListener('pageshow', sync);
  sync();
  group.hidden = false;
  original.hidden = true;
  document.body.classList.add('ae-public-chrome-ready');
})();
