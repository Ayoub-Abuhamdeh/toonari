/* =========================================================
   Toonari – what normal (non-owner) users may do.
   1) Story books are made by us: #book shows an order form
      ("we make your kid's story book") instead of the maker.
      Owners still get the full Book Maker.
   2) Free limit: 3 different printables (print or PDF of a
      notebook, coloring book, practice pages…). Each order we
      confirmed (confirmed / printing / delivered) adds 3 more.
      Counted in TStore "toonari-usage" (synced to the account).
      Client-side only: it guides honest users, it is not a lock.
   3) Books we deliver: Studio writes the PDF to
      users/{uid}/delivered/{orderId} (+ parts/{i}); My Shelf
      lists them under "📬 From Toonari" with a download button.
   Loaded after app.js, pdf-export.js, order.js, owner.js, my-orders.js.
   ========================================================= */
(function () {
  const B = () => Toonari.backend;
  const FREE = 3, PER_ORDER = 3;
  const USAGE_KEY = "toonari-usage";
  const REQ_KEY = "toonari-story-request";
  const ar = () => (typeof LANG !== "undefined" ? LANG : document.documentElement.lang) === "ar";
  const tt = (s) => (typeof t === "function" ? t(s) : s);
  const isOwner = () => typeof ownerIsAdmin !== "undefined" && ownerIsAdmin === true;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ================= 2) free limit ================= */
  function usage() {
    try { const u = JSON.parse(TStore.getItem(USAGE_KEY)); return u && Array.isArray(u.made) ? u : { made: [] }; }
    catch { return { made: [] }; }
  }
  const paidOrders = () => (typeof myOrders !== "undefined" && Array.isArray(myOrders) ? myOrders : [])
    .filter((o) => ["confirmed", "printing", "delivered"].includes(o.status)).length;
  const allowance = () => FREE + PER_ORDER * paidOrders();
  function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  /** true = go ahead (and count it); false = limit reached (dialog shown) */
  function use(key) {
    if (isOwner() || !B().auth.user) return true;
    const u = usage();
    if (u.made.includes(key)) return true; // the same thing again is free
    if (u.made.length >= allowance()) { limitDialog(); return false; }
    u.made.push(key);
    try { TStore.setItem(USAGE_KEY, JSON.stringify(u)); } catch { /* storage full: still allow */ }
    const left = allowance() - u.made.length;
    if (typeof toast === "function") setTimeout(() => toast(ar() ? `✨ بقي لك ${left} من ${allowance()} مجانًا` : `✨ ${left} of ${allowance()} free left`), 2400);
    return true;
  }
  function limitDialog() {
    let d = document.getElementById("limit-dlg");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "limit-dlg"; d.className = "limit-dlg";
      document.body.appendChild(d);
    }
    const n = allowance();
    d.innerHTML = ar()
      ? `<h3>🎁 استخدمت ${n} مجانًا</h3><p>كل طلب من تونآري يفتح لك 3 أشياء جديدة للطباعة أو التحميل.</p>
         <div class="limit-actions"><a class="cbtn cbtn-sun" href="#order">🛒 اطلب كتابًا</a><button type="button" class="cbtn cbtn-white">لاحقًا</button></div>`
      : `<h3>🎁 You used your ${n} free ones</h3><p>Every order from Toonari unlocks 3 more things to print or download.</p>
         <div class="limit-actions"><a class="cbtn cbtn-sun" href="#order">🛒 Order a book</a><button type="button" class="cbtn cbtn-white">Later</button></div>`;
    d.querySelector("button").onclick = () => d.close();
    d.querySelector("a").onclick = () => d.close();
    if (!d.open) d.showModal();
    B().analytics.track("limit_reached", { allowance: n });
  }

  // choke points: every print goes through printPages, every PDF through ToonariPDF.share/save
  const rawSave = ToonariPDF.save, rawShare = ToonariPDF.share;
  ToonariPDF.share = async (blob, name, text) => (use("pdf:" + String(name || "")) ? rawShare(blob, name, text) : "blocked");
  ToonariPDF.save = (blob, name) => { if (use("pdf:" + String(name || ""))) rawSave(blob, name); };
  if (typeof window.printPages === "function") {
    const rawPrint = window.printPages;
    window.printPages = (html, size) => (use("print:" + hash(String(html).slice(0, 4000))) ? rawPrint(html, size) : undefined);
  }

  /* ================= 1) story books: order form ================= */
  const THEMES = [
    ["adventure", "🌟 Big adventure", "🌟 مغامرة كبيرة"], ["birthday", "🎂 Birthday", "🎂 عيد ميلاد"],
    ["eid", "🌙 Eid", "🌙 العيد"], ["ramadan", "🏮 Ramadan", "🏮 رمضان"], ["school", "🎒 First day of school", "🎒 أول يوم في المدرسة"],
    ["sibling", "👶 New baby brother / sister", "👶 أخ أو أخت جديدة"], ["bedtime", "🌙 Bedtime", "🌙 قبل النوم"],
    ["space", "🚀 Space", "🚀 الفضاء"], ["sea", "🐠 Under the sea", "🐠 تحت البحر"], ["petra", "🏛️ Petra", "🏛️ البتراء"],
    ["own", "✍️ My own idea", "✍️ فكرتي الخاصة"],
  ];
  function request() { try { return JSON.parse(localStorage.getItem(REQ_KEY)) || null; } catch { return null; } }
  function requestText(r) {
    if (!r) return "";
    const th = THEMES.find((x) => x[0] === r.theme);
    const lines = ar()
      ? [`✨ كتاب قصة لـ ${r.name}`, `العمر: ${r.age || "-"} · ${r.girl ? "بنت" : "ولد"} · لغة الكتاب: ${r.lang === "ar" ? "العربية" : "English"}`, `الموضوع: ${th ? th[2] : r.theme}`]
      : [`✨ Story book for ${r.name}`, `Age: ${r.age || "-"} · ${r.girl ? "Girl" : "Boy"} · Book language: ${r.lang === "ar" ? "Arabic" : "English"}`, `Theme: ${th ? th[1] : r.theme}`];
    if (r.idea) lines.push((ar() ? "الفكرة: " : "Idea: ") + r.idea);
    return lines.join("\n");
  }
  window.ToonariRequest = { get: request, text: requestText };

  function paintRequest() {
    const view = document.getElementById("view-book");
    if (!view) return;
    const on = !isOwner();
    view.classList.toggle("req-mode", on);
    let box = document.getElementById("story-req");
    if (!on) { if (box) box.remove(); return; }
    if (box) return;
    const r = request() || { name: "", age: "", girl: false, lang: ar() ? "ar" : "en", theme: "adventure", idea: "" };
    box = document.createElement("section");
    box.id = "story-req"; box.className = "story-req panel";
    const A = ar();
    box.innerHTML = `
      <div class="req-hero"><img src="icons/logo-icon.png?v=3" alt="" width="96" height="96" />
        <div><h1>${A ? "نصنع لطفلك كتاب قصة هو بطله" : "We make a story book where your kid is the hero"}</h1>
        <p class="muted">${A ? "أخبرنا عن طفلك، ونرسم ونكتب له كتابًا خاصًا. تحصل على نسخة رقمية في حسابك، أو كتاب مطبوع يصلك." : "Tell us about your kid. We draw and write a book just for them. Get a digital copy in your account, or a printed book delivered."}</p></div></div>
      <form class="req-form">
        <label>${A ? "اسم الطفل" : "Kid's name"}<input name="name" maxlength="30" required autocomplete="off" value="${esc(r.name)}" /></label>
        <label>${A ? "العمر" : "Age"}<input name="age" type="number" min="1" max="15" inputmode="numeric" value="${esc(r.age)}" /></label>
        <div class="req-row"><span class="field-label">${A ? "البطل" : "Hero"}</span>
          <label class="req-chip"><input type="radio" name="girl" value="0" ${r.girl ? "" : "checked"} /> 👦 ${A ? "ولد" : "Boy"}</label>
          <label class="req-chip"><input type="radio" name="girl" value="1" ${r.girl ? "checked" : ""} /> 👧 ${A ? "بنت" : "Girl"}</label></div>
        <div class="req-row"><span class="field-label">${A ? "لغة الكتاب" : "Book language"}</span>
          <label class="req-chip"><input type="radio" name="lang" value="ar" ${r.lang === "ar" ? "checked" : ""} /> العربية</label>
          <label class="req-chip"><input type="radio" name="lang" value="en" ${r.lang === "ar" ? "" : "checked"} /> English</label></div>
        <label>${A ? "موضوع القصة" : "Story theme"}<select name="theme">${THEMES.map(([id, en, a]) => `<option value="${id}" ${id === r.theme ? "selected" : ""}>${A ? a : en}</option>`).join("")}</select></label>
        <label>${A ? "فكرتك أو قصتك (اختياري)" : "Your idea or story (optional)"}<textarea name="idea" rows="4" maxlength="2000" dir="auto" placeholder="${A ? "مثلًا: يحب الديناصورات وأخته الصغيرة اسمها ليلى" : "e.g. loves dinosaurs, little sister called Layla"}">${esc(r.idea)}</textarea></label>
        <p class="muted small">📸 ${A ? "بعد الطلب ترسل لنا صورًا واضحة لطفلك على واتساب." : "After ordering, send us clear photos of your kid on WhatsApp."}</p>
        <button class="cbtn cbtn-sun req-go" type="submit">📦 ${A ? "اطلب هذا الكتاب" : "Order this story book"}</button>
      </form>`;
    view.prepend(box);
    box.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const req = { name: String(f.get("name") || "").trim(), age: String(f.get("age") || "").trim(), girl: f.get("girl") === "1", lang: f.get("lang") === "ar" ? "ar" : "en", theme: String(f.get("theme")), idea: String(f.get("idea") || "").trim(), at: Date.now() };
      if (!req.name) return;
      try { localStorage.setItem(REQ_KEY, JSON.stringify(req)); } catch { /* ignore */ }
      B().analytics.track("story_request", { theme: req.theme, lang: req.lang });
      if (typeof orderPreselect !== "undefined") orderPreselect = "story-request";
      try { sessionStorage.setItem("toonari-pkg", "story-soft"); } catch { /* ignore */ }
      location.hash = "#order";
    };
  }
  // owner status known later: repaint when the owner link shows or hides
  const navOwner = document.getElementById("nav-owner");
  if (navOwner) new MutationObserver(paintRequest).observe(navOwner, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("hashchange", () => { if (location.hash === "#book") paintRequest(); });
  paintRequest();

  // the order page offers the requested story book first
  if (typeof collectOrderItems === "function") {
    const rawCollect = collectOrderItems;
    window.collectOrderItems = async () => {
      const items = await rawCollect();
      const r = request();
      const mine = isOwner() ? items : items.filter((it) => it.key !== "draft" && !String(it.key).startsWith("book:"));
      if (r && r.name) mine.unshift({ key: "story-request", emoji: "✨", name: (ar() ? "كتاب قصة لـ " : "Story book for ") + r.name, note: ar() ? "نصنعه لك" : "We make it for you", pages: 20,
        print: () => toast(ar() ? "نصنع هذا الكتاب لك بعد الطلب" : "We make this book for you after you order") });
      return mine;
    };
  }

  // the order message carries the kid's details when the story book is picked
  if (typeof buildOrderMessage === "function") {
    const rawMsg = buildOrderMessage;
    window.buildOrderMessage = () => {
      const m = rawMsg();
      return typeof orderSel !== "undefined" && orderSel === "story-request" && request() 
        ? m.replace(/📎 [^\n]*/, "📸 " + (ar() ? "سأرسل صورًا واضحة لطفلي هنا." : "I will send clear photos of my kid here.")) + "\n\n" + requestText(request())
        : m;
    };
  }

  /* ================= 3) delivered books on My Shelf ================= */
  async function delivered() {
    const u = B().auth.user;
    if (!u) return [];
    try { return (await B().db.list(`users/${u.uid}/delivered`)).sort((a, b) => (b.at || 0) - (a.at || 0)); }
    catch (e) { B().errors.report(e, "delivered list"); return []; }
  }
  async function download(d, btn) {
    const u = B().auth.user;
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = "⏳";
    try {
      const parts = [];
      for (let i = 0; i < d.parts; i++) {
        const p = await B().db.get(`users/${u.uid}/delivered/${d.id}/parts/${i}`);
        if (!p) throw new Error("missing part " + i);
        parts.push(p.d);
        btn.textContent = `⏳ ${Math.round(((i + 1) / d.parts) * 100)}%`;
      }
      const bin = atob(parts.join("")), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: "application/pdf" });
      const name = (d.file || d.title || "toonari") .replace(/[\\/:*?"<>|]+/g, "_").replace(/(\.pdf)?$/i, ".pdf");
      await rawShare(blob, name, d.title || "Toonari"); // our own books never count toward the limit
    } catch (e) {
      B().errors.report(e, "delivered download");
      if (typeof toast === "function") toast(ar() ? "لم نستطع تحميل الكتاب. حاول مرة أخرى." : "Could not download the book. Try again.");
    }
    btn.disabled = false; btn.textContent = label;
  }
  async function paintDelivered() {
    const shelf = document.getElementById("shelf");
    if (!shelf) return;
    const list = await delivered();
    let box = document.getElementById("shelf-delivered");
    if (!list.length) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement("div"); box.id = "shelf-delivered"; box.className = "shelf-delivered"; shelf.before(box); }
    const A = ar();
    box.innerHTML = `<h2>📬 ${A ? "من تونآري" : "From Toonari"}</h2><div class="shelf">${list.map((d, i) => `
      <div class="shelf-book">
        <div class="shelf-cover" style="background:${esc(d.color || "#6a3fd8")}">${d.cover ? `<img src="${esc(d.cover)}" alt="" />` : `<div class="e">📖</div>`}<div class="t">${esc(d.title || "")}</div></div>
        <div class="shelf-actions"><button type="button" class="btn btn-blue btn-small" data-i="${i}">⬇️ ${A ? "تحميل PDF" : "Download PDF"}</button></div>
      </div>`).join("")}</div>`;
    box.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => download(list[+b.dataset.i], b)));
    if (typeof renderShelf === "function" && !document.querySelector("#shelf .shelf-book") && !isOwner()) {
      // customers no longer make story books: hide the "make your first book" call
      const empty = shelf.querySelector(".empty-shelf");
      if (empty) empty.remove();
    }
  }
  if (typeof renderShelf === "function") {
    const rawShelf = renderShelf;
    window.renderShelf = () => {
      rawShelf();
      const empty = document.querySelector("#shelf .empty-shelf");
      if (empty && !isOwner()) empty.innerHTML = ar()
        ? `📭 لا كتب بعد.<br><br><a href="#book" class="btn btn-pink">✨ اطلب كتاب قصة لطفلك</a>`
        : `📭 No books yet.<br><br><a href="#book" class="btn btn-pink">✨ Order a story book for your kid</a>`;
      paintDelivered();
    };
  }
  window.ToonariLimits = { use, allowance, usage, paidOrders, rawShare };
})();
