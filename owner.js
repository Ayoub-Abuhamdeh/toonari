/* =========================================================
   Toonari – owner page (#owner).
   Tabs: Orders (live, with new-order alerts), Errors (app
   crash reports), Owners (who can open this page).
   Only owners can read any of it (firestore.rules isAdmin:
   verified email listed in /admins/{email}).
   Talks only to Toonari.backend. Loaded after order.js.
   ========================================================= */

const OWNER_STATUSES = [
  { id: "new", label: "New", emoji: "🆕" },
  { id: "confirmed", label: "Confirmed", emoji: "✅" },
  { id: "printing", label: "Printing", emoji: "🖨️" },
  { id: "delivered", label: "Delivered", emoji: "📦" },
  { id: "cancelled", label: "Cancelled", emoji: "✖️" },
];
const OWNER_ALERTS_KEY = "toonari-owner-alerts";

let ownerTab = "orders";   // orders | stats | coupons | settings | errors | owners
let ownerCoupons = null;   // coupons/{CODE} docs (null = not loaded)
let ownerShop = null;      // settings/shop doc (null = not loaded)
let ownerOrders = [];
let ownerLoaded = false;   // first live answer arrived
let ownerFilter = "open";  // open | all | <status id>
let ownerSearch = "";
let ownerIsAdmin = null;   // null = not checked yet
let ownerStopWatch = null;
let ownerSeen = null;      // order ids already known (to spot new ones)
let ownerDirty = false;    // repaint waiting until the owner stops typing
let ownerErrors = null;
let ownerAdmins = null;

const ownerEsc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ownerT = (s) => (typeof tr === "function" ? tr(s) : s);
const ownerMoney = (n) => { const r = Math.round((Number(n) || 0) * 100) / 100; return Number.isInteger(r) ? String(r) : r.toFixed(2); };
const ownerCur = (c) => (c === "JD" ? ownerT("JD") : c || "");
const ownerDate = (at) => at ? new Date(at).toLocaleString(LANG === "ar" ? "ar-JO" : "en-GB", { dateStyle: "medium", timeStyle: "short" }) : "";
const ownerNewCount = () => ownerOrders.filter((o) => (o.status || "new") === "new").length;
const ownerViewOpen = () => { const v = document.getElementById("view-owner"); return v && !v.classList.contains("hidden"); };
const ownerAlertsOn = () => localStorage.getItem(OWNER_ALERTS_KEY) === "1";
const BASE_TITLE = document.title;

/** Jordan numbers: 079… / 0079… / +962… → 9627… for wa.me */
function ownerWaNumber(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "962" + d.slice(1);
  else if (/^7\d{8}$/.test(d)) d = "962" + d;
  return d;
}
/** Customer WhatsApp number: Jordan rules for local orders, digits as typed for international ones. */
function ownerCustomerWa(o) {
  const phone = (o.contact || {}).phone;
  if (o.region !== "intl") return ownerWaNumber(phone);
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  return d;
}
const ownerPay = (p) => p === "cliq" ? "CliQ" : p === "paypal" ? "PayPal" : p === "later" ? ownerT("Payment on WhatsApp") : p && p !== "cod" ? String(p) : ownerT("Cash on delivery");
const ownerShortId = (o) => String(o.id).slice(0, 6);
/** Sums per currency, e.g. "25 JD · 30 USD". */
function ownerSums(list, field = "total") {
  const by = {};
  for (const o of list) { const c = o.currency || "JD"; by[c] = (by[c] || 0) + (Number(o[field]) || 0); }
  const keys = Object.keys(by);
  return keys.length ? keys.map((c) => `${ownerMoney(by[c])} ${ownerCur(c)}`).join(" · ") : `0 ${ownerCur("JD")}`;
}
const ownerPkgName = (id) => {
  const p = typeof ORDER_CONFIG !== "undefined" && (ORDER_CONFIG.PACKAGES || []).find((x) => x.id === id || x.name === id); // orders store the English name
  return p ? ownerT(p.name) : id || "-";
};

/* friendly WhatsApp text for the order's current status, in the customer's language */
const OWNER_UPDATE_MSG = {
  en: {
    new: (n, id) => `Hi ${n}! 👋 We got your Toonari order #${id}. We will confirm it with you very soon.`,
    confirmed: (n, id) => `Hi ${n}! ✅ Your Toonari order #${id} is confirmed. We are getting it ready now.`,
    printing: (n, id, dig) => dig ? `Hi ${n}! 🎨 We are preparing your Toonari digital book #${id} now.` : `Hi ${n}! 🖨️ Good news: your Toonari order #${id} is being printed now.`,
    delivered: (n, id, dig) => (dig ? `Hi ${n}! 📩 Your Toonari digital book #${id} has been sent.` : `Hi ${n}! 📦 Your Toonari order #${id} has been delivered.`) + ` We hope your little one loves it! A photo or a review would make our day 💛`,
    cancelled: (n, id) => `Hi ${n}, your Toonari order #${id} was cancelled. If this is a mistake, just reply to this message and we will fix it.`,
  },
  ar: {
    new: (n, id) => `مرحبًا ${n}! 👋 وصلنا طلبك من تونآري رقم #${id}. سنتواصل معك قريبًا لتأكيده.`,
    confirmed: (n, id) => `مرحبًا ${n}! ✅ تم تأكيد طلبك من تونآري رقم #${id}. نجهّزه الآن.`,
    printing: (n, id, dig) => dig ? `مرحبًا ${n}! 🎨 نجهّز كتابك الرقمي من تونآري رقم #${id} الآن.` : `مرحبًا ${n}! 🖨️ خبر سعيد: طلبك من تونآري رقم #${id} قيد الطباعة الآن.`,
    delivered: (n, id, dig) => (dig ? `مرحبًا ${n}! 📩 أرسلنا كتابك الرقمي من تونآري رقم #${id}.` : `مرحبًا ${n}! 📦 تم توصيل طلبك من تونآري رقم #${id}.`) + ` نتمنى أن يحبّه طفلك! صورة أو تقييم منك يسعدنا كثيرًا 💛`,
    cancelled: (n, id) => `مرحبًا ${n}، تم إلغاء طلبك من تونآري رقم #${id}. إذا كان هذا خطأ، ردّ على هذه الرسالة وسنصلحه.`,
  },
};
function ownerUpdateText(o) {
  const M = OWNER_UPDATE_MSG[o.lang === "ar" ? "ar" : "en"];
  const name = ((o.contact || {}).name || "").trim().split(/\s+/)[0] || (o.lang === "ar" ? "" : "there");
  return (M[o.status || "new"] || M.new)(name, ownerShortId(o), o.type === "digital").replace(/ ([!،,])/, "$1");
}

/* =========================================================
   Owner check + live orders (runs on every page while an
   owner is signed in, so the header badge and alerts work)
   ========================================================= */
async function ownerCheck() {
  const B = Toonari.backend;
  if (!B.auth.user) { ownerIsAdmin = false; return false; }
  const probe = () => B.db.get("orders/_owner_probe"); // only owners may read orders
  try { await probe(); ownerIsAdmin = true; }
  catch (e) {
    ownerIsAdmin = false;
    if (e.code !== "permission-denied") { // offline or slow start: try once more
      await new Promise((r) => setTimeout(r, 1500));
      try { await probe(); ownerIsAdmin = true; } catch { /* not owner */ }
    }
  }
  document.getElementById("account-owner").classList.toggle("hidden", !ownerIsAdmin);
  document.getElementById("nav-owner").classList.toggle("hidden", !ownerIsAdmin);
  if (ownerIsAdmin) {
    ownerStartWatch();
    if (window.ToonariAI) ToonariAI.ready(); // 🖥️ local AI on this PC (local-ai.js)
    // right after signing in, an owner lands on the orders page
    if (sessionStorage.getItem("toonari-just-signed-in") && ["", "#login", "#mybooks", "#home"].includes(location.hash)) location.hash = "#owner";
    if (ownerViewOpen()) renderOwner();
  }
  sessionStorage.removeItem("toonari-just-signed-in");
  return ownerIsAdmin;
}

Toonari.backend.auth.onChange((u) => {
  ownerIsAdmin = null;
  if (ownerStopWatch) { ownerStopWatch(); ownerStopWatch = null; }
  ownerSeen = null; ownerLoaded = false; ownerErrors = null; ownerAdmins = null;
  if (u) ownerCheck();
});

function ownerStartWatch() {
  if (ownerStopWatch) return;
  ownerStopWatch = Toonari.backend.db.watch("orders", (list) => {
    ownerOrders = list.sort((a, b) => (b.at || 0) - (a.at || 0));
    ownerLoaded = true;
    const ids = new Set(list.map((o) => o.id));
    if (ownerSeen) {
      const fresh = list.filter((o) => !ownerSeen.has(o.id) && (o.status || "new") === "new");
      if (fresh.length) ownerAlert(fresh);
    }
    ownerSeen = ids;
    ownerBadge();
    if (ownerViewOpen() && (ownerTab === "orders" || ownerTab === "stats")) ownerRepaintSoon();
  }, (e) => {
    Toonari.backend.errors.report(e, "owner watch orders");
    ownerStopWatch = null;
  });
}

function ownerBadge() {
  const n = ownerNewCount();
  const link = document.getElementById("account-owner");
  link.textContent = "📦 " + ownerT("Orders") + (n ? ` (${n})` : "");
  document.getElementById("nav-owner").textContent = "📦 " + ownerT("Orders") + (n ? ` (${n})` : "");
  const btn = document.getElementById("account-btn");
  let dot = btn.querySelector(".own-dot");
  if (n && !dot) { dot = document.createElement("span"); dot.className = "own-dot"; btn.appendChild(dot); }
  if (dot) { if (n) dot.textContent = n; else dot.remove(); }
  document.title = n ? `(${n}) ${BASE_TITLE}` : BASE_TITLE;
}

/* ---- alerts: sound + toast + system notification ---- */
let ownerAudio = null;
function ownerDing() {
  try {
    ownerAudio ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = ownerAudio.currentTime;
    [[880, 0], [1320, 0.18]].forEach(([f, d]) => {
      const o = ownerAudio.createOscillator(), g = ownerAudio.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.45);
      o.connect(g).connect(ownerAudio.destination);
      o.start(t + d); o.stop(t + d + 0.5);
    });
  } catch { /* no sound available */ }
}
function ownerAlert(fresh) {
  const o = fresh[0], c = o.contact || {};
  const text = fresh.length > 1
    ? `🛒 ${fresh.length} ${ownerT("new orders")}`
    : `🛒 ${ownerT("New order")}: ${c.name || ""} · ${ownerMoney(o.total)} ${ownerCur(o.currency)}`;
  if (typeof toast === "function") toast(text);
  if (!ownerAlertsOn()) return;
  ownerDing();
  if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") {
    const opts = { body: text, tag: "toonari-order", icon: "icons/icon-192.png", badge: "icons/icon-192.png" };
    const fallback = () => {
      try {
        const n = new Notification("Toonari", opts);
        n.onclick = () => { window.focus(); location.hash = "#owner"; n.close(); };
      } catch { /* not allowed here */ }
    };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((r) => r.showNotification("Toonari", opts)).catch(fallback);
    } else fallback();
  }
}
async function ownerToggleAlerts() {
  if (ownerAlertsOn()) { localStorage.removeItem(OWNER_ALERTS_KEY); return paintOwner(); }
  localStorage.setItem(OWNER_ALERTS_KEY, "1");
  ownerDing(); // also unlocks sound (browsers need a tap first)
  if ("Notification" in window && Notification.permission === "default") {
    try { await Notification.requestPermission(); } catch { /* ignore */ }
  }
  paintOwner();
}

/* don't wipe what the owner is typing: wait until they leave the box */
function ownerRepaintSoon() {
  const a = document.activeElement;
  if (a && a.closest && a.closest("#owner-root") && a.matches("input, textarea, select")) { ownerDirty = true; return; }
  paintOwner();
}
document.addEventListener("focusout", (e) => {
  if (ownerDirty && e.target.closest && e.target.closest("#owner-root")) {
    ownerDirty = false;
    setTimeout(() => ownerViewOpen() && paintOwner(), 0);
  }
});

/* =========================================================
   Page
   ========================================================= */
async function renderOwner() {
  const root = document.getElementById("owner-root");
  if (!root) return;
  if (ownerIsAdmin === null) {
    root.innerHTML = `<p class="muted">${ownerT("Loading orders…")}</p>`;
    await ownerCheck();
  }
  if (!ownerIsAdmin) {
    root.innerHTML = `<div class="panel own-empty"><h3>${ownerT("This page is for the shop owner")}</h3><p class="muted">${ownerT("Sign in with the owner account to see orders.")}</p></div>`;
    return;
  }
  if (ownerTab === "errors" && ownerErrors === null) ownerLoadErrors();
  if (ownerTab === "owners" && ownerAdmins === null) ownerLoadAdmins();
  if (ownerTab === "coupons" && ownerCoupons === null) ownerLoadCoupons();
  if (ownerTab === "settings" && ownerShop === null) ownerLoadShop();
  paintOwner();
}

function paintOwner() {
  const root = document.getElementById("owner-root");
  if (!root || !ownerIsAdmin) return;
  const n = ownerNewCount();
  const tabs = [
    { id: "orders", label: `🛒 ${ownerT("Orders")}${n ? ` <span class="own-pill">${n}</span>` : ""}` },
    { id: "stats", label: `📊 ${ownerT("Stats")}` },
    { id: "coupons", label: `🏷️ ${ownerT("Coupons")}` },
    { id: "settings", label: `⚙️ ${ownerT("Shop settings")}` },
    ...(window.ToonariAITab ? [{ id: "posts", label: `📣 ${ownerT("Posts")}` }] : []),
    { id: "errors", label: `🐞 ${ownerT("Errors")}${ownerErrors && ownerErrors.length ? ` <span class="own-n">${ownerErrors.length}</span>` : ""}` },
    { id: "owners", label: `🔑 ${ownerT("Owners")}` },
  ];
  const paint = { errors: paintErrors, owners: paintAdmins, stats: paintStats, coupons: paintCoupons, settings: paintShop, posts: window.ToonariAITab && ToonariAITab.paint }[ownerTab] || paintOrders;
  const body = paint();
  root.innerHTML = `
    <div class="own-top">
      <div class="own-tabs" role="tablist">${tabs.map((t) => `<button class="own-tab ${ownerTab === t.id ? "active" : ""}" data-tab="${t.id}" role="tab" aria-selected="${ownerTab === t.id}">${t.label}</button>`).join("")}</div>
      <button class="cbtn ${ownerAlertsOn() ? "cbtn-sun" : "cbtn-white"} own-alerts" id="own-alerts" title="${ownerT("Sound and pop-up when a new order arrives")}">
        ${ownerAlertsOn() ? "🔔 " + ownerT("Alerts on") : "🔕 " + ownerT("Turn on alerts")}</button>
    </div>
    ${body}`;
  root.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { ownerTab = b.dataset.tab; renderOwner(); }));
  document.getElementById("own-alerts").onclick = ownerToggleAlerts;
  if (ownerTab === "orders") wireOrders(root);
  if (ownerTab === "errors") wireErrors(root);
  if (ownerTab === "owners") wireAdmins(root);
  if (ownerTab === "coupons") wireCoupons(root);
  if (ownerTab === "settings") wireShop(root);
  if (ownerTab === "posts" && window.ToonariAITab) ToonariAITab.wire(root);
}

/* ---------------- Orders tab ---------------- */
function ownerVisible() {
  const q = ownerSearch.trim().toLowerCase();
  return ownerOrders.filter((o) => {
    const st = o.status || "new";
    if (ownerFilter === "open" && (st === "delivered" || st === "cancelled")) return false;
    if (ownerFilter !== "open" && ownerFilter !== "all" && st !== ownerFilter) return false;
    if (!q) return true;
    const c = o.contact || {};
    return [c.name, c.phone, c.city, c.area, c.email, o.item && o.item.name, o.id, o.country, o.coupon, o.ref].join(" ").toLowerCase().includes(q);
  });
}

function paintOrders() {
  if (!ownerLoaded) return `<p class="muted">${ownerT("Loading orders…")}</p>`;
  const count = (id) => ownerOrders.filter((o) => (o.status || "new") === id).length;
  const open = ownerOrders.filter((o) => !["delivered", "cancelled"].includes(o.status || "new")).length;
  const sold = ownerOrders.filter((o) => o.status === "delivered");
  const tabs = [
    { id: "open", label: ownerT("Open"), n: open },
    ...OWNER_STATUSES.map((s) => ({ id: s.id, label: `${s.emoji} ${ownerT(s.label)}`, n: count(s.id) })),
    { id: "all", label: ownerT("All"), n: ownerOrders.length },
  ];
  const list = ownerVisible();
  return `
    <div class="own-stats">
      <div class="panel own-stat"><b>${count("new")}</b><span>${ownerT("New")}</span></div>
      <div class="panel own-stat"><b>${open}</b><span>${ownerT("Open")}</span></div>
      <div class="panel own-stat"><b>${sold.length}</b><span>${ownerT("Delivered")}</span></div>
      <div class="panel own-stat"><b class="own-sales" data-no-i18n>${ownerEsc(ownerSums(sold))}</b><span>${ownerT("Delivered sales")}</span></div>
    </div>
    <div class="own-bar">
      <div class="chip-row" role="tablist">${tabs.map((t) => `<button class="chip ${ownerFilter === t.id ? "active" : ""}" data-f="${t.id}" aria-pressed="${ownerFilter === t.id}">${t.label} <span class="own-n">${t.n}</span></button>`).join("")}</div>
      <div class="own-tools">
        <input type="search" id="own-search" placeholder="${ownerT("Search name, phone, city")}" value="${ownerEsc(ownerSearch)}" />
        <span class="own-live" title="${ownerT("New orders show up by themselves")}">● ${ownerT("Live")}</span>
        <button class="cbtn cbtn-white" id="own-export" title="${ownerT("Download the orders you see as a spreadsheet")}">⬇️ ${ownerT("Export")}</button>
      </div>
    </div>
    <div class="own-list">${list.length ? list.map(ownerCard).join("") : `<div class="panel own-empty"><p class="muted">${ownerT("No orders here yet.")}</p></div>`}</div>`;
}

const ownerLocalStamp = (at) => { // 2026-12-16 12:17 in the owner's own time zone
  const d = new Date(at), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
/* spreadsheet of the orders on screen (opens in Excel / Google Sheets, Arabic safe) */
function ownerExportCsv() {
  const rows = ownerVisible();
  if (!rows.length) return toast(ownerT("No orders here yet."));
  const head = ["Date", "Order", "Status", "Name", "Phone", "City", "Area", "Customer note", "Item", "Pages", "Package",
    "Copies", "Payment", "Total", "Currency", "My note", "Region", "Country", "Type", "Coupon", "Discount", "Referral", "Email", "Add-ons", "Card message", "Delivery"];
  const cell = (v) => {
    let s = String(v == null ? "" : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formulas from customer text
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [head.map((h) => cell(ownerT(h))).join(",")];
  for (const o of rows) {
    const c = o.contact || {}, it = o.item || {};
    const st = OWNER_STATUSES.find((s) => s.id === (o.status || "new"));
    lines.push([
      o.at ? ownerLocalStamp(o.at) : "", String(o.id).slice(0, 6),
      st ? ownerT(st.label) : o.status, c.name, c.phone, c.city, c.area, c.notes, it.name, it.pages, o.pkg,
      o.copies, ownerPay(o.pay), ownerMoney(o.total), o.currency, o.ownerNote,
      o.region || "", o.country, o.type, o.coupon, o.discount == null ? "" : ownerMoney(o.discount), o.ref, c.email,
      (Array.isArray(o.addons) ? o.addons : []).join(" + "), o.giftMessage,
      o.delivery == null ? "" : ownerMoney(o.delivery),
    ].map(cell).join(","));
  }
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `toonari-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  Toonari.backend.analytics.track("orders_exported", { count: rows.length });
}

function wireOrders(root) {
  const ex = document.getElementById("own-export");
  if (ex) ex.onclick = ownerExportCsv;
  root.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { ownerFilter = b.dataset.f; paintOwner(); }));
  const search = document.getElementById("own-search");
  if (search) search.oninput = () => {
    ownerSearch = search.value;
    const pos = search.selectionStart;
    ownerDirty = false;
    paintOwner();
    const s2 = document.getElementById("own-search"); s2.focus(); s2.setSelectionRange(pos, pos);
  };
  root.querySelectorAll(".own-card").forEach(wireOwnerCard);
}

function ownerCard(o) {
  const c = o.contact || {};
  const st = o.status || "new";
  const wa = ownerCustomerWa(o);
  const item = o.item ? `${ownerEsc(o.item.name)}${o.item.pages ? ` (${o.item.pages} ${ownerT("pages")})` : ""}` : "-";
  return `
  <article class="panel own-card st-${ownerEsc(st)}" data-id="${ownerEsc(o.id)}">
    <header class="own-head">
      <div><b class="own-total" data-no-i18n>${ownerMoney(o.total)} ${ownerCur(o.currency)}</b>
        <span class="muted small" data-no-i18n>#${ownerEsc(String(o.id).slice(0, 6))} · ${ownerDate(o.at)}</span></div>
      <select class="own-status" aria-label="${ownerT("Status")}">
        ${OWNER_STATUSES.map((s) => `<option value="${s.id}" ${s.id === st ? "selected" : ""}>${s.emoji} ${ownerT(s.label)}</option>`).join("")}
      </select>
    </header>
    <div class="own-grid">
      <div>
        <h4>${ownerT("Order details")}</h4>
        <p data-no-i18n><b>${item}</b></p>
        <p class="small">${ownerT("Package")}: <span data-no-i18n>${ownerEsc(o.pkg ? ownerT(o.pkg) : "-")}</span> · ${ownerT("Copies")}: ${ownerEsc(o.copies || 1)}</p>
        <p class="small">${ownerT("Payment")}: <span data-no-i18n>${ownerEsc(ownerPay(o.pay))}</span></p>
        ${ownerExtras(o)}
      </div>
      <div>
        <h4>${ownerT("Customer")}</h4>
        <p data-no-i18n><b>${ownerEsc(c.name)}</b> · <a href="tel:${ownerEsc(c.phone)}" dir="ltr">${ownerEsc(c.phone)}</a></p>
        <p class="small" data-no-i18n>${ownerEsc([c.city, c.area].filter(Boolean).join(" · "))}</p>
        ${c.email ? `<p class="small" data-no-i18n><a href="mailto:${ownerEsc(c.email)}" dir="ltr">${ownerEsc(c.email)}</a></p>` : ""}
        ${c.notes ? `<p class="small own-notes" data-no-i18n>“${ownerEsc(c.notes)}”</p>` : ""}
      </div>
    </div>
    <label class="own-note-row"><span class="small">${ownerT("My note")}</span>
      <input type="text" class="own-note" maxlength="300" value="${ownerEsc(o.ownerNote || "")}" placeholder="${ownerT("Only you see this")}" data-no-i18n />
    </label>
    <footer class="own-actions">
      ${wa ? `<a class="cbtn cbtn-white" href="https://wa.me/${wa}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
      ${c.phone ? `<a class="cbtn cbtn-white" href="tel:${ownerEsc(c.phone)}">📞 ${ownerT("Call")}</a>` : ""}
      ${wa ? `<a class="cbtn cbtn-sun own-update" href="https://wa.me/${wa}?text=${encodeURIComponent(ownerUpdateText(o))}" target="_blank" rel="noopener" title="${ownerT("Message the customer about this status")}">📣 ${ownerT("Send update")}</a>` : ""}
      <button class="cbtn cbtn-white own-ai-reply ai-t" title="${ownerT("Draft a reply with the AI on this PC")}">✍️ ${ownerT("Draft reply")}</button>
      <button class="cbtn cbtn-white own-copy">📋 ${ownerT("Copy order")}</button>
      <button class="cbtn cbtn-grape own-studio">🎨 ${ownerT("Make in Studio")}</button>
    </footer>
  </article>`;
}

/* region flag, type, coupon, referral: newer orders only */
function ownerExtras(o) {
  const tags = [];
  if (o.region === "intl") tags.push(`🌍 <span data-no-i18n>${ownerEsc(o.country || "")}</span> ${o.country ? "" : ownerT("International")}`);
  else if (o.region === "jo") tags.push(`🇯🇴 ${ownerT("Jordan")}`);
  if (o.type === "digital") tags.push(`💾 ${ownerT("Digital")}`);
  else if (o.type === "print") tags.push(`🖨️ ${ownerT("Printed")}`);
  if (o.coupon) tags.push(`🏷️ <span data-no-i18n dir="ltr">${ownerEsc(o.coupon)}</span>${o.discount ? ` <span data-no-i18n>−${ownerMoney(o.discount)} ${ownerCur(o.currency)}</span>` : ""}`);
  if (o.ref) tags.push(`🤝 ${ownerT("Referral")}: <span data-no-i18n dir="ltr">${ownerEsc(o.ref)}</span>`);
  // add-ons the customer paid for (express = deliver within 48h)
  (Array.isArray(o.addons) ? o.addons : []).forEach((a) => tags.push(a === "express" ? `⚡ ${ownerT("Express delivery")}` : a === "giftwrap" ? `🎁 ${ownerT("Gift wrap + card")}` : ownerEsc(a)));
  if (o.delivery) tags.push(`🚚 ${ownerT("Delivery")}: <span data-no-i18n>${ownerMoney(o.delivery)} ${ownerCur(o.currency)}</span>`);
  const gift = o.giftMessage ? `<p class="small own-notes" data-no-i18n>🎁 “${ownerEsc(o.giftMessage)}”</p>` : "";
  return (tags.length ? `<p class="own-tags">${tags.map((t) => `<span class="own-tag">${t}</span>`).join("")}</p>` : "") + gift;
}

function wireOwnerCard(card) {
  const o = ownerOrders.find((x) => x.id === card.dataset.id);
  if (!o) return;
  const save = async (patch, okMsg) => {
    try {
      await Toonari.backend.db.set("orders/" + o.id, patch, { merge: true });
      Object.assign(o, patch);
      if (okMsg) toast(ownerT(okMsg));
    } catch (e) {
      Toonari.backend.errors.report(e, "owner update order");
      toast(ownerT("Could not save. Try again."));
    }
  };
  card.querySelector(".own-status").onchange = async (e) => {
    await save({ status: e.target.value, statusAt: Date.now() }, "Status saved");
    ownerBadge();
    paintOwner();
  };
  const note = card.querySelector(".own-note");
  note.onchange = () => save({ ownerNote: note.value.trim() }, "Note saved");
  const up = card.querySelector(".own-update");
  if (up) up.onclick = () => {
    up.href = `https://wa.me/${ownerCustomerWa(o)}?text=${encodeURIComponent(ownerUpdateText(o))}`; // status may have just changed
    Toonari.backend.analytics.track("owner_update_sent", { status: o.status || "new" });
  };
  // open the Book Studio with a new book for this order (studio.js reads it once)
  card.querySelector(".own-studio").onclick = () => {
    sessionStorage.setItem("toonari-studio-order", JSON.stringify({ order: String(o.id).slice(0, 6), id: String(o.id), uid: o.uid || "", req: o.request || null, lang: o.lang === "ar" ? "ar" : "en", parent: (o.contact || {}).name || "", wa: ownerCustomerWa(o) || "" }));
    location.hash = "#studio";
  };
  card.querySelector(".own-copy").onclick = async () => {
    try { await navigator.clipboard.writeText(o.message || ""); toast(ownerT("Order text copied!")); }
    catch { toast(ownerT("Could not copy")); }
  };
}

/* ---------------- Stats tab ---------------- */
const OWNER_DAY = 86400000;
const ownerDayKey = (at) => { const d = new Date(at); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
function ownerStatBlock(days) {
  const from = Date.now() - days * OWNER_DAY;
  const list = ownerOrders.filter((o) => (o.at || 0) >= from);
  const live = list.filter((o) => o.status !== "cancelled");
  const sold = list.filter((o) => o.status === "delivered");
  return `
    <div class="panel own-stat">
      <span class="own-stat-h">${ownerT(days === 7 ? "Last 7 days" : "Last 30 days")}</span>
      <b>${live.length}</b><span>${ownerT("Orders")}${list.length - live.length ? ` <small class="muted">(+${list.length - live.length} ${ownerT("cancelled")})</small>` : ""}</span>
      <b class="own-sales" data-no-i18n>${ownerEsc(ownerSums(sold))}</b><span>${ownerT("Delivered sales")}</span>
      ${sold.some((o) => o.delivery) ? `<small class="muted">🚚 ${ownerT("Delivery fees")}: <span data-no-i18n>${ownerEsc(ownerSums(sold, "delivery"))}</span></small>` : ""}
    </div>`;
}
/** rows of [label, count] as simple horizontal bars */
function ownerBars(rows, total) {
  if (!rows.length) return `<p class="muted small">${ownerT("Nothing yet.")}</p>`;
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return `<ul class="own-hbars">${rows.map(([label, n, extra]) => `
    <li><span class="own-hbar-l" data-no-i18n>${label}</span>
      <span class="own-hbar"><i style="inline-size:${Math.round((n / max) * 100)}%"></i></span>
      <b data-no-i18n>${n}${total ? ` · ${Math.round((n / total) * 100)}%` : ""}${extra ? ` <small class="muted">${extra}</small>` : ""}</b></li>`).join("")}</ul>`;
}
function paintStats() {
  if (!ownerLoaded) return `<p class="muted">${ownerT("Loading orders…")}</p>`;
  const valid = ownerOrders.filter((o) => o.status !== "cancelled");
  // orders per day, last 14 days (oldest first)
  const days = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) days.push(new Date(today.getTime() - i * OWNER_DAY + 3600000 * 2)); // +2h: safe across DST
  const perDay = {};
  valid.forEach((o) => { if (o.at) { const k = ownerDayKey(o.at); perDay[k] = (perDay[k] || 0) + 1; } });
  const counts = days.map((d) => perDay[ownerDayKey(d)] || 0);
  const maxDay = Math.max(...counts, 1);
  const loc = LANG === "ar" ? "ar-JO" : "en-GB";
  const chart = `<div class="own-chart" role="img" aria-label="${ownerT("Orders per day, last 14 days")}">${days.map((d, i) => `
    <div class="own-col" title="${d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" })}: ${counts[i]}">
      <span class="own-col-n" data-no-i18n>${counts[i] || ""}</span>
      <span class="own-col-bar" style="block-size:${Math.max(counts[i] ? 6 : 2, Math.round((counts[i] / maxDay) * 100))}%"></span>
      <span class="own-col-d" data-no-i18n>${d.getDate()}</span>
    </div>`).join("")}</div>`;
  // top packages
  const pk = {};
  valid.forEach((o) => { const k = o.type === "digital" ? "__digital" : o.pkg || "-"; pk[k] = (pk[k] || 0) + 1; });
  const pkgRows = Object.entries(pk).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([k, n]) => [ownerEsc(k === "__digital" ? "💾 " + ownerT("Digital book") : ownerPkgName(k)), n]);
  // coupons
  const cp = {};
  valid.forEach((o) => { if (o.coupon) { const k = String(o.coupon).toUpperCase(); (cp[k] ||= { n: 0, off: {} }); cp[k].n++; const c = o.currency || "JD"; cp[k].off[c] = (cp[k].off[c] || 0) + (Number(o.discount) || 0); } });
  // discount given, per currency (JD and USD orders must not be added together)
  const cpOff = (off) => Object.entries(off).filter(([, v]) => v).map(([c, v]) => `−${ownerMoney(v)} ${ownerEsc(ownerCur(c))}`).join(" · ");
  const cpRows = Object.entries(cp).sort((a, b) => b[1].n - a[1].n).slice(0, 8)
    .map(([k, v]) => [ownerEsc(k), v.n, cpOff(v.off)]);
  // Jordan vs international (old orders have no region: they are Jordan)
  const intl = valid.filter((o) => o.region === "intl").length;
  const regRows = [[`🇯🇴 ${ownerT("Jordan")}`, valid.length - intl], [`🌍 ${ownerT("International")}`, intl]];
  const countries = {};
  valid.forEach((o) => { if (o.region === "intl" && o.country) countries[o.country] = (countries[o.country] || 0) + 1; });
  const topC = Object.entries(countries).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `
    <div class="own-stats">${ownerStatBlock(7)}${ownerStatBlock(30)}</div>
    <div class="own-stat-grid">
      <section class="panel own-box own-box-wide"><h3>📈 ${ownerT("Orders per day, last 14 days")}</h3>${chart}</section>
      <section class="panel own-box"><h3>📦 ${ownerT("Top packages")}</h3>${ownerBars(pkgRows, valid.length)}</section>
      <section class="panel own-box"><h3>🏷️ ${ownerT("Coupon usage")}</h3>${ownerBars(cpRows)}</section>
      <section class="panel own-box"><h3>🌍 ${ownerT("Jordan vs international")}</h3>${ownerBars(regRows, valid.length || 1)}
        ${topC.length ? `<p class="small muted" data-no-i18n>${topC.map(([c, n]) => `${ownerEsc(c)} ${n}`).join(" · ")}</p>` : ""}</section>
    </div>
    <p class="muted small">${ownerT("Cancelled orders are not counted. Sales count delivered orders only.")}</p>`;
}

/* ---------------- Coupons tab ---------------- */
async function ownerLoadCoupons() {
  try { ownerCoupons = (await Toonari.backend.db.list("coupons")).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); }
  catch (e) { ownerCoupons = []; Toonari.backend.errors.report(e, "owner load coupons"); toast(ownerT("Could not load. Check your internet.")); }
  if (ownerViewOpen() && ownerTab === "coupons") paintOwner();
}
const ownerCouponUses = (code) => ownerOrders.filter((o) => String(o.coupon || "").toUpperCase() === code && o.status !== "cancelled").length;
const ownerDateOnly = (at) => new Date(at).toLocaleDateString(LANG === "ar" ? "ar-JO" : "en-GB", { dateStyle: "medium" });
function paintCoupons() {
  if (ownerCoupons === null) return `<p class="muted">${ownerT("Loading…")}</p>`;
  const now = Date.now();
  const rows = ownerCoupons.map((c) => {
    const expired = c.expiresAt && c.expiresAt < now;
    const state = expired ? `<span class="own-badge own-badge-off">${ownerT("Expired")}</span>`
      : c.active ? `<span class="own-badge own-badge-on">${ownerT("Active")}</span>` : `<span class="own-badge own-badge-off">${ownerT("Paused")}</span>`;
    return `
    <li class="own-coupon ${c.active && !expired ? "" : "off"}" data-id="${ownerEsc(c.id)}">
      <div class="own-coupon-main">
        <b class="own-code" dir="ltr" data-no-i18n>${ownerEsc(c.id)}</b>
        <span class="own-pct" data-no-i18n>−${ownerEsc(c.percent)}%</span> ${state}
      </div>
      <div class="small muted">
        ${c.expiresAt ? `${ownerT("Ends")}: <span data-no-i18n>${ownerDateOnly(c.expiresAt)}</span> · ` : `${ownerT("No end date")} · `}
        ${ownerT("Used")}: <b data-no-i18n>${ownerCouponUses(String(c.id).toUpperCase())}</b>
        ${c.note ? `<br><span data-no-i18n>${ownerEsc(c.note)}</span>` : ""}
      </div>
      <div class="own-coupon-act">
        <label class="own-switch"><input type="checkbox" class="own-cp-active" ${c.active ? "checked" : ""} /> ${ownerT("Active")}</label>
        <button class="link-btn own-cp-copy">${ownerT("Copy")}</button>
        <button class="link-btn own-cp-del">${ownerT("Delete")}</button>
      </div>
    </li>`;
  }).join("");
  return `
    <div class="own-two">
      <form id="own-cp-form" class="panel own-form" novalidate>
        <h3>➕ ${ownerT("New coupon")}</h3>
        <label><span>${ownerT("Code")}</span>
          <input id="own-cp-code" maxlength="20" required autocomplete="off" dir="ltr" placeholder="EID20" data-no-i18n />
          <small class="muted">${ownerT("3 to 20 letters or numbers. Customers type this at checkout.")}</small></label>
        <label><span>${ownerT("Discount (%)")}</span>
          <input id="own-cp-pct" type="number" min="1" max="90" step="1" required inputmode="numeric" placeholder="10" /></label>
        <label><span>${ownerT("Ends on, optional")}</span>
          <input id="own-cp-exp" type="date" /></label>
        <label><span>${ownerT("Note, optional")}</span>
          <input id="own-cp-note" maxlength="120" placeholder="${ownerT("Only you see this")}" /></label>
        <button class="cbtn cbtn-grape" type="submit">🏷️ ${ownerT("Create coupon")}</button>
      </form>
      <section class="panel own-box">
        <h3>🏷️ ${ownerT("Coupons")} <span class="own-n">${ownerCoupons.length}</span></h3>
        ${ownerCoupons.length ? `<ul class="own-coupons">${rows}</ul>` : `<p class="muted">${ownerT("No coupons yet. Make one for a holiday or for loyal customers.")}</p>`}
      </section>
    </div>`;
}
function wireCoupons(root) {
  const form = document.getElementById("own-cp-form");
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const code = document.getElementById("own-cp-code").value.trim().toUpperCase();
    const pctRaw = document.getElementById("own-cp-pct").value.trim();
    const pct = Number(pctRaw);
    const exp = document.getElementById("own-cp-exp").value;
    const note = document.getElementById("own-cp-note").value.trim().slice(0, 120);
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return toast(ownerT("Code: 3 to 20 English letters or numbers, no spaces."));
    if (!pctRaw || !Number.isInteger(pct) || pct < 1 || pct > 90) return toast(ownerT("Discount must be a whole number from 1 to 90."));
    let expiresAt = null;
    if (exp) {
      const [y, m, d] = exp.split("-").map(Number);
      expiresAt = new Date(y, m - 1, d, 23, 59, 59, 999).getTime(); // end of that day, owner's time
      if (!(expiresAt > Date.now())) return toast(ownerT("The end date is in the past."));
    }
    if (ownerCoupons.some((c) => String(c.id).toUpperCase() === code)) return toast(ownerT("This code already exists."));
    const doc = { percent: pct, active: true, note, expiresAt, createdAt: Date.now() };
    try {
      await Toonari.backend.db.set("coupons/" + code, doc);
      ownerCoupons.unshift({ id: code, ...doc });
      Toonari.backend.analytics.track("coupon_created", { percent: pct });
      toast(ownerT("Coupon created"));
      paintOwner();
    } catch (err) { Toonari.backend.errors.report(err, "owner create coupon"); toast(ownerT("Could not save. Try again.")); }
  };
  root.querySelectorAll(".own-coupon").forEach((li) => {
    const c = ownerCoupons.find((x) => x.id === li.dataset.id);
    if (!c) return;
    li.querySelector(".own-cp-active").onchange = async (e) => {
      const active = e.target.checked;
      try { await Toonari.backend.db.set("coupons/" + c.id, { active }, { merge: true }); c.active = active; toast(ownerT(active ? "Coupon on" : "Coupon paused")); }
      catch { e.target.checked = !active; toast(ownerT("Could not save. Try again.")); }
      paintOwner();
    };
    li.querySelector(".own-cp-copy").onclick = async () => {
      try { await navigator.clipboard.writeText(c.id); toast(ownerT("Copied!")); } catch { toast(ownerT("Could not copy")); }
    };
    li.querySelector(".own-cp-del").onclick = async () => {
      if (!confirm(ownerT("Delete this coupon?") + "\n" + c.id)) return;
      try { await Toonari.backend.db.del("coupons/" + c.id); ownerCoupons = ownerCoupons.filter((x) => x !== c); toast(ownerT("Coupon deleted")); paintOwner(); }
      catch { toast(ownerT("Could not save. Try again.")); }
    };
  });
}

/* ---------------- Shop settings tab ---------------- */
const OWNER_SHOP_FIELDS = [
  { k: "whatsapp", label: "Shop WhatsApp number", help: "Country code and number, digits only. Example: 962797473575", kind: "text", ltr: true, def: () => (typeof ORDER_CONFIG !== "undefined" ? ORDER_CONFIG.whatsapp : "") },
  { k: "deliveryAmman", label: "Delivery fee in Amman (JD)", help: "Added to printed orders delivered inside Amman", kind: "num", min: 0, max: 50, def: () => (typeof ORDER_CONFIG !== "undefined" ? ORDER_CONFIG.DELIVERY.amman : 2) },
  { k: "deliveryOther", label: "Delivery fee, other cities (JD)", help: "Added to printed orders delivered outside Amman", kind: "num", min: 0, max: 50, def: () => (typeof ORDER_CONFIG !== "undefined" ? ORDER_CONFIG.DELIVERY.other : 3) },
  { k: "deliverAllJordan", label: "Deliver to all Jordan cities", help: "Off = Amman only (other cities can't order). On = all cities, outside Amman pays the 'other cities' fee", kind: "check", def: () => false },
  { k: "discountPercent", label: "Discount below market price (%)", help: "Shop prices are this many percent below the usual market price", kind: "num", min: 0, max: 90, int: true, def: () => (typeof ORDER_CONFIG !== "undefined" ? ORDER_CONFIG.DISCOUNT : 55) },
  { k: "addons.giftwrap", label: "Gift wrap + card price (JD)", help: "Add-on for printed orders in Jordan. Free with the Gift box", kind: "num", min: 0, max: 100, def: () => (typeof ORDER_CONFIG !== "undefined" && ORDER_CONFIG.ADDONS ? ORDER_CONFIG.ADDONS.giftwrap : 1) },
  { k: "addons.express", label: "Express delivery price (JD)", help: "48-hour delivery, Amman only", kind: "num", min: 0, max: 100, def: () => (typeof ORDER_CONFIG !== "undefined" && ORDER_CONFIG.ADDONS ? ORDER_CONFIG.ADDONS.express : 2) },
  { k: "intlCurrency", label: "Currency for customers outside Jordan", help: "3 English letters, like USD or EUR", kind: "text", ltr: true, def: () => "USD" },
  { k: "intlDigitalPrice", label: "Digital book price outside Jordan", help: "In the currency above. The customer gets a PDF, no shipping", kind: "num", min: 0, max: 1000, def: () => 15 },
  { k: "paypalMe", label: "PayPal.me link", help: "How customers outside Jordan pay. Must start with https://paypal.me/ – leave empty to hide PayPal", kind: "text", ltr: true, def: () => "" },
  { k: "intlPrintNote", label: "Note for printed orders outside Jordan", help: "Shown to customers abroad who want a printed copy, e.g. shipping time and cost", kind: "area", def: () => "" },
];
// "addons.giftwrap" style keys live in a nested object in settings/shop
const ownerShopGet = (k) => k.split(".").reduce((o, p) => (o == null ? undefined : o[p]), ownerShop);
async function ownerLoadShop() {
  try { ownerShop = (await Toonari.backend.db.get("settings/shop")) || {}; }
  catch (e) { ownerShop = {}; Toonari.backend.errors.report(e, "owner load shop settings"); toast(ownerT("Could not load. Check your internet.")); }
  if (ownerViewOpen() && ownerTab === "settings") paintOwner();
}
function paintShop() {
  if (ownerShop === null) return `<p class="muted">${ownerT("Loading…")}</p>`;
  const field = (f) => {
    const v = ownerShopGet(f.k) == null ? "" : ownerShopGet(f.k);
    const ph = ownerEsc(f.def());
    const attrs = `id="own-set-${f.k.replace(".", "-")}" name="${f.k}" ${f.ltr ? 'dir="ltr"' : ""} data-no-i18n`;
    if (f.kind === "check") {
      const on = ownerShopGet(f.k) === true;
      return `<label class="own-field own-check"><span><input type="checkbox" id="own-set-${f.k}" name="${f.k}" ${on ? "checked" : ""} /> ${ownerT(f.label)}</span><small class="muted">${ownerT(f.help)}</small></label>`;
    }
    const input = f.kind === "area"
      ? `<textarea ${attrs} rows="3" maxlength="400">${ownerEsc(v)}</textarea>`
      : f.kind === "num"
        ? `<input ${attrs} type="number" inputmode="decimal" min="${f.min}" max="${f.max}" step="${f.int ? 1 : 0.01}" value="${ownerEsc(v)}" placeholder="${ph}" />`
        : `<input ${attrs} type="${f.k === "paypalMe" ? "url" : "text"}" maxlength="${f.k === "intlCurrency" ? 3 : 200}" value="${ownerEsc(v)}" placeholder="${ph || ""}" autocomplete="off" />`;
    return `<label class="own-field"><span>${ownerT(f.label)}</span>${input}<small class="muted">${ownerT(f.help)}</small></label>`;
  };
  return `
    <form id="own-shop-form" class="panel own-form own-shop" novalidate>
      <p class="muted small">${ownerT("Customers see these on the order page. Empty number boxes use the default shown in grey.")}</p>
      <h3>🇯🇴 ${ownerT("Jordan")}</h3>
      ${OWNER_SHOP_FIELDS.slice(0, 7).map(field).join("")}
      <h3>🌍 ${ownerT("International")}</h3>
      ${OWNER_SHOP_FIELDS.slice(7).map(field).join("")}
      <div class="own-form-end">
        <button class="cbtn cbtn-grape" type="submit">💾 ${ownerT("Save settings")}</button>
        ${ownerShop.updatedAt ? `<span class="small muted">${ownerT("Last saved")}: <span data-no-i18n>${ownerDate(ownerShop.updatedAt)}</span></span>` : ""}
      </div>
    </form>`;
}
function wireShop() {
  const form = document.getElementById("own-shop-form");
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const patch = {};
    for (const f of OWNER_SHOP_FIELDS) {
      const el = document.getElementById("own-set-" + f.k.replace(".", "-"));
      if (f.kind === "check") { patch[f.k] = !!el.checked; continue; }
      const raw = el.value.trim();
      const bad = (msg) => { el.focus(); toast(`${ownerT(f.label)}: ${ownerT(msg)}`); return true; }; // msg is English or already translated
      if (f.kind === "num") {
        if (raw === "") { if (ownerShopGet(f.k) != null) patch[f.k] = null; continue; } // back to default
        const n = Number(raw);
        if (!Number.isFinite(n) || n < f.min || n > f.max || (f.int && !Number.isInteger(n))) {
          if (bad(`${ownerT("use a number between")} ${f.min}–${f.max}`)) return;
        }
        patch[f.k] = Math.round(n * 100) / 100;
      } else if (f.k === "whatsapp") {
        const d = raw.replace(/[\s+\-()]/g, "").replace(/^00/, "");
        if (d && !/^\d{8,15}$/.test(d)) { if (bad("digits only, with country code")) return; }
        patch[f.k] = d;
      } else if (f.k === "intlCurrency") {
        const c = raw.toUpperCase();
        if (c && !/^[A-Z]{3}$/.test(c)) { if (bad("3 English letters, like USD")) return; }
        patch[f.k] = c;
      } else if (f.k === "paypalMe") {
        if (raw && !/^https:\/\/(www\.)?paypal\.me\/[A-Za-z0-9._-]+\/?$/i.test(raw)) { if (bad("must be a https://paypal.me/ link")) return; }
        patch[f.k] = raw;
      } else patch[f.k] = raw.slice(0, 400);
    }
    // fold "addons.x" keys into one nested object (always write both so merge is simple)
    const addons = { ...(ownerShop.addons || {}) };
    for (const k of Object.keys(patch)) if (k.startsWith("addons.")) { addons[k.slice(7)] = patch[k]; delete patch[k]; }
    if (Object.keys(addons).length) patch.addons = addons;
    patch.updatedAt = Date.now();
    try {
      await Toonari.backend.db.set("settings/shop", patch, { merge: true });
      Object.assign(ownerShop, patch);
      // order page, floating button: use the new values now, not after a reload
      if (typeof applyShopSettings === "function") { applyShopSettings(ownerShop); shopSettingsP = Promise.resolve(); }
      Toonari.backend.analytics.track("shop_settings_saved");
      toast(ownerT("Settings saved"));
      paintOwner();
    } catch (err) { Toonari.backend.errors.report(err, "owner save shop settings"); toast(ownerT("Could not save. Try again.")); }
  };
}

/* ---------------- Errors tab ---------------- */
async function ownerLoadErrors() {
  try {
    ownerErrors = (await Toonari.backend.db.list("errors")).sort((a, b) => (b.at || 0) - (a.at || 0));
  } catch (e) {
    ownerErrors = [];
    toast(ownerT("Could not load. Check your internet."));
  }
  if (ownerViewOpen() && ownerTab === "errors") paintOwner();
}
const ownerDevice = (ua) => {
  ua = ua || "";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : "Other";
  const br = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, br].filter(Boolean).join(" · ");
};
function paintErrors() {
  if (ownerErrors === null) return `<p class="muted">${ownerT("Loading…")}</p>`;
  const bar = `<div class="own-bar"><p class="muted small own-help">${ownerT("When something breaks for a user, it shows here. Share these with your developer.")}</p>
    <div class="own-tools"><button class="cbtn cbtn-white" id="own-err-refresh">🔄 ${ownerT("Refresh")}</button>
    ${ownerErrors.length ? `<button class="cbtn cbtn-white" id="own-err-clear">🧹 ${ownerT("Clear all")}</button>` : ""}</div></div>`;
  if (!ownerErrors.length) return bar + `<div class="panel own-empty"><p>🎉 ${ownerT("No errors. All good!")}</p></div>`;
  return bar + `<div class="own-list">${ownerErrors.slice(0, 200).map((e) => `
    <article class="panel own-err" data-id="${ownerEsc(e.id)}">
      <header class="own-head"><b class="own-err-msg" data-no-i18n>${ownerEsc(e.message)}</b>
        <button class="link-btn own-err-del">${ownerT("Delete")}</button></header>
      <p class="small muted" data-no-i18n>${ownerDate(e.at)} · ${ownerEsc(e.page || "")} · ${ownerEsc(ownerDevice(e.ua))}${e.context ? " · " + ownerEsc(e.context) : ""}${e.uid ? "" : " · " + ownerT("not signed in")}</p>
      ${e.stack ? `<details><summary class="small">${ownerT("Details")}</summary><pre class="own-stack" data-no-i18n>${ownerEsc(e.stack)}</pre></details>` : ""}
    </article>`).join("")}</div>`;
}
function wireErrors(root) {
  const r = document.getElementById("own-err-refresh");
  if (r) r.onclick = () => { ownerErrors = null; paintOwner(); ownerLoadErrors(); };
  const c = document.getElementById("own-err-clear");
  if (c) c.onclick = async () => {
    if (!confirm("Delete all error reports?")) return;
    await Promise.all(ownerErrors.map((e) => Toonari.backend.db.del("errors/" + e.id).catch(() => {})));
    ownerErrors = []; paintOwner();
  };
  root.querySelectorAll(".own-err-del").forEach((b) => (b.onclick = async () => {
    const id = b.closest(".own-err").dataset.id;
    try { await Toonari.backend.db.del("errors/" + id); ownerErrors = ownerErrors.filter((e) => e.id !== id); paintOwner(); }
    catch { toast(ownerT("Could not save. Try again.")); }
  }));
}

/* ---------------- Owners tab ---------------- */
async function ownerLoadAdmins() {
  try { ownerAdmins = (await Toonari.backend.db.list("admins")).sort((a, b) => a.id.localeCompare(b.id)); }
  catch { ownerAdmins = []; toast(ownerT("Could not load. Check your internet.")); }
  if (ownerViewOpen() && ownerTab === "owners") paintOwner();
}
function paintAdmins() {
  if (ownerAdmins === null) return `<p class="muted">${ownerT("Loading…")}</p>`;
  const me = (Toonari.backend.auth.user.email || "").toLowerCase();
  return `
    <div class="panel own-owners">
      <p class="muted">${ownerT("These Google emails can open this page, see all orders and change them.")}</p>
      <ul class="own-owner-list">${ownerAdmins.map((a) => `
        <li data-id="${ownerEsc(a.id)}"><span data-no-i18n>${ownerEsc(a.id)}</span>
          ${a.id === me ? `<span class="muted small">(${ownerT("you")})</span>` : `<button class="link-btn own-owner-del">${ownerT("Remove")}</button>`}</li>`).join("")}</ul>
      <form id="own-owner-add" class="own-owner-add">
        <input type="email" id="own-owner-email" placeholder="name@gmail.com" required autocomplete="off" />
        <button class="cbtn cbtn-grape" type="submit">➕ ${ownerT("Add owner")}</button>
      </form>
      <p class="muted small">${ownerT("They sign in with Google using that email, then tap their name → Orders.")}</p>
    </div>`;
}
function wireAdmins(root) {
  const form = document.getElementById("own-owner-add");
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById("own-owner-email").value.trim().toLowerCase();
    if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email)) return toast(ownerT("Please check the email address."));
    try {
      await Toonari.backend.db.set("admins/" + email, { role: "owner", addedAt: Date.now(), addedBy: Toonari.backend.auth.user.email || "" });
      toast(ownerT("Owner added"));
      ownerLoadAdmins();
    } catch { toast(ownerT("Could not save. Try again.")); }
  };
  root.querySelectorAll(".own-owner-del").forEach((b) => (b.onclick = async () => {
    const id = b.closest("li").dataset.id;
    if (!confirm(ownerT("Remove this owner?") + "\n" + id)) return;
    try { await Toonari.backend.db.del("admins/" + id); toast(ownerT("Owner removed")); ownerLoadAdmins(); }
    catch { toast(ownerT("Could not save. Try again.")); }
  }));
}
