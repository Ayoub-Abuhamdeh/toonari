/* =========================================================
   Toonari – install as app: registers sw.js and shows an
   "Install app" button (account menu) when the browser
   allows it. iPhone has no install prompt: we show how.
   ========================================================= */
(function () {
  const say = (s) => (typeof tr === "function" ? tr(s) : s);
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let deferred = null;

  const secure = location.protocol === "https:" || location.hostname === "localhost";
  if ("serviceWorker" in navigator && secure) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("[Toonari] sw register", e)); // some browsers block it: not a site error
  }

  const btn = () => document.getElementById("account-install");
  const show = (on) => { const b = btn(); if (b) b.classList.toggle("hidden", !on); };

  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; show(true); });
  window.addEventListener("appinstalled", () => { deferred = null; show(false); Toonari.backend.analytics.track("app_installed", {}); });
  if (ios && !standalone) show(true);

  document.addEventListener("click", async (e) => {
    if (!e.target.closest("#account-install")) return;
    if (deferred) {
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      Toonari.backend.analytics.track("install_prompt", { outcome });
      deferred = null; show(false);
    } else if (ios) {
      alert(say("To install: tap the Share button, then “Add to Home Screen”."));
    }
  });
})();
