// Keeps the Home Screen app up to date.
// An iPad Home Screen app can hold on to an old copy of a page, so new versions of the games never show up.
// This runs only inside the Home Screen app. Each time the page opens (or you come back to the app), it asks the
// website for the newest copy of this page and compares the script and style file versions (the "?v=" numbers).
// If they differ, it reloads once to get the new version. It never runs inside Play Together, and it does nothing
// when offline. Reloads are limited to one every 30 seconds so it can never get stuck in a loop.
(function () {
  const inApp = navigator.standalone === true ||
    (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  if (!inApp || window.parent !== window || !window.fetch) return;

  // The list of files a page loads, with versions, e.g. "../shared/touch-controls.js?v=4".
  function fileList(root) {
    return Array.from(root.querySelectorAll("script[src], link[rel=stylesheet][href]"))
      .map(function (e) { return e.getAttribute("src") || e.getAttribute("href"); }).sort().join("|");
  }

  async function check() {
    try {
      const now = Date.now();
      const last = Number(sessionStorage.getItem("appUpdateAt") || 0);
      if (now - last < 30000) return;
      const url = new URL(location.href);
      url.searchParams.delete("fresh");
      url.searchParams.set("check", String(now));          // a new address, so nothing old can be reused
      const res = await fetch(url.href, { cache: "no-store" });
      if (!res.ok) return;
      const fresh = new DOMParser().parseFromString(await res.text(), "text/html");
      if (fileList(fresh) !== fileList(document)) {
        sessionStorage.setItem("appUpdateAt", String(now));
        const go = new URL(location.href);
        go.searchParams.set("fresh", String(now));
        location.replace(go.href);
      }
    } catch (e) { /* offline or blocked: just carry on with what we have */ }
  }

  check();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
  window.addEventListener("pageshow", function (ev) { if (ev.persisted) check(); });
})();
