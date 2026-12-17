/* =========================================================
   Toonari – 🎨 Book Studio (owner only, #studio)
   Make a paid "cartoon story book" PDF from a customer's photos:
   customer → photos (each one a cartoon page) → cover, dedication,
   The End → preview → PDF (A4/A5) + WhatsApp delivery message.
   Everything runs on this device: photos are never uploaded.
   Only the order details (no photos) are kept, in localStorage
   "toonari-studio-last", so a half-done order survives a reload.
   Reuses: cartoonize() (cartoon-me.js), fileToItem()/makeLineArt()
   (photo-coloring.js), STORIES/storyText() (stories.js),
   ToonariPDF.makePDF/wrap/ready (pdf-export.js), ownerIsAdmin (owner.js).
   ========================================================= */
(function () {
  const SAVE_KEY = "toonari-studio-last";
  const MAX_PHOTOS = 30, MIN_PHOTOS = 3;
  const TITLE_FONT = '"Fredoka", "Baloo Bhaijaan 2", sans-serif';
  const BODY_FONT = '"Baloo Bhaijaan 2", "Fredoka", sans-serif';
  const SIZES = { a4: { w: 1240, h: 1754, label: "A4" }, a5: { w: 874, h: 1240, label: "A5" }, a4l: { w: 1754, h: 1240, label: "A4 landscape" } };
  const STYLES = [["cartoon", "🎨 Cartoon"], ["pastel", "🌸 Pastel"], ["comic", "💥 Comic"], ["coloring", "🖍️ Coloring"], ["photo", "🖼️ As is"]];
  // page layouts: where the picture goes and where the words go
  const LAYOUTS = [["auto", "✨ Auto mix"], ["full", "🖼️ Full picture + words box"], ["top", "⬆️ Picture top"], ["bottom", "⬇️ Picture bottom"], ["left", "⬅️ Picture left"], ["right", "➡️ Picture right"], ["text", "📝 Words page"]];

  /* ---------------- words printed in the book (book language, not the page language) ---------------- */
  const BOOK = {
    en: {
      title: "{n}'s Big Adventure",
      sub: "A Toonari story starring {n}",
      forN: "For {n}",
      ded: "This book was made with love, just for {n}.\nNever stop dreaming, laughing and exploring!",
      end: "The End",
      endSub: "Made with love by Toonari",
      band: "Preview – the full book comes after payment",
      age: "a whole year older",
    },
    ar: {
      title: "مغامرة {n} الكبيرة",
      sub: "قصة من تونآري بطولة {n}",
      forN: "إلى {n}",
      ded: "صُنع هذا الكتاب بكل حب من أجل {n}.\nلا تتوقف{|ي} أبدًا عن الحلم والضحك والاكتشاف!",
      end: "النهاية",
      endSub: "صُنع بحب في تونآري",
      band: "معاينة – الكتاب كاملًا بعد الدفع",
      age: "",
    },
  };

  /* Extra occasions. Tokens like stories.js: {n} name, {boy|girl}, plus {a} = age. */
  const EXTRA = {
    adventure: { emoji: "🌟", color: "#5b8cff", name: "Big adventure (everyday photos)", lines: {
      en: ["This is {n}. Every day is a new adventure!", "{n} loves to explore, to play and to laugh.", "Look! {n} found something amazing today.", "{n} is brave and kind, and always ready to help.", "With family and friends, every moment is special.", "{n} can run fast, jump high and dream big.", "Some days are calm, and some days are wild. All of them are fun!", "{n} learns something new every single day.", "Everyone who knows {n} smiles a little more.", "And the adventure goes on… because {n} is amazing!"],
      ar: ["هذ{ا|ه} {n}. كل يوم مغامرة جديدة!", "{n} {يحب|تحب} الاستكشاف واللعب والضحك.", "انظروا! وجد{|ت} {n} شيئًا مدهشًا اليوم.", "{n} {شجاع|شجاعة} و{لطيف|لطيفة}، و{مستعد|مستعدة} دائمًا للمساعدة.", "مع العائلة والأصدقاء، كل لحظة مميزة.", "{n} {يركض|تركض} بسرعة، و{يقفز|تقفز} عاليًا، و{يحلم|تحلم} أحلامًا كبيرة.", "بعض الأيام هادئة، وبعضها مليء بالحركة. وكلها ممتعة!", "{n} {يتعلم|تتعلم} شيئًا جديدًا كل يوم.", "كل من يعرف {n} يبتسم أكثر.", "وتستمر المغامرة… لأن {n} {رائع|رائعة}!"] } },
    birthday: { emoji: "🎂", color: "#ff6b8b", name: "Birthday", lines: {
      en: ["Today is a very special day. It is {n}'s birthday!", "{n} woke up with a big, sunny smile. {n} is now {a}!", "Balloons, ribbons and stars filled the whole house.", "Friends and family came to say: Happy birthday, {n}!", "{n} played games, danced and laughed all day long.", "There were presents to open. What could be inside?", "Then came the cake, with candles shining bright.", "{n} closed {his|her} eyes and made a secret wish.", "Everyone sang, and {n} blew out the candles. Whoosh!", "What a magical birthday! We love you, {n}!"],
      ar: ["اليوم يوم مميز جدًا. إنه عيد ميلاد {n}!", "استيقظ{|ت} {n} بابتسامة كبيرة مشرقة. كبر{|ت} سنة كاملة!", "البالونات والأشرطة والنجوم ملأت البيت كله.", "جاء الأهل والأصدقاء ليقولوا: عيد ميلاد سعيد يا {n}!", "لعب{|ت} {n} ورقص{|ت} وضحك{|ت} طوال اليوم.", "كانت هناك هدايا لفتحها. ماذا يوجد في داخلها يا ترى؟", "ثم جاءت الكعكة، وشموعها تلمع وتضيء.", "أغمض{|ت} {n} {عينيه|عينيها} و{تمنّى|تمنّت} أمنية سرية.", "غنّى الجميع، و{نفخ|نفخت} {n} الشموع. فووو!", "يا له من عيد ميلاد سحري! نحبك يا {n}!"] } },
    eid: { emoji: "🌙", color: "#2fb67c", name: "Eid", lines: {
      en: ["Eid is here! {n} woke up early, full of excitement.", "{n} put on brand new clothes and looked so smart.", "The whole family hugged and said: Eid Mubarak!", "{n} visited grandma and grandpa, who gave lots of kisses.", "There were sweets and maamoul on every table. Yum!", "{n} got Eidiya and felt like the richest kid in town.", "Cousins came to play, and the house was full of laughter.", "{n} shared sweets with friends, because sharing makes hearts happy.", "At night, the sky sparkled like the lights of Eid.", "Eid Mubarak, {n}! May every day be as happy as today."],
      ar: ["جاء العيد! استيقظ{|ت} {n} باكرًا والفرح يملأ قلب{ه|ها}.", "لبس{|ت} {n} ملابس العيد الجديدة وبد{ا|ت} {رائعًا|رائعة}.", "تعانقت العائلة كلها وقالوا: عيد مبارك!", "زار{|ت} {n} الجد والجدة، فقبّلا{ه|ها} كثيرًا.", "الحلويات والمعمول على كل طاولة. يا سلام!", "أخذ{|ت} {n} العيدية وشعر{|ت} أن{ه|ها} أغنى {طفل|طفلة} في المدينة.", "جاء الأقارب للعب، وامتلأ البيت بالضحك.", "شارك{|ت} {n} الحلوى مع الأصدقاء، فالمشاركة تُفرح القلب.", "في الليل، لمعت السماء مثل أضواء العيد.", "عيد مبارك يا {n}! كل عام وأنت{|ِ} بخير."] } },
    sibling: { emoji: "👶", color: "#9b6bff", name: "New baby brother / sister", lines: {
      en: ["{n} has big news: a new baby is coming to the family!", "{n} helped get everything ready: tiny socks, a soft blanket, a little bed.", "Then the day came. Hello, little one!", "The baby was so small. {n} said hello very gently.", "{n} is now a big {brother|sister}. What an important job!", "{n} sang songs and made funny faces. The baby smiled!", "{n} helped at bath time, with lots of bubbles.", "Sometimes the baby cried, and {n} knew just how to help.", "Mom and Dad said: We are so proud of you, {n}.", "Big hearts have room for everyone. Welcome, baby, and well done, {n}!"],
      ar: ["عند {n} خبر كبير: طفل جديد قادم إلى العائلة!", "ساعد{|ت} {n} في تجهيز كل شيء: جوارب صغيرة، وبطانية ناعمة، وسرير صغير.", "ثم جاء اليوم الموعود. أهلًا أيها الصغير!", "كان المولود صغيرًا جدًا. قال{|ت} {n} له مرحبًا بلطف شديد.", "أصبح{|ت} {n} {الأخ الكبير|الأخت الكبيرة}. يا لها من مهمة مهمة!", "{غنّى|غنّت} {n} الأغاني وصنع{|ت} وجوهًا مضحكة. فابتسم المولود!", "ساعد{|ت} {n} وقت الحمّام، مع فقاعات كثيرة.", "أحيانًا يبكي المولود، و{n} {يعرف|تعرف} تمامًا كيف {يساعد|تساعد}.", "قالت ماما وبابا: نحن فخوران بك جدًا يا {n}.", "القلوب الكبيرة تتسع للجميع. أهلًا بالمولود، وأحسنت{َ|ِ} يا {n}!"] } },
    bedtime: { emoji: "🛏️", color: "#3a4fa8", name: "Bedtime adventure", lines: {
      en: ["When the moon came up, {n} put on cozy pajamas.", "{n} brushed {his|her} teeth and jumped into bed.", "But tonight, the bed began to float… up, up, up!", "{n} flew past sleepy clouds and twinkling stars.", "A friendly owl waved: Welcome to Dreamland, {n}!", "In Dreamland, the trees were made of candy floss.", "{n} raced a shooting star, and the star said: You win!", "The moon told {n} a funny story, and they giggled together.", "Then the bed floated gently home, soft as a feather.", "Good night, {n}. Sweet dreams until tomorrow."],
      ar: ["عندما طلع القمر، لبس{|ت} {n} بيجامة دافئة.", "فرّش{|ت} {n} أسنان{ه|ها} وقفز{|ت} إلى السرير.", "لكن الليلة، بدأ السرير يطفو… عاليًا، عاليًا، عاليًا!", "طار{|ت} {n} بين الغيوم النعسانة والنجوم اللامعة.", "لوّحت بومة لطيفة: أهلًا بك في أرض الأحلام يا {n}!", "في أرض الأحلام، كانت الأشجار من غزل البنات.", "تسابق{|ت} {n} مع نجمة مذنّبة، فقالت النجمة: أنت{َ|ِ} {الفائز|الفائزة}!", "حكى القمر لـ{n} قصة مضحكة، فضحكا معًا.", "ثم عاد السرير إلى البيت بهدوء، خفيفًا كالريشة.", "تصبح{|ين} على خير يا {n}. أحلامًا سعيدة حتى الغد."] } },
  };
  const STORY_NAMES = { school: "First day of school", ramadan: "Ramadan lantern", space: "Space rocket", sea: "Sea treasure", lion: "Little lion", castle: "Magic castle", petra: "Petra, the pink city", wadirum: "Wadi Rum stars" };
  const THEME_ORDER = ["adventure", "birthday", "school", "eid", "sibling", "bedtime", "ramadan", "space", "sea", "lion", "castle", "petra", "wadirum"];
  // extra lines when there are more photos than the story has pages (put before the last line)
  const FILLERS = {
    en: ["{n} laughed and laughed. What a wonderful day!", "Everywhere {n} went, new friends came to play.", "{n} was brave, kind and full of big ideas.", "Look at that smile! {n} was having so much fun."],
    ar: ["ضحك{|ت} {n} كثيرًا. يا له من يوم رائع!", "أينما ذهب{|ت} {n}، جاء أصدقاء جدد للعب.", "كان{|ت} {n} {شجاعًا|شجاعة} و{لطيفًا|لطيفة} و{مليئًا|مليئة} بالأفكار الكبيرة.", "انظروا إلى هذه الابتسامة! {n} {يستمتع|تستمتع} كثيرًا."],
  };

  function themeOf(id) {
    if (EXTRA[id]) return { id, emoji: EXTRA[id].emoji, color: EXTRA[id].color, name: EXTRA[id].name, lines: EXTRA[id].lines };
    const s = (typeof STORIES !== "undefined" ? STORIES : []).find((x) => x.id === id);
    if (s) return { id, emoji: s.emoji, color: s.color, name: STORY_NAMES[id] || s.title.en.replace("{n}", "…"), lines: { en: s.pages.map((p) => p.en), ar: s.pages.map((p) => p.ar) } };
    return themeOf("adventure");
  }
  const themeIds = () => THEME_ORDER.filter((id) => EXTRA[id] || (typeof STORIES !== "undefined" && STORIES.some((s) => s.id === id)));

  /* ---------------- state ---------------- */
  const S = {
    name: "", age: "", girl: false, lang: LANG, theme: "adventure", order: "", size: "a5", code: "",
    title: "", titleCustom: false, ded: "", dedCustom: false, msgCustom: false,
    pages: [], // { id, file, url, img, style, art, artImg, busy, text, custom }
    cover: 0,
    storyMode: "theme", // "theme" = words from the story theme, "own" = the owner pastes the story
    story: "",
    sheetCut: true, // character sheet poses: true = background cut out, false = keep sheet paper
  };
  let built = false;

  const kid = () => S.name.trim() || (S.lang === "ar" ? "آدم" : "Adam");
  const fill = (txt) => {
    const age = String(S.age || "").trim() || BOOK[S.lang].age;
    return storyText(String(txt || ""), kid(), S.girl).replace(/\{a\}/g, age).replace(/\s+([!.،])/g, "$1");
  };
  function linesFor(n) {
    const L = themeOf(S.theme).lines[S.lang];
    if (n <= 1) return L.slice(0, 1);
    const body = L.slice(0, -1), last = L[L.length - 1];
    if (n <= L.length) return body.slice(0, n - 1).concat(last);
    const extra = [];
    for (let k = 0; k < n - L.length; k++) extra.push(FILLERS[S.lang][k % FILLERS[S.lang].length]);
    return body.concat(extra, last);
  }
  /** the pasted story → one paragraph per page (empty line between pages; "Page 1:" / "1." prefixes dropped) */
  function paragraphs() {
    const t = String(S.story || "").replace(/\r/g, "").trim();
    if (!t) return [];
    const parts = /\n\s*\n/.test(t) ? t.split(/\n\s*\n+/) : t.split(/\n+/);
    return parts
      .map((x) => x.replace(/^\s*(?:(?:page|صفحة|الصفحة)\s*[\d٠-٩]+\s*[:.\-–)]?|[\d٠-٩]+\s*[.)\-–:])\s*/i, "").replace(/\s*\n\s*/g, " ").trim())
      .filter(Boolean)
      .map(fill);
  }
  function refreshTexts(force) {
    const L = S.storyMode === "own" ? paragraphs() : linesFor(S.pages.length);
    if (S.storyMode === "own") S.pages.forEach((p, i) => { if (force || !p.custom) { p.text = L[i] || ""; p.custom = false; } });
    else
    S.pages.forEach((p, i) => { if (force || !p.custom) { p.text = fill(L[i]); p.custom = false; } });
    paintStoryCount();
    if (force || !S.titleCustom) { S.title = fill(BOOK[S.lang].title); S.titleCustom = false; }
    if (force || !S.dedCustom) { S.ded = fill(BOOK[S.lang].ded); S.dedCustom = false; }
  }

  function save() {
    const keep = {};
    ["name", "age", "girl", "lang", "theme", "order", "size", "code", "title", "titleCustom", "ded", "dedCustom", "storyMode", "story"].forEach((k) => (keep[k] = S[k]));
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(keep)); } catch { /* storage full or blocked */ }
  }
  function load() {
    try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")); } catch { /* ignore */ }
    if (!SIZES[S.size]) S.size = "a5";
    if (!BOOK[S.lang]) S.lang = "en";
    if (S.storyMode !== "own") S.storyMode = "theme";
  }

  /* ---------------- owner gate + header link ---------------- */
  const isOwner = () => typeof ownerIsAdmin !== "undefined" && ownerIsAdmin === true;
  function syncLinks() {
    const navOwner = document.getElementById("nav-owner");
    const show = navOwner ? !navOwner.classList.contains("hidden") : isOwner();
    document.getElementById("nav-studio")?.classList.toggle("hidden", !show);
    document.querySelectorAll(".studio-owner-link").forEach((el) => el.classList.toggle("hidden", !show));
    if (built && !show && !$("#view-studio").classList.contains("hidden") && ownerIsAdmin === false) render();
  }
  const navOwner = document.getElementById("nav-owner");
  if (navOwner) new MutationObserver(syncLinks).observe(navOwner, { attributes: true, attributeFilter: ["class"] });
  syncLinks();

  async function render() {
    const root = $("#studio-root");
    if (!root) return;
    if (typeof ownerIsAdmin !== "undefined" && ownerIsAdmin === null && typeof ownerCheck === "function") {
      if (!built) root.innerHTML = `<p class="muted">Checking owner account…</p>`;
      await ownerCheck();
    }
    if (!isOwner()) {
      root.innerHTML = `<div class="panel studio-locked"><h3>Owners only</h3><p class="muted">Sign in with the owner account to use the studio.</p></div>`;
      built = false;
      return;
    }
    if (!built) build(root);
  }
  document.addEventListener("toonari:view", (e) => { if (e.detail === "studio") render(); });

  /* ---------------- UI ---------------- */
  function build(root) {
    load();
    built = true;
    root.innerHTML = `
<div class="studio">
  <section class="panel st-step">
    <h3><span class="st-n">1</span> <span>Customer</span></h3>
    <div class="st-grid">
      <label>Kid's name<input type="text" id="st-kid" maxlength="30" autocomplete="off" data-no-i18n /></label>
      <label>Age<input type="number" id="st-age" min="1" max="15" inputmode="numeric" /></label>
      <label>Order ID (optional)<input type="text" id="st-order" maxlength="30" autocomplete="off" /></label>
      <label>Story theme<select id="st-theme"></select></label>
    </div>
    <div class="st-row"><span class="field-label">Hero</span><div class="chip-row" id="st-girl"></div></div>
    <div class="st-row"><span class="field-label">Book language</span><div class="chip-row" id="st-lang"></div></div>
    <button type="button" class="cbtn cbtn-white st-small" id="st-new">🧹 New order</button>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">2</span> <span>Photos</span></h3>
    <p class="muted">3 to 30 pages. Each photo becomes one cartoon page, or add a character sheet: every pose on it becomes a page. Pictures stay on this device.</p>
    <div class="st-drops">
      <div class="st-drop" id="st-drop" role="button" tabindex="0"><b>📷 Add photos</b><span class="muted">Tap to pick, or drop photos here</span></div>
      <div class="st-drop st-drop-sheet" id="st-sheet-drop" role="button" tabindex="0"><b>🧍 Add character sheet</b><span class="muted">One picture with many poses: each pose becomes a page, the best one goes on the cover</span></div>
    </div>
    <input type="file" id="st-file" accept="image/*" multiple hidden />
    <input type="file" id="st-sheet-file" accept="image/*" multiple hidden />
    <div class="st-row hidden" id="st-cut-row"><span class="field-label">Character sheet background</span><div class="chip-row" id="st-cut"></div></div>
    <div class="st-row"><span class="field-label">Style for all pages</span><div class="chip-row" id="st-style-all"></div></div>
    <p class="st-count muted" id="st-count"></p>
    <ol class="st-pages" id="st-pages"></ol>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">3</span> <span>Story, cover and layout</span></h3>
    <div class="st-row"><span class="field-label">Story words</span><div class="chip-row" id="st-mode"></div></div>
    <div id="st-own" class="st-own hidden">
      <label>Your story<textarea id="st-story" rows="9" dir="auto" placeholder="Paste the whole story here. Leave an empty line between pages.&#10;&#10;Once upon a time, Yasmeen found a magic book…&#10;&#10;She opened it, and a little star jumped out!"></textarea></label>
      <p class="muted st-story-count" id="st-story-count"></p>
      <button type="button" class="cbtn cbtn-white st-small hidden" id="st-textpages"></button>
    </div>
    <div class="st-row"><span class="field-label">Page layout (all pages)</span><div class="chip-row st-layouts" id="st-layout-all"></div></div>
    <p class="muted">✨ Auto mix picks a nice layout for each page: short words get a full-page picture, long words get more room. Each page can still have its own layout.</p>
    <label>Cover title<input type="text" id="st-title" maxlength="60" dir="auto" data-no-i18n /></label>
    <label>Dedication page<textarea id="st-ded" rows="3" dir="auto"></textarea></label>
    <p class="muted">Tip: ⭐ on a page picks the cover picture. Story words can be changed on each page.</p>
    <button type="button" class="cbtn cbtn-white st-small" id="st-refill">↺ Reset all page words</button>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">4</span> <span>Preview</span></h3>
    <div class="st-row"><span class="field-label">Paper size</span><div class="chip-row" id="st-size"></div></div>
    <button type="button" class="cbtn cbtn-white" id="st-preview">👀 Show all pages</button>
    <div class="st-sheets" id="st-sheets"></div>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">5</span> <span>Send</span></h3>
    <div class="st-actions">
      <button type="button" class="cbtn cbtn-sun" id="st-pdf-preview">🔒 Make preview (2 pages, watermarked)</button>
      <button type="button" class="cbtn cbtn-grape" id="st-pdf">📕 Make book PDF</button>
    </div>
    <p class="muted st-file" id="st-filename" data-no-i18n></p>
    <label>Discount code for next book (optional)<input type="text" id="st-code" maxlength="20" autocomplete="off" placeholder="CODE" /></label>
    <label>WhatsApp message<textarea id="st-msg" rows="9" dir="auto"></textarea></label>
    <div class="st-actions">
      <button type="button" class="cbtn cbtn-white" id="st-copy">💬 Copy WhatsApp delivery message</button>
      <button type="button" class="cbtn cbtn-white" id="st-copy-pre">💬 Copy preview message</button>
    </div>
  </section>
</div>`;

    // customer
    const sel = $("#st-theme");
    themeIds().forEach((id) => {
      const th = themeOf(id), o = document.createElement("option");
      o.value = id; o.textContent = th.name;
      o.dataset.emoji = th.emoji;
      sel.appendChild(o);
    });
    // emoji added after translation would miss: prefix with a separate text node the translator ignores
    [...sel.options].forEach((o) => o.prepend(document.createTextNode(o.dataset.emoji + " ")));
    sel.value = S.theme;
    $("#st-kid").value = S.name;
    $("#st-age").value = S.age;
    $("#st-order").value = S.order;
    $("#st-code").value = S.code;
    $("#st-kid").oninput = (e) => { S.name = e.target.value; changed(); };
    $("#st-age").oninput = (e) => { S.age = e.target.value; changed(); };
    $("#st-order").oninput = (e) => { S.order = e.target.value.trim(); paintMsg(); save(); };
    $("#st-code").oninput = (e) => { S.code = e.target.value.trim().toUpperCase(); paintMsg(); save(); };
    sel.onchange = () => { S.theme = sel.value; changed(); };
    makeChips($("#st-girl"), [[false, "👦 Boy"], [true, "👧 Girl"]], S.girl, (v) => { S.girl = v; changed(); });
    makeChips($("#st-lang"), [["en", "English"], ["ar", "العربية"]], S.lang, (v) => { S.lang = v; S.msgCustom = false; changed(); });
    $("#st-lang").dataset.noI18n = "";
    makeChips($("#st-size"), [["a5", "A5 (small book)"], ["a4", "A4"], ["a4l", "A4 landscape"]], S.size, (v) => { S.size = v; save(); paintMsg(); livePreview(); });
    $("#st-new").onclick = newOrder;

    // photos
    const drop = $("#st-drop"), input = $("#st-file");
    drop.onclick = () => input.click();
    drop.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } };
    input.onchange = () => { addFiles([...input.files]); input.value = ""; };
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); addFiles([...e.dataTransfer.files]); };
    makeChips($("#st-style-all"), STYLES, null, (v) => { S.pages.forEach((p) => { if (p.style !== "sheet" && p.style !== "text") { p.style = v; queue(p); } }); paintPages(); });
    const sDrop = $("#st-sheet-drop"), sInput = $("#st-sheet-file");
    sDrop.onclick = () => sInput.click();
    sDrop.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sInput.click(); } };
    sInput.onchange = async () => { const fs = [...sInput.files]; sInput.value = ""; for (const f of fs) await addSheet(f); };
    sDrop.ondragover = (e) => { e.preventDefault(); sDrop.classList.add("over"); };
    sDrop.ondragleave = () => sDrop.classList.remove("over");
    sDrop.ondrop = (e) => { e.preventDefault(); sDrop.classList.remove("over"); (async () => { for (const f of [...e.dataTransfer.files]) await addSheet(f); })(); };
    makeChips($("#st-cut"), [[true, "✂️ Cut out (on story scenes)"], [false, "🖼️ Keep sheet paper"]], S.sheetCut, async (v) => {
      S.sheetCut = v;
      for (const p of S.pages) if (p.style === "sheet") { p.art = v ? p.sheet.cut : p.sheet.plain; p.artImg = await loadImage(p.art); }
      paintPages();
    });

    // story
    makeChips($("#st-mode"), [["theme", "🪄 From the story theme"], ["own", "📝 My own story"]], S.storyMode, (v) => {
      S.storyMode = v;
      $("#st-own").classList.toggle("hidden", v !== "own");
      refreshTexts(true); paintPageTexts(); save(); livePreview();
      if (v === "own" && !S.story.trim()) $("#st-story").focus();
    });
    $("#st-own").classList.toggle("hidden", S.storyMode !== "own");
    $("#st-story").value = S.story;
    $("#st-story").oninput = (e) => { S.story = e.target.value; refreshTexts(false); paintPageTexts(); save(); livePreview(); };
    $("#st-textpages").onclick = addTextPages;
    makeChips($("#st-layout-all"), LAYOUTS, null, (v) => { S.pages.forEach((p) => (p.layout = v)); paintPages(); livePreview(); });

    // words
    $("#st-title").oninput = (e) => { S.title = e.target.value; S.titleCustom = !!S.title.trim(); if (!S.titleCustom) refreshTexts(false); paintMsg(); save(); };
    $("#st-ded").oninput = (e) => { S.ded = e.target.value; S.dedCustom = !!S.ded.trim(); save(); };
    $("#st-refill").onclick = () => { refreshTexts(true); paintWords(); paintPageTexts(); paintMsg(); save(); toast("Words reset"); };

    // preview + export
    $("#st-preview").onclick = () => showSheets(false);
    $("#st-pdf").onclick = (e) => exportPDF(false, e.currentTarget);
    $("#st-pdf-preview").onclick = (e) => exportPDF(true, e.currentTarget);
    $("#st-msg").oninput = () => { S.msgCustom = true; };
    $("#st-copy").onclick = () => { if (S.msgCustom) copy($("#st-msg").value); else copy(message(false)); };
    $("#st-copy-pre").onclick = () => copy(message(true));

    refreshTexts(false);
    paintWords();
    paintPages();
    paintMsg();
  }

  function changed() { refreshTexts(false); paintWords(); paintPageTexts(); paintMsg(); save(); livePreview(); }

  /** keep the page preview fresh while editing (only once it was opened) */
  let previewTimer = 0;
  function livePreview() {
    const box = $("#st-sheets");
    if (!box || !box.children.length) return;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => showSheets(true), 500);
  }

  /** "8 parts of the story · 14 pictures" + what happens with the extra ones */
  function paintStoryCount() {
    const el = $("#st-story-count"), btn = $("#st-textpages");
    if (!el) return;
    const n = paragraphs().length, pics = S.pages.length;
    btn.classList.add("hidden");
    if (S.storyMode !== "own" || !n) { el.textContent = S.storyMode === "own" ? "Tip: one part of the story = one page." : ""; return; }
    let msg = `📖 ${n} story parts · 🖼️ ${pics} pages.`;
    if (n > pics) {
      const k = Math.min(n - pics, MAX_PHOTOS - pics);
      msg += ` ${n - pics} parts have no page yet: add more pictures, or make words pages.`;
      if (k > 0) { btn.textContent = `➕ Make ${k} words pages for the rest`; btn.classList.remove("hidden"); }
    } else if (n < pics) msg += ` ${pics - n} pictures have no words: they become full-picture pages.`;
    else msg += " ✅ Every page has its words.";
    el.textContent = msg;
  }
  function addTextPages() {
    const need = Math.min(paragraphs().length - S.pages.length, MAX_PHOTOS - S.pages.length);
    for (let k = 0; k < need; k++) S.pages.push({ id: "t" + Date.now() + k + Math.random().toString(36).slice(2, 5), file: null, url: "", img: null, style: "text", art: null, artImg: null, busy: false, text: "", custom: false, layout: "text" });
    refreshTexts(false); paintPages(); livePreview();
    toast(`📝 ${need} words pages added`);
  }

  function paintWords() {
    if ($("#st-title") !== document.activeElement) $("#st-title").value = S.title;
    if ($("#st-ded") !== document.activeElement) $("#st-ded").value = S.ded;
    $("#st-filename").textContent = "📄 " + fileName(false);
  }

  function newOrder() {
    if ((S.pages.length || S.name) && !confirm("Start a new order? Photos and words of this one will be cleared.")) return;
    S.pages.forEach((p) => p.url && URL.revokeObjectURL(p.url));
    Object.assign(S, { name: "", age: "", girl: false, order: "", code: "", titleCustom: false, dedCustom: false, msgCustom: false, pages: [], cover: 0, story: "" });
    $("#st-story").value = "";
    ["#st-kid", "#st-age", "#st-order", "#st-code"].forEach((s) => ($(s).value = ""));
    makeChips($("#st-girl"), [[false, "👦 Boy"], [true, "👧 Girl"]], S.girl, (v) => { S.girl = v; changed(); });
    $("#st-sheets").innerHTML = "";
    refreshTexts(true);
    paintWords(); paintPages(); paintMsg(); save();
  }

  /* ---------------- photos → pages ---------------- */
  async function addFiles(files) {
    const imgs = files.filter((f) => f && f.type && f.type.startsWith("image/"));
    if (imgs.length < files.length) toast("Please pick photo files 📷");
    const room = MAX_PHOTOS - S.pages.length;
    if (imgs.length > room) toast(`${MAX_PHOTOS} pages is the max`);
    for (const file of imgs.slice(0, Math.max(0, room))) {
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImage(url);
        const prev = [...S.pages].reverse().find((q) => STYLES.some((st) => st[0] === q.style));
        const style = prev ? prev.style : S.storyMode === "own" ? "photo" : "cartoon";
        const p = { id: "p" + Date.now() + Math.random().toString(36).slice(2, 6), file, url, img, style, art: null, artImg: null, busy: false, text: "", custom: false, layout: "auto" };
        S.pages.push(p);
        queue(p);
      } catch {
        URL.revokeObjectURL(url);
        toast("😮 Could not open that picture (try JPG or PNG)");
      }
    }
    refreshTexts(false);
    paintPages();
  }

  /** character sheet → one page per pose (already drawn, no painting needed) */
  async function addSheet(file) {
    if (!file.type || !file.type.startsWith("image/")) return toast("Please pick a picture file 📷");
    const room = MAX_PHOTOS - S.pages.length;
    if (room <= 0) return toast(`${MAX_PHOTOS} pages is the max`);
    const url = URL.createObjectURL(file);
    const drop = $("#st-sheet-drop");
    drop.classList.add("busy");
    try {
      const img = await loadImage(url);
      await new Promise((r) => setTimeout(r, 30)); // let "busy" show
      const { bg, poses } = ToonariPoses.split(img);
      if (poses.length < 2) { toast("😮 Could not find poses. Use a sheet with a plain background."); return; }
      const firstNew = S.pages.length, hadPages = S.pages.some((p) => p.artImg || p.img);
      const take = poses.slice(0, room);
      if (poses.length > room) toast(`Only ${room} of ${poses.length} poses fit (${MAX_PHOTOS} pages max)`);
      for (const ps of take) {
        const cut = ps.cut.toDataURL("image/png"), plain = ps.plain.toDataURL("image/jpeg", 0.92);
        const art = S.sheetCut ? cut : plain;
        const artImg = await loadImage(art);
        S.pages.push({ id: "p" + Date.now() + Math.random().toString(36).slice(2, 6), file: null, url: art, img: artImg, style: "sheet", art, artImg, busy: false, text: "", custom: false, layout: "auto", sheet: { cut, plain, bust: ps.bust, bg } });
      }
      // nice full-body pose on the cover, unless the owner already has pages
      if (!hadPages) S.cover = firstNew + Math.min(ToonariPoses.pickCover(take), take.length - 1);
      toast(`🧍 ${take.length} poses added as pages`);
      refreshTexts(false);
      paintPages();
    } catch (e) {
      console.error(e);
      toast("😮 Could not open that picture (try JPG or PNG)");
    } finally {
      URL.revokeObjectURL(url);
      drop.classList.remove("busy");
    }
  }

  // pictures are painted one at a time so the page stays responsive
  const jobs = [];
  let working = false;
  function queue(p) {
    p.busy = true;
    if (!jobs.includes(p)) jobs.push(p);
    if (!working) nextJob();
  }
  function nextJob() {
    const p = jobs.shift();
    if (!p) { working = false; return; }
    working = true;
    paintCard(p);
    setTimeout(async () => {
      const style = p.style;
      try {
        const art = await paintArt(p, style);
        if (p.style === style) {           // style not changed while painting
          p.art = art;
          p.artImg = await loadImage(art);
        } else if (!jobs.includes(p)) jobs.unshift(p);
      } catch (e) {
        console.error(e);
        toast("😮 Could not open that picture (try JPG or PNG)");
      }
      p.busy = jobs.includes(p);
      if (S.pages.includes(p)) paintCard(p);
      nextJob();
    }, 30);
  }
  async function paintArt(p, style) {
    if (style === "photo") {
      const s = Math.min(1, 1400 / Math.max(p.img.naturalWidth, p.img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(p.img.naturalWidth * s); c.height = Math.round(p.img.naturalHeight * s);
      c.getContext("2d").drawImage(p.img, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.9);
    }
    if (style === "coloring") {
      const item = await fileToItem(p.file);
      return makeLineArt(item);
    }
    return cartoonize(p.img, style, 60);
  }

  function paintPages() {
    const list = $("#st-pages");
    if (!list) return;
    list.innerHTML = "";
    if (S.cover >= S.pages.length) S.cover = 0;
    S.pages.forEach((p, i) => {
      const li = document.createElement("li");
      li.className = "st-card";
      li.dataset.id = p.id;
      li.innerHTML = `
        <div class="st-thumb"><img alt="" /><span class="st-num">${i + 1}</span><span class="st-busy hidden">🎨 Painting…</span></div>
        <div class="st-body">
          <div class="chip-row st-style"></div>
          <label class="st-layout-pick"><span>Layout</span><select class="st-layout" aria-label="Page layout"></select></label>
          <textarea rows="3" dir="auto" class="st-text" aria-label="Page words"></textarea>
          <div class="st-tools">
            <button type="button" class="icon-btn st-cover" title="Use as cover">⭐</button>
            <button type="button" class="icon-btn" data-mv="-1" title="Move up">⬆️</button>
            <button type="button" class="icon-btn" data-mv="1" title="Move down">⬇️</button>
            <button type="button" class="icon-btn" data-del title="Remove page">🗑️</button>
          </div>
        </div>`;
      const ls = li.querySelector(".st-layout");
      LAYOUTS.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; ls.appendChild(o); });
      ls.value = p.layout || "auto";
      ls.onchange = () => { p.layout = ls.value; livePreview(); };
      if (p.style === "text") {
        li.querySelector(".st-style").innerHTML = `<span class="muted">📝 Words page (no picture)</span>`;
        li.querySelector(".st-layout-pick").classList.add("hidden");
        li.querySelector(".st-cover").classList.add("hidden");
      } else if (p.style === "sheet") li.querySelector(".st-style").innerHTML = `<span class="muted">🧍 Pose from character sheet</span>`;
      else makeChips(li.querySelector(".st-style"), STYLES, p.style, (v) => { p.style = v; queue(p); });
      const ta = li.querySelector("textarea");
      ta.value = p.text;
      ta.oninput = () => { p.text = ta.value; p.custom = true; livePreview(); };
      li.querySelector(".st-cover").onclick = () => { S.cover = S.pages.indexOf(p); paintPages(); };
      li.querySelectorAll("[data-mv]").forEach((b) => (b.onclick = () => move(p, +b.dataset.mv)));
      li.querySelector("[data-del]").onclick = () => {
        const k = S.pages.indexOf(p);
        S.pages.splice(k, 1);
        if (p.url) URL.revokeObjectURL(p.url);
        if (S.cover > k || S.cover >= S.pages.length) S.cover = Math.max(0, S.cover - 1);
        refreshTexts(false); paintPages();
      };
      list.appendChild(li);
      paintCard(p);
    });
    const n = S.pages.length;
    $("#st-count").textContent = n ? `\u2066${n} / ${MAX_PHOTOS}\u2069` : "";
    $("#st-count").classList.toggle("st-warn", n > 0 && n < MIN_PHOTOS);
    $("#st-cut-row").classList.toggle("hidden", !S.pages.some((p) => p.style === "sheet"));
    paintStoryCount();
  }
  function paintCard(p) {
    const li = document.querySelector(`.st-card[data-id="${p.id}"]`);
    if (!li) return;
    if (p.art || p.url) li.querySelector("img").src = p.art || p.url;
    li.classList.toggle("st-is-text", p.style === "text");
    li.querySelector(".st-busy").classList.toggle("hidden", !p.busy);
    li.classList.toggle("st-is-cover", S.pages.indexOf(p) === S.cover);
    li.classList.toggle("st-is-pose", p.style === "sheet");
  }
  function paintPageTexts() {
    S.pages.forEach((p) => {
      const ta = document.querySelector(`.st-card[data-id="${p.id}"] textarea`);
      if (ta && ta !== document.activeElement) ta.value = p.text;
    });
  }
  function move(p, d) {
    const i = S.pages.indexOf(p), j = i + d;
    if (j < 0 || j >= S.pages.length) return;
    const coverP = S.pages[S.cover];
    [S.pages[i], S.pages[j]] = [S.pages[j], S.pages[i]];
    S.cover = S.pages.indexOf(coverP);
    refreshTexts(false);
    paintPages();
  }

  /* ---------------- drawing the book pages ---------------- */
  function rr(cx, x, y, w, h, r) {
    cx.beginPath();
    cx.moveTo(x + r, y);
    cx.arcTo(x + w, y, x + w, y + h, r);
    cx.arcTo(x + w, y + h, x, y + h, r);
    cx.arcTo(x, y + h, x, y, r);
    cx.arcTo(x, y, x + w, y, r);
    cx.closePath();
  }
  function tint(hex, amt) { // mix with white
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.round(v + (255 - v) * amt);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  /** object-fit: cover, faces are usually in the upper part so crop a bit more from the bottom */
  function drawCoverImg(cx, im, x, y, w, h, fy = 0.35) {
    const s = Math.max(w / im.width, h / im.height);
    const dw = im.width * s, dh = im.height * s;
    cx.drawImage(im, x + (w - dw) / 2, y + (h - dh) * fy, dw, dh);
  }
  function drawContainImg(cx, im, x, y, w, h) {
    const s = Math.min(w / im.width, h / im.height);
    const dw = im.width * s, dh = im.height * s;
    cx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  /* ---- character sheet poses ---- */
  const isPose = (p) => !!p && p.style === "sheet" && !!p.artImg;
  const isCutPose = (p) => isPose(p) && S.sheetCut;
  /** like contain, but standing on the bottom edge */
  function drawFootImg(cx, im, x, y, w, h) {
    const s = Math.min(w / im.width, h / im.height);
    const dw = im.width * s, dh = im.height * s;
    cx.drawImage(im, x + (w - dw) / 2, y + h - dh, dw, dh);
    return { x: x + (w - dw) / 2, y: y + h - dh, w: dw, h: dh };
  }
  function ellipse(cx, x, y, rx, ry, fill) { cx.fillStyle = fill; cx.beginPath(); cx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); cx.fill(); }
  /** pose cut out, with a soft shadow and a white sticker edge */
  function drawPoseFigure(cx, im, x, y, w, h, u) {
    cx.save(); cx.shadowColor = "rgba(0,0,0,.22)"; cx.shadowBlur = 26 * u; cx.shadowOffsetY = 10 * u;
    const r = drawFootImg(cx, im, x, y, w, h); cx.restore();
    cx.save(); cx.shadowColor = "rgba(255,255,255,.95)"; cx.shadowBlur = 14 * u;
    drawFootImg(cx, im, x, y, w, h); cx.restore();
    return r;
  }
  /** a pose inside a box: story scene behind a cut-out pose, or the sheet paper */
  function drawPoseBox(cx, p, x, y, w, h, col, u, figBottom = 0.92) {
    if (!isCutPose(p)) {
      cx.fillStyle = p.sheet.bg; cx.fillRect(x, y, w, h);
      const m = Math.min(w, h) * 0.05;
      drawContainImg(cx, p.artImg, x + m, y + m, w - m * 2, h * figBottom / 0.92 - m * 2);
      return;
    }
    const g = cx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, tint(col, 0.92)); g.addColorStop(1, tint(col, 0.66));
    cx.fillStyle = g; cx.fillRect(x, y, w, h);
    const rg = cx.createRadialGradient(x + w / 2, y + h * 0.45, 0, x + w / 2, y + h * 0.45, Math.min(w, h) * 0.55);
    rg.addColorStop(0, "rgba(255,255,255,.9)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = rg; cx.fillRect(x, y, w, h);
    const fb = figBottom / 0.92; // < 1 when a words box covers the bottom of the picture
    if (p.sheet.bust) { drawPoseFigure(cx, p.artImg, x + w * 0.18, y + h * 0.2 * fb, w * 0.64, h * 0.8 * fb, u); return; }
    ellipse(cx, x + w / 2, y + h * 1.02, w * 0.7, h * 0.16, tint(col, 0.45));
    const f = drawPoseFigure(cx, p.artImg, x + w * 0.08, y + h * 0.05, w * 0.84, h * (figBottom - 0.05), u);
    ellipse(cx, f.x + f.w / 2, y + h * figBottom, f.w * 0.32, h * 0.018, "rgba(0,0,0,.12)");
  }
  /** cover with a big cut-out pose standing on a hill under the title */
  function heroCover(cx, p, W, H, u, col, B) {
    cx.save(); cx.shadowColor = "rgba(0,0,0,.35)"; cx.shadowBlur = 14 * u; cx.shadowOffsetY = 4 * u;
    const y = fitText(cx, S.title || fill(B.title), W / 2, H * 0.05, W * 0.86, H * 0.17, TITLE_FONT, 120 * u, "#fff");
    cx.restore();
    const y2 = ToonariPDF.drawText(cx, fill(B.sub), W / 2, y + 6 * u, W * 0.84, BODY_FONT, 44 * u, "rgba(255,255,255,.95)");
    const top = y2 + 30 * u, bot = H * 0.885;
    const gy = top + (bot - top) * 0.45;
    const rg = cx.createRadialGradient(W / 2, gy, 0, W / 2, gy, W * 0.52);
    rg.addColorStop(0, "rgba(255,255,255,.85)"); rg.addColorStop(0.6, "rgba(255,255,255,.35)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = rg; cx.fillRect(0, 0, W, H);
    ellipse(cx, W * 0.2, H * 1.0, W * 0.55, H * 0.11, tint(col, 0.35));
    ellipse(cx, W * 0.5, H * 0.99, W * 0.75, H * 0.1, tint(col, 0.55));
    const f = drawPoseFigure(cx, p.artImg, W * 0.08, top, W * 0.84, bot - top, u);
    ellipse(cx, W / 2, bot - 4 * u, f.w * 0.3, 16 * u, "rgba(0,0,0,.14)");
    cx.font = `600 ${30 * u}px ${TITLE_FONT}`; cx.fillStyle = col; cx.textAlign = "center"; cx.textBaseline = "bottom";
    cx.fillText("✨ Toonari", W / 2, H - 34 * u);
  }

  /** wrapped text that shrinks until it fits maxH; returns bottom y */
  function fitText(cx, text, midX, y, maxW, maxH, font, size, color) {
    const P = ToonariPDF;
    let s = size;
    for (; s > size * 0.5; s -= 2) {
      cx.font = `${s}px ${font}`;
      if (P.wrap(cx, text, maxW).length * s * 1.42 <= maxH) break;
    }
    return P.drawText(cx, text, midX, y, maxW, font, s, color, s * 1.42);
  }
  function stars(cx, W, H, color, seed) {
    let r = seed || 7;
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    cx.fillStyle = color;
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W, y = rnd() * H, s = (6 + rnd() * 14) * W / 1240;
      cx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = Math.PI / 5 * k - Math.PI / 2, q = k % 2 ? s * 0.45 : s;
        cx[k ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      cx.fill();
    }
  }

  /** One page of the book as a canvas. sheet = { kind: cover|ded|story|end, page?, no? } */
  function drawSheet(sheet, W, H) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const cx = c.getContext("2d");
    const u = Math.sqrt((W * H) / (1240 * 1754)), B = BOOK[S.lang], th = themeOf(S.theme), col = th.color;
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H);

    if (sheet.kind === "cover") {
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, tint(col, 0.15)); g.addColorStop(1, col);
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      stars(cx, W, H, "rgba(255,255,255,.35)", 11);
      const cp = S.pages[S.cover];
      if (isCutPose(cp) && !cp.sheet.bust) { heroCover(cx, cp, W, H, u, col, B); return c; }
      const fw = W * 0.78, fh = H * 0.5, fx = (W - fw) / 2, fy = H * 0.09;
      cx.save(); cx.shadowColor = "rgba(0,0,0,.25)"; cx.shadowBlur = 30 * u; cx.shadowOffsetY = 10 * u;
      rr(cx, fx - 18 * u, fy - 18 * u, fw + 36 * u, fh + 36 * u, 60 * u); cx.fillStyle = "#fff"; cx.fill(); cx.restore();
      cx.save(); rr(cx, fx, fy, fw, fh, 44 * u); cx.clip();
      cx.fillStyle = tint(col, 0.8); cx.fillRect(fx, fy, fw, fh);
      if (isPose(cp)) drawPoseBox(cx, cp, fx, fy, fw, fh, col, u);
      else if (cp && cp.artImg) drawCoverImg(cx, cp.artImg, fx, fy, fw, fh);
      else { cx.font = `${300 * u}px ${TITLE_FONT}`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000"; cx.fillText(th.emoji, W / 2, fy + fh / 2); }
      cx.restore();
      cx.save(); cx.shadowColor = "rgba(0,0,0,.35)"; cx.shadowBlur = 14 * u; cx.shadowOffsetY = 4 * u;
      const y = fitText(cx, S.title || fill(B.title), W / 2, fy + fh + 80 * u, W * 0.84, H * 0.22, TITLE_FONT, 118 * u, "#fff");
      cx.restore();
      ToonariPDF.drawText(cx, fill(B.sub), W / 2, Math.min(y + 20 * u, H * 0.9), W * 0.84, BODY_FONT, 46 * u, "rgba(255,255,255,.95)");
      cx.font = `600 ${30 * u}px ${TITLE_FONT}`; cx.fillStyle = "rgba(255,255,255,.85)"; cx.textAlign = "center"; cx.textBaseline = "bottom";
      cx.fillText("✨ Toonari", W / 2, H - 40 * u);
    } else if (sheet.kind === "ded") {
      cx.fillStyle = tint(col, 0.92); cx.fillRect(0, 0, W, H);
      stars(cx, W, H, tint(col, 0.6), 3);
      cx.strokeStyle = tint(col, 0.45); cx.lineWidth = 8 * u;
      rr(cx, 60 * u, 60 * u, W - 120 * u, H - 120 * u, 50 * u); cx.stroke();
      cx.font = `${170 * u}px ${TITLE_FONT}`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#e2476a";
      cx.fillText("❤️", W / 2, H * 0.3);
      const y = ToonariPDF.drawText(cx, fill(B.forN), W / 2, H * 0.4, W * 0.76, TITLE_FONT, 88 * u, col);
      fitText(cx, S.ded || fill(B.ded), W / 2, y + 40 * u, W * 0.74, H * 0.4, BODY_FONT, 54 * u, "#3a3a4f");
    } else if (sheet.kind === "story") {
      drawStoryPage(cx, sheet.page, sheet.no, W, H, u, col);
    } else if (sheet.kind === "end") {
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#fff"); g.addColorStop(1, tint(col, 0.6));
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      stars(cx, W, H, tint(col, 0.3), 5);
      const last = S.pages[S.pages.length - 1];
      const r = Math.min(W, H) * 0.24, ccy = H * 0.33;
      if (last && last.artImg) {
        cx.save(); cx.beginPath(); cx.arc(W / 2, ccy, r, 0, Math.PI * 2); cx.clip();
        if (isPose(last)) drawPoseBox(cx, last, W / 2 - r, ccy - r, r * 2, r * 2, col, u);
        else drawCoverImg(cx, last.artImg, W / 2 - r, ccy - r, r * 2, r * 2);
        cx.restore();
        cx.strokeStyle = "#fff"; cx.lineWidth = 16 * u; cx.beginPath(); cx.arc(W / 2, ccy, r, 0, Math.PI * 2); cx.stroke();
      } else {
        cx.font = `${260 * u}px ${TITLE_FONT}`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000";
        cx.fillText("🎉", W / 2, ccy);
      }
      const y = ToonariPDF.drawText(cx, B.end, W / 2, ccy + r + 70 * u, W * 0.8, TITLE_FONT, 140 * u, col);
      cx.font = `${90 * u}px ${TITLE_FONT}`; cx.textAlign = "center"; cx.textBaseline = "top"; cx.fillStyle = "#000";
      cx.fillText("🎉 ⭐ 🎈", W / 2, y + 20 * u);
      ToonariPDF.drawText(cx, B.endSub, W / 2, H - 150 * u, W * 0.8, BODY_FONT, 40 * u, "#4a4a60");
    }
    return c;
  }

  /* ---------------- story pages: one layout per page ---------------- */
  /** the layout this page really uses ("auto" = a nice mix that follows the words) */
  function layoutOf(p, no) {
    if (p.style === "text" || !p.artImg) return "text";
    const L = p.layout || "auto";
    if (L !== "auto") return L;
    const len = (p.text || "").trim().length;
    if (!len) return "full";
    const land = SIZES[S.size].w > SIZES[S.size].h;
    if (land) return len <= 140 && no % 3 === 1 ? "full" : no % 2 ? "left" : "right";
    if (len <= 130 && no % 3 === 1) return "full";
    if (len > 320) return "top";
    return no % 2 ? "bottom" : "top";
  }
  /** words centered in a box, shrinking until they fit */
  function textIn(cx, text, x, y, w, h, size, color) {
    text = String(text || "").trim();
    if (!text) return;
    let s = size, n = 1;
    for (; s > size * 0.4; s -= 2) {
      cx.font = `${s}px ${BODY_FONT}`;
      n = ToonariPDF.wrap(cx, text, w).length;
      if (n * s * 1.42 <= h) break;
    }
    ToonariPDF.drawText(cx, text, x + w / 2, y + Math.max(0, (h - n * s * 1.42) / 2), w, BODY_FONT, s, color, s * 1.42);
  }
  /** height the words need at a size (for the words box on full pictures) */
  function textHeight(cx, text, w, size) {
    cx.font = `${size}px ${BODY_FONT}`;
    return ToonariPDF.wrap(cx, String(text || "").trim(), w).length * size * 1.42;
  }
  /** picture in a rounded frame */
  function framedPic(cx, p, x, y, w, h, col, u) {
    const r = 46 * u;
    cx.save(); rr(cx, x, y, w, h, r); cx.clip();
    cx.fillStyle = tint(col, 0.82); cx.fillRect(x, y, w, h);
    if (isPose(p)) drawPoseBox(cx, p, x, y, w, h, col, u);
    else {
      cx.globalAlpha = 0.28; drawCoverImg(cx, p.artImg, x, y, w, h, 0.5); cx.globalAlpha = 1;
      drawContainImg(cx, p.artImg, x, y, w, h);
    }
    cx.restore();
    cx.strokeStyle = col; cx.lineWidth = 10 * u; rr(cx, x, y, w, h, r); cx.stroke();
  }
  function pageNo(cx, no, W, H, u, col, onPic) {
    const y = H - 80 * u;
    if (onPic) { cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(W / 2, y, 42 * u, 0, Math.PI * 2); cx.fill(); }
    cx.fillStyle = col; cx.beginPath(); cx.arc(W / 2, y, 34 * u, 0, Math.PI * 2); cx.fill();
    cx.font = `700 ${34 * u}px ${TITLE_FONT}`; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.textBaseline = "middle";
    cx.fillText(String(no), W / 2, y + 2 * u);
  }
  function drawStoryPage(cx, p, no, W, H, u, col) {
    const L = layoutOf(p, no), m = 70 * u, ink = "#2b2b40", fs = 72 * u;
    const text = (p.text || "").trim();
    const top = m, bottom = H - 140 * u, CW = W - m * 2, CH = bottom - top, gap = 44 * u;

    if (L === "full") {
      // the picture fills the page, the words sit in a soft box at the bottom
      const bw = W - m * 2, pad = 34 * u;
      const th = text ? Math.min(textHeight(cx, text, bw - pad * 2, fs * 0.9), H * 0.3) : 0;
      const bh = text ? th + pad * 2 : 0, by = H - 130 * u - bh;
      if (isPose(p)) drawPoseBox(cx, p, 0, 0, W, H, col, u, text ? Math.max(0.55, (by - 20 * u) / H) : 0.9);
      else { cx.fillStyle = tint(col, 0.8); cx.fillRect(0, 0, W, H); drawCoverImg(cx, p.artImg, 0, 0, W, H, 0.4); }
      if (text) {
        cx.save(); cx.shadowColor = "rgba(0,0,0,.18)"; cx.shadowBlur = 24 * u; cx.shadowOffsetY = 6 * u;
        rr(cx, m, by, bw, bh, 40 * u); cx.fillStyle = "rgba(255,255,255,.9)"; cx.fill(); cx.restore();
        textIn(cx, text, m + pad, by + pad, bw - pad * 2, th, fs * 0.9, ink);
      }
      pageNo(cx, no, W, H, u, col, true);
      return;
    }

    cx.fillStyle = "#fffdf7"; cx.fillRect(0, 0, W, H);
    cx.fillStyle = tint(col, 0.85); cx.fillRect(0, H - 26 * u, W, 26 * u);

    if (L === "text") {
      // words page: a frame, stars, and a small round picture when there is one
      cx.fillStyle = tint(col, 0.93); cx.fillRect(0, 0, W, H - 26 * u);
      stars(cx, W, H, tint(col, 0.65), 13 + no);
      cx.strokeStyle = tint(col, 0.45); cx.lineWidth = 8 * u;
      rr(cx, 50 * u, 50 * u, W - 100 * u, H - 190 * u, 46 * u); cx.stroke();
      let ty = top + 40 * u;
      if (p.artImg) {
        const r = Math.min(W, H) * 0.15, ccy = top + 40 * u + r;
        cx.save(); cx.beginPath(); cx.arc(W / 2, ccy, r, 0, Math.PI * 2); cx.clip();
        if (isPose(p)) drawPoseBox(cx, p, W / 2 - r, ccy - r, r * 2, r * 2, col, u);
        else drawCoverImg(cx, p.artImg, W / 2 - r, ccy - r, r * 2, r * 2);
        cx.restore();
        cx.strokeStyle = col; cx.lineWidth = 10 * u; cx.beginPath(); cx.arc(W / 2, ccy, r, 0, Math.PI * 2); cx.stroke();
        ty = ccy + r + 40 * u;
      } else {
        cx.font = `${110 * u}px ${TITLE_FONT}`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000";
        cx.fillText("✨", W / 2, top + 110 * u);
        ty = top + 200 * u;
      }
      textIn(cx, text, m + 50 * u, ty, CW - 100 * u, bottom - ty - 30 * u, fs * 1.12, ink);
      pageNo(cx, no, W, H, u, col);
      return;
    }

    if (L === "left" || L === "right") {
      const pw = CW * 0.56, tx = L === "left" ? m + pw + gap : m, tw = CW - pw - gap;
      framedPic(cx, p, L === "left" ? m : m + CW - pw, top, pw, CH, col, u);
      textIn(cx, text, tx, top, tw, CH, fs, ink);
    } else { // top / bottom
      const n = text.length, share = !n ? 0.92 : n <= 80 ? 0.7 : n <= 160 ? 0.62 : n <= 260 ? 0.54 : 0.45;
      const ph = CH * share, th = CH - ph - gap;
      const py = L === "top" ? top : bottom - ph;
      framedPic(cx, p, m, py, CW, ph, col, u);
      textIn(cx, text, m + 20 * u, L === "top" ? py + ph + gap : top, CW - 40 * u, th, fs, ink);
    }
    pageNo(cx, no, W, H, u, col);
  }

  function sheetList(preview) {
    const list = [{ kind: "cover" }];
    if (!preview) list.push({ kind: "ded" });
    S.pages.forEach((p, i) => list.push({ kind: "story", page: p, no: i + 1 }));
    if (!preview) list.push({ kind: "end" });
    return preview ? list.slice(0, 2) : list;
  }

  function watermark(c) {
    const cx = c.getContext("2d"), W = c.width, H = c.height;
    cx.save();
    cx.translate(W / 2, H / 2); cx.rotate(-Math.PI / 5.5);
    cx.font = `700 ${Math.round(W * 0.17)}px ${TITLE_FONT}`;
    cx.textAlign = "center"; cx.textBaseline = "middle";
    cx.lineWidth = W * 0.004; cx.strokeStyle = "rgba(255,255,255,.55)"; cx.fillStyle = "rgba(226,40,90,.30)";
    for (let k = -4; k <= 4; k++) { cx.fillText("PREVIEW", 0, k * H * 0.17); cx.strokeText("PREVIEW", 0, k * H * 0.17); }
    cx.restore();
    const bh = H * 0.06;
    cx.fillStyle = "rgba(226,40,90,.9)"; cx.fillRect(0, H - bh, W, bh);
    ToonariPDF.drawText(cx, BOOK[S.lang].band, W / 2, H - bh + bh * 0.2, W * 0.94, BODY_FONT, Math.round(bh * 0.45), "#fff");
  }

  function pagesReady(preview) {
    if (!S.pages.length) { toast("Add the photos first 📷"); return false; }
    if (!preview && S.pages.length < MIN_PHOTOS) { toast("Add at least 3 photos"); return false; }
    if (S.pages.some((p) => p.busy || (!p.artImg && p.style !== "text"))) { toast("Still painting the pictures… try again in a moment"); return false; }
    if (!S.name.trim()) { toast("Type the kid's name first"); $("#st-kid").focus(); return false; }
    return true;
  }

  async function showSheets(quiet) {
    if (quiet === true && showSheets.busy) { livePreview(); return; }
    showSheets.busy = true;
    try { await paintSheets(quiet === true); } finally { showSheets.busy = false; }
  }
  async function paintSheets(quiet) {
    const box = $("#st-sheets");
    if (!S.pages.length) { if (!quiet) toast("Add the photos first 📷"); return; }
    await ToonariPDF.ready();
    const { w, h } = SIZES[S.size];
    const tw = w > h ? 440 : 320, thh = Math.round(tw * h / w);
    const imgs = [];
    for (const sh of sheetList(false)) {
      const c = drawSheet(sh, tw, thh);
      const im = new Image();
      im.src = c.toDataURL("image/jpeg", 0.8);
      im.alt = "";
      im.className = "st-sheet";
      imgs.push(im);
      await new Promise((r) => setTimeout(r, 0));
    }
    box.replaceChildren(...imgs); // swap at once so the live preview does not flicker
    if (!quiet) box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* ---------------- PDF + message ---------------- */
  const clean = (s) => String(s || "").trim().replace(/[\\/:*?"<>|#%&{}$!'@+`=]+/g, "").replace(/\s+/g, "-");
  function fileName(preview) {
    const parts = ["toonari", clean(S.name) || "book"];
    if (clean(S.order)) parts.push(clean(S.order));
    if (preview) parts.push("preview");
    return parts.join("-") + ".pdf";
  }
  const toJpeg = (c, q) => new Promise((res, rej) => c.toBlob((b) => (b ? b.arrayBuffer().then((a) => res(new Uint8Array(a)), rej) : rej(new Error("toBlob"))), "image/jpeg", q));

  async function exportPDF(preview, btn) {
    if (!pagesReady(preview)) return;
    const label = btn.textContent;
    btn.disabled = true;
    try {
      await ToonariPDF.ready();
      const { w, h } = SIZES[S.size];
      const W = preview ? Math.round(w * 0.6) : w, H = preview ? Math.round(h * 0.6) : h;
      const list = sheetList(preview), out = [];
      for (let i = 0; i < list.length; i++) {
        btn.textContent = `⏳ ${i + 1} / ${list.length}`;
        await new Promise((r) => setTimeout(r, 0));
        const c = drawSheet(list[i], W, H);
        if (preview) watermark(c);
        out.push({ w: W, h: H, jpg: await toJpeg(c, preview ? 0.7 : 0.9) });
      }
      const blob = ToonariPDF.makePDF(out);
      await ToonariPDF.share(blob, fileName(preview), fileName(preview));
      toast("PDF ready!");
    } catch (err) {
      console.error(err);
      toast("Could not make the PDF");
    }
    btn.disabled = false;
    btn.textContent = label;
  }

  function message(preview) {
    const ar = S.lang === "ar", n = kid(), title = S.title || fill(BOOK[S.lang].title);
    const code = S.code || "[CODE]";
    const size = S.size === "a5" ? (ar ? "A5 (أو A4)" : "A5 (or A4)") : S.size === "a4l" ? (ar ? "A4 بالعرض" : "A4 landscape") : "A4";
    if (preview) {
      return ar
        ? `مرحبًا! 🎨 هذه معاينة لصفحتين من كتاب ${n} «${title}» 📖\nالكتاب الكامل (بدون العلامة المائية) يصلكم بعد الدفع مباشرة.${S.order ? `\nرقم الطلب: ${S.order}` : ""}`
        : `Hi! 🎨 Here is a 2-page preview of ${n}'s book "${title}" 📖\nThe full book (without the watermark) comes right after payment.${S.order ? `\nOrder: #${S.order}` : ""}`;
    }
    return ar
      ? `مرحبًا! 🎉 هذا كتاب قصة ${n}: «${title}» 📖✨\n\nالكتاب ملف PDF: افتحوه على الهاتف أو الجهاز اللوحي أو الكمبيوتر.\n🖨️ للطباعة: اختاروا ورق ${size}، بالألوان، و«ملاءمة الصفحة». اطبعوه في البيت أو في أي مكتبة، ثم ثبّتوه بالدبّاسة من الجهة اليمنى.\n\nشكرًا لطلبكم من تونآري! 💛 نتمنى أن يعجب ${n}.\n🎁 كود خصم لكتابكم القادم: ${code}${S.order ? `\nرقم الطلب: ${S.order}` : ""}`
      : `Hi! 🎉 Here is ${n}'s story book: "${title}" 📖✨\n\nIt's a PDF file: open it on a phone, tablet or computer.\n🖨️ To print: pick ${size} paper, color, and "Fit to page". Print at home or at any print shop, then staple on the left side.\n\nThank you for ordering from Toonari! 💛 We hope ${n} loves it.\n🎁 Your discount code for the next book: ${code}${S.order ? `\nOrder: #${S.order}` : ""}`;
  }
  function paintMsg() {
    const ta = $("#st-msg");
    if (!ta) return;
    if (!S.msgCustom) ta.value = message(false);
    paintWords();
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch { /* ignore */ }
      ta.remove();
    }
    toast("Copied! Paste it in WhatsApp 💬");
  }

  // for testing in the console
  window.ToonariStudio = { state: S, addFiles, render };
  // first render last: everything above (consts too) must exist before build() runs
  if ((location.hash || "").slice(1) === "studio" && !$("#view-studio").classList.contains("hidden")) render();
})();
