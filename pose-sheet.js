/* =========================================================
   Toonari – character sheet → poses (used by studio.js)
   A "character sheet" is one picture with many poses of the same
   kid on a plain background. ToonariPoses.split(img) finds each
   pose and returns it as its own picture, two ways:
     cut   = background made see-through (for drawing on scenes)
     plain = pose on the sheet's own background color
   Runs in the browser, nothing is uploaded.
   ========================================================= */
window.ToonariPoses = (function () {
  /** square max-filter (r = radius), separable sliding window */
  function dilate(m, W, H, r) {
    const tmp = new Uint8Array(m.length), out = new Uint8Array(m.length);
    for (let y = 0; y < H; y++) {
      const row = y * W;
      let cnt = 0;
      for (let x = 0; x < Math.min(r, W); x++) cnt += m[row + x];
      for (let x = 0; x < W; x++) {
        if (x + r < W) cnt += m[row + x + r];
        if (x - r - 1 >= 0) cnt -= m[row + x - r - 1];
        tmp[row + x] = cnt > 0 ? 1 : 0;
      }
    }
    for (let x = 0; x < W; x++) {
      let cnt = 0;
      for (let y = 0; y < Math.min(r, H); y++) cnt += tmp[y * W + x];
      for (let y = 0; y < H; y++) {
        if (y + r < H) cnt += tmp[(y + r) * W + x];
        if (y - r - 1 >= 0) cnt -= tmp[(y - r - 1) * W + x];
        out[y * W + x] = cnt > 0 ? 1 : 0;
      }
    }
    return out;
  }
  const invert = (m) => { const o = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) o[i] = m[i] ? 0 : 1; return o; };
  const erode = (m, W, H, r) => invert(dilate(invert(m), W, H, r));

  /**
   * @param {HTMLImageElement} img
   * @param {{ spread?: number, join?: number[][], drop?: number[] }} [opts]
   *   spread: >1 joins pieces that are further apart, <1 keeps close poses apart (default 1)
   *   join: groups of pose numbers (0-based, from a run with the same spread) to make one pose
   *   drop: pose numbers to leave out
   * @returns {{ bg: string, poses: { cut: HTMLCanvasElement, plain: HTMLCanvasElement, bust: boolean, wide: number }[] }}
   * poses come in reading order (rows top to bottom, left to right).
   */
  function split(img, opts = {}) {
    const sc = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
    const W = Math.round(img.naturalWidth * sc), H = Math.round(img.naturalHeight * sc), N = W * H;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const cx = c.getContext("2d", { willReadFrequently: true });
    cx.drawImage(img, 0, 0, W, H);
    const d = cx.getImageData(0, 0, W, H).data;

    // background color = median of the border pixels
    const rs = [], gs = [], bs = [];
    const take = (i) => { rs.push(d[i * 4]); gs.push(d[i * 4 + 1]); bs.push(d[i * 4 + 2]); };
    for (let x = 0; x < W; x += 2) { take(x); take((H - 1) * W + x); }
    for (let y = 0; y < H; y += 2) { take(y * W); take(y * W + W - 1); }
    const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
    const bg = [med(rs), med(gs), med(bs)];

    // background = pixels close to bg color that touch the border (flood fill)
    const TOL = 22;
    const near = new Uint8Array(N);
    for (let i = 0, k = 0; i < N; i++, k += 4) {
      near[i] = d[k + 3] < 10 || (Math.abs(d[k] - bg[0]) <= TOL && Math.abs(d[k + 1] - bg[1]) <= TOL && Math.abs(d[k + 2] - bg[2]) <= TOL) ? 1 : 0;
    }
    const bgm = new Uint8Array(N), q = new Int32Array(N);
    let h = 0, t = 0;
    const seed = (i) => { if (near[i] && !bgm[i]) { bgm[i] = 1; q[t++] = i; } };
    for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
    while (h < t) {
      const i = q[h++], x = i % W;
      if (x > 0) seed(i - 1);
      if (x < W - 1) seed(i + 1);
      if (i >= W) seed(i - W);
      if (i < N - W) seed(i + W);
    }
    // a real sheet: plain border and lots of empty paper (a photo or a painted scene is not)
    let edge = 0, edgeN = 0, bgN = 0;
    for (let x = 0; x < W; x += 3) { edge += near[x] + near[(H - 1) * W + x]; edgeN += 2; }
    for (let y = 0; y < H; y += 3) { edge += near[y * W] + near[y * W + W - 1]; edgeN += 2; }
    for (let i = 0; i < N; i += 7) bgN += bgm[i];
    const sheetLike = edge / edgeN > 0.85 && bgN / Math.ceil(N / 7) > 0.3;
    // close thin leaks (white dress on white paper)
    const rc = Math.max(2, Math.round(Math.max(W, H) / 500));
    const fg = erode(dilate(invert(bgm), W, H, rc), W, H, rc);

    // group pixels that are close together (bow, fingers…) into one pose
    const grp = dilate(fg, W, H, Math.max(1, Math.round((Math.max(W, H) / 400) * (opts.spread || 1))));
    const lab = new Int32Array(N);
    let comps = [];
    for (let s = 0; s < N; s++) {
      if (!grp[s] || lab[s]) continue;
      const id = comps.length + 1;
      const b = { labels: [id], x0: W, y0: H, x1: 0, y1: 0, area: 0 };
      lab[s] = id; h = 0; t = 0; q[t++] = s;
      while (h < t) {
        const i = q[h++], x = i % W, y = (i - x) / W;
        if (fg[i]) {
          b.area++;
          if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x;
          if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
        }
        const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < N - W ? i + W : -1];
        for (const j of nb) if (j >= 0 && grp[j] && !lab[j]) { lab[j] = id; q[t++] = j; }
      }
      if (b.area) comps.push(b);
    }

    // join a floor shadow (or a floating bow) with the pose right above/below it
    for (let again = true; again;) {
      again = false;
      outer: for (let a = 0; a < comps.length; a++) for (let k = a + 1; k < comps.length; k++) {
        const A = comps[a], B = comps[k];
        const ov = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
        const gap = Math.max(A.y0, B.y0) - Math.min(A.y1, B.y1);
        const small = Math.min(A.area, B.area) < 0.25 * Math.max(A.area, B.area);
        if (small && ov > 0.5 * Math.min(A.x1 - A.x0, B.x1 - B.x0) && gap < 0.05 * H) {
          A.labels.push(...B.labels); A.area += B.area;
          A.x0 = Math.min(A.x0, B.x0); A.y0 = Math.min(A.y0, B.y0); A.x1 = Math.max(A.x1, B.x1); A.y1 = Math.max(A.y1, B.y1);
          comps.splice(k, 1); again = true; break outer;
        }
      }
    }
    // drop crumbs (stray marks, signatures)
    const maxArea = Math.max(0, ...comps.map((b) => b.area));
    comps = comps.filter((b) => b.area >= 0.08 * maxArea);
    if (!comps.length) return { bg: `rgb(${bg})`, poses: [], sheetLike };

    // reading order: rows, then left to right
    const mh = med(comps.map((b) => b.y1 - b.y0));
    comps.sort((A, B) => (A.y0 + A.y1) / 2 - (B.y0 + B.y1) / 2);
    const rows = [];
    for (const b of comps) {
      const cy = (b.y0 + b.y1) / 2, row = rows.find((r) => Math.abs(r.cy - cy) < mh * 0.4);
      if (row) row.items.push(b); else rows.push({ cy, items: [b] });
    }
    comps = rows.flatMap((r) => r.items.sort((A, B) => A.x0 - B.x0));
    comps.forEach((b, i) => (b.src = [i]));
    // owner fixes: join some poses, leave some out
    const gone = new Set(opts.drop || []);
    (opts.join || []).forEach((g) => {
      const keep = comps[g[0]];
      if (!keep) return;
      g.slice(1).forEach((k) => {
        const B = comps[k];
        if (!B || B === keep) return;
        keep.labels.push(...B.labels); keep.area += B.area; keep.src.push(...B.src);
        keep.x0 = Math.min(keep.x0, B.x0); keep.y0 = Math.min(keep.y0, B.y0); keep.x1 = Math.max(keep.x1, B.x1); keep.y1 = Math.max(keep.y1, B.y1);
        gone.add(k);
      });
    });
    comps = comps.filter((b, i) => !gone.has(i));
    if (!comps.length) return { bg: `rgb(${bg})`, poses: [], sheetLike };

    const maxH = Math.max(...comps.map((b) => b.y1 - b.y0));
    const pad = Math.round(Math.max(W, H) / 120);
    const poses = comps.map((b) => {
      const set = new Set(b.labels);
      const x0 = Math.max(0, b.x0 - pad), y0 = Math.max(0, b.y0 - pad);
      const w = Math.min(W - 1, b.x1 + pad) - x0 + 1, hh = Math.min(H - 1, b.y1 + pad) - y0 + 1;
      const alpha = new Uint8Array(w * hh);
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
        const i = (y0 + y) * W + x0 + x;
        alpha[y * w + x] = fg[i] && set.has(lab[i]) ? 255 : 0;
      }
      const cut = document.createElement("canvas"), plain = document.createElement("canvas");
      cut.width = plain.width = w; cut.height = plain.height = hh;
      const ci = cx.createImageData(w, hh), pi = cx.createImageData(w, hh);
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
        // soft 3×3 edge
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy, xx = x + dx;
          if (yy >= 0 && yy < hh && xx >= 0 && xx < w) { s += alpha[yy * w + xx]; n++; }
        }
        const a = s / n, o = (y * w + x) * 4, k = ((y0 + y) * W + x0 + x) * 4;
        ci.data[o] = d[k]; ci.data[o + 1] = d[k + 1]; ci.data[o + 2] = d[k + 2]; ci.data[o + 3] = a;
        const f = a / 255;
        for (let ch = 0; ch < 3; ch++) pi.data[o + ch] = Math.round(d[k + ch] * f + bg[ch] * (1 - f));
        pi.data[o + 3] = 255;
      }
      cut.getContext("2d").putImageData(ci, 0, 0);
      plain.getContext("2d").putImageData(pi, 0, 0);
      const bh = b.y1 - b.y0;
      const bust = bh < 0.65 * maxH; // head-and-shoulders pictures are much shorter than full-body ones
      return { cut, plain, bust, wide: (b.x1 - b.x0) / bh, src: b.src, box: { x: b.x0 / W, y: b.y0 / H, w: (b.x1 - b.x0) / W, h: bh / H } };
    });
    return { bg: `rgb(${bg})`, poses, sheetLike };
  }

  /** index of a good cover pose: a full-body pose with arms out (widest), standing tall */
  function pickCover(poses) {
    const full = poses.map((p, i) => ({ p, i })).filter((o) => !o.p.bust);
    if (!full.length) return 0;
    const tallest = Math.max(...full.map((o) => o.p.cut.height));
    const tall = full.filter((o) => o.p.cut.height >= 0.88 * tallest);
    return (tall.length ? tall : full).reduce((a, o) => (o.p.wide > a.p.wide ? o : a)).i;
  }

  return { split, pickCover };
})();
