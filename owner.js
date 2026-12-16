/* =========================================================
   Toonari – owner page (#owner): orders sent from the shop.
   Only shop owners can read orders (see firestore.rules
   isAdmin). Everyone else sees a short "owner only" note.
   Talks only to Toonari.backend. Loaded after order.js.
   ========================================================= */

const OWNER_STATUSES = [
  { id: "new", label: "New", emoji: "🆕" },
  { id: "confirmed", label: "Confirmed", emoji: "✅" },
  { id: "printing", label: "Printing", emoji: "🖨️" },
  { id: "delivered", label: "Delivered", emoji: "📦" },
  { id: "cancelled", label: "Cancelled", emoji: "✖️" },
];
let ownerOrders = [];
let ownerFilter = "open"; // open | all | <status id>
let ownerSearch = "";
let ownerIsAdmin = null;  // null = not checked yet

const ownerEsc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ownerT = (s) => (typeof tr === "function" ? tr(s) : s);
const ownerMoney = (n) => (Math.round((Number(n) || 0) * 100) / 100).toString();
const ownerCur = (c) => (c === "JD" ? ownerT("JD") : c || "");
const ownerDate = (at) => at ? new Date(at).toLocaleString(LANG === "ar" ? "ar-JO" : "en-GB", { dateStyle: "medium", timeStyle: "short" }) : "";

/** Jordan numbers: 079… / 0079… / +962… → 9627… for wa.me */
function ownerWaNumber(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "962" + d.slice(1);
  else if (/^7\d{8}$/.test(d)) d = "962" + d;
  return d;
}

/* ---- is this user a shop owner? (reading orders is allowed only for owners) ---- */
async function ownerCheck() {
  const B = Toonari.backend;
  if (!B.auth.user) { ownerIsAdmin = false; return false; }
  try { await B.db.get("orders/_owner_probe"); ownerIsAdmin = true; }
  catch { ownerIsAdmin = false; }
  const link = document.getElementById("account-owner");
  if (link) link.classList.toggle("hidden", !ownerIsAdmin);
  return ownerIsAdmin;
}
Toonari.backend.auth.onChange((u) => { ownerIsAdmin = null; if (u) ownerCheck(); });

async function renderOwner() {
  const root = document.getElementById("owner-root");
  if (!root) return;
  root.innerHTML = `<p class="muted">${ownerT("Loading orders…")}</p>`;
  if (ownerIsAdmin === null) await ownerCheck();
  if (!ownerIsAdmin) {
    root.innerHTML = `<div class="panel own-empty"><h3>${ownerT("This page is for the shop owner")}</h3><p class="muted">${ownerT("Sign in with the owner account to see orders.")}</p></div>`;
    return;
  }
  try {
    ownerOrders = (await Toonari.backend.db.list("orders")).sort((a, b) => (b.at || 0) - (a.at || 0));
  } catch (e) {
    Toonari.backend.errors.report(e, "owner list orders");
    root.innerHTML = `<div class="panel own-empty"><h3>${ownerT("Could not load orders")}</h3><p class="muted">${ownerT("Check your internet, then tap Refresh.")}</p><button class="cbtn cbtn-white" id="own-retry">🔄 ${ownerT("Refresh")}</button></div>`;
    document.getElementById("own-retry").onclick = renderOwner;
    return;
  }
  paintOwner();
}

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

function paintOwner() {
  const root = document.getElementById("owner-root");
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

  root.innerHTML = `
    <div class="own-stats">
      <div class="panel own-stat"><b>${count("new")}</b><span>${ownerT("New")}</span></div>
      <div class="panel own-stat"><b>${open}</b><span>${ownerT("Open")}</span></div>
      <div class="panel own-stat"><b>${sold.length}</b><span>${ownerT("Delivered")}</span></div>
      <div class="panel own-stat"><b>${sales} <small>${cur}</small></b><span>${ownerT("Delivered sales")}</span></div>
    </div>
    <div class="own-bar">
      <div class="chip-row" role="tablist">${tabs.map((t) => `<button class="chip ${ownerFilter === t.id ? "active" : ""}" data-f="${t.id}" role="tab" aria-selected="${ownerFilter === t.id}">${t.label} <span class="own-n">${t.n}</span></button>`).join("")}</div>
      <div class="own-tools">
        <input type="search" id="own-search" placeholder="${ownerT("Search name, phone, city")}" value="${ownerEsc(ownerSearch)}" />
        <button class="cbtn cbtn-white" id="own-refresh">🔄 ${ownerT("Refresh")}</button>
      </div>
    </div>
    <div class="own-list">${list.length ? list.map(ownerCard).join("") : `<div class="panel own-empty"><p class="muted">${ownerT("No orders here yet.")}</p></div>`}</div>`;

  root.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { ownerFilter = b.dataset.f; paintOwner(); }));
  const search = document.getElementById("own-search");
  search.oninput = () => {
    ownerSearch = search.value;
    const pos = search.selectionStart;
    paintOwner();
    const s2 = document.getElementById("own-search"); s2.focus(); s2.setSelectionRange(pos, pos);
  };
  document.getElementById("own-refresh").onclick = renderOwner;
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
    paintOwner();
  };
  const note = card.querySelector(".own-note");
  note.onchange = () => save({ ownerNote: note.value.trim() }, "Note saved");
  card.querySelector(".own-copy").onclick = async () => {
    try { await navigator.clipboard.writeText(o.message || ""); toast(ownerT("Order text copied!")); }
    catch { toast(ownerT("Could not copy")); }
  };
}
