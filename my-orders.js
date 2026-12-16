/* =========================================================
   Toonari – My orders (#myorders): a parent sees their own
   orders and where each one is (received → delivered).
   Live: status changes made on the owner page show up here.
   Rules let a user read only orders with their own uid.
   Loaded after order.js and owner.js.
   ========================================================= */

const MYO_STEPS = [
  { id: "new", label: "Received", emoji: "📨" },
  { id: "confirmed", label: "Confirmed", emoji: "✅" },
  { id: "printing", label: "Printing", emoji: "🖨️" },
  { id: "delivered", label: "Delivered", emoji: "📦" },
];
let myOrders = null;
let myOrdersStop = null;

Toonari.backend.auth.onChange((u) => {
  if (myOrdersStop) { myOrdersStop(); myOrdersStop = null; }
  myOrders = null;
  if (!u) return;
  myOrdersStop = Toonari.backend.db.watch("orders", (list) => {
    myOrders = list.sort((a, b) => (b.at || 0) - (a.at || 0));
    const v = document.getElementById("view-myorders");
    if (v && !v.classList.contains("hidden")) renderMyOrders();
  }, (e) => {
    myOrders = myOrders || [];
    Toonari.backend.errors.report(e, "my orders watch");
  }, { where: [["uid", "==", u.uid]] });
});

function renderMyOrders() {
  const root = document.getElementById("myorders-root");
  if (!root) return;
  if (myOrders === null) { root.innerHTML = `<p class="muted">${ownerT("Loading…")}</p>`; return; }
  if (!myOrders.length) {
    root.innerHTML = `<div class="panel own-empty"><h3>${ownerT("No orders yet")}</h3>
      <p class="muted">${ownerT("Make a book, then order a printed copy. It will show here.")}</p>
      <a class="cbtn cbtn-sun" href="#order">🛒 ${ownerT("Order a printed copy")}</a></div>`;
    return;
  }
  const shop = (typeof ORDER_CONFIG !== "undefined" && ORDER_CONFIG.whatsapp) || "";
  root.innerHTML = `<div class="own-list">${myOrders.map((o) => {
    const st = o.status || "new";
    const at = MYO_STEPS.findIndex((s) => s.id === st);
    const short = String(o.id).slice(0, 6);
    const item = o.item ? ownerEsc(o.item.name) + (o.item.pages ? ` (${o.item.pages} ${ownerT("pages")})` : "") : "-";
    const ask = encodeURIComponent(`${ownerT("Hi! About my Toonari order")} #${short}`);
    return `
    <article class="panel own-card myo-card st-${ownerEsc(st)}">
      <header class="own-head">
        <div><b data-no-i18n>${item}</b>
          <span class="muted small" data-no-i18n>#${ownerEsc(short)} · ${ownerDate(o.at)}</span></div>
        <b class="own-total" data-no-i18n>${ownerMoney(o.total)} ${ownerCur(o.currency)}</b>
      </header>
      ${st === "cancelled"
        ? `<p class="myo-cancel">✖️ ${ownerT("Cancelled")}</p>`
        : `<ol class="myo-steps">${MYO_STEPS.map((s, i) => `<li class="${i < at ? "done" : i === at ? "now" : ""}"><span aria-hidden="true">${s.emoji}</span>${ownerT(s.label)}</li>`).join("")}</ol>`}
      <p class="small muted">${ownerT("Package")}: <span data-no-i18n>${ownerEsc(o.pkg ? ownerT(o.pkg) : "-")}</span> · ${ownerT("Copies")}: ${ownerEsc(o.copies || 1)} · ${o.pay === "cliq" ? "CliQ" : o.pay === "paypal" ? "PayPal" : o.pay === "later" ? ownerT("Payment on WhatsApp") : ownerT("Cash on delivery")}</p>
      ${shop ? `<footer class="own-actions"><a class="cbtn cbtn-white" href="https://wa.me/${shop}?text=${ask}" target="_blank" rel="noopener">💬 ${ownerT("Ask about this order")}</a></footer>` : ""}
    </article>`;
  }).join("")}</div>`;
}
