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

let ownerTab = "orders";   // orders | errors | owners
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
const ownerMoney = (n) => (Math.round((Number(n) || 0) * 100) / 100).toString();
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
    if (ownerViewOpen() && ownerTab === "orders") ownerRepaintSoon();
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
  paintOwner();
}

function paintOwner() {
  const root = document.getElementById("owner-root");
  if (!root || !ownerIsAdmin) return;
  const n = ownerNewCount();
  const tabs = [
    { id: "orders", label: `🛒 ${ownerT("Orders")}${n ? ` <span class="own-pill">${n}</span>` : ""}` },
    { id: "errors", label: `🐞 ${ownerT("Errors")}${ownerErrors && ownerErrors.length ? ` <span class="own-n">${ownerErrors.length}</span>` : ""}` },
    { id: "owners", label: `🔑 ${ownerT("Owners")}` },
  ];
  const body = ownerTab === "errors" ? paintErrors() : ownerTab === "owners" ? paintAdmins() : paintOrders();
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
    return [c.name, c.phone, c.city, c.area, o.item && o.item.name, o.id].join(" ").toLowerCase().includes(q);
  });
}

function paintOrders() {
  if (!ownerLoaded) return `<p class="muted">${ownerT("Loading orders…")}</p>`;
  const count = (id) => ownerOrders.filter((o) => (o.status || "new") === id).length;
  const open = ownerOrders.filter((o) => !["delivered", "cancelled"].includes(o.status || "new")).length;
  const sold = ownerOrders.filter((o) => o.status === "delivered");
  const cur = ownerCur((ownerOrders[0] || {}).currency || "JD");
  const sales = ownerMoney(sold.reduce((s, o) => s + (Number(o.total) || 0), 0));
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
      <div class="panel own-stat"><b>${sales} <small>${cur}</small></b><span>${ownerT("Delivered sales")}</span></div>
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
    "Copies", "Payment", "Total", "Currency", "My note"];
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
      o.copies, o.pay === "cliq" ? "CliQ" : ownerT("Cash on delivery"), ownerMoney(o.total), o.currency, o.ownerNote,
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
  const wa = ownerWaNumber(c.phone);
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
        <p class="small">${ownerT("Package")}: <span data-no-i18n>${ownerEsc(o.pkg || "-")}</span> · ${ownerT("Copies")}: ${ownerEsc(o.copies || 1)}</p>
        <p class="small">${ownerT("Payment")}: ${o.pay === "cliq" ? "CliQ" : ownerT("Cash on delivery")}</p>
      </div>
      <div>
        <h4>${ownerT("Customer")}</h4>
        <p data-no-i18n><b>${ownerEsc(c.name)}</b> · <a href="tel:${ownerEsc(c.phone)}" dir="ltr">${ownerEsc(c.phone)}</a></p>
        <p class="small" data-no-i18n>${ownerEsc([c.city, c.area].filter(Boolean).join(" · "))}</p>
        ${c.notes ? `<p class="small own-notes" data-no-i18n>“${ownerEsc(c.notes)}”</p>` : ""}
      </div>
    </div>
    <label class="own-note-row"><span class="small">${ownerT("My note")}</span>
      <input type="text" class="own-note" maxlength="300" value="${ownerEsc(o.ownerNote || "")}" placeholder="${ownerT("Only you see this")}" data-no-i18n />
    </label>
    <footer class="own-actions">
      ${wa ? `<a class="cbtn cbtn-white" href="https://wa.me/${wa}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
      ${c.phone ? `<a class="cbtn cbtn-white" href="tel:${ownerEsc(c.phone)}">📞 ${ownerT("Call")}</a>` : ""}
      <button class="cbtn cbtn-white own-copy">📋 ${ownerT("Copy order")}</button>
    </footer>
  </article>`;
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
  card.querySelector(".own-copy").onclick = async () => {
    try { await navigator.clipboard.writeText(o.message || ""); toast(ownerT("Order text copied!")); }
    catch { toast(ownerT("Could not copy")); }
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
