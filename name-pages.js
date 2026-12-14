/* =========================================================
   Toonari – ✍️ My Name pages
   Coloring + tracing pages made from the kid's own name
   (English or Arabic). Adds a "My Name" set to Coloring.
   Loaded right after coloring.js.
   ========================================================= */
COLOR_CATS.push(["name", "✍️ My Name"]);
const KIDNAME_KEY = "toonari-kidname";
let kidName = localStorage.getItem(KIDNAME_KEY) || "";
let namePagesFor = null;

const isArabic = (s) => /[؀-ۿ]/.test(s);

function nameSize(name, max, room) {
  return Math.min(max, Math.floor(room / (Math.max(2, [...name].length) * 0.62)));
}

function nameArtBig(name, font) {
  const size = nameSize(name, 150, 360);
  let art = `<rect class="bg" width="400" height="280"/>`;
  art += outlinedText(200, 140 + size * 0.36, size, name, font);
  art += starPts(42, 42, 24) + starPts(358, 42, 20) + starPts(130, 30, 11) + starPts(275, 30, 11);
  art += heart(44, 240, 16) + heart(356, 240, 18) + flower(200, 252, 13) + flower(120, 258, 9) + flower(280, 258, 9);
  return art;
}

function nameArtTrace(name, font) {
  const size = nameSize(name, 64, 330);
  let art = `<rect class="bg" width="400" height="280"/>`;
  art += outlinedText(200, 56, Math.round(size * 0.8), name, font, 2);
  art += starPts(30, 40, 14) + starPts(370, 40, 14);
  for (const y of [148, 238]) {
    art += `<line class="ln" x1="30" y1="${y}" x2="370" y2="${y}" stroke="#e0dcf0" stroke-width="1.5"/>`;
    art += `<line class="ln" x1="30" y1="${y - size * 0.72}" x2="370" y2="${y - size * 0.72}" stroke="#eeeaf8" stroke-width="1.2" stroke-dasharray="6 6"/>`;
    art += traceText(200, y - 4, size, name, font);
  }
  return art;
}

function nameArtCrown(name, font) {
  const size = nameSize(name, 110, 340);
  let art = `<rect class="bg" width="400" height="280"/>`;
  art += placeIcon("crown", 200, 72, 110);
  art += outlinedText(200, 200 + size * 0.3, size, name, font, 3);
  art += heart(50, 70, 16) + heart(350, 70, 16) + starPts(50, 250, 14) + starPts(350, 250, 14);
  return art;
}

function refreshNamePages() {
  const name = kidName.trim() || (LANG === "ar" ? "اسمي" : "My Name");
  if (name === namePagesFor) return;
  if (namePagesFor !== null) {
    // the shapes changed, so old colors no longer fit
    for (const id of ["name-big", "name-trace", "name-crown"]) delete coloringSaved[id];
    saveColoring();
  }
  namePagesFor = name;
  for (let i = COLORING_PAGES.length - 1; i >= 0; i--) if (COLORING_PAGES[i].cat === "name") COLORING_PAGES.splice(i, 1);
  const rtl = isArabic(name), font = rtl ? FONT_AR : FONT_EN;
  const ar = LANG === "ar";
  COLORING_PAGES.push(
    { id: "name-big", cat: "name", emoji: "🌟", name, art: nameArtBig(name, font), rtl },
    { id: "name-trace", cat: "name", emoji: "✍️", name: ar ? `تتبّع ${name}` : `Trace ${name}`, art: nameArtTrace(name, font), rtl: rtl || ar },
    { id: "name-crown", cat: "name", emoji: "👑", name, art: nameArtCrown(name, font), rtl },
  );
}
refreshNamePages();
if (sessionStorage.getItem("toonari-name-cat")) { sessionStorage.removeItem("toonari-name-cat"); colorCat = "name"; }

// show the name box with the "My Name" set
const _renderColoringBase = renderColoring;
renderColoring = function () {
  refreshNamePages();
  _renderColoringBase();
  $("#name-bar").classList.toggle("hidden", colorCat !== "name");
};

(function setupNamePages() {
  const input = $("#name-input");
  input.value = kidName;
  let timer = null;
  input.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      kidName = input.value.slice(0, 14);
      localStorage.setItem(KIDNAME_KEY, kidName);
      renderColoring();
    }, 400);
  };
})();
if (location.hash === "#coloring") renderColoring();
