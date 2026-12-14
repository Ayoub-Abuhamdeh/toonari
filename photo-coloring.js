/* =========================================================
   Toonari – Photo Coloring Book
   Turns uploaded photos into black & white line art, right
   in the browser (photos never leave the device). Pages can
   be printed as a coloring book with a cover, or saved to
   "My Pictures" (IndexedDB) and colored on screen.
   Loaded after app.js and coloring.js.
   ========================================================= */

const MAX_SIDE = 1000;      // working size for line art
const MAX_PHOTOS = 30;

/* ---------------- IndexedDB (big images do not fit in localStorage) ---------------- */
const IDB_NAME = "toonari";
const IDB_STORE = "customPages";

function idb() {
  return (idb._p ||= new Promise((res, rej) => {
    const r = indexedDB.open(IDB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(IDB_STORE, { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
async function idbAll() {
  const db = await idb();
  return new Promise((res, rej) => {
    const q = db.transaction(IDB_STORE).objectStore(IDB_STORE).getAll();
    q.onsuccess = () => res(q.result.sort((a, b) => a.created - b.created));
    q.onerror = () => rej(q.error);
  });
}
async function idbPut(rec) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction(IDB_STORE, "readwrite");
    t.objectStore(IDB_STORE).put(rec);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}
async function idbDel(id) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction(IDB_STORE, "readwrite");
    t.objectStore(IDB_STORE).delete(id);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}

/* ---------------- image helpers ---------------- */
function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

async function fileToItem(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const cx = c.getContext("2d");
    cx.fillStyle = "#fff";
    cx.fillRect(0, 0, w, h);
    cx.drawImage(img, 0, 0, w, h);
    const d = cx.getImageData(0, 0, w, h).data;
    const gray = new Float32Array(w * h);
    for (let i = 0, p = 0; i < gray.length; i++, p += 4) gray[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
    return {
      id: "c" + Date.now() + Math.random().toString(36).slice(2, 7),
      name: file.name.replace(/\.[^.]+$/, "").slice(0, 30),
      thumb: c.toDataURL("image/jpeg", 0.6),
      gray, w, h,
      detail: 60,
      thick: true,
      lines: null,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* --- box blur (two passes ≈ gaussian) --- */
function blurPass(src, dst, w, h, r, horizontal) {
  const d = 2 * r + 1;
  const len = horizontal ? w : h, lines = horizontal ? h : w;
  const step = horizontal ? 1 : w, lineStep = horizontal ? w : 1;
  for (let l = 0; l < lines; l++) {
    const o = l * lineStep;
    const at = (k) => src[o + Math.min(len - 1, Math.max(0, k)) * step];
    let s = 0;
    for (let k = -r; k <= r; k++) s += at(k);
    for (let k = 0; k < len; k++) {
      dst[o + k * step] = s / d;
      s += at(k + r + 1) - at(k - r);
    }
  }
}
function blur(src, w, h, r) {
  const a = Float32Array.from(src), b = new Float32Array(w * h);
  for (let p = 0; p < 2; p++) {
    blurPass(a, b, w, h, r, true);
    blurPass(b, a, w, h, r, false);
  }
  return a;
}

/**
 * Photo → line art with a "difference of blurs" edge finder:
 * a pixel becomes ink when it is darker than its neighborhood.
 * Works the same in bright and dark areas (no black blobs).
 * Then remove small specks and optionally thicken lines.
 * Returns a PNG data URL of black lines on white.
 */
function makeLineArt(item) {
  const { gray, w, h } = item;
  const n = w * h;
  const R = Math.max(3, Math.round(Math.max(w, h) / 200));
  const small = blur(gray, w, h, 1);
  const big = blur(gray, w, h, R);

  // detail 0..100 → threshold: more detail = lower threshold = more lines
  const T = 0.16 - item.detail * 0.0013;
  const ink = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const diff = (big[i] - small[i]) / (big[i] + 40); // relative darkness vs surroundings
    ink[i] = diff > T ? 1 : 0;
  }

  // remove specks: connected groups smaller than minArea
  const minArea = Math.max(8, Math.round(n / (item.detail > 70 ? 40000 : 15000)));
  const seen = new Uint8Array(n);
  const stack = [], group = [];
  for (let i = 0; i < n; i++) {
    if (!ink[i] || seen[i]) continue;
    stack.length = 0; group.length = 0;
    stack.push(i); seen[i] = 1;
    while (stack.length) {
      const p = stack.pop();
      group.push(p);
      const x = p % w, y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (ink[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
      }
    }
    if (group.length < minArea) for (const p of group) ink[p] = 0;
  }

  // thicken lines (helps closed shapes for tap-to-fill and looks bolder on paper)
  let out = ink;
  if (item.thick) {
    out = new Uint8Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (ink[i] || (x > 0 && ink[i - 1]) || (x < w - 1 && ink[i + 1]) || (y > 0 && ink[i - w]) || (y < h - 1 && ink[i + w])) out[i] = 1;
    }
  }

  // frame around the page: closes shapes at the edges and looks nice printed
  const f = 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < f || y < f || x >= w - f || y >= h - f) out[y * w + x] = 1;
  }

  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const cx = c.getContext("2d");
  const img = cx.createImageData(w, h);
  const d = img.data;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const v = out[i] ? 0 : 255;
    d[p] = d[p + 1] = d[p + 2] = v;
    d[p + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

/* =========================================================
   MAKER (upload screen)
   ========================================================= */
let makerItems = [];

function openCustomMaker() {
  activePage = null;
  activeCustom = null;
  $("#color-gallery-wrap").classList.add("hidden");
  $("#color-editor").classList.add("hidden");
  $("#custom-maker").classList.remove("hidden");
  renderMakerList();
  window.scrollTo(0, 0);
}

async function addFiles(files) {
  const list = [...files].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name));
  if (!list.length) return toast("Please pick photo files 📷");
  const room = MAX_PHOTOS - makerItems.length;
  if (room <= 0) return toast(`Max ${MAX_PHOTOS} photos per book`);
  if (list.length > room) toast(`Only the first ${room} photos were added`);
  $("#cm-busy").classList.remove("hidden");
  let failed = 0;
  for (const f of list.slice(0, room)) {
    try {
      const item = await fileToItem(f);
      item.lines = makeLineArt(item);
      makerItems.push(item);
      renderMakerList();
      await new Promise((r) => setTimeout(r, 0)); // let the page breathe
    } catch {
      failed++;
    }
  }
  $("#cm-busy").classList.add("hidden");
  if (failed) toast(`😮 ${failed} photo(s) could not be read (try JPG or PNG)`);
}

function renderMakerList() {
  const box = $("#cm-list");
  box.innerHTML = "";
  $("#cm-empty").classList.toggle("hidden", makerItems.length > 0);
  $("#cm-actions").classList.toggle("hidden", makerItems.length === 0);
  $("#cm-count").textContent = makerItems.length ? `${makerItems.length} page${makerItems.length > 1 ? "s" : ""}` : "";

  makerItems.forEach((it, idx) => {
    const el = document.createElement("div");
    el.className = "cm-item";
    el.innerHTML = `
      <div class="cm-pics">
        <img class="cm-orig" alt="Original photo" />
        <div class="cm-arrow">➜</div>
        <img class="cm-lines" alt="Coloring page" />
      </div>
      <div class="cm-controls">
        <label>Page name<input type="text" maxlength="30" class="cm-name" /></label>
        <label class="cm-slider">Lines: <span class="cm-dv"></span>
          <input type="range" min="0" max="100" class="cm-detail" />
        </label>
        <label class="cm-check"><input type="checkbox" class="cm-thick" /> Thick lines</label>
        <div class="cm-btns">
          <button class="btn btn-ghost btn-small cm-up" title="Move up">⬆️</button>
          <button class="btn btn-ghost btn-small cm-down" title="Move down">⬇️</button>
          <button class="btn btn-red btn-small cm-del">🗑️ Remove</button>
        </div>
      </div>`;
    el.querySelector(".cm-orig").src = it.thumb;
    const linesImg = el.querySelector(".cm-lines");
    linesImg.src = it.lines;
    const name = el.querySelector(".cm-name");
    name.value = it.name;
    name.oninput = () => { it.name = name.value; };
    const dv = el.querySelector(".cm-dv");
    const detailLabel = (v) => (v < 34 ? "few" : v < 67 ? "medium" : "lots");
    const slider = el.querySelector(".cm-detail");
    slider.value = it.detail;
    dv.textContent = detailLabel(it.detail);
    let t;
    const redo = () => {
      clearTimeout(t);
      t = setTimeout(() => { it.lines = makeLineArt(it); linesImg.src = it.lines; }, 120);
    };
    slider.oninput = () => { it.detail = +slider.value; dv.textContent = detailLabel(it.detail); redo(); };
    const thick = el.querySelector(".cm-thick");
    thick.checked = it.thick;
    thick.onchange = () => { it.thick = thick.checked; redo(); };
    el.querySelector(".cm-del").onclick = () => { makerItems.splice(idx, 1); renderMakerList(); };
    el.querySelector(".cm-up").onclick = () => moveItem(idx, -1);
    el.querySelector(".cm-down").onclick = () => moveItem(idx, 1);
    box.appendChild(el);
  });
}

function moveItem(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= makerItems.length) return;
  [makerItems[i], makerItems[j]] = [makerItems[j], makerItems[i]];
  renderMakerList();
}

/* --- printed book --- */
function coverHTML(kid, from) {
  const top = kid ? `${kid}'s` : "My";
  const fs1 = Math.min(34, Math.floor(330 / Math.max(4, top.length)));
  const deco = [starPts(30, 40, 14), starPts(180, 46, 11), heart(40, 250, 13), heart(172, 255, 11), starPts(105, 255, 9), starPts(22, 150, 8), starPts(190, 150, 8)].join("");
  return `<section class="print-page">
    <svg viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y="8" width="194" height="281" rx="10" fill="none" stroke="#2d2a4a" stroke-width="1.2" stroke-dasharray="4 3"/>
      <g fill="#fff" stroke="#2d2a4a" stroke-width="1.2" stroke-linejoin="round">${deco}</g>
      <g font-family="Fredoka, sans-serif" font-weight="700" text-anchor="middle" fill="#fff" stroke="#2d2a4a" stroke-width="1.1" stroke-linejoin="round">
        <text x="105" y="110" font-size="${fs1}">${escapeHtml(top)}</text>
        <text x="105" y="150" font-size="30">Coloring</text>
        <text x="105" y="185" font-size="30">Book</text>
      </g>
      ${from ? `<text x="105" y="222" font-family="Fredoka, sans-serif" font-size="9" text-anchor="middle" fill="#2d2a4a">Made with love by ${escapeHtml(from)} ♥</text>` : ""}
    </svg></section>`;
}

function photoPageHTML(src, name) {
  return `<section class="print-page print-coloring">
      ${name ? `<div class="pcol-title">${escapeHtml(name)}</div>` : ""}
      <img class="pcol-img" src="${src}" alt="" />
      <div class="pcol-name">Colored by: ______________________</div>
    </section>`;
}

function printMakerBook() {
  if (!makerItems.length) return toast("Add some photos first 📷");
  const kid = $("#cm-kid").value.trim();
  const from = $("#cm-from").value.trim();
  const html = coverHTML(kid, from) + makerItems.map((it) => photoPageHTML(it.lines, it.name)).join("");
  printPages(html, $("#cm-size").value);
}

async function saveMakerToPictures() {
  if (!makerItems.length) return toast("Add some photos first 📷");
  try {
    const base = Date.now();
    for (let i = 0; i < makerItems.length; i++) {
      const it = makerItems[i];
      await idbPut({ id: it.id, name: it.name || "My picture", lines: it.lines, colored: null, created: base + i });
    }
    toast(`🖍️ ${makerItems.length} page(s) saved to My Pictures!`);
    makerItems = [];
    renderColoring();
  } catch {
    toast("😮 Could not save. Is storage full?");
  }
}

/* =========================================================
   MY PICTURES gallery + on-screen coloring
   ========================================================= */
async function renderCustomGallery() {
  const wrap = $("#custom-gallery-wrap");
  const gal = $("#custom-gallery");
  let recs = [];
  try { recs = await idbAll(); } catch { /* IndexedDB unavailable (private mode) */ }
  wrap.classList.toggle("hidden", recs.length === 0);
  gal.innerHTML = "";
  recs.forEach((rec) => {
    const card = document.createElement("div");
    card.className = "color-card";
    card.innerHTML = `<img alt="" /><div class="color-card-name"></div><button class="cc-del" title="Delete">✖</button>`;
    card.querySelector("img").src = rec.colored || rec.lines;
    card.querySelector(".color-card-name").textContent = "📸 " + rec.name;
    card.onclick = () => openCustomPage(rec);
    card.querySelector(".cc-del").onclick = async (e) => {
      e.stopPropagation();
      if (!confirm(`Delete "${rec.name}"?`)) return;
      await idbDel(rec.id);
      renderCustomGallery();
    };
    gal.appendChild(card);
  });
}

let rasterCanvas = null, rasterCtx = null, rasterMask = null, rasterWall = null, rasterSaveTimer = null;
const GAP = 2; // lines are grown by this many px when filling, so small gaps don't leak

/** Square dilation of a 0/1 mask by radius r (separable). */
function dilate(mask, w, h, r) {
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) {
      if (!mask[o + x]) continue;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) tmp[o + k] = 1;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (!tmp[y * w + x]) continue;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) out[k * w + x] = 1;
    }
  }
  return out;
}

async function openCustomPage(rec) {
  activePage = null;
  activeCustom = rec;
  $("#color-gallery-wrap").classList.add("hidden");
  $("#custom-maker").classList.add("hidden");
  $("#color-editor").classList.remove("hidden");
  $("#color-page-name").textContent = "📸 " + rec.name;
  await drawRasterStage();
  window.scrollTo(0, 0);
}

async function drawRasterStage() {
  const rec = activeCustom;
  const lines = await loadImage(rec.lines);
  const w = lines.naturalWidth, h = lines.naturalHeight;
  rasterCanvas = document.createElement("canvas");
  rasterCanvas.width = w; rasterCanvas.height = h;
  rasterCanvas.className = "raster-stage";
  rasterCtx = rasterCanvas.getContext("2d", { willReadFrequently: true });

  // mask of line pixels (never filled)
  rasterCtx.drawImage(lines, 0, 0);
  const d = rasterCtx.getImageData(0, 0, w, h).data;
  rasterMask = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < rasterMask.length; i++, p += 4) rasterMask[i] = d[p] < 128 ? 1 : 0;
  rasterWall = dilate(rasterMask, w, h, GAP);

  if (rec.colored) rasterCtx.drawImage(await loadImage(rec.colored), 0, 0);

  rasterCanvas.addEventListener("click", (e) => {
    const r = rasterCanvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * w);
    const y = Math.floor(((e.clientY - r.top) / r.height) * h);
    if (rasterFill(x, y, colorPick)) {
      clearTimeout(rasterSaveTimer);
      rasterSaveTimer = setTimeout(() => {
        rec.colored = rasterCanvas.toDataURL("image/png");
        idbPut(rec).catch(() => toast("😮 Could not save colors"));
      }, 300);
    }
  });
  const stage = $("#color-stage");
  stage.innerHTML = "";
  stage.appendChild(rasterCanvas);
}

/**
 * Flood fill an area bounded by line pixels. The walls are the lines grown
 * by GAP px so small gaps in photo lines don't leak; afterwards the color is
 * grown back into that band so no white edge is left. Returns true if changed.
 */
function rasterFill(x, y, hex) {
  const w = rasterCanvas.width, h = rasterCanvas.height;
  if (x < 0 || y < 0 || x >= w || y >= h) return false;
  let start = y * w + x;
  if (rasterMask[start]) return false; // tapped a line
  if (rasterWall[start]) {
    // tapped inside the thin band near a line: find a nearby open pixel
    let found = -1;
    for (let rad = 1; rad <= GAP + 2 && found < 0; rad++) {
      for (let dy = -rad; dy <= rad && found < 0; dy++) for (let dx = -rad; dx <= rad; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (!rasterWall[ny * w + nx]) { found = ny * w + nx; break; }
      }
    }
    if (found < 0) return false;
    start = found;
  }
  const img = rasterCtx.getImageData(0, 0, w, h);
  const d = img.data;
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const s4 = start * 4;
  const tr = d[s4], tg = d[s4 + 1], tb = d[s4 + 2];
  if (tr === r && tg === g && tb === b) return false;
  const same = (p) => !rasterWall[p] && d[p * 4] === tr && d[p * 4 + 1] === tg && d[p * 4 + 2] === tb;
  const painted = new Uint8Array(w * h);
  const paint = (q) => { const q4 = q * 4; d[q4] = r; d[q4 + 1] = g; d[q4 + 2] = b; d[q4 + 3] = 255; painted[q] = 1; };
  const stack = [start];
  while (stack.length) {
    const p = stack.pop();
    if (!same(p)) continue;
    let lx = p % w, rx = lx;
    const row = p - lx;
    while (lx > 0 && same(row + lx - 1)) lx--;
    while (rx < w - 1 && same(row + rx + 1)) rx++;
    for (let xx = lx; xx <= rx; xx++) {
      const q = row + xx;
      paint(q);
      if (row >= w && same(q - w)) stack.push(q - w);
      if (row + w < w * h && same(q + w)) stack.push(q + w);
    }
  }
  // grow color into the band next to the lines (GAP + 1 steps)
  let frontier = [];
  for (let i = 0; i < painted.length; i++) if (painted[i]) frontier.push(i);
  for (let step = 0; step <= GAP; step++) {
    const next = [];
    for (const p of frontier) {
      const px = p % w;
      const nb = [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w];
      for (const q of nb) {
        if (q < 0 || q >= w * h || painted[q] || rasterMask[q] || !rasterWall[q]) continue;
        paint(q);
        next.push(q);
      }
    }
    frontier = next;
  }
  rasterCtx.putImageData(img, 0, 0);
  return true;
}

function customReset() {
  activeCustom.colored = null;
  idbPut(activeCustom).catch(() => {});
  drawRasterStage();
}

function customPrintHTML(rec, withColors) {
  return photoPageHTML(withColors && rec.colored ? rec.colored : rec.lines, rec.name);
}

/** Fit the (colored) picture onto a white 800×560 book page. */
async function customToBookImage(rec) {
  const img = await loadImage(rec.colored || rec.lines);
  const c = document.createElement("canvas");
  c.width = 800; c.height = 560;
  const cx = c.getContext("2d");
  cx.fillStyle = "#fff";
  cx.fillRect(0, 0, 800, 560);
  const s = Math.min(800 / img.naturalWidth, 560 / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  cx.drawImage(img, (800 - w) / 2, (560 - h) / 2, w, h);
  return c.toDataURL("image/jpeg", 0.85);
}

/* ---------------- wiring ---------------- */
function setupPhotoColoring() {
  $("#custom-open").onclick = openCustomMaker;
  $("#cm-back").onclick = renderColoring;
  const input = $("#cm-file");
  input.onchange = () => { addFiles(input.files); input.value = ""; };
  const drop = $("#cm-drop");
  drop.onclick = () => input.click();
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => {
    e.preventDefault();
    drop.classList.remove("over");
    addFiles(e.dataTransfer.files);
  });
  $("#cm-print").onclick = printMakerBook;
  $("#cm-save").onclick = saveMakerToPictures;
}

setupPhotoColoring();
if (location.hash === "#coloring") renderCustomGallery();
