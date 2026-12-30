/* Backwards compatibility for older bookmarks, and a no-write public preview. */
(() => {
  const cleanPath = location.pathname.replace(/\.html$/,'').replace(/\/$/,'');
  if (cleanPath === '/partner' && ['#apply','#partner-tracking'].includes(location.hash)) {
    location.replace('/partner-application' + location.search + location.hash);
    return;
  }
  if (cleanPath !== '/partner-application') return;
  const isPreview = /(^|\.)netlify\.app$/i.test(location.hostname);
  if (!isPreview) return;
  const note = document.getElementById('partnerPreviewSafety');
  if(note){note.hidden=false;note.classList.remove('hidden');}
  document.addEventListener('submit', event => {
    if (!event.target?.matches('form[onsubmit^="submitPartnerApplication"],form[onsubmit^="checkApplicationStatus"]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const label = document.documentElement.lang === 'fa'
      ? 'این نسخه فقط برای بررسی است. درخواست یا معلومات واقعی ثبت نمی‌شود.'
      : 'This is a review preview. No actual application or information has been submitted.';
    const result = event.target.parentElement?.querySelector('#partnerResult') || event.target.querySelector('.application-status-result');
    if (result) { result.textContent = label; result.classList.remove('hidden'); }
  }, true);
})();
