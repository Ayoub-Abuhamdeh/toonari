/* =========================================================
   Toonari – Order a printed copy
   No payments, no server: the parent saves a PDF of the item
   and sends a ready-made order message on WhatsApp or email.

   ▶ SHOP OWNER: fill in ORDER_CONFIG below.
   ========================================================= */
const ORDER_CONFIG = {
  // WhatsApp number with country code, digits only (no +, no spaces). Example: "962790000000"
  whatsapp: "",
  // Email that receives orders. Example: "orders@example.com"
  email: "",
  // Currency shown next to prices. Example: "JD"
  currency: "",
  // Leave null to hide prices ("we will confirm the price"). Example:
  // { base: { A4: 5, A5: 4 }, perPage: 0.1, hardCover: 3 }
  prices: null,
};

const ORDER_CONTACT_KEY = "toonari-order-contact";
let orderItems = [];
let orderSel = null;            // key of the selected item
let orderPreselect = null;      // set by "Order" buttons in the makers
const orderOpts = { size: "A4", cover: "soft", copies: 1 };

/** Every printable thing the family has made, as order choices. */
async function collectOrderItems() {
  const items = [];
  const hasDraft = book.title || book.pages.some((p) => p.img || p.text);
  if (hasDraft) {
    items.push({
      key: "draft", emoji: "📖", name: book.title || t("My Book"), note: t("Book you are making now"),
      pages: book.pages.length + 2, print: () => printBook(book),
    });
  }
  for (const b of loadBooks()) {
    items.push({
      key: "book:" + b.id, emoji: "📚", name: b.title || t("My Book"), note: t("From My Shelf"),
      pages: b.pages.length + 2, print: () => printBook(b),
    });
  }
  items.push({
    key: "notebook", emoji: "📓", name: nb.name || t("My Notebook"), note: t("Your notebook design"),
    pages: nb.pages + 1, print: printNotebook,
  });
  for (const [cat, label] of COLOR_CATS) {
    const pages = COLORING_PAGES.filter((p) => p.cat === cat);
    items.push({
      key: "set:" + cat, emoji: "🖍️", name: `${t("Coloring book")}: ${t(label.replace(/^\S+\s/, ""))}`, note: t("Coloring pages"),
      pages: pages.length, print: () => printPages(pages.map((p) => coloringPrintHTML(p, {})).join(""), "A4"),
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

  makeChips($("#order-size"), [["A4", "A4"], ["A5", "A5"]], orderOpts.size, (v) => { orderOpts.size = v; updateOrderSummary(); });
  makeChips($("#order-cover"), [["soft", t("Soft cover")], ["hard", t("Hard cover")]], orderOpts.cover, (v) => { orderOpts.cover = v; updateOrderSummary(); });
  $("#order-copies").value = orderOpts.copies;

  // remember the parent's details on this device only
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(ORDER_CONTACT_KEY)) || {}; } catch { saved = {}; }
  for (const f of ["name", "phone", "city", "address"]) {
    const input = $("#order-" + f);
    if (!input.value && saved[f]) input.value = saved[f];
  }

  const ready = !!(ORDER_CONFIG.whatsapp || ORDER_CONFIG.email);
  $("#order-wa").classList.toggle("hidden", !ORDER_CONFIG.whatsapp);
  $("#order-mail").classList.toggle("hidden", !ORDER_CONFIG.email);
  $("#order-not-ready").classList.toggle("hidden", ready);
  updateOrderSummary();
}

function orderPrice(item) {
  const P = ORDER_CONFIG.prices;
  if (!P || !item) return null;
  const one = (P.base?.[orderOpts.size] || 0) + item.pages * (P.perPage || 0) + (orderOpts.cover === "hard" ? P.hardCover || 0 : 0);
  return Math.round(one * orderOpts.copies * 100) / 100;
}

function updateOrderSummary() {
  const item = orderItems.find((it) => it.key === orderSel);
  const price = orderPrice(item);
  $("#order-price").textContent = price == null
    ? t("We will send you the price by message.")
    : `${t("Estimated price")}: ${price} ${ORDER_CONFIG.currency}`;
}

function orderForm() {
  const v = (id) => $("#order-" + id).value.trim();
  return { name: v("name"), phone: v("phone"), city: v("city"), address: v("address"), notes: v("notes") };
}

function buildOrderMessage() {
  const item = orderItems.find((it) => it.key === orderSel);
  const f = orderForm();
  const price = orderPrice(item);
  const lines = [
    `🛒 ${t("New Toonari order")}`,
    "",
    `${t("Item")}: ${item.emoji} ${item.name} (${item.pages} ${t("pages")})`,
    `${t("Size")}: ${orderOpts.size}`,
    `${t("Cover")}: ${orderOpts.cover === "hard" ? t("Hard cover") : t("Soft cover")}`,
    `${t("Copies")}: ${orderOpts.copies}`,
  ];
  if (price != null) lines.push(`${t("Estimated price")}: ${price} ${ORDER_CONFIG.currency}`);
  lines.push("", `${t("Name")}: ${f.name}`, `${t("Phone")}: ${f.phone}`);
  if (f.city) lines.push(`${t("City")}: ${f.city}`);
  if (f.address) lines.push(`${t("Address")}: ${f.address}`);
  if (f.notes) lines.push(`${t("Notes")}: ${f.notes}`);
  lines.push("", `📎 ${t("I will attach the PDF print file.")}`);
  return lines.join("\n");
}

function validateOrder() {
  if (!orderSel) { toast(t("Pick something to print first")); return false; }
  const f = orderForm();
  if (!f.name || !f.phone) { toast(t("Please add your name and phone")); return false; }
  localStorage.setItem(ORDER_CONTACT_KEY, JSON.stringify({ name: f.name, phone: f.phone, city: f.city, address: f.address }));
  return true;
}

function setupOrder() {
  $("#order-copies").oninput = (e) => {
    orderOpts.copies = Math.max(1, Math.min(50, parseInt(e.target.value, 10) || 1));
    updateOrderSummary();
  };
  $("#order-pdf").onclick = () => {
    const item = orderItems.find((it) => it.key === orderSel);
    if (!item) return toast(t("Pick something to print first"));
    toast(t("In the print window choose “Save as PDF”"));
    setTimeout(item.print, 400);
  };
  $("#order-wa").onclick = () => {
    if (!validateOrder()) return;
    window.open(`https://wa.me/${ORDER_CONFIG.whatsapp}?text=${encodeURIComponent(buildOrderMessage())}`, "_blank", "noopener");
  };
  $("#order-mail").onclick = () => {
    if (!validateOrder()) return;
    location.href = `mailto:${ORDER_CONFIG.email}?subject=${encodeURIComponent(t("New Toonari order"))}&body=${encodeURIComponent(buildOrderMessage())}`;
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
