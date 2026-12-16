/* =========================================================
   Toonari - Order a printed copy
   No online payment, no server: cash on delivery or CliQ.
   The parent saves a PDF, then sends the order on WhatsApp.

   >> SHOP OWNER: edit ORDER_CONFIG below (number, packages, prices).
   ========================================================= */
const ORDER_CONFIG = {
  // TODO owner: WhatsApp number with country code, digits only (no +, no spaces).
  // Example: "9627XXXXXXXX"  (Jordan = 962, drop the leading 0)
  // While this is empty, the form shows "Ordering opens soon" instead of send buttons.
  whatsapp: "",
  currency: "JD",
  // Packages the customer can pick. Edit names / prices freely.
  PACKAGES: [
    { id: "story-soft", emoji: "📖", name: "Story book soft cover", price: 8 },   // TODO owner: set real price
    { id: "story-hard", emoji: "📕", name: "Story book hard cover", price: 12 },  // TODO owner: set real price
    { id: "coloring",   emoji: "🖍️", name: "Coloring book",         price: 6 },   // TODO owner: set real price
    { id: "notebook",   emoji: "📓", name: "Notebook",              price: 5 },   // TODO owner: set real price
    { id: "bundle",     emoji: "📚", name: "Bundle (story + coloring)", price: 13 }, // TODO owner: set real price
    { id: "gift",       emoji: "🎁", name: "Gift box",              price: 18 },  // TODO owner: set real price
  ],
  // Delivery fee per city. Amman has its own fee, all other cities share "other".
  DELIVERY: {
    amman: 2,  // TODO owner: set real delivery fee for Amman
    other: 3,  // TODO owner: set real delivery fee for other cities
  },
};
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

  const pk = $("#order-package");
  pk.innerHTML = "";
  ORDER_CONFIG.PACKAGES.forEach((p) => {
    const o = document.createElement("option");
    o.value = p.id;
    o.textContent = `${p.emoji} ${t(p.name)} - ${p.price} ${t(ORDER_CONFIG.currency)}`;
    pk.appendChild(o);
  });
  pk.value = orderOpts.pkg;
  pk.onchange = () => { orderOpts.pkg = pk.value; updateOrderSummary(); };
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
  try { saved = JSON.parse(localStorage.getItem(ORDER_CONTACT_KEY)) || {}; } catch { saved = {}; }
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
  const lines = [
    `${t("Items")}: ${T.items} ${cur}`,
    `${t("Delivery")}: ${T.delivery == null ? t("pick your city") : T.delivery + " " + cur}`,
    `${t("Total")}: ${T.total} ${cur}`,
  ];
  const box = $("#order-price");
  box.innerHTML = "<div></div><div></div><div></div>";
  box.querySelectorAll("div").forEach((d, i) => { d.textContent = lines[i]; if (i === 2) d.style.fontWeight = "800"; });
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
    `${M.items}: ${T.items} ${cur}`,
    `${M.delivery}: ${T.delivery == null ? "-" : T.delivery} ${cur}`,
    `${M.total}: ${T.total} ${cur}`,
    "", `${M.name}: ${f.name}`, `${M.phone}: ${f.phone}`
  );
  if (f.city) lines.push(`${M.city}: ${tr(f.city)}`);
  if (f.area) lines.push(`${M.area}: ${f.area}`);
  if (f.notes) lines.push(`${M.notes}: ${f.notes}`);
  lines.push("", `📎 ${M.attach}`);
  return lines.join("\n");
}

function validateOrder() {
  if (!orderSel) { toast(t("Pick something to print first")); return false; }
  const f = orderForm();
  if (!f.name || !f.phone) { toast(t("Please add your name and phone")); return false; }
  if (!f.city) { toast(t("Please choose your city")); return false; }
  localStorage.setItem(ORDER_CONTACT_KEY, JSON.stringify({ name: f.name, phone: f.phone, city: f.city, area: f.area }));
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
    window.open(`https://wa.me/${ORDER_CONFIG.whatsapp}?text=${encodeURIComponent(buildOrderMessage())}`, "_blank", "noopener");
  };
  $("#order-copy").onclick = async () => {
    if (!validateOrder()) return;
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
