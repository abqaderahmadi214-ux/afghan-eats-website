(() => {
  "use strict";
  const RELEASE_FILE = "/data/customer-android-release.json";
  const releaseOrigin = "https://github.com/abqaderahmadi214-ux/afghan-eats-website/releases/download/";
  function validateRelease(d) {
    if (!d || d.schemaVersion !== 1 || d.available !== true || d.package !== "net.afghaneats.customer" ||
        typeof d.version !== "string" || !/^1\.\d+\.\d+$/.test(d.version) ||
        !Number.isSafeInteger(d.versionCode) || d.versionCode < 41 ||
        !Number.isSafeInteger(d.bytes) || d.bytes < 1000000 || d.bytes > 250000000 ||
        typeof d.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(d.sha256) ||
        typeof d.signerSha256 !== "string" || !/^[a-f0-9]{64}$/.test(d.signerSha256)) return null;
    // Only an exact, versioned APK asset in the official website's release repository.
    const expected = releaseOrigin + "customer-v" + d.versionCode + "/Afghan-Eats-Customer-" + d.version + "-build" + d.versionCode + "-official.apk";
    return d.url === expected ? d : null;
  }
  function show(d) {
    const hero = document.getElementById("aePublicAppLink");
    if (hero) hero.hidden = false;
    const slot = document.getElementById("aeAndroidAppSlot");
    if (slot) {
      slot.removeAttribute("aria-hidden");
      slot.classList.add("ae-apk-ready");
      const link = document.createElement("a");
      link.className="ae-apk-footer-link";
      link.href="/download.html";
      const title=document.createElement("strong");
      const en=document.createElement("span");en.className="en-copy";en.textContent="Android app";
      const fa=document.createElement("span");fa.className="fa-copy";fa.lang="fa";fa.textContent="اپ اندروید";
      title.append(en,fa); link.append(title);
      const detail=document.createElement("small");detail.textContent="APK · "+d.version;
      link.append(detail);slot.replaceChildren(link);
      const summary=document.getElementById("aeMobileAppsTitle");
      if(summary) {
        const e=summary.querySelector(".en-copy"), f=summary.querySelector(".fa-copy");
        if(e)e.textContent="Get the Afghan Eats app";
        if(f)f.textContent="دریافت اپ افغان ایتس";
      }
    }
    const btn=document.getElementById("aeOfficialApk");
    if(!btn)return;
    btn.href=d.url;btn.removeAttribute("aria-disabled");btn.hidden=false;
    document.getElementById("aeDownloadWaiting").hidden=true;
    document.getElementById("aeDownloadMeta").hidden=false;
    document.getElementById("aeDownloadVersion").textContent=d.version+" · "+d.versionCode;
    document.getElementById("aeDownloadSize").textContent=(d.bytes/1000000).toFixed(1)+" MB";
    document.getElementById("aeDownloadDigest").textContent=d.sha256;
  }
  fetch(RELEASE_FILE,{cache:"no-store",credentials:"omit"}).then(r=>r.ok?r.json():null).then(d=>{const valid=validateRelease(d);if(valid)show(valid);}).catch(()=>{});
})();
