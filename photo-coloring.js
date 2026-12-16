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
const CARTOON_SIDE = 560;  // working size for the cartoon style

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
    t.oncomplete = () => { res(); if (window.TStore) TStore.putRecord("pictures", rec); };
    t.onerror = () => rej(t.error);
  });
}
async function idbDel(id) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction(IDB_STORE, "readwrite");
    t.objectStore(IDB_STORE).delete(id);
    t.oncomplete = () => { res(); if (window.TStore) TStore.delRecord("pictures", id); };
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
    // small photos are scaled up too, so every page prints sharp with the same line width
    const scale = Math.min(4, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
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

    // smaller color copy for the cartoon style (faster, and smooths away tiny texture)
    const ss = Math.min(1, CARTOON_SIDE / Math.max(w, h));
    const sw = Math.max(1, Math.round(w * ss)), sh = Math.max(1, Math.round(h * ss));
    const c2 = document.createElement("canvas");
    c2.width = sw; c2.height = sh;
    const cx2 = c2.getContext("2d");
    cx2.drawImage(c, 0, 0, sw, sh);
    const d2 = cx2.getImageData(0, 0, sw, sh).data;
    const rgbS = new Float32Array(sw * sh * 3);
    for (let i = 0, p = 0; i < sw * sh; i++, p += 4) {
      rgbS[i * 3] = d2[p]; rgbS[i * 3 + 1] = d2[p + 1]; rgbS[i * 3 + 2] = d2[p + 2];
    }
    return {
      id: "c" + Date.now() + Math.random().toString(36).slice(2, 7),
      name: file.name.replace(/\.[^.]+$/, "").slice(0, 30),
      thumb: c.toDataURL("image/jpeg", 0.6),
      gray, w, h, rgbS, sw, sh,
      style: "cartoon",
      detail: 50,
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
  return item.style === "sketch" ? makeSketchArt(item) : makeCartoonArt(item);
}

function makeSketchArt(item) {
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
   CARTOON STYLE
   1. Kuwahara filter (twice): flattens texture, keeps edges → "painted" look
   2. k-means colors: photo becomes a few flat color areas
   3. Merge similar neighbours + swallow tiny areas → simple big shapes
   4. Outline every area, upscale and smooth → bold, round cartoon lines
   Every area is closed, so tap-to-fill never leaks.
   ========================================================= */
function kuwahara(rgb, w, h, r) {
  const W = w + 1, size = W * (h + 1);
  const S = [0, 1, 2, 3, 4].map(() => new Float64Array(size));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const R = rgb[i * 3], G = rgb[i * 3 + 1], B = rgb[i * 3 + 2];
      const L = 0.299 * R + 0.587 * G + 0.114 * B;
      const v = [R, G, B, L, L * L];
      const a = (y + 1) * W + x + 1, up = y * W + x + 1, left = (y + 1) * W + x, ul = y * W + x;
      for (let k = 0; k < 5; k++) S[k][a] = v[k] + S[k][up] + S[k][left] - S[k][ul];
    }
  }
  const sum = (k, x0, y0, x1, y1) => S[k][(y1 + 1) * W + x1 + 1] - S[k][y0 * W + x1 + 1] - S[k][(y1 + 1) * W + x0] + S[k][y0 * W + x0];
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const xa = Math.max(0, x - r), xb = Math.min(w - 1, x + r);
      const ya = Math.max(0, y - r), yb = Math.min(h - 1, y + r);
      const quads = [[xa, ya, x, y], [x, ya, xb, y], [xa, y, x, yb], [x, y, xb, yb]];
      let best = Infinity, bq = quads[0], bc = 1;
      for (const q of quads) {
        const cnt = (q[2] - q[0] + 1) * (q[3] - q[1] + 1);
        const m = sum(3, q[0], q[1], q[2], q[3]) / cnt;
        const v = sum(4, q[0], q[1], q[2], q[3]) / cnt - m * m;
        if (v < best) { best = v; bq = q; bc = cnt; }
      }
      const i = (y * w + x) * 3;
      out[i] = sum(0, bq[0], bq[1], bq[2], bq[3]) / bc;
      out[i + 1] = sum(1, bq[0], bq[1], bq[2], bq[3]) / bc;
      out[i + 2] = sum(2, bq[0], bq[1], bq[2], bq[3]) / bc;
    }
  }
  return out;
}

function kmeansColors(rgb, n, k) {
  const step = Math.max(1, Math.floor(n / 20000));
  const samples = [];
  for (let i = 0; i < n; i += step) samples.push(i);
  const lum = (i) => 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2];
  const sorted = samples.slice().sort((a, b) => lum(a) - lum(b));
  const C = new Float32Array(k * 3);
  for (let j = 0; j < k; j++) {
    const p = sorted[Math.floor(((j + 0.5) / k) * sorted.length)];
    C[j * 3] = rgb[p * 3]; C[j * 3 + 1] = rgb[p * 3 + 1]; C[j * 3 + 2] = rgb[p * 3 + 2];
  }
  for (let it = 0; it < 8; it++) {
    const acc = new Float64Array(k * 4);
    for (const p of samples) {
      const j = nearestColor(C, k, rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]);
      acc[j * 4] += rgb[p * 3]; acc[j * 4 + 1] += rgb[p * 3 + 1]; acc[j * 4 + 2] += rgb[p * 3 + 2]; acc[j * 4 + 3]++;
    }
    for (let j = 0; j < k; j++) if (acc[j * 4 + 3]) {
      C[j * 3] = acc[j * 4] / acc[j * 4 + 3];
      C[j * 3 + 1] = acc[j * 4 + 1] / acc[j * 4 + 3];
      C[j * 3 + 2] = acc[j * 4 + 2] / acc[j * 4 + 3];
    }
  }
  return C;
}
function nearestColor(C, k, r, g, b) {
  let best = 0, bd = Infinity;
  for (let j = 0; j < k; j++) {
    const dr = r - C[j * 3], dg = g - C[j * 3 + 1], db = b - C[j * 3 + 2];
    const d = dr * dr + dg * dg + db * db;
    if (d < bd) { bd = d; best = j; }
  }
  return best;
}

/** Replace each label with the most common label around it (smooths edges, kills specks). */
function modeFilter(lab, w, h, r) {
  const out = new Int32Array(lab.length);
  const ids = [], cnt = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ids.length = 0; cnt.length = 0;
      for (let dy = -r; dy <= r; dy++) {
        const yy = Math.min(h - 1, Math.max(0, y + dy));
        for (let dx = -r; dx <= r; dx++) {
          const xx = Math.min(w - 1, Math.max(0, x + dx));
          const v = lab[yy * w + xx];
          const j = ids.indexOf(v);
          if (j < 0) { ids.push(v); cnt.push(1); } else cnt[j]++;
        }
      }
      let bj = 0;
      for (let j = 1; j < ids.length; j++) if (cnt[j] > cnt[bj]) bj = j;
      out[y * w + x] = ids[bj];
    }
  }
  return out;
}

function makeCartoonArt(item) {
  const { sw: w, sh: h } = item;
  const { reg } = cartoonRegions(item.rgbS, w, h, item.detail);
  const soft = regionOutlines(reg, w, h, item.w, item.h);
  const OW = item.w, OH = item.h, ON = OW * OH;
  let ink = new Uint8Array(ON);
  const cut = item.thick ? 0.12 : 0.22;
  for (let i = 0; i < ON; i++) ink[i] = soft[i] > cut ? 1 : 0;
  if (item.thick) ink = dilate(ink, OW, OH, 1);
  return inkToPNG(ink, OW, OH);
}

/** Split a small RGB picture into flat color areas.
    Returns reg (area id per pixel) and the mean color of each area (mr/mg/mb by id). */
function cartoonRegions(rgbS, w, h, det) {
  const n = w * h;

  // 1. flatten
  let sm = kuwahara(rgbS, w, h, 4);
  sm = kuwahara(sm, w, h, 3);

  // 2. few flat colors
  const k = 4 + Math.round(det / 12);           // 4..12 colors
  const C = kmeansColors(sm, n, k);
  let lab = new Int32Array(n);
  for (let i = 0; i < n; i++) lab[i] = nearestColor(C, k, sm[i * 3], sm[i * 3 + 1], sm[i * 3 + 2]);
  lab = modeFilter(lab, w, h, 1);

  // 3. connected areas
  const comp = new Int32Array(n).fill(-1);
  const size = [], mr = [], mg = [], mb = [];
  const stack = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (comp[i] >= 0) continue;
    const id = size.length, L = lab[i];
    let sp = 0, cnt = 0, sr = 0, sg = 0, sb = 0;
    stack[sp++] = i; comp[i] = id;
    while (sp) {
      const p = stack[--sp];
      cnt++; sr += sm[p * 3]; sg += sm[p * 3 + 1]; sb += sm[p * 3 + 2];
      const x = p % w;
      if (x > 0 && comp[p - 1] < 0 && lab[p - 1] === L) { comp[p - 1] = id; stack[sp++] = p - 1; }
      if (x < w - 1 && comp[p + 1] < 0 && lab[p + 1] === L) { comp[p + 1] = id; stack[sp++] = p + 1; }
      if (p >= w && comp[p - w] < 0 && lab[p - w] === L) { comp[p - w] = id; stack[sp++] = p - w; }
      if (p + w < n && comp[p + w] < 0 && lab[p + w] === L) { comp[p + w] = id; stack[sp++] = p + w; }
    }
    size.push(cnt); mr.push(sr / cnt); mg.push(sg / cnt); mb.push(sb / cnt);
  }
  const N = size.length;
  const parent = new Int32Array(N);
  for (let i = 0; i < N; i++) parent[i] = i;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const union = (a, b) => {
    if (size[a] < size[b]) [a, b] = [b, a];
    const t = size[a] + size[b];
    mr[a] = (mr[a] * size[a] + mr[b] * size[b]) / t;
    mg[a] = (mg[a] * size[a] + mg[b] * size[b]) / t;
    mb[a] = (mb[a] * size[a] + mb[b] * size[b]) / t;
    size[a] = t; parent[b] = a;
  };
  const dist = (a, b) => Math.hypot(mr[a] - mr[b], mg[a] - mg[b], mb[a] - mb[b]);

  // neighbour pairs
  const seenPair = new Set(), pairs = [];
  const addPair = (a, b) => {
    if (a === b) return;
    const key = a < b ? a * N + b : b * N + a;
    if (seenPair.has(key)) return;
    seenPair.add(key); pairs.push([a, b]);
  };
  for (let i = 0; i < n; i++) {
    if (i % w < w - 1) addPair(comp[i], comp[i + 1]);
    if (i + w < n) addPair(comp[i], comp[i + w]);
  }
  pairs.sort((p, q) => dist(p[0], p[1]) - dist(q[0], q[1]));

  // merge look-alike neighbours
  const D = 40 - det * 0.25; // 40..15
  for (const [a, b] of pairs) {
    const ra = find(a), rb = find(b);
    if (ra !== rb && dist(ra, rb) < D) union(ra, rb);
  }
  // swallow tiny areas into their most similar neighbour
  const minArea = Math.max(20, Math.round(n * (0.004 - det * 0.000034))); // ~0.4% .. 0.06% of the picture
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const [a, b] of pairs) {
      const ra = find(a), rb = find(b);
      if (ra !== rb && (size[ra] < minArea || size[rb] < minArea)) { union(ra, rb); changed = true; }
    }
    if (!changed) break;
  }
  // swallow thin slivers (avg. width under ~3px) – they would print as double/thick lines
  for (let pass = 0; pass < 3; pass++) {
    const perim = new Float64Array(N);
    for (let i = 0; i < n; i++) {
      const r = find(comp[i]), x = i % w;
      if ((x < w - 1 && find(comp[i + 1]) !== r) || (x > 0 && find(comp[i - 1]) !== r) ||
          (i + w < n && find(comp[i + w]) !== r) || (i >= w && find(comp[i - w]) !== r)) perim[r]++;
    }
    let changed = false;
    for (const [a, b] of pairs) {
      const ra = find(a), rb = find(b);
      if (ra === rb) continue;
      if (size[ra] < perim[ra] * 3 || size[rb] < perim[rb] * 3) { union(ra, rb); changed = true; }
    }
    if (!changed) break;
  }
  let reg = new Int32Array(n);
  for (let i = 0; i < n; i++) reg[i] = find(comp[i]);
  reg = modeFilter(reg, w, h, 2); // round off jaggy borders
  return { reg, mr, mg, mb };
}

/** Soft outline strength (0..1) between areas, scaled up to OW x OH. */
function regionOutlines(reg, w, h, OW, OH) {
  const n = w * h;
  const edge = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % w;
    if ((x < w - 1 && reg[i] !== reg[i + 1]) || (i + w < n && reg[i] !== reg[i + w])) edge[i] = 1;
  }
  const ON = OW * OH;
  const up = new Float32Array(ON);
  for (let y = 0; y < OH; y++) {
    const fy = Math.min(h - 1, ((y + 0.5) * h) / OH - 0.5);
    const y0 = Math.max(0, Math.floor(fy)), y1 = Math.min(h - 1, y0 + 1), ty = Math.max(0, fy - y0);
    for (let x = 0; x < OW; x++) {
      const fx = Math.min(w - 1, ((x + 0.5) * w) / OW - 0.5);
      const x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(w - 1, x0 + 1), tx = Math.max(0, fx - x0);
      const a = edge[y0 * w + x0] * (1 - tx) + edge[y0 * w + x1] * tx;
      const b = edge[y1 * w + x0] * (1 - tx) + edge[y1 * w + x1] * tx;
      up[y * OW + x] = a * (1 - ty) + b * ty;
    }
  }
  return blur(up, OW, OH, 1);
}

/** Black ink mask → PNG (with a frame around the page). */
function inkToPNG(ink, w, h) {
  const f = 3;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const cx = c.getContext("2d");
  const img = cx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = i * 4;
    const v = ink[i] || x < f || y < f || x >= w - f || y >= h - f ? 0 : 255;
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
        <img class="cm-orig" alt="${escapeHtml(t("Original photo"))}" decoding="async" />
        <div class="cm-arrow">➜</div>
        <img class="cm-lines" alt="${escapeHtml(t("Coloring page"))}" decoding="async" />
      </div>
      <div class="cm-controls">
        <label>Page name<input type="text" maxlength="30" class="cm-name" /></label>
        <div class="chip-row cm-style">
          <button class="chip" data-style="cartoon">🎨 Cartoon</button>
          <button class="chip" data-style="sketch">✏️ Sketch</button>
        </div>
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
    el.querySelectorAll(".cm-style .chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.style === it.style);
      chip.onclick = () => {
        it.style = chip.dataset.style;
        el.querySelectorAll(".cm-style .chip").forEach((c) => c.classList.toggle("active", c === chip));
        redo();
      };
    });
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
  // SVG text is not translated by i18n.js: Arabic pages get Arabic words here
  const ar = typeof LANG !== "undefined" && LANG === "ar";
  const top = ar ? (kid || "") : kid ? `${kid}'s` : "My";
  const fs1 = Math.min(34, Math.floor(330 / Math.max(4, top.length)));
  const font = ar ? "'Baloo Bhaijaan 2', Tahoma, sans-serif" : "Fredoka, sans-serif";
  const deco = [starPts(30, 40, 14), starPts(180, 46, 11), heart(40, 250, 13), heart(172, 255, 11), starPts(105, 255, 9), starPts(22, 150, 8), starPts(190, 150, 8)].join("");
  return `<section class="print-page">
    <svg viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y="8" width="194" height="281" rx="10" fill="none" stroke="#2d2a4a" stroke-width="1.2" stroke-dasharray="4 3"/>
      <g fill="#fff" stroke="#2d2a4a" stroke-width="1.2" stroke-linejoin="round">${deco}</g>
      <g font-family="${font}" font-weight="700" text-anchor="middle" fill="#fff" stroke="#2d2a4a" stroke-width="1.1" stroke-linejoin="round">
        <text x="105" y="${ar ? 120 : 110}" font-size="${ar ? 34 : fs1}">${ar ? "كتاب" : escapeHtml(top)}</text>
        <text x="105" y="${ar ? 160 : 150}" font-size="${ar ? 34 : 30}">${ar ? "التلوين" : "Coloring"}</text>
        ${ar ? (top ? `<text x="105" y="198" font-size="${Math.min(30, fs1)}">${escapeHtml(top)}</text>` : "") : `<text x="105" y="185" font-size="30">Book</text>`}
      </g>
      ${from ? `<text x="105" y="222" font-family="${font}" font-size="9" text-anchor="middle" fill="#2d2a4a">${ar ? `صُنع بحب من ${escapeHtml(from)} ♥` : `Made with love by ${escapeHtml(from)} ♥`}</text>` : ""}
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
  printPages(html, $("#cm-size").value).then(() => {
    if (window.Toonari && Toonari.nudge) Toonari.nudge.tip("photo_print", "Make a whole coloring book and get it printed", "📦 Order", "photos", "coloring_tip");
  });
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

  const cv = rasterCanvas;
  rasterCanvas.addEventListener("click", (e) => {
    if (cv !== rasterCanvas) return;
    const r = rasterCanvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * w);
    const y = Math.floor(((e.clientY - r.top) / r.height) * h);
    if (rasterFill(x, y, colorPick)) {
      clearTimeout(rasterSaveTimer);
      rasterSaveTimer = setTimeout(() => {
        rasterSaveTimer = null;
        rec.colored = cv.toDataURL("image/png");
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
  clearTimeout(rasterSaveTimer); // a pending save would bring the old colors back
  rasterSaveTimer = null;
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
