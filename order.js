/* =========================================================
   Toonari - Order a printed copy (Jordan) or a custom book (worldwide)
   No card payments on this site: in Jordan cash on delivery or CliQ;
   outside Jordan an optional PayPal.me link, else details on WhatsApp.
   The parent sends the order on WhatsApp (or copies the text).

   >> SHOP OWNER: edit ORDER_CONFIG below (number, packages, prices).
      The owner screen can override some values with the Firestore doc
      settings/shop (see applyShopSettings).
   ========================================================= */
const ORDER_CONFIG = {
  // WhatsApp number with country code, digits only (Jordan = 962, no leading 0).
  whatsapp: "962797473575",
  currency: "JD",
  // Our prices are this many percent below the usual market price.
  DISCOUNT: 55,
  // market = usual price for this kind of product in Jordan (Dec 2026 check).
  // The customer price is worked out from it: market minus DISCOUNT %.
  PACKAGES: [
    { id: "story-soft", art: "book", emoji: "📖", name: "Story book soft cover", market: 20, note: "A printed story where your kid is the hero" },
    { id: "story-hard", art: "storybook-open", emoji: "📕", name: "Story book hard cover", market: 30, note: "Strong hard cover, a keepsake to keep" },
    { id: "coloring",   art: "crayons", emoji: "🖍️", name: "Coloring book",         market: 10, note: "Coloring and practice pages with your kid's name" },
    { id: "notebook",   art: "notebook", emoji: "📓", name: "Notebook",              market: 7,  note: "Your kid's name on the cover, lined or grid pages" },
    { id: "bundle",     art: "puzzle", emoji: "📚", name: "Bundle (story + coloring)", market: 28, note: "Soft-cover story book and a coloring book", tag: "Best value" },
    { id: "gift",       art: "gift", emoji: "🎁", name: "Gift box",              market: 40, note: "Hard-cover story, coloring book, notebook and gift wrap", tag: "Perfect gift" },
  ],
  // Delivery fee: Amman, and all other cities.
  DELIVERY: { amman: 2, other: 3 },
  // false = we deliver in Amman only (owner can switch on all cities in Shop settings).
  DELIVER_ALL_JORDAN: false,
  // Outside Jordan (settings/shop can change these).
  INTL: { currency: "USD", digitalPrice: 15, printNote: "", paypalMe: "" },
  // 1 JD in other currencies, to show "from" prices of printed books abroad.
  JD_RATE: { USD: 1.41, EUR: 1.3, GBP: 1.12, AED: 5.18, SAR: 5.29 },
  // Jordan print add-ons, JD per order (settings/shop.addons {giftwrap, express} can change them).
  // Gift wrap is free with the Gift box package (it already has wrap).
  ADDONS: { giftwrap: 1, express: 2 },
  // Same item, `min` copies or more: `percent` off every copy after the first.
  QTY_DISCOUNT: { min: 3, percent: 10 },
};
function priceOrderPackages() {
  ORDER_CONFIG.PACKAGES.forEach((p) => { p.price = Math.round(p.market * (100 - ORDER_CONFIG.DISCOUNT)) / 100; });
}
priceOrderPackages();
/** 18 -> "18", 25.2 -> "25.20" */
const money = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const round2 = (n) => Math.round(n * 100) / 100;

/** Price cards: old price crossed out, new price, discount badge.
 *  opts (optional, order page abroad): { rate, cur, from } shows prices in another currency. */
function renderPriceCards(box, onPick, selected, opts) {
  const o = opts || {};
  const rate = o.rate || 1;
  const cur = o.cur ? o.cur : t(ORDER_CONFIG.currency);
  const conv = (n) => (rate === 1 ? n : Math.ceil(n * rate));
  const from = o.from ? escapeHtml(t("from")) + " " : "";
  box.innerHTML = "";
  ORDER_CONFIG.PACKAGES.forEach((p) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "pkg-card" + (p.id === selected ? " active" : "");
    card.dataset.pkg = p.id;
    card.innerHTML = `
      <span class="pkg-badge">-${ORDER_CONFIG.DISCOUNT}%</span>
      ${p.tag ? `<span class="pkg-tag">${escapeHtml(t(p.tag))}</span>` : ""}
      <span class="pkg-emoji"><span class="art-ic" data-art="icon:${p.art}"></span></span>
      <span class="pkg-name">${escapeHtml(t(p.name))}</span>
      <span class="pkg-note">${escapeHtml(t(p.note))}</span>
      <span class="pkg-prices"><s class="pkg-old" data-no-i18n>${money(conv(p.market))} ${cur}</s><b class="pkg-new" data-no-i18n>${from}${money(conv(p.price))} ${cur}</b></span>
      <span class="pkg-save">${escapeHtml(t("You save"))} <span data-no-i18n>${money(round2(conv(p.market) - conv(p.price)))} ${cur}</span></span>`;
    card.onclick = () => {
      box.querySelectorAll(".pkg-card").forEach((c) => c.classList.toggle("active", c === card));
      onPick(p.id);
    };
    box.appendChild(card);
  });
  if (window.ToonArt) ToonArt.render(box);
}
const ORDER_CITIES = ["Amman", "Zarqa", "Irbid", "Balqa", "Madaba", "Mafraq", "Jerash", "Ajloun", "Karak", "Tafilah", "Ma'an", "Aqaba"];
const ORDER_COUNTRIES = [
  "Saudi Arabia", "United Arab Emirates", "Kuwait", "Qatar", "Bahrain", "Oman", "Palestine", "Lebanon", "Iraq", "Egypt",
  "Syria", "Morocco", "Algeria", "Tunisia", "Turkey", "United States", "Canada", "United Kingdom", "Ireland", "Germany",
  "France", "Netherlands", "Belgium", "Sweden", "Norway", "Denmark", "Spain", "Italy", "Australia", "New Zealand",
];

/* Phone numbers. Jordan: +962 fixed, then 77/78/79 + 7 digits.
   Abroad: pick the country code, then the national number is checked for that country (mobile numbers). */
const ORDER_JO_MOBILE = /^7[789]\d{7}$/;
const ORDER_DIALS = [
  { c: "Saudi Arabia", d: "966", re: /^5\d{8}$/, ex: "5x xxx xxxx" },
  { c: "United Arab Emirates", d: "971", re: /^5\d{8}$/, ex: "5x xxx xxxx" },
  { c: "Kuwait", d: "965", re: /^[569]\d{7}$/, ex: "xxxx xxxx" },
  { c: "Qatar", d: "974", re: /^[3567]\d{7}$/, ex: "xxxx xxxx" },
  { c: "Bahrain", d: "973", re: /^[36]\d{7}$/, ex: "3xxx xxxx" },
  { c: "Oman", d: "968", re: /^[79]\d{7}$/, ex: "9xxx xxxx" },
  { c: "Palestine", d: "970", re: /^5[69]\d{7}$/, ex: "59x xxx xxx" },
  { c: "Lebanon", d: "961", re: /^(3\d{6}|[78]\d{7})$/, ex: "3x xxx xxx" },
  { c: "Iraq", d: "964", re: /^7\d{9}$/, ex: "7xx xxx xxxx" },
  { c: "Egypt", d: "20", re: /^1[0125]\d{8}$/, ex: "1x xxxx xxxx" },
  { c: "Syria", d: "963", re: /^9\d{8}$/, ex: "9xx xxx xxx" },
  { c: "Morocco", d: "212", re: /^[67]\d{8}$/, ex: "6xx xxx xxx" },
  { c: "Algeria", d: "213", re: /^[567]\d{8}$/, ex: "5xx xx xx xx" },
  { c: "Tunisia", d: "216", re: /^[2-9]\d{7}$/, ex: "xx xxx xxx" },
  { c: "Turkey", d: "90", re: /^5\d{9}$/, ex: "5xx xxx xxxx" },
  { c: "United States", d: "1", re: /^[2-9]\d{9}$/, ex: "xxx xxx xxxx" },
  { c: "Canada", d: "1", re: /^[2-9]\d{9}$/, ex: "xxx xxx xxxx" },
  { c: "United Kingdom", d: "44", re: /^7\d{9}$/, ex: "7xxx xxxxxx" },
  { c: "Ireland", d: "353", re: /^8\d{8}$/, ex: "8x xxx xxxx" },
  { c: "Germany", d: "49", re: /^1\d{9,10}$/, ex: "15x xxxxxxxx" },
  { c: "France", d: "33", re: /^[67]\d{8}$/, ex: "6 xx xx xx xx" },
  { c: "Netherlands", d: "31", re: /^6\d{8}$/, ex: "6 xxxx xxxx" },
  { c: "Belgium", d: "32", re: /^4\d{8}$/, ex: "4xx xx xx xx" },
  { c: "Sweden", d: "46", re: /^7\d{8}$/, ex: "7x xxx xx xx" },
  { c: "Norway", d: "47", re: /^[49]\d{7}$/, ex: "4xx xx xxx" },
  { c: "Denmark", d: "45", re: /^\d{8}$/, ex: "xx xx xx xx" },
  { c: "Spain", d: "34", re: /^[67]\d{8}$/, ex: "6xx xxx xxx" },
  { c: "Italy", d: "39", re: /^3\d{8,9}$/, ex: "3xx xxx xxxx", keep0: true },
  { c: "Australia", d: "61", re: /^4\d{8}$/, ex: "4xx xxx xxx" },
  { c: "New Zealand", d: "64", re: /^2\d{7,9}$/, ex: "2x xxx xxxx" },
];
const ORDER_DIAL_OTHER = "other"; // any other country: full number with its code, 8–15 digits
/** Phone as typed, cleaned and checked: { ok, full: "+9627…", hint } */
function orderPhoneParts() {
  const raw = ($("#order-phone") || {}).value || "";
  let n = raw.replace(/\D/g, "");
  if (!orderIntl()) {
    if (n.startsWith("00962")) n = n.slice(5);
    else if (n.startsWith("962")) n = n.slice(3);
    if (n.startsWith("0")) n = n.slice(1);
    return { ok: ORDER_JO_MOBILE.test(n), full: "+962" + n };
  }
  const dial = ($("#order-dial") || {}).value || "";
  if (!dial) return { ok: false, full: raw.trim(), noDial: true };
  if (dial === ORDER_DIAL_OTHER) {
    if (n.startsWith("00")) n = n.slice(2);
    return { ok: /^\d{8,15}$/.test(n) && !n.startsWith("0"), full: "+" + n };
  }
  const D = ORDER_DIALS.find((x) => x.c === dial) || {};
  if (n.startsWith("00" + D.d)) n = n.slice(2 + D.d.length);
  else if (n.startsWith(D.d) && n.length > D.d.length + 6) n = n.slice(D.d.length);
  if (n.startsWith("0") && !D.keep0) n = n.slice(1);
  return { ok: !!D.re && D.re.test(n), full: "+" + D.d + n };
}
/** Placeholder, error text and the code picker for the current region. */
function paintPhoneField() {
  const intl = orderIntl();
  const inp = $("#order-phone"), err = $("#order-phone-err"), sel = $("#order-dial");
  if (!inp || !err) return;
  if (sel && !sel.options.length) {
    const first = document.createElement("option");
    first.value = ""; first.textContent = t("Country code");
    sel.appendChild(first);
    ORDER_DIALS.forEach((x) => {
      const o = document.createElement("option");
      o.value = x.c; o.textContent = `+${x.d} ${t(x.c)}`;
      sel.appendChild(o);
    });
    const other = document.createElement("option");
    other.value = ORDER_DIAL_OTHER; other.textContent = t("Other country (type + and code)");
    sel.appendChild(other);
  }
  if (!intl) {
    inp.placeholder = "79 123 4567";
    inp.maxLength = 14;
    err.textContent = t("Use a Jordan mobile number: 77, 78 or 79 then 7 digits");
    return;
  }
  const dial = sel ? sel.value : "";
  const D = ORDER_DIALS.find((x) => x.c === dial);
  inp.maxLength = 20;
  inp.placeholder = D ? D.ex : dial === ORDER_DIAL_OTHER ? "+44 7xxx xxxxxx" : "";
  err.textContent = !dial ? t("Choose your country code") : t("Check the phone number for this country");
}
/** Pick the country code from the typed country, if we know it. */
function orderDialFromCountry() {
  const sel = $("#order-dial"), c = ($("#order-country") || {}).value || "";
  if (!sel || sel.value || !c) return;
  const k = c.trim().toLowerCase();
  const hit = ORDER_DIALS.find((x) => x.c.toLowerCase() === k || String(t(x.c)).toLowerCase() === k);
  if (hit) { sel.value = hit.c; paintPhoneField(); }
}

const ORDER_CONTACT_KEY = "toonari-order-contact";
const ORDER_REGION_KEY = "toonari-order-region";
let orderItems = [];
let orderSel = null;            // key of the selected item
let orderItemPicked = false;    // digital orders: item is optional, only counts if the parent picked it
/** The item to put in the order: for a digital book only when the parent picked one. */
function orderChosenItem() {
  if (orderType() === "digital" && !orderItemPicked) return null;
  return orderItems.find((it) => it.key === orderSel) || null;
}
/** Show the item list as picked / not picked (digital book with nothing picked = all empty). */
function paintOrderItemPick() {
  const none = orderType() === "digital" && !orderItemPicked;
  $$("#order-items .order-item").forEach((x) => {
    const on = !none && x.dataset.key === orderSel;
    x.classList.toggle("active", on);
    const r = x.querySelector("input"); if (r) r.checked = on;
  });
}
let orderPreselect = null;      // set by "Order" buttons in the makers
const orderOpts = { pkg: ORDER_CONFIG.PACKAGES[0].id, copies: 1, pay: "cod", region: guessOrderRegion(), intlType: "digital", giftwrap: false, express: false };
let orderCoupon = null;         // { code, percent } once a valid code is applied
let orderStarted = false;       // begin_checkout sent this visit

/** Saved choice, else a guess from the device time zone (Jordan if unsure). */
function guessOrderRegion() {
  try {
    const saved = localStorage.getItem(ORDER_REGION_KEY);
    if (saved === "jo" || saved === "intl") return saved;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (tz && tz !== "Asia/Amman") return "intl";
  } catch { /* old browser */ }
  return "jo";
}
const orderIntl = () => orderOpts.region === "intl";
/** "print" | "digital" */
const orderType = () => (orderIntl() ? orderOpts.intlType : "print");
/** Currency shown on the order page right now. */
function orderCurrency() {
  if (!orderIntl()) return ORDER_CONFIG.currency;
  if (orderType() === "digital") return ORDER_CONFIG.INTL.currency;
  return ORDER_CONFIG.JD_RATE[ORDER_CONFIG.INTL.currency] ? ORDER_CONFIG.INTL.currency : ORDER_CONFIG.currency;
}
const orderRate = () => (orderCurrency() === ORDER_CONFIG.currency ? 1 : ORDER_CONFIG.JD_RATE[orderCurrency()] || 1);
const curLabel = (c) => (c === "JD" ? t("JD") : c);

/* ---- shop settings (settings/shop), read once and cached ---- */
let shopSettingsP = null;
// built-in values, so a setting cleared by the owner goes back to its default
const ORDER_DEFAULTS = JSON.parse(JSON.stringify({ whatsapp: ORDER_CONFIG.whatsapp, DELIVERY: ORDER_CONFIG.DELIVERY, DISCOUNT: ORDER_CONFIG.DISCOUNT, INTL: ORDER_CONFIG.INTL, ADDONS: ORDER_CONFIG.ADDONS, ALL: ORDER_CONFIG.DELIVER_ALL_JORDAN }));
function applyShopSettings(s) {
  if (!s || typeof s !== "object") return;
  const D = JSON.parse(JSON.stringify(ORDER_DEFAULTS));
  ORDER_CONFIG.whatsapp = D.whatsapp; ORDER_CONFIG.DISCOUNT = D.DISCOUNT; ORDER_CONFIG.DELIVER_ALL_JORDAN = D.ALL;
  if (typeof s.deliverAllJordan === "boolean") ORDER_CONFIG.DELIVER_ALL_JORDAN = s.deliverAllJordan;
  Object.assign(ORDER_CONFIG.DELIVERY, D.DELIVERY); Object.assign(ORDER_CONFIG.INTL, D.INTL); Object.assign(ORDER_CONFIG.ADDONS, D.ADDONS);
  priceOrderPackages();
  const num = (v, lo, hi) => (typeof v === "number" && isFinite(v) && v >= lo && v <= hi ? v : null);
  const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : null);
  const wa = str(s.whatsapp, 20);
  if (wa && /^\d{8,15}$/.test(wa)) ORDER_CONFIG.whatsapp = wa;
  if (num(s.deliveryAmman, 0, 100) != null) ORDER_CONFIG.DELIVERY.amman = s.deliveryAmman;
  if (num(s.deliveryOther, 0, 100) != null) ORDER_CONFIG.DELIVERY.other = s.deliveryOther;
  if (num(s.discountPercent, 0, 90) != null) { ORDER_CONFIG.DISCOUNT = s.discountPercent; priceOrderPackages(); }
  const I = ORDER_CONFIG.INTL;
  const cur = str(s.intlCurrency, 3);
  if (cur && /^[A-Za-z]{3}$/.test(cur)) I.currency = cur.toUpperCase();
  if (num(s.intlDigitalPrice, 0, 10000) != null) I.digitalPrice = s.intlDigitalPrice;
  if (str(s.intlPrintNote, 300) != null) I.printNote = str(s.intlPrintNote, 300);
  const pp = str(s.paypalMe, 120);
  // only real paypal.me links (never javascript: or other sites)
  if (s.addons && typeof s.addons === "object") {
    if (num(s.addons.giftwrap, 0, 100) != null) ORDER_CONFIG.ADDONS.giftwrap = s.addons.giftwrap;
    if (num(s.addons.express, 0, 100) != null) ORDER_CONFIG.ADDONS.express = s.addons.express;
  }
  if (pp != null) I.paypalMe = /^https:\/\/(www\.)?paypal\.me\/[A-Za-z0-9_.-]+\/?$/i.test(pp) ? pp.replace(/\/+$/, "") : "";
}
function loadShopSettings() {
  if (!shopSettingsP) {
    const B = window.Toonari && Toonari.backend;
    shopSettingsP = B
      ? B.db.get("settings/shop").then(applyShopSettings).catch(() => { /* keep defaults */ })
      : Promise.resolve();
  }
  return shopSettingsP;
}

function track(name, params) {
  const B = window.Toonari && Toonari.backend;
  if (B) B.analytics.track(name, params || {});
}

/** Every printable thing the family has made, as order choices. */
async function collectOrderItems() {
  const items = [];
  const hasDraft = book.title || book.pages.some((p) => p.img || p.text);
  if (hasDraft) {
    items.push({
      key: "draft", emoji: "📖", name: book.title || t("My Book"), note: t("Book you are making now"),
      pages: book.pages.length + 2, print: () => printBook(book),
      pdf: () => ToonariPDF.book(book),
    });
  }
  for (const b of loadBooks()) {
    items.push({
      key: "book:" + b.id, emoji: "📚", name: b.title || t("My Book"), note: t("From My Shelf"),
      pages: b.pages.length + 2, print: () => printBook(b),
      pdf: () => ToonariPDF.book(b),
    });
  }
  items.push({
    key: "notebook", emoji: "📓", name: nb.name || t("My Notebook"), note: t("Your notebook design"),
    pages: nb.pages + 1, print: printNotebook,
    pdf: () => ToonariPDF.notebook(),
  });
  for (const [cat, label] of COLOR_CATS) {
    const pages = COLORING_PAGES.filter((p) => p.cat === cat);
    items.push({
      key: "set:" + cat, emoji: "🖍️", name: `${t("Coloring book")}: ${t(label.replace(/^\S+\s/, ""))}`, note: t("Coloring pages"),
      pages: pages.length, print: () => printPages(pages.map((p) => coloringPrintHTML(p, {})).join(""), "A4"),
      pdf: () => ToonariPDF.coloringSet(cat),
    });
  }
  let recs = [];
  try { recs = await idbAll(); } catch { /* no IndexedDB */ }
  if (recs.length) {
    items.push({
      key: "photos", emoji: "📸", name: t("My photo coloring book"), note: t("My Pictures"),
      pages: recs.length + 1,
      print: () => printPages(coverHTML("", "") + recs.map((r) => photoPageHTML(r.lines, r.name)).join(""), "A4"),
    });
  }
  return items;
}

async function renderOrderPage() {
  $("#order-done").classList.add("hidden");
  orderItems = await collectOrderItems();
  if (orderPreselect) { orderSel = orderPreselect; orderPreselect = null; orderItemPicked = true; }
  if (!orderItems.some((it) => it.key === orderSel)) orderSel = orderItems[0] ? orderItems[0].key : null;

  const list = $("#order-items");
  list.innerHTML = "";
  orderItems.forEach((it) => {
    const el = document.createElement("label");
    el.className = "order-item" + (it.key === orderSel ? " active" : "");
    el.dataset.key = it.key;
    el.innerHTML = `<input type="radio" name="order-item" />
      <span class="oi-emoji">${it.emoji}</span>
      <span class="oi-text"><b class="oi-name"></b><span class="oi-note muted small"></span></span>
      <span class="oi-pages"></span>`;
    el.querySelector(".oi-name").textContent = it.name;
    el.querySelector(".oi-note").textContent = it.note;
    el.querySelector(".oi-pages").textContent = `${it.pages} ${t("pages")}`;
    const radio = el.querySelector("input");
    radio.checked = it.key === orderSel;
    radio.onchange = () => {
      orderSel = it.key;
      orderItemPicked = true;
      paintOrderItemPick();
      updateOrderSummary();
    };
    // digital book: tapping the picked item again un-picks it (the item is optional there)
    el.onpointerdown = () => { el.dataset.was = radio.checked ? "1" : "0"; };
    radio.onclick = () => {
      if (orderType() === "digital" && el.dataset.was === "1") {
        orderItemPicked = false; paintOrderItemPick(); updateOrderSummary();
      }
      el.dataset.was = "0";
    };
    list.appendChild(el);
  });

  // home banner / links: sessionStorage "toonari-region" = "intl" | "jo" (also set by #order?digital)
  const want = sessionStorage.getItem("toonari-region");
  if (want === "intl" || want === "jo") {
    sessionStorage.removeItem("toonari-region");
    orderOpts.region = want;
    try { localStorage.setItem(ORDER_REGION_KEY, want); } catch { /* private mode */ }
  }
  if (sessionStorage.getItem("toonari-pkg")) {
    const id = sessionStorage.getItem("toonari-pkg");
    sessionStorage.removeItem("toonari-pkg");
    if (ORDER_CONFIG.PACKAGES.some((p) => p.id === id)) {
      orderOpts.pkg = id;
      if (orderIntl()) orderOpts.intlType = "print"; // a printed package was picked: show packages, not the digital offer
    }
  }
  orderFillCities();
  const dl = $("#order-country-list");
  if (!dl.options.length) {
    ORDER_COUNTRIES.forEach((c) => { const o = document.createElement("option"); o.value = t(c); dl.appendChild(o); });
  }
  $$('input[name="order-pay"]').forEach((r) => {
    r.checked = r.value === orderOpts.pay;
    r.onchange = () => {
      orderOpts.pay = r.value;
      track("add_payment_info", { payment_type: r.value, currency: orderCurrency(), value: orderTotals().total, region: "jo" });
      updateOrderSummary();
    };
  });
  $("#order-copies").value = orderOpts.copies;

  // remember the parent's details on this device only
  let saved = {};
  try { saved = JSON.parse(TStore.getItem(ORDER_CONTACT_KEY)) || {}; } catch { saved = {}; }
  for (const f of ["name", "city", "area", "country", "email"]) {
    const input = $("#order-" + f);
    if (input && !input.value && saved[f]) input.value = saved[f];
  }
  const ph = $("#order-phone"), dsel = $("#order-dial");
  if (ph && !ph.value && saved.phone) {
    const sp = String(saved.phone);
    if (orderIntl()) {
      const D = ORDER_DIALS.find((x) => x.c === saved.dial);
      if (dsel) { paintPhoneField(); dsel.value = saved.dial || ""; }
      ph.value = D && sp.startsWith("+" + D.d) ? sp.slice(1 + D.d.length) : saved.dial === ORDER_DIAL_OTHER ? sp : "";
    } else if (/^\+?9627[789]\d{7}$/.test(sp.replace(/\s/g, ""))) ph.value = sp.replace(/\D/g, "").slice(3);
    else if (/^07[789]\d{7}$/.test(sp.replace(/\D/g, ""))) ph.value = sp.replace(/\D/g, "").slice(1);
  }

  applyOrderRegion();
  track("view_item_list", { item_list_id: "order_" + orderOpts.region, region: orderOpts.region, currency: orderCurrency() });

  // shop settings may change prices / number: redraw once they arrive
  loadShopSettings().then(() => { if (location.hash === "#order") applyOrderRegion(); });
}

/** Show the Jordan or the worldwide flow. */
function applyOrderRegion() {
  const intl = orderIntl();
  orderFillCities();
  paintPhoneField();
  $$(".order-region .region-btn").forEach((b) => {
    const on = b.dataset.region === orderOpts.region;
    b.classList.toggle("active", on);
    b.setAttribute("aria-checked", on ? "true" : "false");
  });
  $$("#view-order .jo-only").forEach((el) => el.classList.toggle("hidden", intl));
  $$("#view-order .intl-only").forEach((el) => el.classList.toggle("hidden", !intl));
  $("#order-trust-jo").classList.toggle("hidden", intl);
  $("#order-trust-intl").classList.toggle("hidden", !intl);
  $("#order-intl-offers").classList.toggle("hidden", !intl);
  $("#order-items-intl-note").classList.toggle("hidden", !(intl && orderType() === "digital"));
  paintOrderItemPick();
  $("#order-title").textContent = t(intl ? "Order a custom book for your kid" : "Order a printed copy");
  $("#order-lead").textContent = t(intl
    ? "We make a personal cartoon story book from your photos. Get a print-ready PDF, or a printed book shipped to you."
    : "We print it, bind it, and bring it to your door. No payment online: we confirm everything with you by message.");
  $("#order-step3-title").textContent = t(intl ? "Your details and payment" : "Delivery and payment");

  // offer cards abroad
  const I = ORDER_CONFIG.INTL;
  $$("#order-intl-offers .offer-card").forEach((c) => {
    const on = c.dataset.type === orderOpts.intlType;
    c.classList.toggle("active", on);
    c.setAttribute("aria-pressed", on ? "true" : "false");
  });
  $("#offer-digital-price").textContent = `${money(I.digitalPrice)} ${I.currency}`;
  const cheapest = ORDER_CONFIG.PACKAGES[0].price; // soft-cover story book
  const rate = ORDER_CONFIG.JD_RATE[I.currency];
  $("#offer-print-price").textContent = rate
    ? `${t("from")} ${money(Math.ceil(cheapest * rate))} ${I.currency} + ${t("shipping")}`
    : `${t("from")} ${money(cheapest)} ${t("JD")} + ${t("shipping")}`;

  // packages: Jordan, or printed abroad (prices converted, "from")
  const showPkgs = !intl || orderType() === "print";
  $("#order-pkg-wrap").classList.toggle("hidden", !showPkgs);
  if (showPkgs) {
    const onPick = (id) => {
      orderOpts.pkg = id;
      const pk = orderPackage();
      track("select_item", { item_id: id, item_name: pk.name, region: orderOpts.region, currency: orderCurrency(), value: round2(pk.price * orderRate()) });
      updateOrderSummary();
    };
    renderPriceCards($("#order-packages"), onPick, orderOpts.pkg,
      intl ? { rate: orderRate(), cur: curLabel(orderCurrency()), from: true } : null);
  }
  $("#order-pkg-explain").classList.toggle("hidden", intl);
  const pn = $("#order-intl-print-note");
  pn.textContent = I.printNote || "";
  pn.classList.toggle("hidden", !(intl && orderType() === "print" && I.printNote));
  $("#order-photos-note").classList.toggle("hidden", !(intl && orderType() === "digital"));

  const ready = !!ORDER_CONFIG.whatsapp;
  $("#order-wa").classList.toggle("hidden", !ready);
  $("#order-copy").classList.toggle("hidden", !ready);
  $("#order-not-ready").classList.toggle("hidden", ready);
  clearOrderErrors();
  updateOrderSummary();
}

function orderPackage() { return ORDER_CONFIG.PACKAGES.find((p) => p.id === orderOpts.pkg) || ORDER_CONFIG.PACKAGES[0]; }

/** City list: all of Jordan, or Amman only (picked for the parent) when the shop delivers in Amman only. */
function orderFillCities() {
  const city = $("#order-city");
  const all = !!ORDER_CONFIG.DELIVER_ALL_JORDAN;
  const mode = all ? "all" : "amman";
  const note = $("#order-city-note");
  if (note) note.classList.toggle("hidden", all);
  if (city.dataset.mode === mode && city.options.length) return;
  const keep = city.value;
  city.innerHTML = "";
  city.dataset.mode = mode;
  if (all) {
    const first = document.createElement("option");
    first.value = ""; first.textContent = t("Choose your city");
    city.appendChild(first);
  }
  (all ? ORDER_CITIES : ["Amman"]).forEach((c) => {
    const o = document.createElement("option");
    o.value = c; o.textContent = t(c);
    city.appendChild(o);
  });
  city.value = all ? (ORDER_CITIES.includes(keep) ? keep : "") : "Amman";
}

/** Delivery fee in JD (Jordan only); null if no city yet (or a city we don't deliver to). */
function orderDelivery() {
  if (orderIntl()) return null;
  const city = $("#order-city").value;
  if (!city) return null;
  if (!ORDER_CONFIG.DELIVER_ALL_JORDAN && city !== "Amman") return null;
  return city === "Amman" ? ORDER_CONFIG.DELIVERY.amman : ORDER_CONFIG.DELIVERY.other;
}

/** Gift wrap price in JD (free with the Gift box). */
const giftwrapPrice = () => (orderOpts.pkg === "gift" ? 0 : ORDER_CONFIG.ADDONS.giftwrap);
const expressAllowed = () => !orderIntl() && $("#order-city").value === "Amman";

/** Chosen add-ons (Jordan print only): [{ id, price }] in JD. */
function orderAddons() {
  if (orderIntl()) return [];
  const list = [];
  if (orderOpts.giftwrap) list.push({ id: "giftwrap", price: giftwrapPrice() });
  if (orderOpts.express && expressAllowed()) list.push({ id: "express", price: ORDER_CONFIG.ADDONS.express });
  return list;
}

/** { items, qtyDiscount, discount (coupon), addons, delivery (null if not known), total, save } in orderCurrency().
 *  Coupon applies to items after the quantity discount (not to add-ons or delivery). */
function orderTotals() {
  const pct = orderCoupon ? orderCoupon.percent : 0;
  if (orderType() === "digital") {
    const items = round2(ORDER_CONFIG.INTL.digitalPrice);
    const discount = round2(items * pct / 100);
    return { items, qtyDiscount: 0, discount, addons: 0, delivery: null, total: round2(items - discount), save: 0 };
  }
  const rate = orderRate();
  const pk = orderPackage();
  const unit = rate === 1 ? pk.price : Math.ceil(pk.price * rate);
  const unitMarket = rate === 1 ? pk.market : Math.ceil(pk.market * rate);
  const copies = orderOpts.copies;
  const items = round2(unit * copies);
  const Q = ORDER_CONFIG.QTY_DISCOUNT;
  const qtyDiscount = Q && Q.percent > 0 && copies >= Q.min ? round2(unit * (copies - 1) * Q.percent / 100) : 0;
  const discount = round2((items - qtyDiscount) * pct / 100);
  const addons = round2(orderAddons().reduce((sum, a) => sum + a.price, 0));
  const delivery = orderDelivery();
  return {
    items, qtyDiscount, discount, addons, delivery,
    total: round2(items - qtyDiscount - discount + addons + (delivery || 0)),
    save: round2((unitMarket - unit) * copies),
  };
}

/** "Buy 3+, save 10%" hint under copies, and the add-on prices / states. */
function updateOrderExtras() {
  const Q = ORDER_CONFIG.QTY_DISCOUNT;
  const hint = $("#order-qty-hint");
  const showQ = Q && Q.percent > 0 && orderType() === "print";
  hint.classList.toggle("hidden", !showQ);
  if (showQ) {
    const reached = orderOpts.copies >= Q.min;
    hint.classList.toggle("on", reached);
    hint.textContent = (reached ? "✅ " : "💡 ") + t(reached
      ? "You get {p}% off every copy after the first"
      : "Buy {n}+, save {p}% on the extra copies").replace("{n}", Q.min).replace("{p}", Q.percent);
  }
  const jd = t("JD");
  const gw = giftwrapPrice();
  $("#addon-giftwrap-price").textContent = gw ? `+${money(gw)} ${jd}` : t("included");
  $("#addon-giftwrap").checked = orderOpts.giftwrap;
  $("#addon-giftmsg-wrap").classList.toggle("hidden", !orderOpts.giftwrap);
  $("#addon-express-price").textContent = `+${money(ORDER_CONFIG.ADDONS.express)} ${jd}`;
  const ex = expressAllowed();
  const exBox = $("#addon-express");
  exBox.disabled = !ex;
  exBox.checked = ex && orderOpts.express;
  $("#addon-express-row").classList.toggle("disabled", !ex);
  $("#addon-express-note").classList.toggle("hidden", ex);
}

function updateOrderSummary() {
  updateOrderExtras();
  const T = orderTotals();
  const cur = curLabel(orderCurrency());
  const type = orderType();
  const lines = [];
  if (type === "digital") {
    lines.push([`${t("Custom digital book (PDF)")}: ${money(T.items)} ${cur}`]);
  } else {
    lines.push([`${t("Items")}: ${money(T.items)} ${cur}`]);
    lines.push([`${t("You save")}: ${money(T.save)} ${cur} (-${ORDER_CONFIG.DISCOUNT}%)`, "order-save"]);
    if (T.qtyDiscount) lines.push([`${t("Buy {n}+ discount").replace("{n}", ORDER_CONFIG.QTY_DISCOUNT.min)} (-${ORDER_CONFIG.QTY_DISCOUNT.percent}%): -${money(T.qtyDiscount)} ${cur}`, "order-save"]);
  }
  if (orderCoupon) lines.push([`${t("Discount code")} ${orderCoupon.code} (-${orderCoupon.percent}%): -${money(T.discount)} ${cur}`, "order-save"]);
  orderAddons().forEach((a) => lines.push([`${t(a.id === "giftwrap" ? "Gift wrap + card" : "Express delivery")}: ${a.price ? "+" + money(a.price) + " " + cur : t("included")}`]));
  if (!orderIntl()) lines.push([`${t("Delivery")}: ${T.delivery == null ? t("pick your city") : money(T.delivery) + " " + cur}`]);
  else if (type === "print") lines.push([`${t("Shipping")}: ${t("we quote it on WhatsApp")}`]);
  lines.push([`${t("Total")}: ${money(T.total)} ${cur}${orderIntl() && type === "print" ? " + " + t("shipping") : ""}`, "order-total"]);
  const box = $("#order-price");
  box.innerHTML = "";
  lines.forEach(([text, cls]) => {
    const d = document.createElement("div");
    d.textContent = text;
    if (cls) d.className = cls;
    box.appendChild(d);
  });
  $("#order-cliq-note").classList.toggle("hidden", orderIntl() || orderOpts.pay !== "cliq");

  // abroad: PayPal link (digital book) or details on WhatsApp
  const I = ORDER_CONFIG.INTL;
  const paypal = orderIntl() && type === "digital" && !!I.paypalMe;
  const a = $("#order-paypal");
  a.classList.toggle("hidden", !paypal);
  $("#order-paypal-note").classList.toggle("hidden", !paypal);
  $("#order-pay-later").classList.toggle("hidden", !orderIntl() || paypal);
  if (paypal) a.href = `${I.paypalMe}/${money(T.total)}${I.currency}`;
}

/** Payment value stored with the order. */
function orderPayValue() {
  if (!orderIntl()) return orderOpts.pay;
  return orderType() === "digital" && ORDER_CONFIG.INTL.paypalMe ? "paypal" : "later";
}

function orderForm() {
  const v = (id) => { const el = $("#order-" + id); return el ? el.value.trim() : ""; };
  const intl = orderIntl();
  return {
    name: v("name"), phone: orderPhoneParts().full,
    city: intl ? "" : v("city"), area: intl ? "" : v("area"),
    country: intl ? v("country") : "", email: intl ? v("email") : "",
    notes: v("notes"),
  };
}

const ORDER_MSG_AR = {
  title: "طلب جديد من تونآري", item: "المنتج", pkg: "الباقة", copies: "عدد النسخ", pay: "الدفع",
  cod: "الدفع عند الاستلام", cliq: "كليك (CliQ)", items: "السعر", delivery: "التوصيل", total: "المجموع",
  name: "الاسم", phone: "الهاتف", city: "المدينة", area: "المنطقة / الشارع", notes: "ملاحظات",
  attach: "سأرفق ملف PDF للكتاب.", pages: "صفحة", jd: "د.أ",
  region: "المكان", jo: "داخل الأردن", intl: "خارج الأردن", type: "النوع", digital: "كتاب رقمي مخصّص (PDF)",
  print: "مطبوع ويُشحن إليّ", country: "الدولة", email: "البريد", coupon: "كود الخصم", discount: "الخصم",
  shipping: "الشحن", quote: "أرجو إرسال سعر الشحن", paypal: "PayPal", later: "أرسلوا لي تفاصيل الدفع",
  photos: "سأرسل صورًا واضحة لطفلي هنا.", from: "يبدأ من",
  qty: "خصم الكمية", addons: "إضافات", giftwrap: "تغليف هدية + بطاقة", express: "توصيل سريع (٤٨ ساعة، عمّان)",
  giftMsg: "رسالة البطاقة", included: "مشمول",
};
const ORDER_MSG_EN = {
  title: "New Toonari order", item: "Item", pkg: "Package", copies: "Copies", pay: "Payment",
  cod: "Cash on delivery", cliq: "CliQ", items: "Items", delivery: "Delivery", total: "Total",
  name: "Name", phone: "Phone", city: "City", area: "Area / street", notes: "Notes",
  attach: "I will attach the PDF file.", pages: "pages", jd: "JD",
  region: "Where", jo: "In Jordan", intl: "Outside Jordan", type: "Type", digital: "Custom digital book (PDF)",
  print: "Printed and shipped to me", country: "Country", email: "Email", coupon: "Discount code", discount: "Discount",
  shipping: "Shipping", quote: "please send me the shipping price", paypal: "PayPal", later: "please send me payment details",
  photos: "I will send clear photos of my kid here.", from: "from",
  qty: "Quantity discount", addons: "Add-ons", giftwrap: "Gift wrap + card", express: "Express (48h, Amman)",
  giftMsg: "Card message", included: "included",
};

function buildOrderMessage() {
  const M = LANG === "ar" ? ORDER_MSG_AR : ORDER_MSG_EN;
  const item = orderChosenItem();
  const f = orderForm();
  const T = orderTotals();
  const pk = orderPackage();
  const intl = orderIntl(), type = orderType();
  const c = orderCurrency();
  const cur = c === "JD" ? M.jd : c;
  const lines = [`🛒 ${M.title}`, ""];
  lines.push(`${M.region}: ${intl ? "🌍 " + M.intl : "🇯🇴 " + M.jo}`);
  if (intl) lines.push(`${M.type}: ${type === "digital" ? M.digital : M.print}`);
  if (item) lines.push(`${M.item}: ${item.emoji} ${item.name} (${item.pages} ${M.pages})`);
  if (type === "print") lines.push(`${M.pkg}: ${pk.emoji} ${tr(pk.name)}`, `${M.copies}: ${orderOpts.copies}`);
  const pay = orderPayValue();
  lines.push(`${M.pay}: ${M[pay] || pay}`);
  if (type === "print" && !intl) lines.push(`${M.items}: ${money(T.items)} ${cur} (-${ORDER_CONFIG.DISCOUNT}%)`);
  else lines.push(`${M.items}: ${intl && type === "print" ? M.from + " " : ""}${money(T.items)} ${cur}`);
  if (T.qtyDiscount) lines.push(`${M.qty} (-${ORDER_CONFIG.QTY_DISCOUNT.percent}%): -${money(T.qtyDiscount)} ${cur}`);
  if (orderCoupon) lines.push(`${M.coupon}: ${orderCoupon.code} (-${orderCoupon.percent}%)`, `${M.discount}: -${money(T.discount)} ${cur}`);
  const ad = orderAddons();
  if (ad.length) {
    lines.push(`${M.addons}: ${ad.map((a) => `${M[a.id]} (${a.price ? "+" + money(a.price) + " " + cur : M.included})`).join(", ")}`);
    const gm = orderGiftMessage();
    if (gm) lines.push(`${M.giftMsg}: ${gm}`);
  }
  if (!intl) lines.push(`${M.delivery}: ${T.delivery == null ? "-" : money(T.delivery)} ${cur}`);
  else if (type === "print") lines.push(`${M.shipping}: ${M.quote}`);
  lines.push(`${M.total}: ${money(T.total)} ${cur}${intl && type === "print" ? " + " + M.shipping : ""}`);
  lines.push("", `${M.name}: ${f.name}`, `${M.phone}: ${f.phone}`);
  if (f.city) lines.push(`${M.city}: ${tr(f.city)}`);
  if (f.area) lines.push(`${M.area}: ${f.area}`);
  if (f.country) lines.push(`${M.country}: ${f.country}`);
  if (f.email) lines.push(`${M.email}: ${f.email}`);
  if (f.notes) lines.push(`${M.notes}: ${f.notes}`);
  lines.push("", type === "digital" ? `📸 ${M.photos}` : `📎 ${M.attach}`);
  return lines.join("\n");
}

/** Card text for gift wrap (empty if no gift wrap). */
function orderGiftMessage() {
  if (!orderAddons().some((a) => a.id === "giftwrap")) return "";
  return $("#addon-giftmsg").value.trim().slice(0, 200);
}

/** Referral code: share.js (Toonari.referral.get) or the saved JSON {"ref","ts"}. */
function orderRef() {
  try {
    if (window.Toonari && Toonari.referral && typeof Toonari.referral.get === "function") {
      return String(Toonari.referral.get() || "").slice(0, 40);
    }
    const raw = localStorage.getItem("toonari-ref");
    if (!raw) return "";
    let v = raw;
    try { const o = JSON.parse(raw); v = o && typeof o === "object" ? o.ref : o; } catch { /* plain string */ }
    return typeof v === "string" ? v.slice(0, 40) : "";
  } catch { return ""; }
}

// keep a copy of each sent order in the backend (shop owner reads them in Firestore)
let orderLastSaved = ""; // same order sent twice (WhatsApp, then Copy) = one order doc
function recordOrder(via) {
  const B = window.Toonari && Toonari.backend;
  if (!B || !B.auth.user) return;
  const msg = buildOrderMessage();
  if (msg === orderLastSaved) return;
  orderLastSaved = msg;
  const item = orderChosenItem();
  const f = orderForm(), tot = orderTotals(), pk = orderPackage();
  const type = orderType(), currency = orderCurrency();
  const ref = orderRef();
  B.db.add("orders", {
    uid: B.auth.user.uid,
    item: item ? { key: item.key, name: String(item.name || ""), pages: item.pages || 0 } : null,
    pkg: type === "digital" ? "Custom digital book (PDF)" : (pk ? String(pk.name || "") : ""),
    copies: type === "digital" ? 1 : orderOpts.copies, pay: orderPayValue(),
    total: tot.total, currency,
    contact: { name: f.name, phone: f.phone, city: f.city || "", area: f.area || "", notes: f.notes || "", email: f.email || "", country: f.country || "" },
    region: orderOpts.region, country: f.country || "", type,
    coupon: orderCoupon ? orderCoupon.code : "", discount: tot.discount,
    qtyDiscount: tot.qtyDiscount || 0,
    addons: orderAddons().map((a) => a.id), addonsTotal: tot.addons || 0, giftMessage: orderGiftMessage(),
    delivery: tot.delivery == null ? 0 : tot.delivery, // fee in the order currency (0 = digital / not known yet)
    ref,
    request: item && item.key === "story-request" && window.ToonariRequest ? ToonariRequest.get() : null, // kid details for the Studio
    message: msg, via, status: "new", lang: LANG, at: Date.now(),
  }).catch((e) => { orderLastSaved = ""; B.errors.report(e, "order save"); });
  B.analytics.track("order_sent", { via, value: tot.total, currency });
  B.analytics.track("generate_lead", {
    value: tot.total, currency, region: orderOpts.region, type, coupon: orderCoupon ? orderCoupon.code : "",
  });
}

/* ---- inline field errors ---- */
function setFieldErr(id, on) {
  const input = $("#order-" + id), err = $("#order-" + id + "-err");
  if (input) { input.classList.toggle("is-invalid", on); input.setAttribute("aria-invalid", on ? "true" : "false"); }
  if (err) err.classList.toggle("hidden", !on);
}
function clearOrderErrors() {
  ["name", "phone", "city", "country", "email"].forEach((id) => setFieldErr(id, false));
  $("#order-form-err").classList.add("hidden");
}

function validateOrder() {
  if (!orderSel && orderType() !== "digital") { toast(t("Pick something to print first")); return false; }
  const f = orderForm();
  const intl = orderIntl();
  const bad = [];
  if (!f.name) bad.push("name");
  if (!orderPhoneParts().ok) bad.push("phone");
  if (!intl && (!f.city || (!ORDER_CONFIG.DELIVER_ALL_JORDAN && f.city !== "Amman"))) bad.push("city");
  if (intl && !f.country) bad.push("country");
  if (intl && f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) bad.push("email");
  ["name", "phone", "city", "country", "email"].forEach((id) => setFieldErr(id, bad.includes(id)));
  $("#order-form-err").classList.toggle("hidden", !bad.length);
  if (bad.length) {
    const first = $("#order-" + bad[0]);
    if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); first.focus({ preventScroll: true }); }
    if (bad[0] === "city") toast(t("Please choose your city"));
    else if (bad[0] === "phone") toast($("#order-phone-err").textContent);
    else if (bad[0] === "name") toast(t("Please add your name and phone"));
    else toast(t("Please fix the fields marked in red"));
    return false;
  }
  let saved = {};
  try { saved = JSON.parse(TStore.getItem(ORDER_CONTACT_KEY)) || {}; } catch { saved = {}; }
  const keep = { ...saved, name: f.name, phone: f.phone };
  if (intl) keep.dial = ($("#order-dial") || {}).value || "";
  if (intl) Object.assign(keep, { country: f.country, email: f.email });
  else Object.assign(keep, { city: f.city, area: f.area });
  TStore.setItem(ORDER_CONTACT_KEY, JSON.stringify(keep));
  return true;
}

/* ---- discount codes (coupons/{CODE}) ---- */
function couponMsg(text, ok) {
  const m = $("#coupon-msg");
  m.textContent = text;
  m.classList.toggle("hidden", !text);
  m.classList.toggle("ok", !!ok);
  m.classList.toggle("bad", !ok);
}
async function applyCoupon() {
  const input = $("#coupon-input");
  const code = input.value.trim().toUpperCase().replace(/\s+/g, "");
  input.value = code;
  if (!code) { orderCoupon = null; couponMsg(""); updateOrderSummary(); return; }
  if (!/^[A-Z0-9_-]{2,30}$/.test(code)) { orderCoupon = null; couponMsg(t("This code is not valid"), false); updateOrderSummary(); return; }
  const B = window.Toonari && Toonari.backend;
  const btn = $("#coupon-apply");
  btn.disabled = true;
  let doc = null, failed = false;
  try { doc = B ? await B.db.get("coupons/" + code) : null; } catch { failed = true; }
  btn.disabled = false;
  const pct = doc && Number(doc.percent);
  const valid = doc && doc.active === true && pct > 0 && pct <= 100 &&
    (doc.expiresAt == null || Number(doc.expiresAt) > Date.now());
  if (valid) {
    orderCoupon = { code, percent: pct };
    couponMsg(`✅ ${t("Code applied")}: -${pct}%`, true);
    track("select_promotion", { promotion_id: code, promotion_name: code });
  } else {
    orderCoupon = null;
    const expired = doc && doc.active === true && doc.expiresAt != null && Number(doc.expiresAt) <= Date.now();
    couponMsg(failed ? t("Could not check the code. Try again") : t(expired ? "This code has expired" : "This code is not valid"), false);
  }
  updateOrderSummary();
}

/** Friendly "what happens next" panel after the order is sent. */
function showOrderDone() {
  const box = $("#order-done");
  const digital = orderType() === "digital";
  $("#order-next-print").classList.toggle("hidden", digital);
  $("#order-next-digital").classList.toggle("hidden", !digital);
  const S = window.Toonari && Toonari.share;
  const canShare = !!S && (typeof S === "function" || typeof S.open === "function");
  $("#order-done-share").classList.toggle("hidden", !canShare);
  box.classList.remove("hidden");
  setTimeout(() => { box.scrollIntoView({ behavior: "smooth", block: "center" }); box.focus({ preventScroll: true }); }, 300);
}

function setupOrder() {
  $("#order-copies").oninput = (e) => {
    orderOpts.copies = Math.max(1, Math.min(50, parseInt(e.target.value, 10) || 1));
    updateOrderSummary();
  };
  $("#order-city").onchange = () => { setFieldErr("city", false); updateOrderSummary(); };
  $("#order-dial").onchange = () => { setFieldErr("phone", false); paintPhoneField(); };
  $("#order-country").addEventListener("change", orderDialFromCountry);
  $("#order-phone").addEventListener("blur", () => {
    const v = $("#order-phone").value.trim();
    if (v) setFieldErr("phone", !orderPhoneParts().ok);
  });

  // add-ons (Jordan print)
  $("#addon-giftwrap").onchange = (e) => {
    orderOpts.giftwrap = e.target.checked;
    if (e.target.checked) track("add_to_cart", { item_id: "addon-giftwrap", value: giftwrapPrice(), currency: "JD" });
    updateOrderSummary();
    if (e.target.checked) $("#addon-giftmsg").focus();
  };
  $("#addon-express").onchange = (e) => {
    orderOpts.express = e.target.checked;
    if (e.target.checked) track("add_to_cart", { item_id: "addon-express", value: ORDER_CONFIG.ADDONS.express, currency: "JD" });
    updateOrderSummary();
  };
  $("#addon-extra-copy").onclick = () => {
    orderOpts.copies = Math.min(50, orderOpts.copies + 1);
    $("#order-copies").value = orderOpts.copies;
    track("add_to_cart", { item_id: "extra-copy", quantity: 1, currency: orderCurrency() });
    toast("✨ " + t("Added one more copy"));
    updateOrderSummary();
  };
  $("#order-bulk-link").onclick = () => track("select_content", { content_type: "bulk_link" });
  $("#order-done-share").onclick = () => {
    const S = window.Toonari && Toonari.share;
    const fn = S && (typeof S.open === "function" ? S.open : typeof S === "function" ? S : null);
    if (fn) fn();
  };

  // region switch
  $$(".order-region .region-btn").forEach((b) => {
    b.onclick = () => {
      if (orderOpts.region === b.dataset.region) return;
      orderOpts.region = b.dataset.region;
      try { localStorage.setItem(ORDER_REGION_KEY, orderOpts.region); } catch { /* private mode */ }
      applyOrderRegion();
      track("view_item_list", { item_list_id: "order_" + orderOpts.region, region: orderOpts.region, currency: orderCurrency() });
    };
  });
  // abroad: digital book or printed + shipped
  $$("#order-intl-offers .offer-card").forEach((c) => {
    c.onclick = () => {
      orderOpts.intlType = c.dataset.type;
      applyOrderRegion();
      const T = orderTotals();
      track("select_item", { item_id: "intl-" + c.dataset.type, item_name: c.dataset.type, region: "intl", currency: orderCurrency(), value: T.total });
    };
  });
  $("#order-paypal").onclick = () => {
    track("add_payment_info", { payment_type: "paypal", currency: orderCurrency(), value: orderTotals().total, region: "intl" });
  };

  // first touch of the form = checkout started; typing clears that field's error
  $("#view-order").addEventListener("input", (e) => {
    const id = e.target && e.target.id;
    if (!id || id === "coupon-input" || id === "order-copies" || id === "addon-giftmsg") return;
    if (/^order-(name|phone|country|email)$/.test(id)) setFieldErr(id.slice(6), false);
    if (!orderStarted) {
      orderStarted = true;
      track("begin_checkout", { value: orderTotals().total, currency: orderCurrency(), region: orderOpts.region, type: orderType() });
    }
  });

  // discount code box
  $("#coupon-toggle").onclick = () => {
    const row = $("#coupon-row");
    const open = row.classList.toggle("hidden") === false;
    $("#coupon-toggle").setAttribute("aria-expanded", open ? "true" : "false");
    if (open) $("#coupon-input").focus();
  };
  $("#coupon-apply").onclick = applyCoupon;
  $("#coupon-input").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } };
  $("#coupon-input").oninput = (e) => { e.target.value = e.target.value.toUpperCase(); };

  $("#order-pdf").onclick = async () => {
    const item = orderItems.find((it) => it.key === orderSel);
    if (!item) return toast(t("Pick something to print first"));
    if (typeof ToonariPDF !== "undefined" && item.pdf) {
      try {
        const blob = await item.pdf();
        const name = String(item.name || "toonari").replace(/[^\p{L}\p{N} _-]+/gu, "") + ".pdf";
        if (ToonariPDF.share) await ToonariPDF.share(blob, name, buildOrderMessage());
        else ToonariPDF.save(blob, name);
        return;
      } catch (e) { /* fall back to print below */ }
    }
    toast(t("In the print window choose “Save as PDF”"));
    setTimeout(item.print, 400);
  };
  $("#order-wa").onclick = () => {
    if (!ORDER_CONFIG.whatsapp || !validateOrder()) return;
    recordOrder("whatsapp");
    window.open(`https://wa.me/${ORDER_CONFIG.whatsapp}?text=${encodeURIComponent(buildOrderMessage())}`, "_blank", "noopener");
    showOrderDone();
  };
  $("#order-copy").onclick = async () => {
    if (!validateOrder()) return;
    recordOrder("copy");
    try {
      await navigator.clipboard.writeText(buildOrderMessage());
      toast(t("Order text copied!"));
      showOrderDone();
    } catch {
      toast(t("Could not copy"));
    }
  };

  // "Order" buttons inside the makers
  const go = (key) => { orderPreselect = key; location.hash = "#order"; };
  $("#book-order").onclick = () => go("draft");
  $("#nb-order").onclick = () => go("notebook");
  $("#color-order").onclick = () => go("set:" + colorCat);
}

setupOrder();
if (location.hash === "#order") renderOrderPage();
