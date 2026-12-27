(() => {
  function currentListingBlocksOrdering() {
    return typeof currentRestaurant !== 'undefined' && currentRestaurant
      && typeof isOrderableRestaurant === 'function' && !isOrderableRestaurant(currentRestaurant);
  }
  function clearOrderControls() {
    document.getElementById('restaurantOrderControls')?.replaceChildren();
    document.getElementById('restaurantMobileBasketControl')?.replaceChildren();
  }
  function restoreOrderableCartPanel() {
    if (document.body.dataset.orderingAvailable !== 'true' || typeof currentRestaurant === 'undefined' || typeof isOrderableRestaurant !== 'function' || !isOrderableRestaurant(currentRestaurant)) return;
    document.querySelector('.cart-panel')?.classList.remove('hidden');
  }

  function syncRestaurantOrderControls(event) {
    const desktop = document.getElementById('restaurantOrderControls');
    const mobile = document.getElementById('restaurantMobileBasketControl');
    if (!desktop || !mobile) return;
    const enabled = event?.detail?.status?.orderingEnabled === true && document.body.dataset.orderingAvailable === 'true' && !currentListingBlocksOrdering();
    if (!enabled) {
      desktop.replaceChildren();
      mobile.replaceChildren();
      return;
    }
    restoreOrderableCartPanel();
    if (desktop.childElementCount) return;
    desktop.innerHTML = `<div class="cart-order-actions" style="display:flex;gap:8px;flex-wrap:wrap">
      <a class="btn btn-primary" style="flex:1 1 180px" href="/checkout" data-i18n="checkout"></a>
      <a class="btn btn-light" id="waOrderBtn" style="flex:1 1 180px" aria-disabled="true"><span class="en-copy">Order on WhatsApp</span><span class="fa-copy">واتساپ سفارش</span></a>
    </div>
    <div class="group-order"><strong><span class="en-copy">Ordering together?</span><span class="fa-copy">سفارش گروهی دارید؟</span></strong><p class="en-copy">Share this basket with family, friends or colleagues so they can continue from the same items.</p><p class="fa-copy">این سبد را با خانواده، دوستان یا همکاران شریک کنید تا از همان اقلام ادامه دهند.</p><button class="btn btn-light" type="button" onclick="shareCart()"><span class="en-copy">Share basket link</span><span class="fa-copy">اشتراک لینک سبد</span></button></div>
    <div class="safety-note"><span class="en-copy">Prices and availability are confirmed at checkout.</span><span class="fa-copy">قیمت و موجودیت غذا هنگام ثبت سفارش تأیید می‌شود.</span></div>`;
    mobile.innerHTML = `<a id="mobileBasketBar" class="mobile-basket-bar" href="/checkout" aria-hidden="true"><span><b><span class="en-copy">View basket</span><span class="fa-copy">مشاهده سبد</span></b> · <span data-basket-count>0</span></span><strong data-basket-total>؋ 0</strong></a>`;
    const checkout = desktop.querySelector('[data-i18n="checkout"]');
    if (checkout) checkout.textContent = typeof t === 'function' ? t('checkout') : 'Go to checkout';
    if (typeof updateMobileBasket === 'function') updateMobileBasket();
  }

  document.addEventListener('ae:platformstatus', syncRestaurantOrderControls);
  document.addEventListener('ae:restaurant-ready', () => { if (currentListingBlocksOrdering()) clearOrderControls(); restoreOrderableCartPanel(); });
})();
