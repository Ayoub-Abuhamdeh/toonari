/* =========================================================
   Toonari – kids book & notebook maker
   Plain JS, no build step. Data saved in localStorage.
   ========================================================= */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const COVER_COLORS = ["#ff5fa2", "#3fa9ff", "#3ddc84", "#9b6bff", "#ff9f43", "#ff5a5a", "#ffc312", "#1abc9c", "#2d2a4a", "#a0522d"];
const BRUSH_COLORS = ["#2d2a4a", "#ffffff", "#ff5a5a", "#ff9f43", "#ffd23f", "#3ddc84", "#1abc9c", "#3fa9ff", "#9b6bff", "#ff5fa2", "#a0522d", "#8e8e8e"];
const STICKERS = ["🦄", "🐉", "🚀", "🐱", "🐶", "🦁", "🐸", "🦋", "🌈", "⭐", "🌸", "🌳", "🏰", "👑", "⚽", "🍦", "🎈", "❤️", "☀️", "🌙", "🐠", "🦖", "🚗", "🎨"];
const COVER_STICKERS = ["🦄", "🐉", "🚀", "🐱", "🦁", "🦖", "🌈", "🏰", "👑", "🌸", "⚽", "🧚", "🐼", "🦊"];

const STORAGE_KEY = "toonari-books";

const STORY_IDEAS = [
  "A tiny dragon who is afraid of the dark…",
  "One morning, my cat started to talk!",
  "A rocket ship lands in the school playground.",
  "The ice cream truck that drives to the moon.",
  "A shy cloud who wants to make a rainbow.",
  "A treasure map found inside a library book.",
  "The day all the toys came alive at night.",
  "A fish who wants to climb a tree.",
  "A robot who learns how to dance.",
  "My best friend is a dinosaur!",
  "A magic pencil that draws real things.",
  "A castle made of candy and one hungry giant.",
  "The bravest little ant in the whole garden.",
  "A snowman who wants to visit the beach.",
  "What happens next? Draw it and tell us!",
];

/* ---------------- helpers ---------------- */
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2200);
}

function makeSwatches(container, colors, current, onPick) {
  container.innerHTML = "";
  colors.forEach((c) => {
    const b = document.createElement("button");
    b.className = "swatch" + (c === current ? " active" : "");
    b.style.background = c;
    b.title = c;
    b.onclick = () => {
      container.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
      b.classList.add("active");
      onPick(c);
    };
    container.appendChild(b);
  });
}

function makeStickerButtons(container, list, current, onPick) {
  container.innerHTML = "";
  list.forEach((s) => {
    const b = document.createElement("button");
    b.className = "sticker-btn" + (s === current ? " active" : "");
    b.textContent = s;
    b.onclick = () => {
      container.querySelectorAll(".sticker-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      onPick(s);
    };
    container.appendChild(b);
  });
}

function makeChips(container, options, current, onPick) {
  container.innerHTML = "";
  options.forEach(([value, label]) => {
    const b = document.createElement("button");
    b.className = "chip" + (value === current ? " active" : "");
    b.textContent = label;
    b.onclick = () => {
      container.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      onPick(value);
    };
    container.appendChild(b);
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function setPageSize(size) {
  $("#page-size-style").textContent = `@page { size: ${size === "letter" ? "letter" : "A4"} portrait; margin: 0; }`;
}

async function printPages(html, size = "A4") {
  setPageSize(size);
  const area = $("#print-area");
  area.innerHTML = html;
  const imgs = [...area.querySelectorAll("img")];
  await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  window.print();
}

/* ---------------- routing ---------------- */
// views kept in the code but not shown for now: their links are hidden and the address goes home
const HIDDEN_VIEWS = ["cartoon"];
function route() {
  let name = (location.hash || "#home").slice(1);
  if (HIDDEN_VIEWS.includes(name)) { history.replaceState(null, "", "#home"); name = "home"; }
  // shortcuts from the home page
  if (name === "stories" || name === "name") {
    const target = name === "stories" ? "book" : "coloring";
    sessionStorage.setItem(name === "stories" ? "toonari-open-stories" : "toonari-name-cat", "1");
    if (name === "name" && typeof colorCat !== "undefined") { colorCat = "name"; sessionStorage.removeItem("toonari-name-cat"); }
    if (name === "stories" && typeof openStories === "function") {
      sessionStorage.removeItem("toonari-open-stories");
      setTimeout(openStories, 0);
    }
    history.replaceState(null, "", "#" + target);
    name = target;
  }
  if (name === "practice") {
    if (typeof colorCat !== "undefined") colorCat = "practice";
    else sessionStorage.setItem("toonari-practice-cat", "1");
    history.replaceState(null, "", "#coloring");
    name = "coloring";
  }
  // #order?digital / #order?intl / #order?jo preselect the region (order.js reads it)
  if (name.startsWith("order?")) {
    const q = name.slice(6).split("&");
    if (q.includes("digital") || q.includes("intl")) sessionStorage.setItem("toonari-region", "intl");
    else if (q.includes("jo")) sessionStorage.setItem("toonari-region", "jo");
    history.replaceState(null, "", "#order");
    name = "order";
  }
  let scrollTo = null;
  if (name === "faq" || name === "main") {
    scrollTo = name;
    history.replaceState(null, "", "#home");
    name = "home";
  }
  const views = ["home", "book", "notebook", "coloring", "mybooks", "order", "cartoon", "owner", "myorders", "studio"];
  const gate = window.Toonari && Toonari.gate;
  if (name === "login" && gate && gate.state === "in") { history.replaceState(null, "", "#mybooks"); name = "mybooks"; }
  const view = views.includes(name) ? name : name === "login" ? "login" : "home";
  // sign-in gate: everything except home needs an account (see auth-gate.js)
  if (view === "login" || (gate && !gate.allow(view))) {
    if (view === "login") gate.allow("login");
    ["login", ...views].forEach((v) => $("#view-" + v).classList.toggle("hidden", v !== "login"));
    $$("nav a").forEach((a) => a.classList.toggle("active", a.dataset.nav === view));
    window.scrollTo(0, 0);
    return;
  }
  ["login", ...views].forEach((v) => $("#view-" + v).classList.toggle("hidden", v !== view));
  $$("nav a").forEach((a) => a.classList.toggle("active", a.dataset.nav === view));
  if (view === "mybooks") renderShelf();
  if (view === "book") renderBookEditor();
  if (view === "notebook") renderNotebook();
  if (view === "coloring" && typeof renderColoring === "function") renderColoring();
  if (view === "order" && typeof renderOrderPage === "function") renderOrderPage();
  if (view === "owner" && typeof renderOwner === "function") renderOwner();
  if (view === "myorders" && typeof renderMyOrders === "function") renderMyOrders();
  window.scrollTo(0, 0);
  if (scrollTo === "faq") setTimeout(() => $("#faq").scrollIntoView({ behavior: "smooth" }), 50);
  if (scrollTo === "main") $("#main").focus();
  document.dispatchEvent(new CustomEvent("toonari:view", { detail: view }));
}
window.addEventListener("hashchange", route);

/* =========================================================
   STORAGE
   ========================================================= */
function loadBooks() {
  try { return JSON.parse(TStore.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveBooks(list) {
  try {
    TStore.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch (e) {
    toast("😮 Shelf is full! Delete an old book first.");
    return false;
  }
}

/* =========================================================
   BOOK MAKER
   ========================================================= */
function newBook() {
  return {
    id: "b" + Date.now(),
    title: "",
    author: "",
    color: COVER_COLORS[0],
    sticker: COVER_STICKERS[0],
    coverImg: null,      // custom cover picture (data URL) or null
    coverFit: "frame",   // "frame" = picture in a frame, "full" = fills the whole cover
    pages: [{ img: null, text: "" }, { img: null, text: "" }],
    updated: Date.now(),
  };
}

const DRAFT_KEY = "toonari-draft";

function loadDraft() {
  try {
    const d = JSON.parse(TStore.getItem(DRAFT_KEY));
    return d && Array.isArray(d.pages) && d.pages.length ? d : null;
  } catch { return null; }
}

let draftTimer = null;
function saveDraft() {
  try { TStore.setItem(DRAFT_KEY, JSON.stringify(book)); }
  catch { /* storage full – draft skipped, shelf save will warn */ }
}
/** True when the book in the editor has work that is not on the shelf yet
    (also after a reload, when `dirty` starts false but the draft was never saved). */
function hasUnsavedWork() {
  if (dirty) return true;
  const hasWork = book.title || book.author || book.coverImg || book.pages.some((p) => p.img || p.text);
  if (!hasWork) return false;
  const saved = loadBooks().find((b) => b.id === book.id);
  if (!saved) return true;
  const same = (b) => JSON.stringify({ ...b, updated: 0 });
  return same(saved) !== same(book);
}
function markDirty() {
  dirty = true;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraft, 600);
}

let book = loadDraft() || newBook();
let current = -1; // -1 = cover, else page index
let dirty = false;

const canvas = $("#draw-canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const drawState = { tool: "brush", color: BRUSH_COLORS[0], size: 8, sticker: STICKERS[0], drawing: false, last: null };
let undoStack = [];

function blankCanvas() {
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

let canvasLoadToken = 0;
function loadPageToCanvas(page) {
  blankCanvas();
  undoStack = [];
  drawState.drawing = false;
  const token = ++canvasLoadToken;
  if (page.img) {
    const img = new Image();
    // only draw if the kid is still on this page (fast taps on thumbnails)
    img.onload = () => { if (token === canvasLoadToken) ctx.drawImage(img, 0, 0, canvas.width, canvas.height); };
    img.src = page.img;
  }
}

function storeCanvas() {
  if (current < 0) return;
  book.pages[current].img = canvas.toDataURL("image/jpeg", 0.85);
  markDirty();
  renderThumbs();
}

function pushUndo() {
  undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  if (undoStack.length > 25) undoStack.shift();
}

function renderBookEditor() {
  $("#book-title").value = book.title;
  $("#book-author").value = book.author;
  makeSwatches($("#cover-colors"), COVER_COLORS, book.color, (c) => { book.color = c; markDirty(); updateCover(); renderThumbs(); });
  makeStickerButtons($("#cover-stickers"), COVER_STICKERS, book.sticker, (s) => { book.sticker = s; markDirty(); updateCover(); renderThumbs(); });
  updateCover();
  selectPage(current);
}

/* --- cover picture helpers (used by editor, preview, shelf and print) --- */
function coverHasBg(b) { return !!b.coverImg && b.coverFit === "full"; }

/** Inside of a cover. prefix "cover" for screen, "pc" for print. */
function coverContent(b, prefix) {
  const bg = coverHasBg(b) ? `<img class="cover-bg-img" src="${b.coverImg}" alt="">` : "";
  const art = b.coverImg ? (coverHasBg(b) ? "" : `<img class="cover-photo" src="${b.coverImg}" alt="">`) : b.sticker;
  return `${bg}<div class="${prefix}-sticker">${art}</div>
    <div class="${prefix}-title">${escapeHtml(b.title || "My Book")}</div>
    <div class="${prefix}-author">by ${escapeHtml(b.author || "Me")}</div>`;
}

/** Small cover art for thumbnails and the shelf. */
function coverThumb(b) {
  return b.coverImg ? `<img src="${b.coverImg}" alt="">` : b.sticker;
}

/** Read an image file and shrink it to a JPEG data URL (keeps storage small). */
function imageFileToDataURL(file, maxSide = 900) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * s);
      c.height = Math.round(img.naturalHeight * s);
      const cx = c.getContext("2d");
      cx.fillStyle = "#fff";
      cx.fillRect(0, 0, c.width, c.height);
      cx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}

function renderCoverPicControls() {
  $("#cover-pic-controls").classList.toggle("hidden", !book.coverImg);
  $$("#cover-pic-controls .chip").forEach((c) => c.classList.toggle("active", c.dataset.fit === book.coverFit));
  // the kid's own drawings can be used as the cover too
  const box = $("#cover-pic-pages");
  box.innerHTML = "";
  book.pages.forEach((p, i) => {
    if (!p.img) return;
    const b = document.createElement("button");
    b.className = "cover-page-pick";
    b.title = `Use page ${i + 1}`;
    b.innerHTML = `<img src="${p.img}" alt="Page ${i + 1}">`;
    b.onclick = () => { book.coverImg = p.img; markDirty(); updateCover(); toast("🖼️ Cover picture set!"); };
    box.appendChild(b);
  });
  $("#cover-pic-pages-wrap").classList.toggle("hidden", !box.children.length);
}

function updateCover() {
  const cp = $("#cover-preview");
  cp.style.background = book.color;
  cp.classList.toggle("has-bg", coverHasBg(book));
  cp.innerHTML = coverContent(book, "cover");
  renderCoverPicControls();
}

function renderThumbs() {
  const box = $("#page-thumbs");
  box.innerHTML = "";
  const cov = document.createElement("div");
  cov.className = "thumb cover-thumb" + (current === -1 ? " active" : "");
  cov.innerHTML = `<div class="thumb-cover" style="background:${book.color}">${coverThumb(book)}</div>Cover`;
  cov.onclick = () => selectPage(-1);
  thumbA11y(cov, current === -1);
  box.appendChild(cov);
  book.pages.forEach((p, i) => {
    const t = document.createElement("div");
    t.className = "thumb" + (current === i ? " active" : "");
    t.innerHTML = (p.img ? `<img src="${p.img}" alt="">` : `<div class="thumb-blank"></div>`) + `Page ${i + 1}`;
    t.onclick = () => selectPage(i);
    thumbA11y(t, current === i);
    box.appendChild(t);
  });
}

/** Page thumbnails are divs: make them reachable and usable by keyboard. */
function thumbA11y(el, active) {
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  if (active) el.setAttribute("aria-current", "true");
  el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } };
}

function selectPage(i) {
  current = Math.max(-1, Math.min(i, book.pages.length - 1));
  const onCover = current === -1;
  $("#cover-editor").classList.toggle("hidden", !onCover);
  $("#page-editor").classList.toggle("hidden", onCover);
  $("#tools-panel").classList.toggle("disabled", onCover);
  document.querySelector(".book-layout").classList.toggle("on-cover", onCover); // cover: no drawing tools, wider editor
  if (!onCover) {
    $("#page-label").textContent = `Page ${current + 1} of ${book.pages.length}`;
    $("#page-text").value = book.pages[current].text;
    loadPageToCanvas(book.pages[current]);
  }
  renderThumbs();
}

/* --- drawing --- */
function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
}

canvas.addEventListener("pointerdown", (e) => {
  if (current < 0) return;
  const p = canvasPoint(e);
  pushUndo();
  if (drawState.tool === "sticker") {
    const size = 30 + drawState.size * 4;
    ctx.font = `${size}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(drawState.sticker, p.x, p.y);
    storeCanvas();
    return;
  }
  if (drawState.tool === "fill") {
    floodFill(Math.floor(p.x), Math.floor(p.y), drawState.color);
    storeCanvas();
    return;
  }
  drawState.drawing = true;
  drawState.last = p;
  canvas.setPointerCapture(e.pointerId);
  drawDot(p);
});

canvas.addEventListener("pointermove", (e) => {
  if (!drawState.drawing) return;
  const p = canvasPoint(e);
  ctx.strokeStyle = drawState.tool === "eraser" ? "#fff" : drawState.color;
  ctx.lineWidth = drawState.tool === "eraser" ? drawState.size * 2.5 : drawState.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(drawState.last.x, drawState.last.y);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  drawState.last = p;
});

function endStroke() {
  if (!drawState.drawing) return;
  drawState.drawing = false;
  storeCanvas();
}
canvas.addEventListener("pointerup", endStroke);
canvas.addEventListener("pointercancel", endStroke);

function drawDot(p) {
  const w = drawState.tool === "eraser" ? drawState.size * 2.5 : drawState.size;
  ctx.fillStyle = drawState.tool === "eraser" ? "#fff" : drawState.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, w / 2, 0, Math.PI * 2);
  ctx.fill();
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function floodFill(x, y, hex) {
  const { width: w, height: h } = canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const [r, g, b] = hexToRgb(hex);
  const i0 = (y * w + x) * 4;
  const tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2];
  if (Math.abs(tr - r) < 8 && Math.abs(tg - g) < 8 && Math.abs(tb - b) < 8) return;
  const tol = 60;
  const match = (i) => Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) <= tol;
  const seen = new Uint8Array(w * h);
  const stack = [[x, y]];
  while (stack.length) {
    let [cx, cy] = stack.pop();
    while (cy >= 0 && !seen[cy * w + cx] && match((cy * w + cx) * 4)) cy--;
    cy++;
    let left = false, right = false;
    while (cy < h && !seen[cy * w + cx] && match((cy * w + cx) * 4)) {
      const idx = cy * w + cx, i = idx * 4;
      seen[idx] = 1;
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
      if (cx > 0) {
        const ok = !seen[idx - 1] && match(i - 4);
        if (ok && !left) { stack.push([cx - 1, cy]); left = true; } else if (!ok) left = false;
      }
      if (cx < w - 1) {
        const ok = !seen[idx + 1] && match(i + 4);
        if (ok && !right) { stack.push([cx + 1, cy]); right = true; } else if (!ok) right = false;
      }
      cy++;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/* --- tool panel --- */
function setupTools() {
  $$(".tool").forEach((btn) => {
    btn.onclick = () => {
      $$(".tool").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      drawState.tool = btn.dataset.tool;
    };
  });
  makeSwatches($("#brush-colors"), BRUSH_COLORS, drawState.color, (c) => {
    drawState.color = c;
    if (drawState.tool === "eraser" || drawState.tool === "sticker") selectTool("brush");
  });
  makeStickerButtons($("#draw-stickers"), STICKERS, drawState.sticker, (s) => {
    drawState.sticker = s;
    selectTool("sticker");
  });
  $("#brush-size").oninput = (e) => {
    drawState.size = +e.target.value;
    $("#size-show").textContent = e.target.value;
  };
  $("#undo").onclick = () => {
    const last = undoStack.pop();
    if (!last) return toast("Nothing to undo");
    ctx.putImageData(last, 0, 0);
    storeCanvas();
  };
  $("#clear-canvas").onclick = () => {
    if (!confirm("Clear this whole drawing?")) return;
    pushUndo();
    blankCanvas();
    storeCanvas();
  };
}
function selectTool(name) {
  drawState.tool = name;
  $$(".tool").forEach((b) => b.classList.toggle("active", b.dataset.tool === name));
}

document.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
  if ($("#view-book").classList.contains("hidden") || current < 0) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
  e.preventDefault();
  $("#undo").click();
});

/* --- book buttons --- */
function setupBookButtons() {
  $("#book-title").oninput = (e) => { book.title = e.target.value; markDirty(); updateCover(); };
  $("#book-author").oninput = (e) => { book.author = e.target.value; markDirty(); updateCover(); };
  $("#page-text").oninput = (e) => { if (current >= 0) { book.pages[current].text = e.target.value; markDirty(); } };

  $("#add-page").onclick = () => {
    if (book.pages.length >= 40) return toast("Wow! 40 pages is the max.");
    book.pages.splice(current + 1, 0, { img: null, text: "" });
    markDirty();
    selectPage(current + 1);
  };
  $("#page-delete").onclick = () => {
    if (book.pages.length <= 1) return toast("A book needs at least one page!");
    if (!confirm(`Delete page ${current + 1}?`)) return;
    book.pages.splice(current, 1);
    markDirty();
    selectPage(Math.min(current, book.pages.length - 1));
  };
  $("#page-idea").onclick = () => {
    const idea = STORY_IDEAS[Math.floor(Math.random() * STORY_IDEAS.length)];
    const ta = $("#page-text");
    ta.placeholder = "💡 " + idea;
    ta.focus();
    toast("💡 " + idea);
  };
  $("#page-up").onclick = () => movePage(-1);
  $("#page-down").onclick = () => movePage(1);

  $("#book-new").onclick = () => {
    if (hasUnsavedWork() && !confirm("Start a new book? Unsaved changes will be lost.")) return;
    book = newBook();
    current = -1;
    dirty = false;
    saveDraft();
    renderBookEditor();
    toast("✨ Fresh new book!");
  };
  $("#book-save").onclick = saveCurrentBook;

  // custom cover picture
  const picInput = $("#cover-pic-file");
  $("#cover-pic-add").onclick = () => picInput.click();
  picInput.onchange = async () => {
    const f = picInput.files[0];
    picInput.value = "";
    if (!f) return;
    try {
      book.coverImg = await imageFileToDataURL(f);
      markDirty();
      updateCover();
      renderThumbs();
      toast("🖼️ Cover picture added!");
    } catch {
      toast("😮 Could not open that picture (try JPG or PNG)");
    }
  };
  $$("#cover-pic-controls .chip").forEach((c) => {
    c.onclick = () => { book.coverFit = c.dataset.fit; markDirty(); updateCover(); };
  });
  $("#cover-pic-remove").onclick = () => { book.coverImg = null; markDirty(); updateCover(); renderThumbs(); };
  $("#book-preview").onclick = openPreview;
  $("#book-print").onclick = () => printBook(book);
}

function movePage(dir) {
  const j = current + dir;
  if (current < 0 || j < 0 || j >= book.pages.length) return;
  [book.pages[current], book.pages[j]] = [book.pages[j], book.pages[current]];
  markDirty();
  selectPage(j);
}

function saveCurrentBook() {
  book.updated = Date.now();
  const list = loadBooks();
  const i = list.findIndex((b) => b.id === book.id);
  if (i >= 0) list[i] = book; else list.unshift(book);
  if (saveBooks(list)) {
    dirty = false;
    toast("💾 Saved to your shelf!");
    nudge.celebrate(book);
  }
}

/* --- preview --- */
let previewIndex = 0;
function previewSlides() {
  const slides = [`<div class="cover-preview${coverHasBg(book) ? " has-bg" : ""}" style="background:${book.color};margin:0 auto">
      ${coverContent(book, "cover")}</div>`];
  book.pages.forEach((p, i) => {
    slides.push(`<div class="preview-page">${p.img ? `<img src="${p.img}" alt="Page ${i + 1}">` : `<div style="aspect-ratio:10/7;background:#fafafa;border-radius:6px"></div>`}
      <p>${escapeHtml(p.text)}</p></div>`);
  });
  slides.push(`<div class="preview-page" style="text-align:center;padding:80px 20px"><div style="font-size:80px">🎉</div><p style="font-size:48px">The End</p>
    <div class="nudge-preview no-print"><span class="muted small">For grown-ups:</span>
      <button type="button" class="btn btn-pink btn-small nudge-preview-order">📦 Order this book printed</button></div></div>`);
  return slides;
}
function openPreview() {
  previewIndex = 0;
  $("#preview-modal").classList.remove("hidden");
  showSlide();
}
function showSlide() {
  const slides = previewSlides();
  previewIndex = Math.max(0, Math.min(previewIndex, slides.length - 1));
  $("#preview-stage").innerHTML = slides[previewIndex];
  $("#preview-count").textContent = `${previewIndex + 1} / ${slides.length}`;
  if (previewIndex === slides.length - 1) nudge.previewEndShown();
}
$("#prev-page").onclick = () => { stopReading(); previewIndex--; showSlide(); };
$("#next-page").onclick = () => { stopReading(); previewIndex++; showSlide(); };
$("#preview-close").onclick = () => { stopReading(); $("#preview-modal").classList.add("hidden"); };
// right-to-left: "previous" sits on the right, so its arrow points right
if (document.documentElement.dir === "rtl") { $("#prev-page").textContent = "➡️"; $("#next-page").textContent = "⬅️"; }
document.addEventListener("keydown", (e) => {
  if ($("#preview-modal").classList.contains("hidden")) return;
  // Arabic books turn the other way: the next page is on the left
  const step = document.documentElement.dir === "rtl" ? -1 : 1;
  if (e.key === "ArrowLeft") { stopReading(); previewIndex -= step; showSlide(); }
  if (e.key === "ArrowRight") { stopReading(); previewIndex += step; showSlide(); }
  if (e.key === "Escape") { stopReading(); $("#preview-modal").classList.add("hidden"); }
});

/* --- 🔊 read to me (the browser's own voice, works offline on most devices) --- */
let reading = false;
function slideText(i) {
  if (i === 0) return [book.title || t("My Book"), book.author ? t("by " + book.author) : ""].filter(Boolean).join(". ");
  const p = book.pages[i - 1];
  return p ? p.text || "" : t("The End");
}
function speakText(text, done) {
  const u = new SpeechSynthesisUtterance(text);
  const ar = /[\u0600-\u06FF]/.test(text);
  u.lang = ar ? "ar-SA" : "en-US";
  const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(ar ? "ar" : "en"));
  if (v) u.voice = v;
  u.rate = 0.9;
  u.onend = done;
  u.onerror = done;
  speechSynthesis.speak(u);
}
function readCurrent() {
  if (!reading) return;
  const total = previewSlides().length;
  const next = () => {
    if (!reading) return;
    if (previewIndex >= total - 1) return stopReading();
    setTimeout(() => { if (!reading) return; previewIndex++; showSlide(); readCurrent(); }, 700);
  };
  const txt = slideText(previewIndex).trim();
  if (txt) speakText(txt, next); else setTimeout(next, 1200);
}
function stopReading() {
  if (!reading) return;
  reading = false;
  speechSynthesis.cancel();
  $("#preview-read").textContent = t("Read to me");
}
if ("speechSynthesis" in window) {
  $("#preview-read").onclick = () => {
    if (reading) return stopReading();
    reading = true;
    $("#preview-read").textContent = t("⏹ Stop");
    speechSynthesis.cancel();
    readCurrent();
  };
} else {
  $("#preview-read").classList.add("hidden");
}

/* --- print book --- */
function printBook(b) {
  let html = `<section class="print-page print-cover${coverHasBg(b) ? " has-bg" : ""}" style="background:${b.color}">
      ${coverContent(b, "pc")}</section>`;
  b.pages.forEach((p, i) => {
    html += `<section class="print-page print-story">
      ${p.img ? `<img src="${p.img}" alt="">` : ""}
      <p>${escapeHtml(p.text)}</p>
      <div class="pnum">${i + 1}</div></section>`;
  });
  html += `<section class="print-page"><div style="font-size:120px">🎉</div><div class="print-end">The End</div></section>`;
  printPages(html, "A4");
}

/* =========================================================
   SHELF
   ========================================================= */
function renderShelf() {
  const shelf = $("#shelf");
  const list = loadBooks();
  if (!list.length) {
    shelf.innerHTML = `<div class="empty-shelf">📭 No books yet!<br><br><a href="#book" class="btn btn-pink">Make your first book</a></div>`;
    return;
  }
  shelf.innerHTML = "";
  list.forEach((b) => {
    const el = document.createElement("div");
    el.className = "shelf-book";
    el.innerHTML = `<div class="shelf-cover" style="background:${b.color}"><div class="e">${coverThumb(b)}</div><div class="t">${escapeHtml(b.title || "My Book")}</div></div>
      <div class="shelf-actions">
        <button class="btn btn-blue btn-small" data-a="open">✏️ Edit</button>
        <button class="btn btn-pink btn-small" data-a="print" aria-label="Print" title="Print">🖨️</button>
        <button class="btn btn-red btn-small" data-a="del" aria-label="Delete" title="Delete">🗑️</button>
      </div>
      <button type="button" class="shelf-order" data-a="order">📦 Order print</button>`;
    const open = () => {
      if (b.id !== book.id && hasUnsavedWork() && !confirm("Open this book? Unsaved changes will be lost.")) return;
      book = JSON.parse(JSON.stringify(b));
      current = -1;
      dirty = false;
      saveDraft();
      location.hash = "#book";
    };
    el.querySelector(".shelf-cover").onclick = open;
    el.querySelector('[data-a="open"]').onclick = open;
    el.querySelector('[data-a="print"]').onclick = () => printBook(b);
    el.querySelector('[data-a="order"]').onclick = () => nudge.goOrder("book:" + b.id, "shelf_card");
    el.querySelector('[data-a="del"]').onclick = () => {
      if (!confirm(`Delete "${b.title || "My Book"}" forever?`)) return;
      saveBooks(loadBooks().filter((x) => x.id !== b.id));
      renderShelf();
    };
    shelf.appendChild(el);
  });
  if (!renderShelf.viewSent) { renderShelf.viewSent = true; nudge.track("promo_view", "shelf_card"); }
}

/* =========================================================
   NOTEBOOK MAKER  (pages drawn as SVG so lines print crisply)
   ========================================================= */
const nb = { name: "", subject: "", color: COVER_COLORS[1], pattern: "dots", sticker: "🚀", style: "lined", pages: 10, size: "A4", coverImg: null, coverFit: "frame" };

const NB_PATTERNS = [["none", "Plain"], ["dots", "Polka dots"], ["stripes", "Stripes"], ["stars", "Stars"], ["hearts", "Hearts"], ["grid", "Checks"]];
const NB_STYLES = [["lined", "📝 Lined"], ["wide", "📏 Wide lined"], ["handwriting", "✍️ Handwriting"], ["grid", "🔢 Math grid"], ["dotted", "⚪ Dotted"], ["story", "🖼️ Draw + write"], ["blank", "🎨 Blank"]];

function paperDims() {
  return nb.size === "letter" ? { w: 216, h: 279 } : { w: 210, h: 297 };
}

function coverSVG() {
  const { w, h } = paperDims();
  let pattern = "";
  const pid = "pat" + (++coverSVG.n || (coverSVG.n = 1));
  const fg = "rgba(255,255,255,0.28)";
  if (nb.pattern === "dots") pattern = `<pattern id="${pid}" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="3" fill="${fg}"/><circle cx="15" cy="15" r="3" fill="${fg}"/></pattern>`;
  if (nb.pattern === "stripes") pattern = `<pattern id="${pid}" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="8" height="16" fill="${fg}"/></pattern>`;
  if (nb.pattern === "stars") pattern = `<pattern id="${pid}" width="30" height="30" patternUnits="userSpaceOnUse"><text x="4" y="12" font-size="10" fill="${fg}">★</text><text x="19" y="27" font-size="7" fill="${fg}">★</text></pattern>`;
  if (nb.pattern === "hearts") pattern = `<pattern id="${pid}" width="26" height="26" patternUnits="userSpaceOnUse"><text x="3" y="11" font-size="9" fill="${fg}">♥</text><text x="16" y="24" font-size="7" fill="${fg}">♥</text></pattern>`;
  if (nb.pattern === "grid") pattern = `<pattern id="${pid}" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="${fg}"/><rect x="12" y="12" width="12" height="12" fill="${fg}"/></pattern>`;

  const fullPic = nb.coverImg && nb.coverFit === "full";
  const lx = 30, ly = h * (fullPic ? 0.74 : 0.55), lw = w - 60, lh = 62;
  return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
    <defs>${pattern}</defs>
    <rect width="${w}" height="${h}" fill="${nb.color}"/>
    ${pattern ? `<rect width="${w}" height="${h}" fill="url(#${pid})"/>` : ""}
    ${coverPicSVG(w, h, pid)}
    <rect x="0" y="0" width="14" height="${h}" fill="rgba(0,0,0,0.18)"/>
    <rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="12" fill="#fff" stroke="rgba(0,0,0,0.15)" stroke-width="1.5"/>
    <text x="${w / 2}" y="${ly + 26}" font-size="15" font-family="Fredoka, sans-serif" font-weight="700" text-anchor="middle" fill="#2d2a4a">${escapeHtml(nb.name || t("My Notebook"))}</text>
    <line x1="${lx + 20}" y1="${ly + 36}" x2="${lx + lw - 20}" y2="${ly + 36}" stroke="#ddd" stroke-width="0.8"/>
    <text x="${w / 2}" y="${ly + 50}" font-size="10" font-family="Fredoka, sans-serif" text-anchor="middle" fill="#7a769c">${escapeHtml(nb.subject || t("Subject"))}</text>
  </svg>`;
}

/** Notebook cover art: the custom picture (framed or full cover); nothing without one. */
function coverPicSVG(w, h, pid) {
  if (!nb.coverImg) return "";
  if (nb.coverFit === "full") {
    return `<image href="${nb.coverImg}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
  }
  const s = 96, x = (w - s) / 2, y = h * 0.38 - s / 2;
  return `<clipPath id="${pid}c"><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="12"/></clipPath>
    <rect x="${x - 4}" y="${y - 4}" width="${s + 8}" height="${s + 8}" rx="15" fill="#fff"/>
    <image href="${nb.coverImg}" x="${x}" y="${y}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${pid}c)"/>`;
}

function insideSVG(pageNum) {
  const { w, h } = paperDims();
  const top = 28, bottom = h - 18, left = 14, right = w - 14;
  const line = "#b9d4f0", margin = "#ff8fa3";
  let body = "";

  // SVG text is not translated by i18n.js, so pick the words (and sides) here
  const ar = typeof LANG !== "undefined" && LANG === "ar";
  const hf = ar ? "'Baloo Bhaijaan 2', Tahoma, sans-serif" : "Fredoka, sans-serif";
  const header = ar
    ? `<text x="${right}" y="16" font-size="5" font-family="${hf}" fill="#9a96b8" text-anchor="start" direction="rtl">${t("Name")}: ____________________</text>
    <text x="${left}" y="16" font-size="5" font-family="${hf}" fill="#9a96b8" text-anchor="end" direction="rtl">${t("Date")}: ____________</text>`
    : `<text x="${left}" y="16" font-size="5" font-family="${hf}" fill="#9a96b8">Name: ____________________</text>
    <text x="${right}" y="16" font-size="5" font-family="${hf}" fill="#9a96b8" text-anchor="end">Date: ____________</text>`;

  const ruled = (gap) => {
    for (let y = top + gap; y <= bottom; y += gap) body += `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="${line}" stroke-width="0.35"/>`;
    const mx = ar ? right - 18 : left + 18; // Arabic notebooks have the margin on the right
    body += `<line x1="${mx}" y1="${top}" x2="${mx}" y2="${bottom}" stroke="${margin}" stroke-width="0.5"/>`;
  };

  switch (nb.style) {
    case "lined": ruled(8); break;
    case "wide": ruled(11); break;
    case "handwriting": {
      for (let y = top + 6; y + 14 <= bottom; y += 22) {
        body += `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#5b8fd6" stroke-width="0.45"/>`;
        body += `<line x1="${left}" y1="${y + 7}" x2="${right}" y2="${y + 7}" stroke="#ff8fa3" stroke-width="0.35" stroke-dasharray="2 1.5"/>`;
        body += `<line x1="${left}" y1="${y + 14}" x2="${right}" y2="${y + 14}" stroke="#5b8fd6" stroke-width="0.45"/>`;
      }
      break;
    }
    case "grid":
      for (let x = left; x <= right + 0.01; x += 5) body += `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="${line}" stroke-width="0.25"/>`;
      for (let y = top; y <= bottom + 0.01; y += 5) body += `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="${line}" stroke-width="0.25"/>`;
      break;
    case "dotted":
      for (let x = left; x <= right; x += 5)
        for (let y = top; y <= bottom; y += 5) body += `<circle cx="${x}" cy="${y}" r="0.35" fill="#9ab"/>`;
      break;
    case "story": {
      const mid = top + (bottom - top) * 0.52;
      body += `<rect x="${left}" y="${top}" width="${right - left}" height="${mid - top - 6}" rx="4" fill="none" stroke="${line}" stroke-width="0.6" stroke-dasharray="3 2"/>`;
      for (let y = mid + 4; y + 12 <= bottom; y += 20) {
        body += `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#5b8fd6" stroke-width="0.4"/>`;
        body += `<line x1="${left}" y1="${y + 6}" x2="${right}" y2="${y + 6}" stroke="#ff8fa3" stroke-width="0.3" stroke-dasharray="2 1.5"/>`;
        body += `<line x1="${left}" y1="${y + 12}" x2="${right}" y2="${y + 12}" stroke="#5b8fd6" stroke-width="0.4"/>`;
      }
      break;
    }
    case "blank":
      body += `<rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}" rx="4" fill="none" stroke="#e3e0f2" stroke-width="0.5"/>`;
      break;
  }

  return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${w}" height="${h}" fill="#fff"/>
    ${nb.style === "blank" ? "" : header}
    ${body}
    <text x="${w / 2}" y="${h - 7}" font-size="5" font-family="Fredoka, sans-serif" fill="#b0acc8" text-anchor="middle">${pageNum}</text>
  </svg>`;
}

function updateNbPreview() {
  const ratio = nb.size === "letter" ? "216/279" : "210/297";
  $("#nb-cover-preview").style.aspectRatio = ratio;
  $("#nb-page-preview").style.aspectRatio = ratio;
  $("#nb-cover-preview").innerHTML = coverSVG();
  $("#nb-page-preview").innerHTML = insideSVG(1);
}

function renderNotebook() {
  $("#nb-name").value = nb.name;
  $("#nb-subject").value = nb.subject;
  makeSwatches($("#nb-colors"), COVER_COLORS, nb.color, (c) => { nb.color = c; updateNbPreview(); });
  makeChips($("#nb-patterns"), NB_PATTERNS, nb.pattern, (v) => { nb.pattern = v; updateNbPreview(); });
  makeChips($("#nb-styles"), NB_STYLES, nb.style, (v) => { nb.style = v; updateNbPreview(); });
  updateNbPreview();
}

function renderNbPicControls() {
  $("#nb-pic-controls").classList.toggle("hidden", !nb.coverImg);
  $$("#nb-pic-controls .chip").forEach((c) => c.classList.toggle("active", c.dataset.fit === nb.coverFit));
}

function setupNotebook() {
  $("#nb-name").oninput = (e) => { nb.name = e.target.value; updateNbPreview(); };
  $("#nb-subject").oninput = (e) => { nb.subject = e.target.value; updateNbPreview(); };
  $("#nb-pages").onchange = (e) => { nb.pages = +e.target.value; };
  $("#nb-size").onchange = (e) => { nb.size = e.target.value; updateNbPreview(); };

  // custom cover picture
  const picInput = $("#nb-pic-file");
  $("#nb-pic-add").onclick = () => picInput.click();
  picInput.onchange = async () => {
    const f = picInput.files[0];
    picInput.value = "";
    if (!f) return;
    try {
      nb.coverImg = await imageFileToDataURL(f, 1200);
      renderNbPicControls();
      updateNbPreview();
    } catch {
      toast("😮 Could not open that picture (try JPG or PNG)");
    }
  };
  $$("#nb-pic-controls .chip").forEach((c) => {
    c.onclick = () => { nb.coverFit = c.dataset.fit; renderNbPicControls(); updateNbPreview(); };
  });
  $("#nb-pic-remove").onclick = () => { nb.coverImg = null; renderNbPicControls(); updateNbPreview(); };
  $("#nb-print").onclick = printNotebook;
}

function printNotebook() {
  let html = `<section class="print-page">${coverSVG()}</section>`;
  for (let i = 1; i <= nb.pages; i++) html += `<section class="print-page">${insideSVG(i)}</section>`;
  printPages(html, nb.size);
}

/* =========================================================
   PRINT NUDGES  (gentle "order a printed copy" prompts aimed at grown-ups)
   Toonari.nudge.goOrder(key, where)  -> #order with that item preselected
   Toonari.nudge.tip(where, text, linkText, key, onceKey?)  -> small one-line tip, once per session
   ========================================================= */
const nudge = (() => {
  const track = (name, where, extra) => {
    const B = window.Toonari && Toonari.backend;
    if (B) B.analytics.track(name, Object.assign({ where }, extra || {}));
  };
  const closeModals = () => {
    stopReading();
    $("#preview-modal").classList.add("hidden");
    const c = $("#celebrate-modal");
    if (c) c.classList.add("hidden");
  };
  /** Land the parent on #order with `key` preselected (order.js reads `orderPreselect`). */
  function goOrder(key, where) {
    track("promo_click", where, { action: "order" });
    closeModals();
    if (typeof orderPreselect !== "undefined") orderPreselect = key || null;
    if (location.hash === "#order") route(); else location.hash = "#order";
  }
  // session flags, so a tip shows at most once per visit
  const seen = (k) => { try { return sessionStorage.getItem("toonari-nudge-" + k) === "1"; } catch { return false; } };
  const markSeen = (k) => { try { sessionStorage.setItem("toonari-nudge-" + k, "1"); } catch { /* private mode */ } };

  let tipEl = null, tipTimer = 0;
  function tip(where, text, linkText, key, once) {
    if (seen(once || where)) return;
    markSeen(once || where);
    if (!tipEl) {
      tipEl = document.createElement("div");
      tipEl.className = "nudge-tip no-print";
      tipEl.setAttribute("role", "status");
      tipEl.innerHTML = `<span class="nudge-tip-text"></span>
        <button type="button" class="nudge-tip-link"></button>
        <button type="button" class="nudge-tip-x" aria-label="Close">✖</button>`;
      tipEl.querySelector(".nudge-tip-x").onclick = () => tipEl.classList.remove("show");
      document.body.appendChild(tipEl);
    }
    tipEl.querySelector(".nudge-tip-text").textContent = text;
    const link = tipEl.querySelector(".nudge-tip-link");
    link.textContent = linkText;
    link.onclick = () => { tipEl.classList.remove("show"); goOrder(key, where); };
    // wait for the toast / print dialog to clear first
    setTimeout(() => tipEl.classList.add("show"), 600);
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => tipEl.classList.remove("show"), 12000);
    track("promo_view", where);
  }

  /* --- 🎉 book finished moment --- */
  const DONE_KEY = "toonari-celebrated"; // book ids already celebrated (UI flag only)
  const isFinished = (b) => !!(b.title || "").trim() && b.pages.filter((p) => p.img || (p.text || "").trim()).length >= 4;
  function celebrated() { try { return JSON.parse(localStorage.getItem(DONE_KEY)) || []; } catch { return []; } }
  function markCelebrated(id) {
    const list = celebrated().filter((x) => x !== id);
    list.push(id);
    try { localStorage.setItem(DONE_KEY, JSON.stringify(list.slice(-200))); } catch { /* private mode */ }
  }
  let modal = null, lastFocus = null;
  function buildModal() {
    modal = document.createElement("div");
    modal.id = "celebrate-modal";
    modal.className = "modal hidden no-print";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "celebrate-title");
    modal.innerHTML = `
      <div class="modal-box celebrate-box">
        <div class="confetti" aria-hidden="true">${"<i></i>".repeat(14)}</div>
        <button type="button" class="modal-close" aria-label="Close">✖</button>
        <div class="celebrate-emoji" aria-hidden="true">📚</div>
        <h2 id="celebrate-title">Your book is ready! 🎉</h2>
        <p class="celebrate-name" data-no-i18n></p>
        <p class="muted celebrate-sub">Saved to your shelf</p>
        <div class="celebrate-actions">
          <button type="button" class="btn btn-blue" data-c="read">📖 Read it</button>
          <button type="button" class="btn btn-green" data-c="print">🖨️ Print at home</button>
          <button type="button" class="btn btn-purple" data-c="share">📤 Share</button>
        </div>
        <div class="celebrate-parent">
          <p class="muted small"><b>For grown-ups:</b> <span>Get a real printed copy, delivered to your door</span></p>
          <button type="button" class="btn btn-pink" data-c="order">📦 Order a printed copy</button>
        </div>
      </div>`;
    const close = () => {
      modal.classList.add("hidden");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    modal.querySelector(".modal-close").onclick = close;
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.classList.contains("hidden")) close(); });
    document.body.appendChild(modal);
    return close;
  }
  let closeModal = null;
  function celebrate(b) {
    if (!isFinished(b) || celebrated().includes(b.id)) return;
    markCelebrated(b.id);
    if (!modal) closeModal = buildModal();
    modal.querySelector(".celebrate-name").textContent = `“${b.title.trim()}”`;
    const on = (c, fn) => { modal.querySelector(`[data-c="${c}"]`).onclick = fn; };
    on("read", () => { track("promo_click", "book_ready", { action: "read" }); closeModal(); openPreview(); });
    on("print", () => { track("promo_click", "book_ready", { action: "print" }); closeModal(); printBook(b); });
    on("order", () => goOrder("book:" + b.id, "book_ready"));
    const shareBtn = modal.querySelector('[data-c="share"]');
    const shareFn = window.Toonari && typeof Toonari.share === "function" ? Toonari.share : null;
    shareBtn.classList.toggle("hidden", !shareFn);
    shareBtn.onclick = () => { track("promo_click", "book_ready", { action: "share" }); if (shareFn) shareFn(); };
    lastFocus = document.activeElement;
    modal.classList.remove("hidden");
    modal.querySelector('[data-c="read"]').focus();
    track("promo_view", "book_ready");
  }

  /* --- "Order this book printed" on the last preview page --- */
  let previewViewSent = false;
  $("#preview-stage").addEventListener("click", (e) => {
    if (!e.target.closest(".nudge-preview-order")) return;
    const onShelf = loadBooks().some((x) => x.id === book.id) && !hasUnsavedWork();
    goOrder(onShelf ? "book:" + book.id : "draft", "preview_end");
  });
  function previewEndShown() {
    if (previewViewSent) return;
    previewViewSent = true;
    track("promo_view", "preview_end");
  }

  const api = { goOrder, tip, celebrate, track, previewEndShown };
  (window.Toonari = window.Toonari || {}).nudge = api;
  return api;
})();

/* =========================================================
   START
   ========================================================= */
// Work is autosaved as a draft, so just flush it when leaving.
window.addEventListener("beforeunload", () => { if (dirty) saveDraft(); });

blankCanvas();
setupTools();
setupBookButtons();
setupNotebook();
route();
