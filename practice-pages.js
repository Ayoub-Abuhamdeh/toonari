/* =========================================================
   Toonari – 🧩 Practice pages
   Print-and-play learning pages: trace shapes and lines,
   dot-to-dot, mazes, count & color, finish the pattern.
   Adds a "Practice" set to Coloring. Loaded after coloring.js.
   ========================================================= */
COLOR_CATS.push(["practice", "🧩 Practice"]);

const PR_AR = LANG === "ar";
const PR_FONT = PR_AR ? FONT_AR : FONT_EN;
const prT = (en, ar) => (PR_AR ? ar : en);

/** small dark label (not colorable) */
function prLabel(x, y, size, txt, anchor = "middle") {
  return `<text class="dk" stroke="none" x="${x}" y="${y}" font-size="${size}" font-family="${PR_FONT}" font-weight="700" text-anchor="${anchor}">${escapeHtml(txt)}</text>`;
}
const PR_DASH = `class="ln" stroke="#a9a4c8" stroke-width="2.4" stroke-dasharray="7 6"`;

/* ---------- shapes ---------- */
function prShape(kind, cx, cy, s, extra = "") {
  if (kind === "circle") return `<circle ${extra} cx="${cx}" cy="${cy}" r="${s}"/>`;
  if (kind === "square") return `<rect ${extra} x="${cx - s}" y="${cy - s}" width="${s * 2}" height="${s * 2}" rx="3"/>`;
  if (kind === "triangle") return `<polygon ${extra} points="${cx},${cy - s * 1.05} ${cx + s * 1.1},${cy + s * 0.85} ${cx - s * 1.1},${cy + s * 0.85}"/>`;
  if (kind === "star") return starPts(cx, cy + 2, s * 1.15).replace("<polygon", `<polygon ${extra}`);
  if (kind === "heart") return heart(cx, cy, s * 0.95).replace("<path", `<path ${extra}`);
  if (kind === "diamond") return `<polygon ${extra} points="${cx},${cy - s * 1.15} ${cx + s * 0.85},${cy} ${cx},${cy + s * 1.15} ${cx - s * 0.85},${cy}"/>`;
  return "";
}

function artTraceShapes() {
  const kinds = ["circle", "square", "triangle", "star"];
  const names = { circle: prT("circle", "دائرة"), square: prT("square", "مربّع"), triangle: prT("triangle", "مثلّث"), star: prT("star", "نجمة") };
  let art = `<rect class="bg" width="400" height="280"/>`;
  kinds.forEach((k, i) => {
    const x = 55 + i * 97;
    art += prShape(k, x, 52, 24);
    art += prLabel(x, 98, 15, names[k]);
    art += prShape(k, x, 145, 24, PR_DASH);
    art += prShape(k, x, 222, 24, PR_DASH);
  });
  art += `<line class="ln" x1="16" y1="112" x2="384" y2="112" stroke="#e0dcf0" stroke-width="1.5"/>`;
  return art;
}

function artTraceLines() {
  let art = `<rect class="bg" width="400" height="280"/>`;
  const rows = [
    ["bee", "rose", (y) => `M70 ${y} L330 ${y}`],
    ["fish", "whale", (y) => { let d = `M70 ${y}`; for (let x = 70; x < 330; x += 26) d += ` L${x + 13} ${y - 16} L${x + 26} ${y}`; return d; }],
    ["duck", "egg", (y) => { let d = `M70 ${y}`; for (let x = 70; x < 330; x += 52) d += ` Q${x + 13} ${y - 26} ${x + 26} ${y} Q${x + 39} ${y + 26} ${x + 52} ${y}`; return d; }],
    ["kite", "sun", (y) => { let d = `M70 ${y}`; for (let x = 70; x < 320; x += 30) d += ` C${x + 34} ${y - 2} ${x + 34} ${y - 26} ${x + 18} ${y - 26} C${x + 4} ${y - 26} ${x + 6} ${y} ${x + 30} ${y}`; return d; }],
  ];
  rows.forEach(([a, b, path], i) => {
    const y = 48 + i * 64;
    const flip = PR_AR; // Arabic writes right to left: start on the right
    art += placeIcon(flip ? b : a, 36, y - 4, 46);
    art += placeIcon(flip ? a : b, 364, y - 4, 46);
    art += `<path ${PR_DASH} d="${path(y)}"/>`;
    art += `<circle class="dk" cx="${flip ? 330 : 70}" cy="${y}" r="4.5"/>`;
  });
  return art;
}

/* ---------- dot to dot ---------- */
function artDots(points, extras) {
  let art = `<rect class="bg" width="400" height="280"/>` + extras;
  points.forEach(([x, y, lx, ly], i) => {
    art += `<circle class="dk" cx="${x}" cy="${y}" r="4"/>`;
    art += prLabel(x + (lx ?? 0), y + (ly ?? -9), 13, PR_AR ? toArabicDigits(i + 1) : String(i + 1));
  });
  return art;
}
function starDots() {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 46 : 108;
    const x = +(200 + r * Math.cos(a)).toFixed(1), y = +(150 + r * Math.sin(a)).toFixed(1);
    pts.push([x, y, Math.cos(a) * 15, Math.sin(a) * 15 + 5]);
  }
  return pts;
}
const HOUSE_DOTS = [[110, 244, -14, 4], [110, 150, 2, 20], [66, 150, -15, 5], [200, 50, 0, -10], [334, 150, 15, 5], [290, 150, -2, 20], [290, 244, 14, 4], [230, 244, 12, -6], [230, 190, 14, -4], [170, 190, -14, -4], [170, 244, -12, -6]];
const FISH_DOTS = [[70, 140, -14, 4], [110, 95, -4, -10], [170, 75, 0, -10], [235, 85, 4, -10], [285, 120, 10, -8], [345, 80, 10, -6], [335, 140, 14, 4], [345, 200, 10, 14], [285, 160, 8, 16], [235, 195, 4, 18], [170, 205, 0, 18], [110, 185, -6, 16]];

/* ---------- maze (same maze every time: seeded) ---------- */
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}
function artMaze(cols, rows, cell, seed, from, to) {
  const rnd = seeded(seed);
  const W = cols * cell, H = rows * cell;
  const x0 = (400 - W) / 2, y0 = (280 - H) / 2 + 4;
  // walls: right[i], down[i] for each cell
  const right = Array(cols * rows).fill(true), down = Array(cols * rows).fill(true);
  const seen = Array(cols * rows).fill(false);
  const stack = [0];
  seen[0] = true;
  while (stack.length) {
    const c = stack[stack.length - 1], cx = c % cols, cy = Math.floor(c / cols);
    const nb = [];
    if (cx > 0 && !seen[c - 1]) nb.push(c - 1);
    if (cx < cols - 1 && !seen[c + 1]) nb.push(c + 1);
    if (cy > 0 && !seen[c - cols]) nb.push(c - cols);
    if (cy < rows - 1 && !seen[c + cols]) nb.push(c + cols);
    if (!nb.length) { stack.pop(); continue; }
    const n = nb[Math.floor(rnd() * nb.length)];
    if (n === c + 1) right[c] = false;
    else if (n === c - 1) right[n] = false;
    else if (n === c + cols) down[c] = false;
    else down[n] = false;
    seen[n] = true;
    stack.push(n);
  }
  let d = "";
  // outer frame with an opening at top-left (in) and bottom-right (out)
  d += `M${x0} ${y0 + cell} L${x0} ${y0 + H} L${x0 + W} ${y0 + H} M${x0} ${y0} L${x0 + W} ${y0} L${x0 + W} ${y0 + H - cell}`;
  for (let i = 0; i < cols * rows; i++) {
    const cx = i % cols, cy = Math.floor(i / cols);
    const x = x0 + cx * cell, y = y0 + cy * cell;
    if (right[i] && cx < cols - 1) d += ` M${x + cell} ${y} L${x + cell} ${y + cell}`;
    if (down[i] && cy < rows - 1) d += ` M${x} ${y + cell} L${x + cell} ${y + cell}`;
  }
  let art = `<rect class="bg" width="400" height="280"/>`;
  art += `<path class="ln" stroke-width="3.5" d="${d}"/>`;
  const iconSize = Math.min(48, x0 * 0.95);
  art += placeIcon(from, x0 / 2, y0 + cell / 2, iconSize);
  art += placeIcon(to, 400 - x0 / 2, y0 + H - cell / 2, iconSize);
  return art;
}

/* ---------- count & color ---------- */
function artCount() {
  let art = `<rect class="bg" width="400" height="280"/>`;
  const rows = [["apple", 3], ["fish", 5], ["sun", 4]];
  rows.forEach(([icon, n], r) => {
    const y = 50 + r * 84;
    for (let i = 0; i < n; i++) {
      const x = PR_AR ? 370 - i * 44 : 30 + i * 44;
      art += placeIcon(icon, x, y, 40);
    }
    // answer choices: color the right number
    const opts = [n - 1, n, n + 1];
    opts.forEach((v, j) => {
      const x = PR_AR ? 40 + j * 46 : 268 + j * 46;
      art += `<circle cx="${x}" cy="${y}" r="19"/>`;
      art += prLabel(x, y + 7, 20, PR_AR ? toArabicDigits(v) : String(v));
    });
    if (r < 2) art += `<line class="ln" x1="16" y1="${y + 42}" x2="384" y2="${y + 42}" stroke="#e0dcf0" stroke-width="1.5"/>`;
  });
  return art;
}

/* ---------- finish the pattern ---------- */
function artPattern() {
  let art = `<rect class="bg" width="400" height="280"/>`;
  const rows = [["circle", "square"], ["star", "star", "heart"], ["triangle", "diamond", "circle"]];
  rows.forEach((pat, r) => {
    const y = 52 + r * 88;
    for (let i = 0; i < 7; i++) {
      const x = PR_AR ? 370 - i * 54 : 30 + i * 54;
      const kind = pat[i % pat.length];
      if (i < 5) art += prShape(kind, x, y, 19);
      else art += `<rect ${PR_DASH} x="${x - 23}" y="${y - 23}" width="46" height="46" rx="10"/>` + prLabel(x, y + 9, 26, PR_AR ? "؟" : "?");
    }
  });
  return art;
}

/* ---------- big & small ---------- */
function artBigSmall() {
  let art = `<rect class="bg" width="400" height="280"/>`;
  const pairs = [["elephant", "bee"], ["whale", "fish"], ["tree", "rose"]];
  pairs.forEach(([big, small], i) => {
    const x = 70 + i * 130;
    art += placeIcon(big, x, 110, 100);
    art += placeIcon(small, x + 38, 190, 34);
    art += `<rect ${PR_DASH} x="${x - 50}" y="226" width="100" height="36" rx="10"/>`;
  });
  art += prLabel(200, 26, 18, prT("Color the BIG one red, the small one blue", "لوّن الكبير بالأحمر والصغير بالأزرق"));
  return art;
}

COLORING_PAGES.push(
  { id: "pr-shapes", cat: "practice", emoji: "🔷", name: prT("Trace the shapes", "تتبّع الأشكال"), art: artTraceShapes(), rtl: PR_AR },
  { id: "pr-lines", cat: "practice", emoji: "〰️", name: prT("Trace the lines", "تتبّع الخطوط"), art: artTraceLines(), rtl: PR_AR },
  { id: "pr-dots-star", cat: "practice", emoji: "⭐", name: prT("Dot to dot: star", "صِل النقاط: نجمة"), art: artDots(starDots(), `<rect x="0" y="250" width="400" height="30"/>`), rtl: PR_AR },
  { id: "pr-dots-house", cat: "practice", emoji: "🏠", name: prT("Dot to dot: house", "صِل النقاط: بيت"), art: artDots(HOUSE_DOTS, `<circle cx="352" cy="46" r="26"/>${sunRays(352, 46, 32, 44, 10)}<path d="M0 250 Q200 236 400 250 L400 280 L0 280Z"/>${flower(40, 228, 9)}${flower(360, 232, 9)}`), rtl: PR_AR },
  { id: "pr-dots-fish", cat: "practice", emoji: "🐟", name: prT("Dot to dot: fish", "صِل النقاط: سمكة"), art: artDots(FISH_DOTS, `<circle cx="40" cy="60" r="10"/><circle cx="58" cy="30" r="6"/><circle cx="370" cy="250" r="12"/><path d="M0 262 Q100 248 200 262 Q300 276 400 260 L400 280 L0 280Z"/>`), rtl: PR_AR },
  { id: "pr-maze-easy", cat: "practice", emoji: "🐰", name: prT("Easy maze: help the bunny", "متاهة سهلة: ساعد الأرنب"), art: artMaze(7, 5, 40, 7, "rabbit", "corn"), rtl: PR_AR },
  { id: "pr-maze", cat: "practice", emoji: "🐝", name: prT("Maze: bee to the flower", "متاهة: النحلة إلى الوردة"), art: artMaze(11, 7, 30, 42, "bee", "rose"), rtl: PR_AR },
  { id: "pr-maze-hard", cat: "practice", emoji: "🐧", name: prT("Big maze: penguin to the fish", "متاهة كبيرة: البطريق إلى السمكة"), art: artMaze(14, 9, 23, 2026, "penguin", "fish"), rtl: PR_AR },
  { id: "pr-count", cat: "practice", emoji: "🔢", name: prT("Count and color the number", "عُدّ ولوّن الرقم"), art: artCount(), rtl: PR_AR },
  { id: "pr-pattern", cat: "practice", emoji: "🧩", name: prT("Finish the pattern", "أكمل النمط"), art: artPattern(), rtl: PR_AR },
  { id: "pr-bigsmall", cat: "practice", emoji: "🐘", name: prT("Big and small", "كبير وصغير"), art: artBigSmall(), rtl: PR_AR },
);

if (sessionStorage.getItem("toonari-practice-cat")) { sessionStorage.removeItem("toonari-practice-cat"); colorCat = "practice"; }
