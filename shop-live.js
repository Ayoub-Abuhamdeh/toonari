/* Live shop settings for plain pages (terms, privacy, links, bulk, ideas/*) and the home note.
   Reads the public Firestore doc settings/shop over REST (no SDK, no sign-in), then:
   - rewrites wa.me links that use the default number to the owner's number,
   - fills <span data-shop="deliveryAmman|deliveryOther"> with the fee,
   - fills <span data-market="20"> with the price after the owner's discount,
   - sets window.TOONARI_SHOP and fires a "toonari-shop" event (bulk.html listens).
   If anything fails, the typed-in defaults simply stay. */
(function () {
  var DEFAULT_WA = "962797473575";
  var DEFAULT_DISCOUNT = 55;
  var CFG = window.TOONARI_CONFIG && window.TOONARI_CONFIG.firebase;
  var KEY = (CFG && CFG.apiKey) || "AIzaSyBhUjlpd6gRt9vKJgE_a0l33fom_GaJma8";
  var PROJECT = (CFG && CFG.projectId) || "toonari-kids";
  var CACHE = "toonari-shop-cache";
  var money = function (n) { return Number.isInteger(n) ? String(n) : n.toFixed(2); };
  var okNum = function (v, lo, hi) { return typeof v === "number" && isFinite(v) && v >= lo && v <= hi; };

  function fromFirestore(f) {
    var out = {};
    Object.keys(f || {}).forEach(function (k) {
      var v = f[k];
      if ("integerValue" in v) out[k] = Number(v.integerValue);
      else if ("doubleValue" in v) out[k] = Number(v.doubleValue);
      else if ("stringValue" in v) out[k] = v.stringValue;
      else if ("booleanValue" in v) out[k] = !!v.booleanValue;
      else if ("mapValue" in v) out[k] = fromFirestore(v.mapValue.fields);
    });
    return out;
  }

  function apply(s) {
    s = s || {};
    var wa = String(s.whatsapp || "").replace(/\D/g, "");
    if (!/^\d{8,15}$/.test(wa)) wa = DEFAULT_WA;
    var disc = okNum(s.discountPercent, 0, 90) ? s.discountPercent : DEFAULT_DISCOUNT;
    var shop = {
      whatsapp: wa,
      discountPercent: disc,
      deliveryAmman: okNum(s.deliveryAmman, 0, 100) ? s.deliveryAmman : null,
      deliveryOther: okNum(s.deliveryOther, 0, 100) ? s.deliveryOther : null,
      deliverAllJordan: s.deliverAllJordan === true, // false = Amman only
    };
    window.TOONARI_SHOP = shop;

    if (wa !== DEFAULT_WA) {
      document.querySelectorAll('a[href^="https://wa.me/' + DEFAULT_WA + '"]').forEach(function (a) {
        a.href = a.href.replace("https://wa.me/" + DEFAULT_WA, "https://wa.me/" + wa);
      });
    }
    ["deliveryAmman", "deliveryOther"].forEach(function (k) {
      if (shop[k] == null) return;
      document.querySelectorAll('[data-shop="' + k + '"]').forEach(function (el) { el.textContent = money(shop[k]); });
    });
    // "Amman only" vs "all cities" wording
    document.querySelectorAll("[data-shop-all]").forEach(function (el) { el.hidden = !shop.deliverAllJordan; });
    document.querySelectorAll("[data-shop-amman]").forEach(function (el) { el.hidden = shop.deliverAllJordan; });
    document.querySelectorAll("[data-market]").forEach(function (el) {
      var m = Number(el.getAttribute("data-market"));
      if (isFinite(m)) el.textContent = money(Math.round(m * (100 - disc)) / 100);
    });
    // home page note in the app (its text is translated as one piece, so rebuild it whole)
    var note = document.getElementById("hm-delivery-note");
    if (note && (shop.deliveryAmman != null || shop.deliveryOther != null || shop.deliverAllJordan)) {
      var a = money(shop.deliveryAmman != null ? shop.deliveryAmman : 2);
      var o = money(shop.deliveryOther != null ? shop.deliveryOther : 3);
      var ar = (document.documentElement.lang || "").indexOf("ar") === 0;
      note.setAttribute("data-no-i18n", "");
      note.textContent = shop.deliverAllJordan
        ? (ar ? "السعر القديم = سعر السوق المعتاد في الأردن. التوصيل: " + a + " دينار في عمّان، و" + o + " دنانير لباقي المدن."
              : "Old price = usual market price in Jordan. Delivery: " + a + " JD in Amman, " + o + " JD to other cities.")
        : (ar ? "السعر القديم = سعر السوق المعتاد في الأردن. التوصيل: " + a + " دينار داخل عمّان (عمّان فقط حاليًا)."
              : "Old price = usual market price in Jordan. Delivery: " + a + " JD in Amman (Amman only for now).");
    }
    try { window.dispatchEvent(new CustomEvent("toonari-shop", { detail: shop })); } catch (e) {}
  }

  function run() {
    // show the last known values at once, then refresh from the server
    try { var c = JSON.parse(localStorage.getItem(CACHE) || "null"); if (c) apply(c); } catch (e) {}
    var url = "https://firestore.googleapis.com/v1/projects/" + PROJECT +
      "/databases/(default)/documents/settings/shop?key=" + encodeURIComponent(KEY);
    fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (doc) {
      if (!doc || !doc.fields) return;
      var s = fromFirestore(doc.fields);
      try { localStorage.setItem(CACHE, JSON.stringify(s)); } catch (e) {}
      apply(s);
    }).catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
