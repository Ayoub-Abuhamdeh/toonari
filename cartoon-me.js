/* =========================================================
   Toonari – ✨ Cartoon Me
   Turns a photo into a colorful cartoon picture, right in the
   browser (the photo never leaves the device). Uses the flat
   color areas from photo-coloring.js, then paints them with a
   style and draws soft ink outlines on top.
   ========================================================= */
const CARTOON_OUT = 900;               // longest side of the finished picture
const CARTOON_LAST_KEY = "toonari-cartoon-last";

const CT_STYLES = {
  // levels = shading steps, sat = color boost, white = pastel wash, ink = line color, line = line strength
  cartoon: { levels: 5, sat: 1.3, white: 0, ink: [43, 35, 64], line: 1 },
  pastel:  { levels: 5, sat: 0.9, white: 0.35, ink: [110, 92, 140], line: 0.75 },
  comic:   { levels: 3, sat: 1.6, white: 0, ink: [15, 12, 22], line: 1.3, dots: true },
};
const ct = { file: null, img: null, style: "cartoon", detail: 60, result: null, busy: false };

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb(h, s, l) {
  if (!s) return [l * 255, l * 255, l * 255];
  const f = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
}

const smooth01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Soft shading steps: light snaps to a few levels, with a smooth edge between them. */
function stepLight(l, levels) {
  const v = l * levels, f = Math.floor(v), frac = v - f;
  const k = smooth01(0.42, 0.58, frac);
  return Math.min(1, (f + k + 0.15) / levels);
}

/** Make the cartoon picture. Returns a JPEG data URL.
    1) smooth the photo into flat paint (Kuwahara), 2) snap light into a few
    soft steps and boost colors, 3) ink the lines found in the photo. */
function cartoonize(img, styleName, detail) {
  const S = CT_STYLES[styleName] || CT_STYLES.cartoon;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const os = Math.min(2, CARTOON_OUT / Math.max(iw, ih));
  const OW = Math.max(1, Math.round(iw * os)), OH = Math.max(1, Math.round(ih * os)), ON = OW * OH;

  // full-size copy (for lines)
  const oc = document.createElement("canvas");
  oc.width = OW; oc.height = OH;
  const ox = oc.getContext("2d");
  ox.fillStyle = "#fff";
  ox.fillRect(0, 0, OW, OH);
  ox.imageSmoothingQuality = "high";
  ox.drawImage(img, 0, 0, OW, OH);
  const full = ox.getImageData(0, 0, OW, OH).data;
  const gray = new Float32Array(ON);
  for (let i = 0, p = 0; i < ON; i++, p += 4) gray[i] = 0.299 * full[p] + 0.587 * full[p + 1] + 0.114 * full[p + 2];

  // smaller copy (for paint)
  const ws = Math.min(1, 600 / Math.max(OW, OH));
  const w = Math.max(1, Math.round(OW * ws)), h = Math.max(1, Math.round(OH * ws));
  const wc = document.createElement("canvas");
  wc.width = w; wc.height = h;
  const wx = wc.getContext("2d");
  wx.drawImage(oc, 0, 0, w, h);
  const d = wx.getImageData(0, 0, w, h);
  let rgb = new Float32Array(w * h * 3);
  for (let i = 0, p = 0; i < w * h; i++, p += 4) { rgb[i * 3] = d.data[p]; rgb[i * 3 + 1] = d.data[p + 1]; rgb[i * 3 + 2] = d.data[p + 2]; }
  const kr = detail > 70 ? 2 : detail > 40 ? 3 : 4;
  rgb = kuwahara(rgb, w, h, kr);
  rgb = kuwahara(rgb, w, h, Math.max(2, kr - 1));

  for (let i = 0, p = 0; i < w * h; i++, p += 4) {
    let [hh, ss, ll] = rgbToHsl(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
    ss = Math.min(1, ss * S.sat);
    ll = stepLight(ll, S.levels);
    let [R, G, B] = hslToRgb(hh, ss, ll);
    if (S.white) { R += (255 - R) * S.white; G += (255 - G) * S.white; B += (255 - B) * S.white; }
    d.data[p] = R; d.data[p + 1] = G; d.data[p + 2] = B; d.data[p + 3] = 255;
  }
  wx.putImageData(d, 0, 0);

  // paint, scaled up smoothly
  ox.imageSmoothingEnabled = true;
  ox.drawImage(wc, 0, 0, OW, OH);
  const out = ox.getImageData(0, 0, OW, OH);

  // lines: places darker than their surroundings (eyes, mouth, outlines)
  const R1 = Math.max(1, Math.round(Math.max(OW, OH) / 700));
  const R2 = Math.max(3, Math.round(Math.max(OW, OH) / 160));
  const small = blur(gray, OW, OH, R1), big = blur(gray, OW, OH, R2);
  const T = 0.11 - detail * 0.0007; // more detail = more lines
  const [ir, ig, ib] = S.ink;
  const step = Math.max(6, Math.round(OW / 110));
  for (let y = 0, i = 0; y < OH; y++) {
    for (let x = 0; x < OW; x++, i++) {
      const p = i * 4;
      if (S.dots) {
        const luma = 0.299 * out.data[p] + 0.587 * out.data[p + 1] + 0.114 * out.data[p + 2];
        if (luma < 140) {
          const cx = (Math.floor(x / step) + 0.5) * step, cy = (Math.floor(y / step) + 0.5) * step;
          const r = step * (0.18 + (140 - luma) / 500);
          if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) { out.data[p] *= 0.72; out.data[p + 1] *= 0.72; out.data[p + 2] *= 0.72; }
        }
      }
      const diff = (big[i] - small[i]) / (big[i] + 40);
      const a = Math.min(1, smooth01(T, T * 2.2, diff) * S.line);
      if (a > 0) {
        out.data[p] += (ir - out.data[p]) * a;
        out.data[p + 1] += (ig - out.data[p + 1]) * a;
        out.data[p + 2] += (ib - out.data[p + 2]) * a;
      }
    }
  }
  ox.putImageData(out, 0, 0);
  return oc.toDataURL("image/jpeg", 0.9);
}

/* ---------------- page ---------------- */
async function ctLoadFile(file) {
  if (!file || !file.type.startsWith("image/")) return toast("Please pick photo files 📷");
  const url = URL.createObjectURL(file);
  try {
    ct.img = await loadImage(url);
    ct.file = file;
    $("#ct-before").src = url; // keep the URL alive while shown
    ctRun();
  } catch {
    URL.revokeObjectURL(url);
    toast("😮 Could not open that picture (try JPG or PNG)");
  }
}

function ctRun() {
  if (!ct.img || ct.busy) return;
  ct.busy = true;
  $("#ct-busy").classList.remove("hidden");
  setTimeout(() => {
    try {
      ct.result = cartoonize(ct.img, ct.style, ct.detail);
      $("#ct-after").src = ct.result;
      try { localStorage.setItem(CARTOON_LAST_KEY, ct.result); } catch { /* storage full: skip */ }
    } catch {
      toast("😮 Could not open that picture (try JPG or PNG)");
    }
    ct.busy = false;
    $("#ct-busy").classList.add("hidden");
    ctPaint();
  }, 30);
}

function ctPaint() {
  const has = !!ct.result;
  $("#ct-empty").classList.toggle("hidden", has);
  $("#ct-compare").classList.toggle("hidden", !has);
  $("#ct-actions").classList.toggle("hidden", !has);
}

/** Fit a picture into a white 800x560 book page. */
function ctToBookPage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 800; c.height = 560;
      const cx = c.getContext("2d");
      cx.fillStyle = "#fff";
      cx.fillRect(0, 0, 800, 560);
      const s = Math.min(760 / img.width, 520 / img.height);
      const w = img.width * s, h = img.height * s;
      cx.drawImage(img, (800 - w) / 2, (560 - h) / 2, w, h);
      res(c.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = rej;
    img.src = src;
  });
}

function setupCartoonMe() {
  const drop = $("#ct-drop"), input = $("#ct-file");
  drop.onclick = () => input.click();
  drop.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } };
  input.onchange = () => { ctLoadFile(input.files[0]); input.value = ""; };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); ctLoadFile(e.dataTransfer.files[0]); };

  makeChips($("#ct-style"), [["cartoon", "🎨 Cartoon"], ["pastel", "🌸 Pastel"], ["comic", "💥 Comic"]], ct.style,
    (v) => { ct.style = v; ctRun(); });
  $("#ct-detail").value = ct.detail;
  $("#ct-detail").onchange = (e) => { ct.detail = +e.target.value; ctRun(); };

  $("#ct-download").onclick = () => {
    const a = document.createElement("a");
    a.href = ct.result;
    a.download = "toonari-cartoon.jpg";
    a.click();
  };
  $("#ct-cover").onclick = () => {
    book.coverImg = ct.result;
    book.coverFit = "full";
    markDirty(); saveDraft();
    current = -1;
    location.hash = "#book";
    toast("🖼️ Cover picture set!");
  };
  $("#ct-page").onclick = async () => {
    const img = await ctToBookPage(ct.result);
    let i = book.pages.findIndex((p) => !p.img && !p.text);
    if (i < 0) {
      if (book.pages.length >= 40) return toast("Wow! 40 pages is the max.");
      book.pages.push({ img: null, text: "" });
      i = book.pages.length - 1;
    }
    book.pages[i].img = img;
    markDirty(); saveDraft();
    current = i;
    location.hash = "#book";
    toast("📖 Added to your book!");
  };
  $("#ct-color").onclick = async () => {
    if (!ct.file) return;
    try {
      const item = await fileToItem(ct.file);
      item.lines = makeLineArt(item);
      await idbPut({ id: item.id, name: item.name || "My picture", lines: item.lines, colored: null, created: Date.now() });
      toast("🖍️ 1 page(s) saved to My Pictures!");
    } catch {
      toast("😮 Could not save. Is storage full?");
    }
  };
  ctPaint();
}

setupCartoonMe();
