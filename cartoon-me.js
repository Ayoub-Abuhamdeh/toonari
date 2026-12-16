/* =========================================================
   Toonari – ✨ Cartoon Me
   Turns a photo into a cartoon picture, right in the browser
   (the photo never leaves the device).

   How a picture is drawn:
   1. Edge-keeping smoothing (bilateral filter in Lab color) wipes
      away skin pores, fabric knit and camera noise.
   2. The colors are grouped into a small paint box (k-means), and
      the shapes are cleaned so every area is one flat color, like
      cel paint. A little of the real light is kept for volume.
   3. Ink lines come from two places: the edges between paint
      areas of different colors (outlines) and small dark features
      such as eyes, brows and mouth (difference of blurs).
   4. Each style then finishes the picture its own way:
      cartoon = bright cel paint with bold dark-plum ink,
      pastel  = soft candy colors, colored pencil lines, paper grain,
      comic   = black ink, solid shadows and halftone dots.
   ========================================================= */
const CARTOON_OUT = 900;               // longest side of the finished picture
const CARTOON_WORK = 640;              // longest side used while painting
const CARTOON_LAST_KEY = "toonari-cartoon-last";

const CT_STYLES = {
  // k = paint colors (added to the detail amount), flat = how flat each area is (1 = fully flat),
  // smooth = smoothing rounds, edge = feature line sensitivity, bound = outline color difference,
  // thick = line weight (lower = thicker), ink = line color
  cartoon: { k: 0, flat: 0.7, smooth: 4, edge: 1, bound: 13, thick: 0.34, ink: [40, 26, 54] },
  pastel:  { k: -2, flat: 0.62, smooth: 5, edge: 0.8, bound: 15, thick: 0.42, ink: null },
  comic:   { k: -4, flat: 0.92, smooth: 4, edge: 1.15, bound: 12, thick: 0.24, ink: [16, 12, 20] },
};
const ct = { file: null, img: null, style: "cartoon", detail: 60, result: null, busy: false };

/* ---------------- color helpers ---------------- */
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
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

const CT_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; CT_LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const ctLabF = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const ctLabFi = (t) => { const t3 = t * t * t; return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787; };
const ctGam = (c) => { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return c < 0 ? 0 : c > 1 ? 255 : c * 255; };

function ctRgbToLab(r, g, b, out, o) {
  const R = CT_LIN[r], G = CT_LIN[g], B = CT_LIN[b];
  const fx = ctLabF((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
  const fy = ctLabF(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const fz = ctLabF((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  out[o] = 116 * fy - 16; out[o + 1] = 500 * (fx - fy); out[o + 2] = 200 * (fy - fz);
}
function ctLabToRgb(L, a, b) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const X = 0.95047 * ctLabFi(fx), Y = ctLabFi(fy), Z = 1.08883 * ctLabFi(fz);
  return [
    ctGam(3.2406 * X - 1.5372 * Y - 0.4986 * Z),
    ctGam(-0.9689 * X + 1.8758 * Y + 0.0415 * Z),
    ctGam(0.0557 * X - 0.204 * Y + 1.057 * Z),
  ];
}

/* ---------------- painting steps ---------------- */
/** Edge-keeping smoothing: one horizontal + one vertical bilateral pass. */
function ctBilateral(lab, w, h, r, sr) {
  const ws = new Float32Array(r + 1), sd = r / 2;
  for (let k = 0; k <= r; k++) ws[k] = Math.exp(-(k * k) / (2 * sd * sd));
  const LN = 2048, maxD2 = 9 * sr * sr, scale = LN / maxD2, lut = new Float32Array(LN);
  for (let i = 0; i < LN; i++) lut[i] = Math.exp(-(i / scale) / (2 * sr * sr));
  const tmp = new Float32Array(lab.length);
  const pass = (src, dst, horiz) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 3, L0 = src[i], A0 = src[i + 1], B0 = src[i + 2];
        let sw = 0, sL = 0, sA = 0, sB = 0;
        for (let k = -r; k <= r; k++) {
          let j;
          if (horiz) { const xx = x + k; j = (y * w + (xx < 0 ? 0 : xx >= w ? w - 1 : xx)) * 3; }
          else { const yy = y + k; j = ((yy < 0 ? 0 : yy >= h ? h - 1 : yy) * w + x) * 3; }
          const dL = src[j] - L0, dA = src[j + 1] - A0, dB = src[j + 2] - B0;
          const idx = ((dL * dL + dA * dA + dB * dB) * scale) | 0;
          if (idx >= LN) continue;
          const wt = ws[k < 0 ? -k : k] * lut[idx];
          sw += wt; sL += wt * src[j]; sA += wt * src[j + 1]; sB += wt * src[j + 2];
        }
        dst[i] = sL / sw; dst[i + 1] = sA / sw; dst[i + 2] = sB / sw;
      }
    }
  };
  pass(lab, tmp, true);
  pass(tmp, lab, false);
  return lab;
}

/** Group colors into k paint colors (k-means in Lab). Lightness counts a bit less than hue. */
function ctKmeans(lab, n, k) {
  const WL = 0.8;
  const stride = Math.max(1, Math.floor(n / 30000));
  const S = Math.floor(n / stride), samp = new Float32Array(S * 3);
  for (let s = 0; s < S; s++) { const i = s * stride * 3; samp[s * 3] = lab[i] * WL; samp[s * 3 + 1] = lab[i + 1]; samp[s * 3 + 2] = lab[i + 2]; }
  let seed = 12345;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const C = new Float32Array(k * 3), dist = new Float32Array(S).fill(1e9);
  const d2 = (arr, i, c) => { const a = arr[i] - C[c], b = arr[i + 1] - C[c + 1], e = arr[i + 2] - C[c + 2]; return a * a + b * b + e * e; };
  // k-means++ start
  let pick = Math.floor(S / 2);
  for (let c = 0; c < k; c++) {
    C[c * 3] = samp[pick * 3]; C[c * 3 + 1] = samp[pick * 3 + 1]; C[c * 3 + 2] = samp[pick * 3 + 2];
    let tot = 0;
    for (let s = 0; s < S; s++) { const v = d2(samp, s * 3, c * 3); if (v < dist[s]) dist[s] = v; tot += dist[s]; }
    let r = rnd() * tot;
    for (pick = 0; pick < S - 1 && (r -= dist[pick]) > 0; pick++);
  }
  const lbl = new Uint8Array(S), sum = new Float64Array(k * 3), cnt = new Uint32Array(k);
  for (let it = 0; it < 10; it++) {
    sum.fill(0); cnt.fill(0);
    for (let s = 0; s < S; s++) {
      let best = 0, bd = 1e18;
      for (let c = 0; c < k; c++) { const v = d2(samp, s * 3, c * 3); if (v < bd) { bd = v; best = c; } }
      lbl[s] = best; cnt[best]++;
      sum[best * 3] += samp[s * 3]; sum[best * 3 + 1] += samp[s * 3 + 1]; sum[best * 3 + 2] += samp[s * 3 + 2];
    }
    for (let c = 0; c < k; c++) if (cnt[c]) { C[c * 3] = sum[c * 3] / cnt[c]; C[c * 3 + 1] = sum[c * 3 + 1] / cnt[c]; C[c * 3 + 2] = sum[c * 3 + 2] / cnt[c]; }
  }
  const labels = new Uint8Array(n), tmp = new Float32Array(3);
  for (let i = 0; i < n; i++) {
    tmp[0] = lab[i * 3] * WL; tmp[1] = lab[i * 3 + 1]; tmp[2] = lab[i * 3 + 2];
    let best = 0, bd = 1e18;
    for (let c = 0; c < k; c++) { const v = d2(tmp, 0, c * 3); if (v < bd) { bd = v; best = c; } }
    labels[i] = best;
  }
  for (let c = 0; c < k; c++) C[c * 3] /= WL;
  return { labels, centers: C };
}

/** Each pixel takes the most common paint color around it (cleans ragged shapes). */
function ctMajority(labels, w, h) {
  const out = new Uint8Array(labels.length), nb = new Uint8Array(9);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = Math.min(h - 1, Math.max(0, y + dy));
        for (let dx = -1; dx <= 1; dx++) nb[m++] = labels[yy * w + Math.min(w - 1, Math.max(0, x + dx))];
      }
      const self = labels[y * w + x];
      let best = self, bc = 0;
      for (let a = 0; a < 9; a++) {
        let c = 0;
        for (let b = 0; b < 9; b++) if (nb[b] === nb[a]) c++;
        if (c > bc || (c === bc && nb[a] === self)) { bc = c; best = nb[a]; }
      }
      out[y * w + x] = best;
    }
  }
  return out;
}

/** Tiny paint islands join the color that surrounds them most. */
function ctMergeSmall(labels, w, h, k, minArea, centers, bigArea) {
  const n = w * h, seen = new Uint8Array(n), q = new Int32Array(n), around = new Uint32Array(k);
  for (let s = 0; s < n; s++) {
    if (seen[s]) continue;
    const lb = labels[s];
    let head = 0, tail = 0;
    q[tail++] = s; seen[s] = 1;
    around.fill(0);
    while (head < tail) {
      const i = q[head++], x = i % w, y = (i / w) | 0;
      const nbs = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const j of nbs) {
        if (j < 0) continue;
        if (labels[j] === lb) { if (!seen[j]) { seen[j] = 1; q[tail++] = j; } }
        else around[labels[j]]++;
      }
    }
    if (tail < bigArea) {
      let best = -1, bc = 0, tot = 0;
      for (let c = 0; c < k; c++) { tot += around[c]; if (around[c] > bc) { bc = around[c]; best = c; } }
      // tiny bits always go; a bigger shiny spot goes when one color holds it (cheek shine, glare)
      const shine = centers && best >= 0 && bc > tot * 0.55 && centers[lb * 3] > centers[best * 3] + 6;
      if (best >= 0 && (tail < minArea || shine)) for (let t = 0; t < tail; t++) labels[q[t]] = best;
    }
  }
  return labels;
}

/** Drop ink specks smaller than minLen pixels (8-connected). */
function ctCleanInk(mask, w, h, minLen) {
  const n = w * h, seen = new Uint8Array(n), q = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (!mask[s] || seen[s]) continue;
    let head = 0, tail = 0;
    q[tail++] = s; seen[s] = 1;
    while (head < tail) {
      const i = q[head++], x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (mask[j] && !seen[j]) { seen[j] = 1; q[tail++] = j; }
      }
    }
    if (tail < minLen) for (let t = 0; t < tail; t++) mask[q[t]] = 0;
  }
  return mask;
}

/** Style the paint colors. */
function ctStyleColor(style, r, g, b, L, a, b2) {
  const bb = b2;
  let [hh, ss, ll] = rgbToHsl(r, g, b);
  if (style === "pastel") {
    const dark = 1 - ll;
    ll = 0.4 + 0.56 * Math.pow(ll, 0.8);
    if (ss > 0.06) ss = Math.min(0.62, ss * 0.55 + 0.2 * Math.min(1, ll / 0.6));   // dark paint (hair) stays cocoa
    else { hh = 0.7; ss = 0.1; }                            // greys become soft lilac-grey
    // pastel artists cool the shadows: darker paint leans toward lilac
    const toward = 0.76, shift = Math.min(0.12, dark * dark * 0.18);
    let dh = toward - hh; if (dh > 0.5) dh -= 1; if (dh < -0.5) dh += 1;
    hh += dh * shift;
  } else if (style === "comic") {
    const chroma = Math.hypot(a, bb);
    if (L < 18 || (L < 30 && chroma < 14)) return [16, 12, 20];   // solid spot black
    if (ss > 0.07) ss = Math.min(1, ss * 1.4 + 0.1);
    ll = clamp01(0.5 + (0.12 + ll * 0.9 - 0.5) * 1.15);
    if (ll > 0.9) return [255, 250, 236];                   // newsprint white
  } else {
    if (ss > 0.06) ss = Math.min(1, ss * 1.28 + 0.05);
    ll = clamp01(0.52 + (ll - 0.5) * 1.1);
    if (ll > 0.93) ll = 0.97;
  }
  return hslToRgb(((hh % 1) + 1) % 1, ss, ll);
}

/** Make the cartoon picture. Returns a JPEG data URL. */
function cartoonize(img, styleName, detail) {
  const S = CT_STYLES[styleName] || CT_STYLES.cartoon;
  const style = CT_STYLES[styleName] ? styleName : "cartoon";
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const os = Math.min(2, CARTOON_OUT / Math.max(iw, ih));
  const OW = Math.max(1, Math.round(iw * os)), OH = Math.max(1, Math.round(ih * os));
  const ws = Math.min(1, CARTOON_WORK / Math.max(OW, OH));
  const w = Math.max(1, Math.round(OW * ws)), h = Math.max(1, Math.round(OH * ws)), n = w * h;
  const sc = Math.max(w, h) / CARTOON_WORK;                // 1 at full working size

  // 1) read + smooth
  const wc = document.createElement("canvas");
  wc.width = w; wc.height = h;
  const wx = wc.getContext("2d", { willReadFrequently: true });
  wx.fillStyle = "#fff";
  wx.fillRect(0, 0, w, h);
  wx.imageSmoothingQuality = "high";
  wx.drawImage(img, 0, 0, w, h);
  const px = wx.getImageData(0, 0, w, h);
  const lab = new Float32Array(n * 3);
  for (let i = 0, p = 0; i < n; i++, p += 4) ctRgbToLab(px.data[p], px.data[p + 1], px.data[p + 2], lab, i * 3);
  const rad = Math.max(2, Math.round(4 * sc));
  const rounds = S.smooth + (detail < 35 ? 1 : detail > 75 ? -1 : 0);
  for (let r = 0; r < rounds; r++) ctBilateral(lab, w, h, rad, r < 2 ? 7 : 5);

  // 2) paint box + clean shapes
  const k = Math.max(5, Math.min(22, Math.round(9 + detail * 0.1) + S.k));
  let { labels, centers } = ctKmeans(lab, n, k);
  labels = ctMajority(labels, w, h);
  labels = ctMajority(labels, w, h);
  const minA = Math.round(n * (0.0003 - detail * 0.0000022));
  ctMergeSmall(labels, w, h, k, minA, centers, Math.round(n * 0.012));
  labels = ctMajority(labels, w, h);

  // style each paint color once, then fill
  const pal = [];
  for (let c = 0; c < k; c++) pal.push(ctLabToRgb(centers[c * 3], centers[c * 3 + 1], centers[c * 3 + 2]));
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const c = labels[i], cL = centers[c * 3];
    const L = cL + (1 - S.flat) * (lab[i * 3] - cL);
    const [r, g, b] = ctLabToRgb(L, centers[c * 3 + 1] + (1 - S.flat) * 0.5 * (lab[i * 3 + 1] - centers[c * 3 + 1]),
      centers[c * 3 + 2] + (1 - S.flat) * 0.5 * (lab[i * 3 + 2] - centers[c * 3 + 2]));
    const [R, G, B] = ctStyleColor(style, r | 0, g | 0, b | 0, cL, centers[c * 3 + 1], centers[c * 3 + 2]);
    px.data[p] = R; px.data[p + 1] = G; px.data[p + 2] = B; px.data[p + 3] = 255;
  }
  wx.putImageData(px, 0, 0);

  // 3) ink: outlines between different colors + dark features
  const Lc = new Float32Array(n);
  for (let i = 0; i < n; i++) Lc[i] = lab[i * 3];
  const r1 = Math.max(1, Math.round(sc)), g1 = blur(Lc, w, h, r1), g2 = blur(Lc, w, h, r1 * 2 + 1);
  const t = (3.6 - detail * 0.02) / S.edge;
  const ink = new Float32Array(n);
  for (let i = 0; i < n; i++) ink[i] = smooth01(t, t * 1.7, g2[i] - g1[i]);
  const dE = (a, b) => {
    const dl = (centers[a * 3] - centers[b * 3]) * 0.6, da = centers[a * 3 + 1] - centers[b * 3 + 1], db = centers[a * 3 + 2] - centers[b * 3 + 2];
    return Math.sqrt(dl * dl + da * da + db * db);
  };
  const T = S.bound + (60 - detail) * 0.08;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = labels[i];
    if (x < w - 1 && labels[i + 1] !== a) { const v = smooth01(T, T * 1.5, dE(a, labels[i + 1])); if (v > ink[i]) ink[i] = v; }
    if (y < h - 1 && labels[i + w] !== a) { const v = smooth01(T, T * 1.5, dE(a, labels[i + w])); if (v > ink[i]) ink[i] = v; }
  }
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = ink[i] > 0.45 ? 1 : 0;
  ctCleanInk(mask, w, h, Math.max(4, Math.round((22 - detail * 0.14) * sc)));

  // aux picture: R = ink, G = light (for halftone), upscaled smoothly like the paint
  const ac = document.createElement("canvas");
  ac.width = w; ac.height = h;
  const ax = ac.getContext("2d", { willReadFrequently: true });
  const aux = ax.createImageData(w, h);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    aux.data[p] = mask[i] * 255;
    aux.data[p + 1] = Math.max(0, Math.min(255, lab[i * 3] * 2.55));
    aux.data[p + 3] = 255;
  }
  ax.putImageData(aux, 0, 0);

  // 4) finish at full size
  const oc = document.createElement("canvas");
  oc.width = OW; oc.height = OH;
  const ox = oc.getContext("2d", { willReadFrequently: true });
  ox.imageSmoothingEnabled = true;
  ox.imageSmoothingQuality = "high";
  ox.filter = `blur(${((style === "pastel" ? 1.2 : 0.55) * OW / 900).toFixed(2)}px)`;   // soft paint edges
  ox.drawImage(wc, 0, 0, OW, OH);
  ox.filter = "none";
  const out = ox.getImageData(0, 0, OW, OH);
  ox.clearRect(0, 0, OW, OH);
  ox.filter = `blur(${(0.9 * OW / w).toFixed(2)}px)`;
  ox.drawImage(ac, 0, 0, OW, OH);
  ox.filter = "none";
  const up = ox.getImageData(0, 0, OW, OH).data;

  const D = out.data, th = S.thick;
  const step = Math.max(5, OW / 105), inv = 1 / step, SQ = Math.SQRT1_2;
  let seed = 7;
  for (let y = 0, i = 0; y < OH; y++) {
    for (let x = 0; x < OW; x++, i++) {
      const p = i * 4;
      let R = D[p], G = D[p + 1], B = D[p + 2];
      if (style === "comic") {
        // halftone dots on a 45° screen, bigger in darker places
        const dark = 1 - up[p + 1] / 255;
        if (dark > 0.32 && !(R < 30 && G < 30 && B < 30)) {
          const u = (x + y) * SQ * inv, v = (x - y) * SQ * inv;
          const du = u - Math.floor(u) - 0.5, dv = v - Math.floor(v) - 0.5;
          const dist = Math.sqrt(du * du + dv * dv) * step;
          const rr = step * 0.5 * Math.sqrt(Math.min(1, (dark - 0.32) * 1.7));
          const a = smooth01(rr + 0.8, rr - 0.8, dist) * 0.42;
          R -= R * a; G -= G * a; B -= B * a;
        }
      } else if (style === "pastel") {
        // paper grain + soft crayon strokes
        seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
        const grain = ((seed >>> 16) & 255) / 255 - 0.5;
        const stroke = Math.sin((x * 0.55 + y * 0.95) * 0.9 + grain * 1.5) * 0.5;
        const f = 1 + grain * 0.05 + stroke * 0.025;
        R *= f; G *= f; B *= f;
      }
      const a = smooth01(th - 0.16, th + 0.16, up[p] / 255);
      if (a > 0) {
        let ir, ig, ib;
        if (S.ink) [ir, ig, ib] = S.ink;
        else {                                             // pastel: a deeper shade of the color under the line
          const [hh, ss, ll] = rgbToHsl(D[p], D[p + 1], D[p + 2]);
          [ir, ig, ib] = hslToRgb(hh, Math.min(1, ss * 0.9 + 0.15), ll * 0.48);
        }
        const aa = style === "pastel" ? a * 0.85 : a;
        R += (ir - R) * aa; G += (ig - G) * aa; B += (ib - B) * aa;
      }
      D[p] = R; D[p + 1] = G; D[p + 2] = B; D[p + 3] = 255;
    }
  }
  ox.putImageData(out, 0, 0);
  return oc.toDataURL("image/jpeg", 0.92);
}

/* ---------------- page ---------------- */
async function ctLoadFile(file) {
  if (!file || !file.type.startsWith("image/")) return toast("Please pick photo files 📷");
  const url = URL.createObjectURL(file);
  try {
    ct.img = await loadImage(url);
    ct.file = file;
    if (ct.url) URL.revokeObjectURL(ct.url); // free the photo shown before
    ct.url = url;
    $("#ct-before").src = url; // keep the URL alive while shown
    ctRun();
  } catch {
    URL.revokeObjectURL(url);
    toast("😮 Could not open that picture (try JPG or PNG)");
  }
}

function ctRun() {
  if (!ct.img) return;
  // still painting: run again when done, so the picture matches the style / photo picked meanwhile
  if (ct.busy) { ct.again = true; return; }
  ct.busy = true;
  ct.again = false;
  $("#ct-busy").classList.remove("hidden");
  setTimeout(() => {
    try {
      ct.result = cartoonize(ct.img, ct.style, ct.detail);
      $("#ct-after").src = ct.result;
      try { TStore.setItem(CARTOON_LAST_KEY, ct.result); } catch { /* storage full: skip */ }
    } catch {
      toast("😮 Could not open that picture (try JPG or PNG)");
    }
    ct.busy = false;
    $("#ct-busy").classList.add("hidden");
    ctPaint();
    if (ct.again) ctRun();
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
    if (window.Toonari && Toonari.nudge) Toonari.nudge.tip("cartoon_download", "Make a whole coloring book and get it printed", "📦 Order", "photos", "coloring_tip");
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
