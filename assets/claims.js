const AECLAIM = { restaurant: null, claims: [] };

function claimEsc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function claimText(en, fa) { return typeof lang !== 'undefined' && lang === 'fa' ? fa : en; }
function claimReviewPreview() { return /(^|\.)netlify\.app$/i.test(window.location?.hostname || ''); }
function claimPreviewError() { return new Error(claimText('Review preview only. No application or private information was sent.','فقط نسخهٔ بازبینی است؛ هیچ درخواست یا معلومات شخصی ارسال نشد.')); }
function claimApiBase() { return (window.AFGHAN_EATS_CONFIG || {}).apiBaseUrl || ''; }

function claimError(raw, status) {
  try {
    const data = JSON.parse(raw);
    return data?.error?.json?.message || data?.error?.message || `Request failed (${status})`;
  } catch {
    return raw || `Request failed (${status})`;
  }
}

async function claimMutation(path, input) {
  if (claimReviewPreview()) throw claimPreviewError();
  const response = await fetch(`${claimApiBase()}/api/trpc/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ json: input }),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error(claimError(raw, response.status));
  const body = JSON.parse(raw);
  return body?.result?.data?.json ?? body?.result?.data ?? body;
}

async function claimQuery(path, input) {
  if (claimReviewPreview() && path !== 'operations.claimableRestaurants') throw claimPreviewError();
  const query = encodeURIComponent(JSON.stringify({ json: input ?? null }));
  const response = await fetch(`${claimApiBase()}/api/trpc/${path}?input=${query}`, { headers: { Accept: 'application/json' } });
  const raw = await response.text();
  if (!response.ok) throw new Error(claimError(raw, response.status));
  const body = JSON.parse(raw);
  return body?.result?.data?.json ?? body?.result?.data ?? body;
}

function claimBusy(form, busy) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  button.disabled = busy;
  button.dataset.label ||= button.innerHTML;
  if (busy) button.textContent = claimText('Submitting…', 'در حال ارسال…');
  else button.innerHTML = button.dataset.label;
}

function claimPublicUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}

function claimSelectRestaurant(form, summary, restaurant) {
  AECLAIM.restaurant = restaurant;
  form.elements.restaurantId.value = restaurant.id;
  form.classList.remove('hidden');
  const name = restaurant.name_dari && typeof lang !== 'undefined' && lang === 'fa' ? restaurant.name_dari : restaurant.name;
  const address = (typeof lang !== 'undefined' && lang === 'fa' && restaurant.address_dari) || restaurant.address;
  const hidden = restaurant.status === 'inactive'
    ? `<p>${claimEsc(claimText('This listing is currently hidden while it is completed. Claiming it does not publish it — Afghan Eats verifies ownership first, then helps you complete it.', 'این فهرست فعلاً پنهان است تا تکمیل شود. درخواست مالکیت آن را نشر نمی‌کند؛ افغان ایتس نخست مالکیت را تأیید می‌کند و سپس در تکمیل آن کمک می‌کند.'))}</p>` : '';
  summary.className = 'claim-summary';
  summary.innerHTML = `<span class="directory-kicker">${claimEsc(claimText('Selected listing', 'فهرست انتخاب‌شده'))}</span><h2>${claimEsc(name)}</h2><p>📍 ${claimEsc(address || claimText('Address being confirmed', 'آدرس در حال تأیید است'))}</p>${hidden}`;
  document.title = claimText(`Claim ${restaurant.name} | Afghan Eats`, `درخواست مالکیت ${restaurant.name_dari || restaurant.name} | Afghan Eats`);
}

async function initRestaurantClaim() {
  const form = document.getElementById('restaurantClaimForm');
  if (!form) return;
  if (claimReviewPreview()) document.getElementById("claimPreviewSafety").hidden = false;
  const id = new URLSearchParams(location.search).get('restaurant') || '';
  const summary = document.getElementById('claimRestaurantSummary');
  // Every restaurant is claimable — active, provisional, or hidden/inactive.
  // Resolve through the claim lookup (public list hides inactive listings).
  try {
    if (id) {
      const found = await claimQuery('operations.claimableRestaurants', { id });
      const restaurant = Array.isArray(found) ? found[0] : null;
      if (restaurant && restaurant.claimable) { claimSelectRestaurant(form, summary, restaurant); return; }
      if (restaurant && !restaurant.claimable) throw new Error(claimText('This restaurant already has a verified owner. If that is wrong, contact Afghan Eats support.', 'این رستورانت قبلاً مالک تأییدشده دارد. اگر اشتباه است، با پشتیبانی افغان ایتس تماس بگیرید.'));
    }
  } catch (error) {
    if (/already has a verified owner|مالک تأییدشده/.test(error.message)) {
      summary.className = 'notice error'; summary.textContent = error.message; form.classList.add('hidden'); return;
    }
    // Lookup unavailable (older API): fall through to the picker.
  }
  form.classList.add('hidden');
  summary.className = 'claim-summary';
  summary.innerHTML = `<h2>${claimEsc(claimText('Find your restaurant', 'رستورانت خود را پیدا کنید'))}</h2><p>${claimEsc(claimText('Search by name — every Afghan Eats listing can be claimed by its owner, including hidden and menu-preview listings.', 'به نام جستجو کنید — هر فهرست افغان ایتس، از جمله فهرست‌های پنهان و پیش‌نمایش منو، توسط مالکش قابل درخواست است.'))}</p><label class="field"><span>${claimEsc(claimText('Restaurant name', 'نام رستورانت'))}</span><input id="claimSearchInput" type="search" autocomplete="off" placeholder="${claimEsc(claimText('Start typing…', 'شروع به تایپ کنید…'))}"></label><div id="claimSearchResults" aria-live="polite"></div>`;
  const input = document.getElementById('claimSearchInput');
  const results = document.getElementById('claimSearchResults');
  let timer = null;
  const render = async () => {
    const q = input.value.trim();
    try {
      const found = await claimQuery('operations.claimableRestaurants', q ? { search: q } : {});
      const list = Array.isArray(found) ? found : [];
      results.innerHTML = list.length ? list.map(item => {
        const label = claimEsc(item.name) + (item.name_dari ? ` · ${claimEsc(item.name_dari)}` : '');
        const state = item.status === 'inactive' ? claimText('hidden — claim to complete it', 'پنهان — برای تکمیل درخواست دهید') : item.is_provisional ? claimText('menu preview', 'پیش‌نمایش منو') : claimText('listed', 'فهرست‌شده');
        return item.claimable
          ? `<button type="button" class="btn btn-light" data-claim-pick="${claimEsc(item.id)}" style="display:block;width:100%;text-align:start;margin-top:8px">${label} <small>(${claimEsc(state)})</small></button>`
          : `<p class="muted" style="margin-top:8px">${label} — ${claimEsc(claimText('already has a verified owner', 'مالک تأییدشده دارد'))}</p>`;
      }).join('') : `<p class="muted">${claimEsc(claimText('No restaurant matches that name yet. Check the spelling, or contact Afghan Eats to add your restaurant.', 'رستورانتی با این نام پیدا نشد. املا را بررسی کنید یا برای افزودن رستورانت با افغان ایتس تماس بگیرید.'))}</p>`;
      results.querySelectorAll('[data-claim-pick]').forEach(button => button.addEventListener('click', () => {
        const picked = list.find(item => String(item.id) === button.dataset.claimPick);
        if (picked) claimSelectRestaurant(form, summary, picked);
      }));
    } catch {
      results.innerHTML = `<p class="muted">${claimEsc(claimText('Search is unavailable right now. Please try again shortly.', 'جستجو فعلاً در دسترس نیست. کمی بعد دوباره کوشش کنید.'))}</p>`;
    }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 300); });
  render();
}

window.submitRestaurantClaim = async function submitRestaurantClaim(event) {
  event.preventDefault();
  const form = event.currentTarget, output = document.getElementById('restaurantClaimResult'), data = new FormData(form);
  claimBusy(form, true);
  output.className = 'notice hidden';
  try {
    const result = await claimMutation('operations.applyRestaurantClaim', {
      restaurantId: String(data.get('restaurantId') || ''),
      claimantName: String(data.get('claimantName') || ''),
      claimantRole: String(data.get('claimantRole') || 'owner'),
      phone: String(data.get('phone') || ''),
      whatsapp: String(data.get('whatsapp') || ''),
      email: String(data.get('email') || ''),
      evidenceNotes: String(data.get('evidenceNotes') || ''),
    });
    output.className = 'notice success';
    const emailNote=result.emailVerified?claimText('Your email is verified.','ایمیل شما تأیید شده است.'):(result.verificationEmailSent?claimText('A verification link was sent to your email. Email verification is required before ownership approval.','لینک تأیید به ایمیل شما ارسال شد. تأیید ایمیل پیش از تأیید مالکیت لازم است.'):claimText('The claim was saved, but the verification email could not be sent yet.','درخواست ذخیره شد، اما ایمیل تأیید فعلاً ارسال نشد.'));
    const phoneNote=claimText('Afghan Eats will also verify the claim through a published restaurant number before granting owner access.','افغان ایتس پیش از دادن دسترسی مالک، درخواست را از طریق یکی از شماره‌های عمومی رستورانت نیز بررسی می‌کند.');
    output.innerHTML = `<b>${claimEsc(result.duplicate ? claimText('Existing claim found', 'درخواست قبلی پیدا شد') : claimText('Claim received', 'درخواست دریافت شد'))}</b><p>${claimEsc(result.restaurantName || AECLAIM.restaurant?.name || '')}</p><p>${claimEsc(claimText('Reference:', 'شماره پیگیری:'))} <strong>${claimEsc(result.reference)}</strong></p><small>${claimEsc(emailNote)}<br>${claimEsc(phoneNote)}</small>`;
    localStorage.setItem('ae_restaurant_claim_reference', result.reference);
    if (!result.duplicate) {
      [...form.elements].forEach(field => { if (field.name && !['restaurantId', 'claimantRole'].includes(field.name)) field.value = ''; });
    }
  } catch (error) {
    output.className = 'notice error';
    output.textContent = error.message || claimText('Claim could not be submitted.', 'درخواست ارسال نشد.');
  } finally { claimBusy(form, false); }
};

window.checkRestaurantClaim = async function checkRestaurantClaim(event) {
  event.preventDefault();
  const form = event.currentTarget, output = document.getElementById('restaurantClaimStatus'), data = new FormData(form);
  try {
    const result = await claimQuery('operations.restaurantClaimStatus', { reference: String(data.get('reference') || ''), phone: String(data.get('phone') || '') });
    output.className = 'notice success';
    output.innerHTML = `<b>${claimEsc(result.restaurant_name)}</b><p>${claimEsc(result.reference)} · <span class="status-badge status-${claimEsc(result.status)}">${claimEsc(result.status)}</span></p>`;
  } catch (error) {
    output.className = 'notice error';
    output.textContent = error.message || claimText('Claim not found.', 'درخواست پیدا نشد.');
  }
};

function claimNumbers(item) {
  const extra = Array.isArray(item.restaurant_phone_numbers) ? item.restaurant_phone_numbers : [];
  return [...extra, item.restaurant_phone, item.restaurant_phone2].filter(Boolean).filter((value, index, list) => list.indexOf(value) === index);
}

function ensureClaimAdminUi() {
  if (!document.querySelector('link[href="/assets/claims.css"]')) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet'; stylesheet.href = '/assets/claims.css';
    document.head.appendChild(stylesheet);
  }
  const tabs = document.querySelector('.ops-tabs'), partnerPanel = document.getElementById('panelPartners');
  if (!tabs || !partnerPanel || document.getElementById('restaurantClaimsTab')) return;
  const tab = document.createElement('button');
  tab.id = 'restaurantClaimsTab'; tab.type = 'button'; tab.className = 'ops-tab'; tab.textContent = 'Restaurant claims';
  tab.addEventListener('click', () => showOpsTab('panelRestaurantClaims', tab));
  const partnerTab = [...tabs.querySelectorAll('.ops-tab')].find(button => button.getAttribute('onclick')?.includes('panelPartners'));
  partnerTab?.insertAdjacentElement('afterend', tab) || tabs.appendChild(tab);
  const panel = document.createElement('section');
  panel.id = 'panelRestaurantClaims'; panel.className = 'ops-panel hidden';
  panel.innerHTML = '<div class="ops-panel-head"><div><h2>Restaurant ownership claims</h2><p class="muted">Verify each claimant by calling a published restaurant number. Approval keeps ordering disabled until onboarding is complete.</p></div><button class="btn btn-light" type="button" onclick="loadRestaurantClaims()">↻</button></div><div id="restaurantClaimAdminError" class="notice error hidden"></div><div id="restaurantClaimInviteOutput"></div><div id="restaurantClaimAdminList" class="ops-list"></div>';
  partnerPanel.insertAdjacentElement('afterend', panel);
}

window.loadRestaurantClaims = async function loadRestaurantClaims() {
  ensureClaimAdminUi();
  if (typeof opsQuery !== 'function' || typeof AEOPS === 'undefined' || !AEOPS.token) return;
  const errorBox = document.getElementById('restaurantClaimAdminError');
  try {
    AECLAIM.claims = await opsQuery('operations.adminRestaurantClaims', { limit: 100 }, true);
    if (errorBox) errorBox.classList.add('hidden');
    renderRestaurantClaims(AECLAIM.claims || []);
  } catch (error) {
    if (errorBox) { errorBox.className = 'notice error'; errorBox.textContent = error.message; }
  }
};

function renderRestaurantClaims(items) {
  const host = document.getElementById('restaurantClaimAdminList');
  if (!host) return;
  host.innerHTML = items.length ? items.map(item => {
    const numbers = claimNumbers(item), source = claimPublicUrl(item.source_url), approved = item.status === 'approved';
    return `<article class="claim-admin-card" data-claim-id="${claimEsc(item.id)}"><div class="claim-admin-head"><div><h3>${claimEsc(item.restaurant_name)}</h3><p>${claimEsc(item.restaurant_address || '')}</p><div class="claim-admin-source">${numbers.map(number => `<a class="btn btn-light btn-sm" href="tel:${claimEsc(String(number).replace(/[^0-9+]/g, ''))}">☎ ${claimEsc(number)}</a>`).join('')}${source ? `<a class="btn btn-light btn-sm" href="${claimEsc(source)}" target="_blank" rel="noopener noreferrer">Public source ↗</a>` : ''}</div></div><div><b>${claimEsc(item.reference)}</b><br><span class="status-badge status-${claimEsc(item.status)}">${claimEsc(item.status)}</span></div></div><div class="claim-admin-grid"><div><b>${claimEsc(item.claimant_name)}</b><p>${claimEsc(item.claimant_role.replaceAll('_', ' '))} · ${claimEsc(item.phone)}</p><small>${claimEsc(item.email || item.whatsapp || '')}</small></div><div class="claim-proof-note"><b>Claim evidence</b><br>${claimEsc(item.evidence_notes)}</div><label class="field"><span>Published number called</span><select data-claim-phone><option value="">Select after calling</option>${numbers.map(number => `<option value="${claimEsc(number)}" ${item.verified_phone && String(item.verified_phone).replace(/\D/g, '') === String(number).replace(/\D/g, '') ? 'selected' : ''}>${claimEsc(number)}</option>`).join('')}</select></label><label class="field"><span>Admin notes</span><textarea data-claim-notes rows="3" maxlength="1500">${claimEsc(item.admin_notes || '')}</textarea></label><div class="field full ops-actions"><button class="btn btn-light btn-sm" type="button" onclick="reviewRestaurantClaim('${claimEsc(item.id)}','reviewing')">Mark reviewing</button><button class="btn btn-primary btn-sm" type="button" onclick="reviewRestaurantClaim('${claimEsc(item.id)}','approved')" ${approved ? 'disabled' : ''}>Approve verified owner</button><button class="btn btn-danger btn-sm" type="button" onclick="reviewRestaurantClaim('${claimEsc(item.id)}','rejected')">Reject</button>${approved && !item.owner_portal_username ? `<button class="btn btn-dark btn-sm" type="button" onclick="createClaimOwnerInvite('${claimEsc(item.id)}')">Create owner access</button>` : ''}${item.owner_portal_username ? `<span class="status-badge status-approved">Portal: ${claimEsc(item.owner_portal_username)}${item.owner_portal_activated_at ? ' · activated' : ' · invited'}</span>` : ''}</div></div></article>`;
  }).join('') : '<div class="empty-state">No restaurant ownership claims yet.</div>';
}

window.reviewRestaurantClaim = async function reviewRestaurantClaim(id, status) {
  const card = document.querySelector(`[data-claim-id="${CSS.escape(id)}"]`), verifiedPhone = card?.querySelector('[data-claim-phone]')?.value || '', adminNotes = card?.querySelector('[data-claim-notes]')?.value || '';
  const claimItem = (AECLAIM.claims || []).find(item => String(item.id) === String(id));
  const hasPublished = claimItem ? claimNumbers(claimItem).length > 0 : true;
  let verificationMethod = status === 'approved' ? 'published_phone_call' : undefined;
  if (status === 'approved' && hasPublished) {
    if (!verifiedPhone) { alert('Call and select a published restaurant number before approval.'); return; }
    if (!confirm('Confirm that you personally verified this owner or manager by calling the selected published restaurant number.')) return;
  }
  if (status === 'approved' && !hasPublished) {
    verificationMethod = 'document_review';
    if (!adminNotes || adminNotes.trim().length < 20) { alert('No published number exists for this listing. Record in Admin notes (20+ characters) how you verified ownership (documents seen / in-person visit) before approving.'); return; }
    if (!confirm('Confirm you verified this owner by document review / in person, as recorded in the admin notes.')) return;
  }
  try {
    await opsMutation('operations.adminReviewRestaurantClaim', { id, status, adminNotes, verificationMethod, verifiedPhone: status === 'approved' && hasPublished ? verifiedPhone : undefined }, true);
    await loadRestaurantClaims();
  } catch (error) { alert(error.message); }
};

window.createClaimOwnerInvite = async function createClaimOwnerInvite(claimId) {
  try {
    const result = await opsMutation('portal.adminCreateClaimInvite', { claimId }, true);
    if (!/^[a-f0-9]{64}$/i.test(String(result.activationToken || ''))) throw new Error('Afghan Eats could not create a valid owner activation invitation. Please retry.');
    const url = `${location.origin}/activate.html?token=${encodeURIComponent(result.activationToken)}`, host = document.getElementById('restaurantClaimInviteOutput');
    host.className = 'claim-invite-output';
    host.innerHTML = `<b>One-time owner activation link for ${claimEsc(result.restaurantName)}</b><p>Username: <strong>${claimEsc(result.username)}</strong> · expires in ${claimEsc(result.expiresInHours)} hours</p><textarea id="restaurantClaimInviteLink" readonly>${claimEsc(url)}</textarea><button class="btn btn-dark btn-sm" type="button" onclick="copyRestaurantClaimInvite()">Copy private activation link</button><p class="muted">Send this link privately. It cannot be recovered after leaving this page.</p>`;
    await loadRestaurantClaims();
  } catch (error) { alert(error.message); }
};

window.copyRestaurantClaimInvite = async function copyRestaurantClaimInvite() {
  const value = document.getElementById('restaurantClaimInviteLink')?.value;
  if (value) await navigator.clipboard.writeText(value);
};

function initClaimModule() {
  initRestaurantClaim();
  ensureClaimAdminUi();
  if (typeof AEOPS !== 'undefined' && AEOPS.token) loadRestaurantClaims();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initClaimModule);
else initClaimModule();
