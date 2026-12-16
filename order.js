/* =========================================================
   Toonari - Order a printed copy
   No online payment, no server: cash on delivery or CliQ.
   The parent saves a PDF, then sends the order on WhatsApp.

   >> SHOP OWNER: edit ORDER_CONFIG below (number, packages, prices).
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
};
ORDER_CONFIG.PACKAGES.forEach((p) => { p.price = Math.round(p.market * (100 - ORDER_CONFIG.DISCOUNT)) / 100; });
/** 18 -> "18", 25.2 -> "25.20" */
const money = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/** Price cards: old price crossed out, new price, discount badge. */
function renderPriceCards(box, onPick, selected) {
  const cur = t(ORDER_CONFIG.currency);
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
      <span class="pkg-prices"><s class="pkg-old" data-no-i18n>${money(p.market)} ${cur}</s><b class="pkg-new" data-no-i18n>${money(p.price)} ${cur}</b></span>
      <span class="pkg-save">${escapeHtml(t("You save"))} <span data-no-i18n>${money(Math.round((p.market - p.price) * 100) / 100)} ${cur}</span></span>`;
    card.onclick = () => {
      box.querySelectorAll(".pkg-card").forEach((c) => c.classList.toggle("active", c === card));
      onPick(p.id);
    };
    box.appendChild(card);
  });
  if (window.ToonArt) ToonArt.render(box);
}
const ORDER_CITIES = ["Amman", "Zarqa", "Irbid", "Balqa", "Madaba", "Mafraq", "Jerash", "Ajloun", "Karak", "Tafilah", "Ma'an", "Aqaba"];

const ORDER_CONTACT_KEY = "toonari-order-contact";
let orderItems = [];
let orderSel = null;            // key of the selected item
let orderPreselect = null;      // set by "Order" buttons in the makers
const orderOpts = { pkg: ORDER_CONFIG.PACKAGES[0].id, copies: 1, pay: "cod" };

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
  orderItems = await collectOrderItems();
  if (orderPreselect) { orderSel = orderPreselect; orderPreselect = null; }
  if (!orderItems.some((it) => it.key === orderSel)) orderSel = orderItems[0] ? orderItems[0].key : null;

  const list = $("#order-items");
  list.innerHTML = "";
  orderItems.forEach((it) => {
    const el = document.createElement("label");
    el.className = "order-item" + (it.key === orderSel ? " active" : "");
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
      $$("#order-items .order-item").forEach((x) => x.classList.toggle("active", x === el));
      updateOrderSummary();
    };
    list.appendChild(el);
  });

  if (sessionStorage.getItem("toonari-pkg")) { orderOpts.pkg = sessionStorage.getItem("toonari-pkg"); sessionStorage.removeItem("toonari-pkg"); }
  renderPriceCards($("#order-packages"), (id) => { orderOpts.pkg = id; updateOrderSummary(); }, orderOpts.pkg);
  const city = $("#order-city");
  if (!city.options.length) {
    const first = document.createElement("option");
    first.value = ""; first.textContent = t("Choose your city");
    city.appendChild(first);
    ORDER_CITIES.forEach((c) => {
      const o = document.createElement("option");
      o.value = c; o.textContent = t(c);
      city.appendChild(o);
    });
  }
  $$('input[name="order-pay"]').forEach((r) => {
    r.checked = r.value === orderOpts.pay;
    r.onchange = () => { orderOpts.pay = r.value; updateOrderSummary(); };
  });
  $("#order-copies").value = orderOpts.copies;

  // remember the parent's details on this device only
  let saved = {};
  try { saved = JSON.parse(TStore.getItem(ORDER_CONTACT_KEY)) || {}; } catch { saved = {}; }
  for (const f of ["name", "phone", "city", "area"]) {
    const input = $("#order-" + f);
    if (!input.value && saved[f]) input.value = saved[f];
  }

  const ready = !!ORDER_CONFIG.whatsapp;
  $("#order-wa").classList.toggle("hidden", !ready);
  $("#order-copy").classList.toggle("hidden", !ready);
  $("#order-not-ready").classList.toggle("hidden", ready);
  updateOrderSummary();
}

function orderPackage() { return ORDER_CONFIG.PACKAGES.find((p) => p.id === orderOpts.pkg) || ORDER_CONFIG.PACKAGES[0]; }

function orderDelivery() {
  const city = $("#order-city").value;
  if (!city) return null;
  return city === "Amman" ? ORDER_CONFIG.DELIVERY.amman : ORDER_CONFIG.DELIVERY.other;
}

/** { items, delivery (null if no city yet), total } */
function orderTotals() {
  const items = Math.round(orderPackage().price * orderOpts.copies * 100) / 100;
  const delivery = orderDelivery();
  return { items, delivery, total: Math.round((items + (delivery || 0)) * 100) / 100 };
}

function updateOrderSummary() {
  const T = orderTotals();
  const cur = t(ORDER_CONFIG.currency);
  const save = Math.round((orderPackage().market - orderPackage().price) * orderOpts.copies * 100) / 100;
  const lines = [
    `${t("Items")}: ${money(T.items)} ${cur}`,
    `${t("You save")}: ${money(save)} ${cur} (-${ORDER_CONFIG.DISCOUNT}%)`,
    `${t("Delivery")}: ${T.delivery == null ? t("pick your city") : money(T.delivery) + " " + cur}`,
    `${t("Total")}: ${money(T.total)} ${cur}`,
  ];
  const box = $("#order-price");
  box.innerHTML = "<div></div><div class=\"order-save\"></div><div></div><div></div>";
  box.querySelectorAll("div").forEach((d, i) => { d.textContent = lines[i]; if (i === 3) d.style.fontWeight = "800"; });
  $("#order-cliq-note").classList.toggle("hidden", orderOpts.pay !== "cliq");
}

function orderForm() {
  const v = (id) => $("#order-" + id).value.trim();
  return { name: v("name"), phone: v("phone"), city: v("city"), area: v("area"), notes: v("notes") };
}

const ORDER_MSG_AR = {
  title: "طلب جديد من تونآري", item: "المنتج", pkg: "الباقة", copies: "عدد النسخ", pay: "الدفع",
  cod: "الدفع عند الاستلام", cliq: "كليك (CliQ)", items: "السعر", delivery: "التوصيل", total: "المجموع",
  name: "الاسم", phone: "الهاتف", city: "المدينة", area: "المنطقة / الشارع", notes: "ملاحظات",
  attach: "سأرفق ملف PDF للكتاب.", pages: "صفحة", jd: "د.أ",
};
const ORDER_MSG_EN = {
  title: "New Toonari order", item: "Item", pkg: "Package", copies: "Copies", pay: "Payment",
  cod: "Cash on delivery", cliq: "CliQ", items: "Items", delivery: "Delivery", total: "Total",
  name: "Name", phone: "Phone", city: "City", area: "Area / street", notes: "Notes",
  attach: "I will attach the PDF file.", pages: "pages", jd: "JD",
};

function buildOrderMessage() {
  const M = LANG === "ar" ? ORDER_MSG_AR : ORDER_MSG_EN;
  const item = orderItems.find((it) => it.key === orderSel);
  const f = orderForm();
  const T = orderTotals();
  const pk = orderPackage();
  const cur = ORDER_CONFIG.currency === "JD" ? M.jd : ORDER_CONFIG.currency;
  const lines = [`🛒 ${M.title}`, ""];
  if (item) lines.push(`${M.item}: ${item.emoji} ${item.name} (${item.pages} ${M.pages})`);
  lines.push(
    `${M.pkg}: ${pk.emoji} ${tr(pk.name)}`,
    `${M.copies}: ${orderOpts.copies}`,
    `${M.pay}: ${orderOpts.pay === "cliq" ? M.cliq : M.cod}`,
    `${M.items}: ${money(T.items)} ${cur} (-${ORDER_CONFIG.DISCOUNT}%)`,
    `${M.delivery}: ${T.delivery == null ? "-" : T.delivery} ${cur}`,
    `${M.total}: ${money(T.total)} ${cur}`,
    "", `${M.name}: ${f.name}`, `${M.phone}: ${f.phone}`
  );
  if (f.city) lines.push(`${M.city}: ${tr(f.city)}`);
  if (f.area) lines.push(`${M.area}: ${f.area}`);
  if (f.notes) lines.push(`${M.notes}: ${f.notes}`);
  lines.push("", `📎 ${M.attach}`);
  return lines.join("\n");
}

// keep a copy of each sent order in the backend (shop owner reads them in Firestore)
function recordOrder(via) {
  const B = window.Toonari && Toonari.backend;
  if (!B || !B.auth.user) return;
  const item = orderItems.find((it) => it.key === orderSel);
  const f = orderForm(), tot = orderTotals(), pk = orderPackage();
  B.db.add("orders", {
    uid: B.auth.user.uid,
    item: item ? { key: item.key, name: String(item.name || ""), pages: item.pages || 0 } : null,
    pkg: pk ? String(pk.name || "") : "",
    copies: orderOpts.copies, pay: orderOpts.pay,
    total: tot.total, currency: ORDER_CONFIG.currency,
    contact: { name: f.name, phone: f.phone, city: f.city || "", area: f.area || "", notes: f.notes || "" },
    message: buildOrderMessage(), via, status: "new", lang: LANG, at: Date.now(),
  }).catch((e) => B.errors.report(e, "order save"));
  B.analytics.track("order_sent", { via, value: tot.total, currency: ORDER_CONFIG.currency });
}

function validateOrder() {
  if (!orderSel) { toast(t("Pick something to print first")); return false; }
  const f = orderForm();
  if (!f.name || !f.phone) { toast(t("Please add your name and phone")); return false; }
  if (!f.city) { toast(t("Please choose your city")); return false; }
  TStore.setItem(ORDER_CONTACT_KEY, JSON.stringify({ name: f.name, phone: f.phone, city: f.city, area: f.area }));
  return true;
}

function setupOrder() {
  $("#order-copies").oninput = (e) => {
    orderOpts.copies = Math.max(1, Math.min(50, parseInt(e.target.value, 10) || 1));
    updateOrderSummary();
  };
  $("#order-city").onchange = updateOrderSummary;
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
  };
  $("#order-copy").onclick = async () => {
    if (!validateOrder()) return;
    recordOrder("copy");
    try {
      await navigator.clipboard.writeText(buildOrderMessage());
      toast(t("Order text copied!"));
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
