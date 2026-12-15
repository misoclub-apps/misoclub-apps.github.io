(function () {
  "use strict";

  const ua = navigator.userAgent || "";
  const platform = navigator.userAgentData?.platform || "";
  const isIOS = platform === "iOS" || /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const isAndroid = platform === "Android" || /Android/i.test(ua);

  const store = isIOS ? document.querySelector("[data-store='ios']") :
    isAndroid ? document.querySelector("[data-store='android']") : null;
  const details = document.querySelector("[data-details]");
  if (store) {
    // Store URLs are fixed in the HTML. Never use query parameters as destinations.
    window.location.replace(store.href);
  } else if (details) {
    // Keep campaign attribution on our own domain without forwarding arbitrary data to stores.
    const url = new URL(details.href);
    url.search = window.location.search;
    window.location.replace(url.href);
  }
})();
