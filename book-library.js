/* =========================================================
   Toonari – "Add from library" for the Story Book Maker.
   Pick ready-made pages (pictures, letters, numbers, photo
   coloring pages) and drop them into the book in one go.
   Loaded last (uses coloring.js + photo-coloring.js).
   ========================================================= */

const LIB_CATS = [...COLOR_CATS, ["mine", "📸 My Pictures"]];
const LIB_SET_TITLES = {
  pictures: "My Picture Book",
  ABC: "My ABC Book",
  abc: "My abc Book",
  ar: "كتاب الحروف",
  "123": "My Numbers Book",
  ar123: "كتاب الأرقام",
  mine: "My Photo Book",
};

let libCat = "ABC";
let libPicked = [];      // [{key, kind: "svg"|"photo", page|rec}] in tap order
let libPhotoRecs = [];
let libLast = -1;         // last tapped card in this set (for Shift + tap ranges)

function libKey(item) { return (item.kind === "svg" ? "s:" : "p:") + (item.page ? item.page.id : item.rec.id); }

async function openLibrary() {
  libPicked = [];
  libLast = -1;
  try { libPhotoRecs = await idbAll(); } catch { libPhotoRecs = []; }
  $("#lib-modal").classList.remove("hidden");
  renderLibrary();
}

function closeLibrary() {
  $("#lib-modal").classList.add("hidden");
}

function libItems() {
  if (libCat === "mine") return libPhotoRecs.map((rec) => ({ kind: "photo", rec }));
  return COLORING_PAGES.filter((p) => p.cat === libCat).map((page) => ({ kind: "svg", page }));
}

function renderLibrary() {
  makeChips($("#lib-cats"), LIB_CATS, libCat, (v) => { libCat = v; libLast = -1; renderLibrary(); });
  const grid = $("#lib-grid");
  grid.innerHTML = "";
  const items = libItems();
  if (!items.length) {
    grid.innerHTML = `<div class="empty-shelf">📭 Nothing here yet.<br><span class="muted small">Make photo pages in Coloring → 📸 Photo Coloring Book.</span></div>`;
  }
  items.forEach((it, idx) => {
    const key = libKey(it);
    const card = document.createElement("button");
    card.className = "color-card lib-card";
    if (it.kind === "svg") {
      card.appendChild(buildColoringSVG(it.page, coloringSaved[it.page.id]));
    } else {
      const img = document.createElement("img");
      img.src = it.rec.colored || it.rec.lines;
      card.appendChild(img);
    }
    const label = document.createElement("div");
    label.className = "color-card-name";
    label.textContent = libName(it);
    if (it.page && it.page.rtl) label.dir = "rtl";
    card.appendChild(label);
    const badge = document.createElement("div");
    badge.className = "lib-badge";
    card.appendChild(badge);
    const paint = () => {
      const n = libPicked.findIndex((x) => x.key === key);
      card.classList.toggle("picked", n >= 0);
      badge.textContent = n >= 0 ? n + 1 : "";
    };
    card.onclick = (e) => {
      if (e.shiftKey && libLast >= 0 && libLast !== idx) {
        // Shift + tap: pick every page between the last tap and this one, in order
        const dir = idx > libLast ? 1 : -1;
        for (let j = libLast; j !== idx + dir; j += dir) {
          const k = libKey(items[j]);
          if (!libPicked.some((x) => x.key === k)) libPicked.push({ ...items[j], key: k });
        }
      } else {
        const n = libPicked.findIndex((x) => x.key === key);
        if (n >= 0) libPicked.splice(n, 1); else libPicked.push({ ...it, key });
      }
      libLast = idx;
      refreshLibraryBadges();
    };
    card._paint = paint;
    paint();
    grid.appendChild(card);
  });
  updateLibraryFooter();
}

function refreshLibraryBadges() {
  $$("#lib-grid .lib-card").forEach((c) => c._paint && c._paint());
  updateLibraryFooter();
}

function updateLibraryFooter() {
  const n = libPicked.length;
  $("#lib-count").textContent = n ? `${n} page${n > 1 ? "s" : ""} picked` : "Tap pages to pick them";
  $("#lib-add").disabled = !n;
  $("#lib-add").textContent = n ? `📖 Add ${n} page${n > 1 ? "s" : ""} to my book` : "📖 Add to my book";

  // Select all / Unselect all for the set on screen
  const items = libItems();
  const all = $("#lib-all");
  const allPicked = items.length > 0 && items.every((it) => libPicked.some((x) => x.key === libKey(it)));
  all.disabled = !items.length;
  all.textContent = allPicked ? "✖ Unselect all" : items.length ? `☑️ Select all ${items.length}` : "☑️ Select all";
  all.classList.toggle("btn-purple", !allPicked);
  all.classList.toggle("btn-ghost", allPicked);
  all.setAttribute("aria-pressed", allPicked ? "true" : "false");
  $("#lib-clear").classList.toggle("hidden", !n);
}

function libClearAll() {
  libPicked = [];
  libLast = -1;
  refreshLibraryBadges();
}

function libName(it) {
  return it.kind === "svg" ? `${it.page.emoji} ${it.page.name}`.trim() : it.rec.name;
}

function libPickAll() {
  const items = libItems();
  const allPicked = items.every((it) => libPicked.some((x) => x.key === libKey(it)));
  if (allPicked) {
    const keys = new Set(items.map(libKey));
    libPicked = libPicked.filter((x) => !keys.has(x.key));
  } else {
    for (const it of items) {
      const key = libKey(it);
      if (!libPicked.some((x) => x.key === key)) libPicked.push({ ...it, key });
    }
  }
  refreshLibraryBadges();
}

async function addPickedToBook() {
  if (!libPicked.length) return;
  const btn = $("#lib-add");
  btn.disabled = true;
  btn.textContent = "🪄 Adding pages…";

  // a brand-new book with only empty pages: replace them
  const allBlank = book.pages.every((p) => !p.img && !p.text);
  const room = 40 - (allBlank ? 0 : book.pages.length);
  const picks = libPicked.slice(0, Math.max(0, room));
  if (!picks.length) {
    toast("Your book is full (40 pages)!");
    updateLibraryFooter();
    return;
  }

  const newPages = [];
  for (const it of picks) {
    try {
      const img = it.kind === "svg"
        ? await coloringToImage(it.page, coloringSaved[it.page.id] || {})
        : await customToBookImage(it.rec);
      newPages.push({ img, text: t(libName(it)) });
    } catch { /* skip a page that failed */ }
  }

  if (!newPages.length) { // every picture failed: keep the book as it was
    toast("😮 Oops, could not add that page.");
    updateLibraryFooter();
    return;
  }

  // nice automatic title when one set is put into a brand-new, empty book
  const cats = new Set(picks.map((it) => (it.kind === "svg" ? it.page.cat : "mine")));
  if (allBlank && !book.title && cats.size === 1) book.title = t(LIB_SET_TITLES[[...cats][0]] || "");

  if (allBlank) {
    book.pages = newPages;
    current = 0;
  } else {
    const at = current < 0 ? book.pages.length : current + 1;
    book.pages.splice(at, 0, ...newPages);
    current = at;
  }
  markDirty();
  saveDraft();
  closeLibrary();
  renderBookEditor();
  const skipped = libPicked.length - picks.length;
  toast(`📖 Added ${newPages.length} page${newPages.length > 1 ? "s" : ""}!` + (skipped ? ` (${skipped} did not fit)` : ""));
}

function setupLibrary() {
  $("#add-from-lib").onclick = openLibrary;
  $("#lib-close").onclick = closeLibrary;
  $("#lib-cancel").onclick = closeLibrary;
  $("#lib-all").onclick = libPickAll;
  $("#lib-clear").onclick = libClearAll;
  $("#lib-add").onclick = addPickedToBook;
  $("#lib-modal").addEventListener("click", (e) => { if (e.target.id === "lib-modal") closeLibrary(); });
}

setupLibrary();
