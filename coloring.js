/* =========================================================
   Toonari – Coloring Pages
   Original line-art drawn as SVG. Every closed shape can be
   tapped to fill it with color. Shapes with class "ln" are
   outline-only details; class "dk" are fixed dark details.
   Loaded after app.js (uses $, toast, book, printPages…).
   ========================================================= */

function starPts(cx, cy, R, r = R * 0.45) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    pts.push((cx + rad * Math.cos(a)).toFixed(1) + "," + (cy + rad * Math.sin(a)).toFixed(1));
  }
  return `<polygon points="${pts.join(" ")}"/>`;
}

function heart(cx, cy, s) {
  return `<path d="M${cx} ${cy + s * 0.9} C${cx - s * 1.4} ${cy} ${cx - s * 0.8} ${cy - s} ${cx} ${cy - s * 0.35} C${cx + s * 0.8} ${cy - s} ${cx + s * 1.4} ${cy} ${cx} ${cy + s * 0.9}Z"/>`;
}

function flower(cx, cy, r) {
  let s = `<rect x="${cx - 3}" y="${cy}" width="6" height="${280 - cy}"/>`;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    s += `<circle cx="${(cx + r * Math.cos(a)).toFixed(1)}" cy="${(cy + r * Math.sin(a)).toFixed(1)}" r="${r * 0.75}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * 0.7}"/>`;
}

const COLORING_PAGES = [
  {
    id: "kitty", name: "Kitty & Yarn", emoji: "🐱",
    art: `
      <rect class="bg" width="400" height="280"/>
      <path d="M0 232 Q200 212 400 232 L400 280 L0 280Z"/>
      <path d="M250 205 Q330 195 305 120 Q298 104 286 114 Q305 180 245 188Z"/>
      <ellipse cx="200" cy="190" rx="66" ry="50"/>
      <polygon points="158,90 163,38 196,66"/>
      <polygon points="242,90 237,38 204,66"/>
      <polygon points="167,78 169,52 187,67"/>
      <polygon points="233,78 231,52 213,67"/>
      <circle cx="200" cy="112" r="48"/>
      <ellipse cx="182" cy="106" rx="9" ry="12"/>
      <ellipse cx="218" cy="106" rx="9" ry="12"/>
      <circle class="dk" cx="184" cy="108" r="4"/>
      <circle class="dk" cx="220" cy="108" r="4"/>
      <polygon points="193,123 207,123 200,131"/>
      <path class="ln" d="M200 131 Q192 141 184 135 M200 131 Q208 141 216 135"/>
      <path class="ln" d="M172 126 L136 118 M172 132 L136 136 M228 126 L264 118 M228 132 L264 136"/>
      <ellipse cx="174" cy="236" rx="19" ry="10"/>
      <ellipse cx="226" cy="236" rx="19" ry="10"/>
      <circle cx="330" cy="226" r="26"/>
      <path class="ln" d="M308 214 Q330 226 352 214 M306 230 Q330 244 354 232 M318 202 Q336 226 326 250"/>
      <path class="ln" d="M356 230 Q380 250 360 262 Q340 272 372 274"/>
    `,
  },
  {
    id: "fish", name: "Under the Sea", emoji: "🐠",
    art: `
      <rect class="bg" width="400" height="280"/>
      <path d="M0 246 Q100 230 200 246 T400 246 L400 280 L0 280Z"/>
      <path d="M55 252 Q35 212 55 182 Q75 152 55 122 Q78 150 72 182 Q58 214 72 252Z"/>
      <path d="M350 252 Q330 220 348 196 Q366 172 350 148 Q372 170 366 196 Q352 222 366 252Z"/>
      <polygon points="122,140 72,98 84,140 72,182"/>
      <path d="M158 92 Q190 48 232 94Z"/>
      <path d="M178 190 Q194 224 222 188Z"/>
      <ellipse cx="192" cy="140" rx="82" ry="56"/>
      <path class="ln" d="M150 94 Q138 140 150 186 M178 86 Q166 140 178 194"/>
      <path d="M190 146 Q206 168 228 152 Q212 140 190 146Z"/>
      <circle cx="238" cy="124" r="15"/>
      <circle class="dk" cx="242" cy="124" r="6"/>
      <path class="ln" d="M266 150 Q258 155 266 161"/>
      <circle cx="292" cy="92" r="10"/>
      <circle cx="308" cy="62" r="7"/>
      <circle cx="298" cy="38" r="5"/>
      ${starPts(290, 256, 18)}
      <path d="M120 262 Q140 240 160 262Z"/>
    `,
  },
  {
    id: "house", name: "My House", emoji: "🏠",
    art: `
      <rect class="bg" width="400" height="280"/>
      <circle cx="342" cy="56" r="28"/>
      <path class="ln" d="M342 14 L342 4 M384 56 L396 56 M372 26 L380 18 M372 86 L380 94 M312 26 L304 18"/>
      <ellipse cx="80" cy="60" rx="26" ry="18"/>
      <ellipse cx="112" cy="52" rx="30" ry="24"/>
      <ellipse cx="140" cy="64" rx="24" ry="16"/>
      <rect x="0" y="230" width="400" height="50"/>
      <polygon points="188,280 212,280 208,230 192,230"/>
      <rect x="40" y="160" width="18" height="72"/>
      <circle cx="49" cy="138" r="36"/>
      <rect x="246" y="68" width="24" height="52"/>
      <polygon points="108,132 200,58 292,132"/>
      <rect x="124" y="132" width="152" height="98"/>
      <rect x="184" y="174" width="32" height="56"/>
      <circle class="dk" cx="209" cy="204" r="3"/>
      <rect x="138" y="150" width="34" height="34"/>
      <rect x="228" y="150" width="34" height="34"/>
      <path class="ln" d="M155 150 L155 184 M138 167 L172 167 M245 150 L245 184 M228 167 L262 167"/>
      <circle cx="200" cy="100" r="12"/>
      ${flower(310, 218, 9)}
      ${flower(345, 210, 10)}
      ${flower(375, 220, 8)}
    `,
  },
  {
    id: "rocket", name: "Space Rocket", emoji: "🚀",
    art: `
      <rect class="bg" width="400" height="280"/>
      <circle cx="78" cy="208" r="40"/>
      <ellipse class="ln" cx="78" cy="208" rx="62" ry="13"/>
      <path d="M330 30 A32 32 0 1 0 358 86 A26 26 0 1 1 330 30Z"/>
      ${starPts(50, 50, 14)}
      ${starPts(120, 110, 9)}
      ${starPts(300, 150, 11)}
      ${starPts(350, 230, 15)}
      ${starPts(270, 40, 7)}
      <path d="M182 214 Q200 276 218 214Z"/>
      <path d="M190 214 Q200 250 210 214Z"/>
      <polygon points="172,168 144,218 176,206"/>
      <polygon points="228,168 256,218 224,206"/>
      <rect x="172" y="108" width="56" height="108"/>
      <path d="M172 108 Q200 34 228 108Z"/>
      <circle cx="200" cy="140" r="17"/>
      <circle cx="200" cy="140" r="10"/>
      <rect x="195" y="186" width="10" height="34"/>
    `,
  },
  {
    id: "butterfly", name: "Butterfly", emoji: "🦋",
    art: `
      <rect class="bg" width="400" height="280"/>
      ${flower(60, 225, 14)}
      ${flower(340, 215, 16)}
      <ellipse cx="148" cy="112" rx="58" ry="46" transform="rotate(-20 148 112)"/>
      <ellipse cx="252" cy="112" rx="58" ry="46" transform="rotate(20 252 112)"/>
      <ellipse cx="160" cy="188" rx="42" ry="32" transform="rotate(20 160 188)"/>
      <ellipse cx="240" cy="188" rx="42" ry="32" transform="rotate(-20 240 188)"/>
      <circle cx="135" cy="105" r="18"/>
      <circle cx="265" cy="105" r="18"/>
      <circle cx="170" cy="80" r="9"/>
      <circle cx="230" cy="80" r="9"/>
      <circle cx="155" cy="192" r="13"/>
      <circle cx="245" cy="192" r="13"/>
      <ellipse cx="200" cy="152" rx="12" ry="66"/>
      <circle cx="200" cy="80" r="15"/>
      <path class="ln" d="M194 68 Q180 40 168 34 M206 68 Q220 40 232 34"/>
      <circle cx="168" cy="34" r="6"/>
      <circle cx="232" cy="34" r="6"/>
      ${heart(60, 60, 14)}
      ${heart(345, 55, 12)}
    `,
  },
  {
    id: "car", name: "Race Car", emoji: "🚗",
    art: `
      <rect class="bg" width="400" height="280"/>
      <circle cx="60" cy="50" r="26"/>
      <ellipse cx="300" cy="50" rx="34" ry="18"/>
      <ellipse cx="335" cy="60" rx="26" ry="14"/>
      <rect x="0" y="218" width="400" height="62"/>
      <rect x="20" y="246" width="44" height="8"/>
      <rect x="120" y="246" width="44" height="8"/>
      <rect x="220" y="246" width="44" height="8"/>
      <rect x="320" y="246" width="44" height="8"/>
      <path d="M128 142 L160 96 L262 96 L292 142Z"/>
      <polygon points="146,140 169,104 205,104 205,140"/>
      <polygon points="215,140 215,104 254,104 276,140"/>
      <rect x="78" y="136" width="264" height="62" rx="20"/>
      <circle cx="330" cy="158" r="8"/>
      <rect x="82" y="152" width="10" height="16"/>
      <path class="ln" d="M210 142 L210 192 M220 156 L236 156"/>
      <circle cx="140" cy="198" r="28"/>
      <circle cx="280" cy="198" r="28"/>
      <circle cx="140" cy="198" r="12"/>
      <circle cx="280" cy="198" r="12"/>
    `,
  },
  {
    id: "snowman", name: "Snowman", emoji: "⛄",
    art: `
      <rect class="bg" width="400" height="280"/>
      <path d="M0 240 Q120 220 200 238 T400 232 L400 280 L0 280Z"/>
      <path class="ln" d="M160 132 L108 98 M120 106 L104 112 M240 132 L292 98 M280 106 L296 112"/>
      <circle cx="200" cy="212" r="55"/>
      <circle cx="200" cy="136" r="40"/>
      <circle cx="200" cy="76" r="30"/>
      <rect x="166" y="98" width="68" height="13" rx="6"/>
      <rect x="208" y="104" width="15" height="40" rx="5"/>
      <rect x="163" y="44" width="74" height="10" rx="4"/>
      <rect x="177" y="6" width="46" height="40"/>
      <rect x="177" y="32" width="46" height="9"/>
      <circle class="dk" cx="189" cy="70" r="4"/>
      <circle class="dk" cx="211" cy="70" r="4"/>
      <polygon points="200,78 232,85 200,90"/>
      <path class="ln" d="M188 94 Q200 100 212 94"/>
      <circle cx="200" cy="130" r="6"/>
      <circle cx="200" cy="152" r="6"/>
      <circle cx="200" cy="196" r="7"/>
      <circle cx="200" cy="222" r="7"/>
      ${starPts(60, 50, 12)}
      ${starPts(110, 150, 9)}
      ${starPts(330, 60, 14)}
      ${starPts(350, 160, 10)}
    `,
  },
  {
    id: "castle", name: "Magic Castle", emoji: "🏰",
    art: `
      <rect class="bg" width="400" height="280"/>
      <path d="M0 250 Q200 220 400 250 L400 280 L0 280Z"/>
      <path class="ln" d="M120 36 L120 8 M280 36 L280 8"/>
      <polygon points="120,8 146,15 120,22"/>
      <polygon points="280,8 306,15 280,22"/>
      <rect x="150" y="104" width="18" height="18"/>
      <rect x="174" y="104" width="18" height="18"/>
      <rect x="198" y="104" width="18" height="18"/>
      <rect x="222" y="104" width="18" height="18"/>
      <rect x="150" y="120" width="100" height="124"/>
      <rect x="90" y="90" width="60" height="154"/>
      <rect x="250" y="90" width="60" height="154"/>
      <polygon points="84,92 120,36 156,92"/>
      <polygon points="244,92 280,36 316,92"/>
      <path d="M178 244 L178 198 Q200 170 222 198 L222 244Z"/>
      <rect x="110" y="128" width="20" height="30" rx="10"/>
      <rect x="270" y="128" width="20" height="30" rx="10"/>
      <rect x="110" y="182" width="20" height="30" rx="10"/>
      <rect x="270" y="182" width="20" height="30" rx="10"/>
      <circle cx="200" cy="150" r="13"/>
      ${starPts(40, 60, 13)}
      ${starPts(360, 60, 13)}
      ${heart(40, 200, 14)}
      ${heart(360, 200, 14)}
    `,
  },
  {
    id: "icecream", name: "Ice Cream", emoji: "🍦",
    art: `
      <rect class="bg" width="400" height="280"/>
      <polygon points="158,148 242,148 200,268"/>
      <path class="ln" d="M170 165 L222 210 M182 152 L232 196 M164 182 L212 236 M230 165 L178 210 M218 152 L168 196 M236 182 L190 236"/>
      <circle cx="200" cy="122" r="46"/>
      <path d="M158 140 Q166 162 174 146 Q184 170 192 150 Q204 172 212 150 Q222 166 230 146 Q238 160 242 140Z"/>
      <circle cx="200" cy="68" r="36"/>
      <path class="ln" d="M200 18 Q206 6 218 2"/>
      <circle cx="200" cy="24" r="11"/>
      <path class="ln" d="M180 60 l6 4 M212 52 l5 -5 M196 84 l6 2 M220 76 l3 6 M176 112 l6 -3 M222 112 l5 4 M200 132 l-2 6"/>
      ${heart(70, 70, 18)}
      ${heart(330, 80, 15)}
      ${starPts(80, 200, 16)}
      ${starPts(320, 200, 18)}
    `,
  },
];

/* =========================================================
   ALPHABET & NUMBER PAGES (generated)
   Big outlined letter/number to color, a word, and dashed
   letters to trace. Number pages have things to count.
   ========================================================= */
const COLOR_CATS = [
  ["pictures", "🖼️ Pictures"],
  ["ABC", "🔠 ABC"],
  ["abc", "🔡 abc"],
  ["ar", "🌙 أ ب ت"],
  ["123", "🔢 123"],
  ["ar123", "⭐ ١٢٣"],
];
let colorCat = "pictures";
COLORING_PAGES.forEach((p) => { p.cat = "pictures"; });

const FONT_EN = "Fredoka, 'Baloo Bhaijaan 2', 'Segoe UI', sans-serif";
const FONT_AR = "'Baloo Bhaijaan 2', 'Segoe UI', Tahoma, sans-serif";

const EN_WORDS = ["Apple", "Ball", "Cat", "Dog", "Egg", "Fish", "Grapes", "Hat", "Igloo", "Juice", "Kite", "Lion", "Moon",
  "Nest", "Owl", "Penguin", "Queen", "Rain", "Sun", "Tree", "Umbrella", "Van", "Whale", "Xylophone", "Yo-yo", "Zebra"];
const EN_ICONS = ["apple", "ball", "cat", "dog", "egg", "fish", "grapes", "hat", "igloo", "juice", "kite", "lion", "moon",
  "nest", "owl", "penguin", "crown", "rain", "sun", "tree", "umbrella", "van", "whale", "xylophone", "yoyo", "zebra"];
const AR_ICONS = ["rabbit", "duck", "apple", "fox", "camel", "horse", "sheep", "bear", "corn", "pomegranate", "giraffe",
  "fish", "sun", "falcon", "frog", "airplane", "envelope", "grapes", "gazelle", "elephant", "moon", "book", "lemon",
  "banana", "bee", "gift", "rose", "hand"];
const AR_LETTERS = [
  ["أ", "أرنب"], ["ب", "بطة"], ["ت", "تفاحة"], ["ث", "ثعلب"], ["ج", "جمل"], ["ح", "حصان"], ["خ", "خروف"],
  ["د", "دب"], ["ذ", "ذرة"], ["ر", "رمان"], ["ز", "زرافة"], ["س", "سمكة"], ["ش", "شمس"], ["ص", "صقر"],
  ["ض", "ضفدع"], ["ط", "طائرة"], ["ظ", "ظرف"], ["ع", "عنب"], ["غ", "غزال"], ["ف", "فيل"], ["ق", "قمر"],
  ["ك", "كتاب"], ["ل", "ليمون"], ["م", "موز"], ["ن", "نحلة"], ["ه", "هدية"], ["و", "وردة"], ["ي", "يد"],
];
const EN_NUMS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const AR_NUMS = ["صفر", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"];
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);

function outlinedText(x, y, size, txt, font, sw = 4) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" font-weight="700" text-anchor="middle" stroke-width="${sw * 2}" paint-order="stroke">${escapeHtml(txt)}</text>`;
}
function traceText(x, y, size, txt, font) {
  return `<text class="ln trace" x="${x}" y="${y}" font-size="${size}" font-family="${font}" font-weight="600" text-anchor="middle" stroke="#a9a4c8" stroke-width="1.6" stroke-dasharray="3 3">${escapeHtml(txt)}</text>`;
}

function letterArt(letter, word, rtl, icon) {
  const font = rtl ? FONT_AR : FONT_EN;
  const bigX = rtl ? 292 : 108, side = rtl ? 105 : 295;
  const wordSize = Math.min(40, Math.floor(300 / Math.max(3, word.length + 1)));
  let art = `<rect class="bg" width="400" height="280"/>`;
  art += outlinedText(bigX, rtl ? 200 : 205, rtl ? 190 : 200, letter, font);
  art += outlinedText(side, 46, wordSize, word, font, 1.6);
  art += placeIcon(icon, side, 122, 108);
  art += `<line class="ln" x1="${side - 95}" y1="258" x2="${side + 95}" y2="258" stroke="#e0dcf0" stroke-width="1.5"/>`;
  for (const dx of [-62, 0, 62]) art += traceText(side + dx, 252, 56, letter, font);
  art += starPts(bigX - 78, 258, 12) + heart(bigX + 78, 258, 10);
  return art;
}

function numberArt(n, rtl) {
  const font = rtl ? FONT_AR : FONT_EN;
  const label = rtl ? toArabicDigits(n) : String(n);
  const word = rtl ? AR_NUMS[n] : EN_NUMS[n];
  const bigX = rtl ? 300 : 100, side = rtl ? 105 : 295;
  let art = `<rect class="bg" width="400" height="280"/>`;
  art += outlinedText(bigX, 190, n >= 10 ? 150 : 200, label, font);
  art += outlinedText(bigX, 252, 40, word, font, 1.6);
  // things to count
  const cols = n <= 3 ? Math.max(1, n) : n <= 4 ? 2 : n <= 6 ? 3 : 4;
  const rows = Math.ceil(n / cols), cell = 52;
  const x0 = side - (cols * cell) / 2 + cell / 2, y0 = 135 - (rows * cell) / 2 + cell / 2;
  for (let i = 0; i < n; i++) {
    const c = rtl ? cols - 1 - (i % cols) : i % cols, r = Math.floor(i / cols);
    const x = x0 + c * cell, y = y0 + r * cell;
    const kind = n % 3;
    art += kind === 0 ? starPts(x, y + 2, 22) : kind === 1 ? heart(x, y + 2, 17) : `<circle cx="${x}" cy="${y}" r="19"/><circle cx="${x}" cy="${y}" r="8"/>`;
  }
  if (n === 0) art += `<circle class="ln" cx="${side}" cy="135" r="48" stroke-dasharray="6 6"/>`;
  return art;
}

"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((L, i) => {
  COLORING_PAGES.push({ id: "up-" + L, cat: "ABC", emoji: "", name: `${L} is for ${EN_WORDS[i]}`, art: letterArt(L, EN_WORDS[i], false, EN_ICONS[i]) });
});
"abcdefghijklmnopqrstuvwxyz".split("").forEach((l, i) => {
  const w = EN_WORDS[i].toLowerCase();
  COLORING_PAGES.push({ id: "lo-" + l, cat: "abc", emoji: "", name: `${l} is for ${w}`, art: letterArt(l, w, false, EN_ICONS[i]) });
});
AR_LETTERS.forEach(([l, w], i) => {
  COLORING_PAGES.push({ id: "ar-" + i, cat: "ar", emoji: "", name: `${l} ${w}`, art: letterArt(l, w, true, AR_ICONS[i]), rtl: true });
});
for (let n = 0; n <= 10; n++) {
  COLORING_PAGES.push({ id: "n-" + n, cat: "123", emoji: "", name: `${n} ${EN_NUMS[n]}`, art: numberArt(n, false) });
}
for (let n = 0; n <= 10; n++) {
  COLORING_PAGES.push({ id: "an-" + n, cat: "ar123", emoji: "", name: `${toArabicDigits(n)} ${AR_NUMS[n]}`, art: numberArt(n, true), rtl: true });
}

/* ---------------- state ---------------- */
const COLORING_KEY = "toonari-coloring";
let coloringSaved = {};
try { coloringSaved = JSON.parse(TStore.getItem(COLORING_KEY)) || {}; } catch { coloringSaved = {}; }
// P pages changed from pig to penguin: old colors no longer fit the shapes
if (!coloringSaved._penguin) {
  delete coloringSaved["up-P"]; delete coloringSaved["lo-p"];
  coloringSaved._penguin = 1;
  try { TStore.setItem(COLORING_KEY, JSON.stringify(coloringSaved)); } catch { /* ignore */ }
}

const COLORING_PALETTE = ["#ff5a5a", "#ff9f43", "#ffd23f", "#3ddc84", "#1abc9c", "#3fa9ff", "#2f5bd3", "#9b6bff", "#ff5fa2", "#ffc0cb", "#a0522d", "#f5deb3", "#8e8e8e", "#2d2a4a", "#ffffff"];
let colorPick = COLORING_PALETTE[0];
let activePage = null;
let activeCustom = null; // a photo coloring page (see photo-coloring.js)

function saveColoring() {
  try { TStore.setItem(COLORING_KEY, JSON.stringify(coloringSaved)); } catch { /* ignore */ }
}

/** Build an SVG element for a coloring page, with saved colors (or blank). */
function buildColoringSVG(page, colors = {}) {
  const wrap = document.createElement("div");
  wrap.innerHTML = `<svg viewBox="0 0 400 280" xmlns="http://www.w3.org/2000/svg" class="color-svg">
    <g fill="#ffffff" stroke="#2d2a4a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${page.art}</g></svg>`;
  const svg = wrap.firstElementChild;
  let i = 0;
  svg.querySelectorAll("g > *").forEach((el) => {
    if (el.tagName.toLowerCase() === "g") return; // picture groups: their shapes are handled one by one
    if (el.classList.contains("ln")) { el.setAttribute("fill", "none"); return; }
    if (el.classList.contains("dk")) { el.setAttribute("fill", "#2d2a4a"); return; }
    if (el.classList.contains("bg")) el.setAttribute("stroke", "none");
    el.dataset.i = i;
    el.setAttribute("fill", colors[i] || "#ffffff");
    i++;
  });
  return svg;
}

/* ---------------- gallery ---------------- */
function renderColoring() {
  const gal = $("#color-gallery");
  gal.innerHTML = "";
  const cats = $("#color-cats");
  makeChips(cats, COLOR_CATS, colorCat, (v) => { colorCat = v; renderColoring(); });
  COLORING_PAGES.filter((p) => p.cat === colorCat).forEach((p) => {
    const card = document.createElement("button");
    card.className = "color-card";
    card.appendChild(buildColoringSVG(p, coloringSaved[p.id]));
    const label = document.createElement("div");
    label.className = "color-card-name";
    label.textContent = `${p.emoji} ${p.name}`.trim();
    if (p.rtl) label.dir = "rtl";
    card.appendChild(label);
    card.onclick = () => openColoringPage(p);
    gal.appendChild(card);
  });
  if (typeof renderCustomGallery === "function") renderCustomGallery();
  closeColoringEditor();
}

function closeColoringEditor() {
  activePage = null;
  activeCustom = null;
  $("#color-editor").classList.add("hidden");
  $("#custom-maker").classList.add("hidden");
  $("#color-gallery-wrap").classList.remove("hidden");
}

/* ---------------- editor ---------------- */
function openColoringPage(p) {
  activePage = p;
  activeCustom = null;
  $("#color-gallery-wrap").classList.add("hidden");
  $("#color-editor").classList.remove("hidden");
  $("#color-page-name").textContent = `${p.emoji} ${p.name}`.trim();
  drawColoringStage();
  window.scrollTo(0, 0);
}

function drawColoringStage() {
  const stage = $("#color-stage");
  stage.innerHTML = "";
  const colors = coloringSaved[activePage.id] || {};
  const svg = buildColoringSVG(activePage, colors);
  svg.addEventListener("click", (e) => {
    const el = e.target.closest("[data-i]");
    if (!el) return;
    el.setAttribute("fill", colorPick);
    el.classList.remove("pop");
    void el.getBBox(); // restart animation
    el.classList.add("pop");
    (coloringSaved[activePage.id] ||= {})[el.dataset.i] = colorPick;
    saveColoring();
  });
  stage.appendChild(svg);
}

function coloringPrintHTML(p, colors) {
  const svg = buildColoringSVG(p, colors).outerHTML;
  return `<section class="print-page print-coloring">
      <div class="pcol-title"${p.rtl ? ' dir="rtl"' : ""}>${`${p.emoji} ${escapeHtml(p.cat === "pictures" ? t(p.name) : p.name)}`.trim()}</div>
      ${svg}
      <div class="pcol-name">Colored by: ______________________</div>
    </section>`;
}

/* An SVG drawn as an <img> cannot use the page's web fonts, so letters would
   fall back to an odd system font. We fetch the kid fonts once and embed them. */
let embeddedFontCSS = null;
function blobToDataURL(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}
async function getEmbeddedFontCSS() {
  if (embeddedFontCSS !== null) return embeddedFontCSS;
  try {
    const href = "https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Baloo+Bhaijaan+2:wght@600;700&display=block";
    let css = await (await fetch(href)).text();
    const urls = [...new Set((css.match(/url\([^)]+\)/g) || []).map((u) => u.slice(4, -1).replace(/["']/g, "")))];
    await Promise.all(urls.map(async (u) => {
      const data = await blobToDataURL(await (await fetch(u)).blob());
      css = css.split(u).join(data);
    }));
    embeddedFontCSS = css;
  } catch {
    embeddedFontCSS = ""; // offline: fall back to system fonts
  }
  return embeddedFontCSS;
}

/** Turn the colored SVG into a JPEG the size of a book page. */
async function coloringToImage(p, colors) {
  const fontCSS = await getEmbeddedFontCSS();
  return new Promise((resolve, reject) => {
    const svg = buildColoringSVG(p, colors);
    if (fontCSS) {
      const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
      style.textContent = fontCSS;
      svg.insertBefore(style, svg.firstChild);
    }
    svg.setAttribute("width", "800");
    svg.setAttribute("height", "560");
    const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 800; c.height = 560;
      const cx = c.getContext("2d");
      cx.fillStyle = "#fff";
      cx.fillRect(0, 0, 800, 560);
      cx.drawImage(img, 0, 0, 800, 560);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = reject;
    img.src = url;
  });
}

function setupColoring() {
  const pal = $("#color-palette");
  makeSwatches(pal, COLORING_PALETTE, colorPick, (c) => { colorPick = c; });

  $("#color-back").onclick = renderColoring;
  $("#color-reset").onclick = () => {
    if (!confirm("Wash away all the colors on this page?")) return;
    if (activeCustom) return customReset();
    delete coloringSaved[activePage.id];
    saveColoring();
    drawColoringStage();
  };
  // after a print, one gentle tip for the grown-up (once per session)
  const printTip = () => { if (window.Toonari && Toonari.nudge) Toonari.nudge.tip("coloring_print", "Make a whole coloring book and get it printed", "📦 Order", "set:" + colorCat, "coloring_tip"); };
  $("#color-print-blank").onclick = async () => {
    await printPages(activeCustom ? customPrintHTML(activeCustom, false) : coloringPrintHTML(activePage, {}), "A4");
    printTip();
  };
  $("#color-print-mine").onclick = async () => {
    await printPages(activeCustom ? customPrintHTML(activeCustom, true) : coloringPrintHTML(activePage, coloringSaved[activePage.id] || {}), "A4");
    printTip();
  };
  $("#color-print-all").onclick = async () => {
    await printPages(COLORING_PAGES.filter((p) => p.cat === colorCat).map((p) => coloringPrintHTML(p, {})).join(""), "A4");
    printTip();
  };
  $("#color-to-book").onclick = async () => {
    if (book.pages.length >= 40) return toast("Your book is full (40 pages)!");
    try {
      const img = activeCustom
        ? await customToBookImage(activeCustom)
        : await coloringToImage(activePage, coloringSaved[activePage.id] || {});
      book.pages.push({ img, text: "" });
      current = book.pages.length - 1;
      markDirty();
      saveDraft();
      toast("📖 Added to your book!");
      location.hash = "#book";
    } catch {
      toast("😮 Oops, could not add that page.");
    }
  };
}

setupColoring();
if (location.hash === "#coloring") renderColoring();
