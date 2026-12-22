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
  /** book fonts: a Latin + an Arabic family per set, one weight for both (so Arabic letters never get a fake bold) */
  const FONT_SETS = {
    toonari: { name: "✨ Toonari", title: ["Fredoka", "Baloo Bhaijaan 2", 700], body: ["Baloo 2", "Baloo Bhaijaan 2", 500] },
    reading: { name: "📖 Easy to read", title: ["Grandstander", "Changa", 800], body: ["Andika", "Harmattan", 400] },
    round: { name: "🫧 Soft and round", title: ["Nunito", "Tajawal", 900], body: ["Nunito", "Tajawal", 600] },
    comic: { name: "💥 Comic", title: ["Luckiest Guy", "Lalezar", 400], body: ["Comic Neue", "Cairo", 700] },
    hand: { name: "✍️ Handwritten", title: ["Kalam", "El Messiri", 700], body: ["Kalam", "El Messiri", 400] },
    classic: { name: "📚 Classic storybook", title: ["Fraunces", "Amiri", 700], body: ["Literata", "Amiri", 400] },
  };
  const FONTS_CSS = "https://fonts.googleapis.com/css2?family=Grandstander:wght@800&family=Changa:wght@800&family=Andika&family=Harmattan&family=Nunito:wght@600;900&family=Tajawal:wght@500;700;900&family=Luckiest+Guy&family=Lalezar&family=Comic+Neue:wght@700&family=Cairo:wght@700&family=Kalam:wght@400;700&family=El+Messiri:wght@400;700&family=Fraunces:wght@700&family=Literata&family=Amiri:wght@400;700&display=swap";
  const stack = ([lat, ar, w]) => `${w} "${lat}", "${ar}", sans-serif`;
  /** "weight family" + size → a canvas font */
  const fz = (font, size) => { const m = /^(\d{3})\s+(.+)$/.exec(font); return m ? `${m[1]} ${size}px ${m[2]}` : `${size}px ${font}`; };
  let TITLE_FONT = stack(FONT_SETS.toonari.title), BODY_FONT = stack(FONT_SETS.toonari.body);
  function useFont() {
    const f = FONT_SETS[S.font] || FONT_SETS.toonari;
    TITLE_FONT = stack(f.title); BODY_FONT = stack(f.body);
  }
  /** the Toonari logo for the cover and the last page (null when it cannot load: the name alone is drawn) */
  let logoImg = null;
  const logoReady = new Promise((res) => {
    const im = new Image();
    im.onload = () => { logoImg = im; res(); };
    im.onerror = () => res();
    im.src = "brand/toonari-icon-1024.png";
  });
  /** white pill with the logo next to the Toonari name; midY = its middle, h = its height */
  function brandPill(cx, midX, midY, h) {
    const ar = S.lang === "ar", name = ar ? "تونآري" : "Toonari", purple = "#6C3DDB";
    cx.save();
    cx.direction = "ltr"; cx.textAlign = "left"; cx.textBaseline = "alphabetic";
    cx.font = fz(stack(FONT_SETS.toonari.title), h * 0.56);
    const tw = cx.measureText(name).width, d = logoImg ? h * 0.86 : 0, gap = logoImg ? h * 0.2 : 0, star = h * 0.2;
    const pad = h * 0.3, w = (logoImg ? h * 0.07 : pad) + d + gap + tw + star + pad, x = midX - w / 2, y = midY - h / 2;
    cx.save(); cx.shadowColor = "rgba(0,0,0,.2)"; cx.shadowBlur = h * 0.18; cx.shadowOffsetY = h * 0.05;
    rr(cx, x, y, w, h, h / 2); cx.fillStyle = "#fff"; cx.fill(); cx.restore();
    // Arabic reads from the right: logo on the right, star at the left end of the name
    const lx = ar ? x + w - h * 0.07 - d : x + (logoImg ? h * 0.07 : pad);
    if (logoImg) cx.drawImage(logoImg, lx, midY - d / 2, d, d);
    const tx = ar ? x + pad + star : lx + d + gap;
    cx.fillStyle = purple; cx.fillText(name, tx, midY + h * 0.17);
    cx.font = `${h * 0.26}px sans-serif`; cx.fillStyle = "#FFC312";
    cx.fillText("★", ar ? x + pad * 0.72 : tx + tw + h * 0.02, midY - h * 0.08);
    cx.restore();
  }
  /** the chosen fonts are downloaded before any page is drawn (Arabic letters too) */
  async function fontsReady() {
    useFont();
    if (!document.fonts || !document.fonts.load) return;
    await logoReady;
    const load = Promise.all([TITLE_FONT, BODY_FONT].map((f) => document.fonts.load(fz(f, 40), "Aa ابت"))).catch(() => {});
    await Promise.race([load, new Promise((r) => setTimeout(r, 4000))]);
  }
  const SIZES = { a4: { w: 1240, h: 1754, label: "A4" }, a5: { w: 874, h: 1240, label: "A5" }, a4l: { w: 1754, h: 1240, label: "A4 landscape" } };
  const STYLES = [["cartoon", "🎨 Cartoon"], ["pastel", "🌸 Pastel"], ["comic", "💥 Comic"], ["coloring", "🖍️ Coloring"], ["photo", "🖼️ As is"]];
  // picture styles for the AI picture prompts
  const ART_STYLES = {
    "3d": ["🧸 3D movie", "high-quality 3D animated movie style, soft rounded shapes, big expressive eyes, warm cinematic lighting, rich detail"],
    storybook: ["📖 Storybook", "classic children's storybook illustration, soft watercolor and colored pencil textures, gentle warm colors, hand-drawn feel"],
    cartoon: ["🎨 2D cartoon", "bright 2D cartoon illustration, clean bold outlines, flat cheerful colors, simple shapes"],
    pastel: ["🌸 Soft pastel", "dreamy soft pastel picture book art, light airy colors, gentle shading, cozy and calm"],
    anime: ["🌟 Anime", "anime illustration style, clean line art, big expressive eyes, vibrant cel-shaded colors, soft glow, kid-friendly"],
    comic: ["💥 Comic", "bright comic book style, bold black ink outlines, halftone shading, dynamic pose, punchy saturated colors"],
    coloring: ["🖍️ Coloring page", "black and white coloring page for kids, clean thick black outlines only, no shading, no gray, white background, big simple shapes to color"],
  };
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
      endSub: "Made with love by",
      band: "Preview – the full book comes after payment",
      age: "a whole year older",
    },
    ar: {
      title: "مغامرة {n} الكبيرة",
      sub: "قصة من تونآري بطولة {n}",
      forN: "إلى {n}",
      ded: "صُنع هذا الكتاب بكل حب من أجل {n}.\nلا تتوقف{|ي} أبدًا عن الحلم والضحك والاكتشاف!",
      end: "النهاية",
      endSub: "صُنع بحب في",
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

  const EXTRA_TITLES = {
    birthday: { en: "{n}'s Birthday Book", ar: "كتاب عيد ميلاد {n}" },
    eid: { en: "{n}'s Happy Eid", ar: "عيد {n} السعيد" },
    sibling: { en: "{n}, the Best Big {Brother|Sister}", ar: "{n} {الأخ الأكبر|الأخت الكبرى} الرائع{|ة}" },
    bedtime: { en: "{n}'s Sweet Dreams", ar: "أحلام {n} السعيدة" },
  };
  /** cover title: from the theme, or the plain title for an own story */
  function bookTitle() {
    if (S.storyMode === "own") return BOOK[S.lang].title;
    if (EXTRA_TITLES[S.theme]) return EXTRA_TITLES[S.theme][S.lang];
    const st = (typeof STORIES !== "undefined" ? STORIES : []).find((x) => x.id === S.theme);
    return (st && st.title && st.title[S.lang]) || BOOK[S.lang].title;
  }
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
    sub: "", // optional small line under the cover title
    storyMode: "theme", // "theme" = words from the story theme, "own" = the owner pastes the story
    story: "",
    artStyle: "3d",    // style for AI picture prompts
    charNotes: "",     // what the character looks like (for the prompts)
    projectId: "",    // book saved on this device (IndexedDB)
    sel: null,        // selected page id (paste goes there)
    sheetCut: true, // character sheet poses: true = background cut out, false = keep sheet paper
    font: "toonari", // FONT_SETS key
    col: "", ink: "", // own main color / words color ("" = theme colors)
  };
  let built = false;

  const arUI = () => document.documentElement.lang === "ar"; // screen language (not the book language)
  const T = (en, ar) => (arUI() ? ar : en);
  const newPageId = () => "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const kid = () => bookName() || (S.lang === "ar" ? "آدم" : "Adam");
  /** the name used inside the book: the Arabic spelling in Arabic books */
  const bookName = () => (S.lang === "ar" && String(S.nameAr || "").trim()) || S.name.trim();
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
  /** the pasted story → one page per paragraph: every line break (one or many) starts a new page; "Page 1:" / "1." prefixes dropped */
  function paragraphs() {
    const t = String(S.story || "").replace(/\r/g, "").trim();
    if (!t) return [];
    return t.split(/\n+/)
      .map((x) => x.replace(/^\s*(?:(?:page|صفحة|الصفحة)\s*[\d٠-٩]+\s*[:.\-–)]?|[\d٠-٩]+\s*[.)\-–:])\s*/i, "").trim())
      .filter(Boolean)
      .map(fill);
  }
  function refreshTexts(force) {
    const L = S.storyMode === "own" ? paragraphs() : linesFor(S.pages.length);
    if (S.storyMode === "own") {
      // the story box skips pages without words (see syncStory), so paragraphs go to the pages that
      // have words first, in order; empty pages keep waiting (only 📄 Make pages maps them one by one)
      const hasWords = (p) => String(p.text || "").trim() !== "";
      const order = force ? S.pages : S.pages.filter(hasWords).concat(S.pages.filter((p) => !hasWords(p)));
      order.forEach((p, i) => { p.text = L[i] || ""; p.custom = false; });
    }
    else
    S.pages.forEach((p, i) => { if (force || !p.custom) { p.text = fill(L[i]); p.custom = false; } });
    paintStoryCount();
    if (force || !S.titleCustom) { S.title = fill(bookTitle()); S.titleCustom = false; }
    const th = $("#st-theme");
    if (th) { th.disabled = false; th.title = S.storyMode === "own" ? T("Your own story is used: the theme only picks the colors and decorations", "قصتك الخاصة مستخدمة: الموضوع يختار الألوان والزينة فقط") : ""; }
    if (force || !S.dedCustom) { S.ded = fill(BOOK[S.lang].ded); S.dedCustom = false; }
  }

  /** own story: the story box = page words in page order (after a move, delete or page edit) */
  function syncStory() {
    if (S.storyMode !== "own") return;
    S.story = S.pages.map((p) => p.text.replace(/\s*\n+\s*/g, " ").trim()).filter(Boolean).join("\n\n");
    const box = $("#st-story");
    if (box && box !== document.activeElement) box.value = S.story;
    paintStoryCount();
  }

  const KEEP = ["coverAi", "name", "nameAr", "wa", "age", "girl", "lang", "theme", "order", "size", "code", "title", "titleCustom", "ded", "dedCustom", "storyMode", "story", "artStyle", "charNotes", "projectId", "uid", "orderId", "parts", "sheetCut", "font", "col", "ink", "sub"];
  function save() {
    const keep = {};
    KEEP.forEach((k) => (keep[k] = S[k]));
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(keep)); } catch { /* storage full or blocked */ }
    persist();
    try { warmEnglish(); } catch { /* not ready yet while the page starts */ }
  }
  function load() {
    try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")); } catch { /* ignore */ }
    if (!SIZES[S.size]) S.size = "a5";
    if (!BOOK[S.lang]) S.lang = "en";
    if (S.storyMode !== "own") S.storyMode = "theme";
    if (!ART_STYLES[S.artStyle]) S.artStyle = "3d";
    if (!FONT_SETS[S.font]) S.font = "toonari";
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
    await boot();
    await takeOrder();
  }
  document.addEventListener("toonari:view", (e) => { if (e.detail === "studio") render(); });

  /* ---------------- UI ---------------- */
  function build(root) {
    load();
    built = true;
    root.innerHTML = `
<div class="studio">
  <div class="panel st-top">
    <span class="st-top-label">📂 My books on this device</span>
    <div class="st-proj-row"><select id="st-projects" aria-label="${T("My books", "كتبي")}" data-no-i18n></select>
      <button type="button" class="icon-btn" id="st-proj-del" title="Delete this book">🗑️</button>
      <button type="button" class="cbtn cbtn-white st-small" id="st-new">✨ New book</button></div>
    <div class="st-proj-row st-backup-row">
      <button type="button" class="cbtn cbtn-white st-small" id="st-backup" title="All books with their pictures, in one file. Keep it on Google Drive or a USB stick">💾 Save backup file</button>
      <button type="button" class="cbtn cbtn-white st-small" id="st-restore">📂 Load backup file</button>
      <input type="file" id="st-restore-file" accept=".toonari,application/json" hidden /></div>
  </div>
  <div class="panel st-mode" id="st-mode" role="radiogroup" aria-label="How will you make this book?">
    <span class="st-top-label">How will you make this book?</span>
    <div class="st-mode-cards">
      <button type="button" class="st-mode-card" data-mode="local" role="radio">
        <b>Local AI on this computer</b>
        <span>Writes the story and draws every page here, free and private. Needs Toonari AI running on this PC.</span>
        <em class="st-mode-status" id="st-mode-status">Checking…</em>
      </button>
      <button type="button" class="st-mode-card" data-mode="tools" role="radio">
        <b>Other tools</b>
        <span>ChatGPT, Gemini or your own pictures. Copy the ready prompts, then paste the results here.</span>
        <em class="st-mode-status">Always available</em>
      </button>
    </div>
    <p class="st-local-off">The local AI is not running. Double-click <b>Start Toonari AI</b> on the Desktop, wait about 30 seconds, then reload this page. Until then, use <b>Other tools</b>.</p>
  </div>
  <nav class="st-nav" id="st-nav" aria-label="Steps">
    <a href="#st-s1"><b>1</b> Customer</a><a href="#st-s2"><b>2</b> Characters</a><a href="#st-s3"><b>3</b> Story</a><a href="#st-s4"><b>4</b> Pictures</a><a href="#st-s5"><b>5</b> Pages</a><a href="#st-s6"><b>6</b> Cover</a><a href="#st-s7"><b>7</b> Send</a>
  </nav>
  <section class="panel st-step">
    <h3><span class="st-n">1</span> <span>Customer</span></h3>
    <p class="st-help">Who the book is for. Opening an order from Orders fills this in.</p>
    <div class="st-grid">
      <label>Kid's name<input type="text" id="st-kid" maxlength="30" autocomplete="off" data-no-i18n /></label>
      <label class="st-name-ar hidden">Name in Arabic<input type="text" id="st-kid-ar" maxlength="30" autocomplete="off" dir="rtl" placeholder="ياسمين" data-no-i18n /></label>
      <label>Age<input type="number" id="st-age" min="1" max="15" inputmode="numeric" /></label>
      <label>Order ID (optional)<input type="text" id="st-order" maxlength="30" autocomplete="off" /></label>
      <label>Story theme<select id="st-theme"></select></label>
    </div>
    <div class="st-row"><span class="field-label">Hero</span><div class="chip-row" id="st-girl"></div></div>
    <div class="st-row"><span class="field-label">Book language</span><div class="chip-row" id="st-lang"></div></div>
    <div class="st-ai-bar st-ai-whole only-local ai-i">
      <div class="st-bar-text"><b>Make the whole book in one go</b><span class="muted">After the characters (step 2): writes the story, makes the pages, plans and draws every picture and the cover. You review and fix at the end. About 20–25 minutes for 8 pages.</span></div>
      <button type="button" class="cbtn cbtn-grape" id="st-ai-whole">Make the whole book</button>
    </div>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">2</span> <span>Characters</span></h3>
    <p class="st-help">Everyone who appears in the story. A clear front photo of each person keeps the same face on every page. Write names the way they appear in the story (both spellings, e.g. Omar / عمر).</p>
    <div class="st-chars">
      <div class="st-char-card st-char-hero">
        <span class="st-char-no">1</span>
<div class="st-char-pic" id="st-char-pic" role="button" tabindex="0"><span>🧒 Upload character</span></div>
        <div class="st-char-info"><b class="st-char-name" id="st-hero-name">Hero</b><span class="muted">The kid. Their face is kept on every page.</span></div>
      </div>
      <div class="st-cast" id="st-ai-cast"></div>
    </div>
    <div class="st-families">
      <span class="field-label">Saved families</span>
      <select id="st-ai-family" aria-label="Saved families"><option value="">Load a saved family…</option></select>
      <button type="button" class="cbtn cbtn-white st-small" id="st-ai-family-save">Save these characters</button>
      <button type="button" class="cbtn cbtn-white st-small" id="st-ai-family-del">Delete</button>
    </div>
    <input type="file" id="st-char-file" accept="image/*" hidden />
        <details class="st-more" open><summary>Drawing style</summary>
          <div class="chip-row" id="st-art"></div>
          <label>What the character looks like (optional)<textarea id="st-char-notes" rows="2" dir="auto" placeholder="${T("e.g. long wavy brown hair, big black bow, red embroidered dress with white skirt, black tights", "مثلًا: شعر بني طويل مموّج، فيونكة سوداء كبيرة، فستان أحمر مطرّز بتنورة بيضاء، جوارب سوداء")}"></textarea></label>
        </details>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">3</span> <span>Story</span></h3>
    <p class="st-help">One paragraph = one page (up to 10). Short sentences, one clear moment per page.</p>
    <div class="st-ai-bar only-local ai-t">
      <div class="st-bar-text"><b>Write with the local AI</b><span class="muted">Write the story plans the book first, then writes every page: about 4 minutes with the bigger model (qwen3:14b), 30 seconds without it. Arabic books: written in English first, then retold in Arabic by the ALLaM model (when installed).</span></div>
      <div class="st-bar-btns">
        <button type="button" class="cbtn cbtn-white" id="st-ai-ideas">Suggest 3 ideas</button>
        <button type="button" class="cbtn cbtn-grape" id="st-ai-write">Write the story</button>
        <button type="button" class="cbtn cbtn-white" id="st-ai-fix">Fix wording</button>
        <button type="button" class="cbtn cbtn-white" id="st-ai-polish">Final polish</button>
      </div>
    </div>
    <div class="st-ai-bar only-tools">
      <div class="st-bar-text"><b>Write with ChatGPT or Gemini</b><span class="muted">Copies a ready prompt with the kid, the characters, their ages and the page count. Paste the answer in the box below.</span></div>
      <div class="st-bar-btns"><button type="button" class="cbtn cbtn-grape" id="st-copy-story-prompt">Copy story prompt</button></div>
    </div>
    <label>Paste the story. Each paragraph = one page (every new line = new page).<textarea id="st-story" rows="9" dir="auto" placeholder="${T("Once upon a time, Yasmeen found a magic book…&#10;&#10;She opened it, and a little star jumped out!&#10;&#10;…", "كان يا ما كان، وجدت ياسمين كتابًا سحريًا…&#10;&#10;فتحته، فقفزت منه نجمة صغيرة!&#10;&#10;…")}"></textarea></label>
    <div class="st-actions">
      <button type="button" class="cbtn cbtn-grape" id="st-make-pages">📄 Make pages</button>
    </div>
    <p class="muted st-story-count" id="st-story-count"></p>
    <details class="st-more"><summary>📚 Saved stories</summary>
      <div class="st-split st-stories">
        <select id="st-stories" aria-label="My saved stories"></select>
        <button type="button" class="cbtn cbtn-white st-small" id="st-story-save">💾 Save this story</button>
        <button type="button" class="icon-btn" id="st-story-del" title="Delete saved story">🗑️</button>
      </div>
    </details>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">4</span> <span>Pictures</span></h3>
    <div class="st-ai-bar st-ai-pics only-local ai-i">
      <ol class="st-flow">
        <li><b>Plan the scenes</b><span class="muted">The AI decides what each page shows and who is in it. Read and fix the list.</span>
          <button type="button" class="cbtn cbtn-white" id="st-ai-plan-btn">Plan scenes</button></li>
        <li><b>Draw the pages</b><span class="muted">Pages without a picture are drawn one after another while you keep working. About 2 minutes a page.</span>
          <button type="button" class="cbtn cbtn-grape" id="st-ai-all">Draw missing pages</button></li>
      </ol>
      <div class="st-ai-opts">
        <label><input type="checkbox" id="st-ai-drafts" /> Quick drafts (small, about 40 s a page, make final size later)</label>
        <label><input type="checkbox" id="st-ai-two" /> Two versions of each page (twice as long)</label>
      </div>
      <div class="st-ai-queue hidden" id="st-ai-queue" aria-live="polite"></div>
      <details class="st-more st-ai-extra"><summary>More picture tools</summary>
        <div class="st-bar-btns">
          <button type="button" class="cbtn cbtn-white st-small" id="st-ai-sheet">Make one pose sheet</button>
          <button type="button" class="cbtn cbtn-white st-small" id="st-ai-draw">Draw from a description</button>
        </div>
      </details>
    </div>
    <details class="st-more st-ai-planbox only-local ai-i" id="st-ai-planbox"><summary>Scene plan (what each page shows)</summary><div id="st-ai-plan"></div></details>
    <div class="st-other-ways only-tools">
    <p class="st-help">Pick one way. Pictures go on the pages in order.</p>
    <div class="st-ways">
      <div class="st-way">
        <b>🖼️ One by one</b>
        <p class="muted">Press 🖼️ on a page below.</p>
        <p class="muted st-kbd">Or copy a picture and press Ctrl+V: it goes on the next page without a picture.</p>
        <button type="button" class="cbtn cbtn-white st-small" id="st-paste-btn">📋 Paste picture</button>
      </div>
      <div class="st-way">
        <b>🧍 Pose sheet</b>
        <p class="muted">One picture with all the poses. Pose 1 goes on page 1, pose 2 on page 2…</p>
        <div class="st-drop st-drop-sheet" id="st-sheet-drop" role="button" tabindex="0"><b>⬆️ Upload sheet</b></div>
      </div>
      <div class="st-way">
        <b>🤖 ChatGPT / Gemini</b>
        <p class="muted">Copy a prompt and paste it in ChatGPT or Gemini with the character picture (step 2).</p>
        <div class="st-char">

          <div class="st-char-side">
            <button type="button" class="cbtn cbtn-sun st-small" id="st-copy-sheet">🧍 Copy pose sheet prompt</button>
            <p class="muted">Poses for the next pages without a picture, or 8 basic poses if there are no pages yet.</p>
            <p class="muted">or 📋 Prompt on one page for that page only.</p>
            <button type="button" class="cbtn cbtn-white st-small hidden" id="st-char-copy">📋 Copy character picture</button>
          </div>
        </div>
      </div>
    </div>
    <details class="st-more st-photos-box"><summary>📷 Customer photos → cartoon pages</summary>
      <p class="muted">Each photo becomes a cartoon page (or fills the next page without a picture). Photos stay on this device.</p>
      <div class="st-drop" id="st-drop" role="button" tabindex="0"><b>📷 Add photos</b><span class="muted">Tap to pick, or drop photos here</span></div>
      <div class="st-row"><span class="field-label">Style for all photos</span><div class="chip-row" id="st-style-all"></div></div>
    </details>
    </div>
    <input type="file" id="st-file" accept="image/*" multiple hidden />
    <input type="file" id="st-sheet-file" accept="image/*" multiple hidden />
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">5</span> <span>Pages</span> <span class="st-count muted" id="st-count"></span></h3>
    <p class="st-help">Check each page: words, picture, and where the picture sits.</p>
    <div class="st-clear-row hidden" id="st-clear-row">
      <button type="button" class="cbtn cbtn-white" id="st-clear-words">Remove all words</button>
      <button type="button" class="cbtn cbtn-white" id="st-clear-pics">Remove all pictures</button>
    </div>
    <div class="st-row hidden st-layout-top" id="st-layout-row"><span class="field-label">Picture place on ALL pages</span><div class="chip-row st-layouts" id="st-layout-all"></div></div>
    <p class="muted st-empty" id="st-pages-empty">No pages yet. Paste the story above and press 📄 Make pages.</p>
    <ol class="st-pages" id="st-pages"></ol>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">6</span> <span>Cover and preview</span></h3>
    <div class="st-cover-wrap">
      <figure class="st-cover-live"><canvas id="st-cover-canvas" width="260" height="368" title="Open the flip-book"></canvas><figcaption class="muted">Live cover</figcaption></figure>
      <div class="st-cover-set">
        <label>Cover title<input type="text" id="st-title" maxlength="60" dir="auto" data-no-i18n /></label>
        <label>Small line under the title (optional)<input type="text" id="st-sub" maxlength="60" dir="auto" data-no-i18n /></label>
        <div class="st-field"><span class="field-label">Cover picture</span><div class="st-cover-pick" id="st-cover-pick"></div>
          <button type="button" class="cbtn cbtn-grape st-small only-local ai-i" id="st-ai-cover">Draw a cover with all the characters</button></div>
        <div class="st-field"><span class="field-label">Paper size</span><div class="st-tiles st-size-tiles" id="st-size"></div></div>
        <div class="st-field"><span class="field-label">Book font</span><div class="st-tiles st-font-tiles" id="st-font"></div></div>
        <div class="st-field"><span class="field-label">Colors</span><div class="st-tiles st-pal-tiles" id="st-palettes"></div>
          <div class="st-colors"><label class="st-color"><input type="color" id="st-col" /> Main color</label>
          <label class="st-color"><input type="color" id="st-ink" /> Words color</label>
          <button type="button" class="chip hidden" id="st-col-reset">↺ Theme colors</button></div></div>
      </div>
    </div>
    <details class="st-more"><summary>More: dedication</summary>
      <label>Dedication page<textarea id="st-ded" rows="3" dir="auto"></textarea></label>
      <div class="st-row hidden" id="st-cut-row"><span class="field-label">Pose sheet background</span><div class="chip-row" id="st-cut"></div></div>
    </details>
    <div class="st-actions">
      <button type="button" class="cbtn cbtn-white" id="st-preview">👀 Show all pages</button>
      <button type="button" class="cbtn cbtn-grape" id="st-flip-btn">📖 Flip-book</button>
      <button type="button" class="cbtn cbtn-white" id="st-check-btn">✅ Check the book</button>
    </div>
    <div class="st-check" id="st-check"></div>
    <div class="st-sheets" id="st-sheets"></div>
  </section>

  <section class="panel st-step">
    <h3><span class="st-n">7</span> <span>Send</span></h3>
    <div class="st-actions">
      <button type="button" class="cbtn cbtn-sun" id="st-pdf-preview">🔒 Make preview (2 pages, watermarked)</button>
      <button type="button" class="cbtn cbtn-grape" id="st-pdf">📕 Make book PDF</button>
      <button type="button" class="cbtn cbtn-white" id="st-pdf-shop" title="300 dpi, 3 mm bleed, pages in fours">🖨️ Print-shop PDF</button>
      <button type="button" class="cbtn cbtn-white" id="st-video">🎬 Preview video (watermarked)</button>
    </div>
    <p class="muted st-file" id="st-filename" data-no-i18n></p>
    <label>Customer WhatsApp (optional)<input type="tel" id="st-wa" maxlength="20" autocomplete="off" placeholder="079…" dir="ltr" data-no-i18n /></label>
    <details class="st-more"><summary>💬 WhatsApp message and discount code</summary>
      <label>Discount code for next book (optional)<input type="text" id="st-code" maxlength="20" autocomplete="off" placeholder="CODE" /></label>
      <label>WhatsApp message<textarea id="st-msg" rows="9" dir="auto"></textarea></label>
    </details>
    <div class="st-actions">
      <button type="button" class="cbtn cbtn-grape" id="st-shelf">📬 Put book in customer's account</button>
      <button type="button" class="cbtn cbtn-sun" id="st-wa-book">📲 WhatsApp: book is ready</button>
      <button type="button" class="cbtn cbtn-white" id="st-wa-pre">📲 WhatsApp: preview</button>
      <button type="button" class="cbtn cbtn-white" id="st-copy">💬 Copy delivery message</button>
      <button type="button" class="cbtn cbtn-white" id="st-copy-pre">💬 Copy preview message</button>
    </div>
  </section>
  <dialog class="st-flip" id="st-flip">
    <div class="st-flip-book" id="st-flip-book">
      <img id="st-flip-under" alt="" /><img id="st-flip-top" alt="" />
      <button type="button" class="st-flip-side st-flip-prev" id="st-flip-prev" aria-label="Back">‹</button>
      <button type="button" class="st-flip-side st-flip-next" id="st-flip-next" aria-label="Next">›</button>
    </div>
    <div class="st-actions"><span class="muted" id="st-flip-count" data-no-i18n></span>
      <button type="button" class="cbtn cbtn-white st-small" id="st-flip-close">✖ Close</button></div>
  </dialog>
  <dialog class="st-fix" id="st-poses">
    <h3>🔄 Pick the pose for this page</h3>
    <p class="muted">Faded = already on another page (picking it swaps the two pages).</p>
    <div class="st-pose-grid" id="st-poses-grid"></div>
    <div class="st-actions"><button type="button" class="cbtn cbtn-white st-small" id="st-poses-close">Cancel</button></div>
  </dialog>
  <dialog class="st-fix" id="st-fix">
    <h3>🔧 Fix the poses</h3>
    <p class="muted">Tap two boxes to join them into one pose. Tap one box, then 🗑️ to leave it out.</p>
    <div class="st-fix-slider"><span class="muted">More pieces</span><input type="range" id="st-fix-spread" min="0.4" max="4" step="0.2" value="1" aria-label="How pieces are joined" /><span class="muted">Fewer pieces</span></div>
    <div class="st-fix-wrap"><canvas id="st-fix-canvas"></canvas></div>
    <p class="muted" id="st-fix-count"></p>
    <div class="st-actions">
      <button type="button" class="cbtn cbtn-white st-small" id="st-fix-drop">🗑️ Leave selected out</button>
      <button type="button" class="cbtn cbtn-white st-small" id="st-fix-reset">↺ Start again</button>
      <button type="button" class="cbtn cbtn-white st-small" id="st-fix-cancel">Cancel</button>
      <button type="button" class="cbtn cbtn-grape st-small" id="st-fix-ok">✅ Use these poses</button>
    </div>
  </dialog>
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
    $("#st-kid-ar").value = S.nameAr || "";
    $("#st-kid-ar").oninput = (e) => { S.nameAr = e.target.value; changed(); };
    $(".st-name-ar").classList.toggle("hidden", S.lang !== "ar");
    $("#st-age").oninput = (e) => { S.age = e.target.value; changed(); };
    $("#st-order").oninput = (e) => { S.order = e.target.value.trim(); paintMsg(); save(); };
    $("#st-code").oninput = (e) => { S.code = e.target.value.trim().toUpperCase(); paintMsg(); save(); };
    sel.onchange = () => { S.theme = sel.value; changed(); };
    makeChips($("#st-girl"), [[false, "👦 Boy"], [true, "👧 Girl"]], S.girl, (v) => { S.girl = v; changed(); });
    makeChips($("#st-lang"), [["en", "English"], ["ar", "العربية"]], S.lang, (v) => { S.lang = v; S.msgCustom = false; $(".st-name-ar").classList.toggle("hidden", v !== "ar"); changed(); });
    $("#st-lang").dataset.noI18n = "";
    makeChips($("#st-size"), [["a5", "A5 · small book"], ["a4", "A4 · big book"], ["a4l", "A4 · landscape"]], S.size, (v) => { S.size = v; save(); paintMsg(); livePreview(); });
    [...$("#st-size").children].forEach((b, i) => { const sh = document.createElement("span"); sh.className = "st-paper st-paper-" + ["a5", "a4", "a4l"][i]; b.prepend(sh); });
    // 🔤 book font: each chip is written in its own font
    if (!document.getElementById("st-fonts-css")) { const l = document.createElement("link"); l.id = "st-fonts-css"; l.rel = "stylesheet"; l.href = FONTS_CSS; document.head.appendChild(l); }
    makeChips($("#st-font"), Object.entries(FONT_SETS).map(([k, v]) => [k, v.name]), S.font, (v) => { S.font = v; save(); fontsReady().then(livePreview); });
    [...$("#st-font").children].forEach((b, i) => {
      const f = Object.values(FONT_SETS)[i].title, name = b.textContent.replace(/^\S+\s/, "");
      b.innerHTML = `<span class="st-aa" style="font-family:'${f[0]}','${f[1]}',sans-serif;font-weight:${f[2]}">Aa أب</span><small></small>`;
      b.querySelector("small").textContent = name;
    });
    paintPalettes();
    // 🎨 own colors (empty = the theme colors)
    $("#st-col").oninput = (e) => { S.col = e.target.value; save(); paintPalettes(); livePreview(); };
    $("#st-ink").oninput = (e) => { S.ink = e.target.value; save(); paintPalettes(); livePreview(); };
    $("#st-col-reset").onclick = () => { S.col = ""; S.ink = ""; paintWords(); save(); paintPalettes(); livePreview(); };
    $("#st-cover-canvas").onclick = () => openFlip();
    $("#st-new").onclick = newOrder;
    $("#st-backup").onclick = (e) => saveBackup(e.currentTarget);
    $("#st-restore").onclick = () => $("#st-restore-file").click();
    $("#st-restore-file").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) loadBackup(f); };
    // step bar: ids on the steps, smooth jump (the page uses #hash routing, so no real anchors), light the step in view
    const steps = [...root.querySelectorAll(".st-step")], links = [...root.querySelectorAll("#st-nav a")];
    steps.forEach((sec, i) => (sec.id = "st-s" + (i + 1)));
    const nav = $("#st-nav"), hdr = document.querySelector("header");
    const headH = () => (hdr && getComputedStyle(hdr).position === "sticky" ? hdr.offsetHeight : 0);
    const placeNav = () => { nav.style.top = headH() + "px"; };
    placeNav(); window.addEventListener("resize", placeNav);
    links.forEach((a, i) => (a.onclick = (e) => {
      e.preventDefault();
      window.scrollTo({ top: steps[i].getBoundingClientRect().top + window.scrollY - headH() - nav.offsetHeight - 10, behavior: "smooth" });
    }));
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) links.forEach((a, i) => { const on = steps[i] === en.target; a.classList.toggle("on", on); if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - 16, behavior: "smooth" }); }); }), { rootMargin: "-30% 0px -60% 0px" });
      steps.forEach((sec) => io.observe(sec));
    }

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

    // story: own story when the box has words, else the theme story
    $("#st-story").value = S.story;
    $("#st-story").oninput = (e) => {
      const wasOwn = S.storyMode === "own", before = { story: S.story, texts: new Map(S.pages.map((p) => [p, p.text])) };
      S.story = e.target.value;
      S.storyMode = S.story.trim() ? "own" : "theme";
      refreshTexts(false); paintPageTexts(); paintMsg(); save(); livePreview();
      // the box was emptied: theme words replaced the story, so offer to bring it back
      if (wasOwn && S.storyMode === "theme" && before.story.trim()) {
        undoBar(T("Story box emptied: theme words used", "صندوق القصة فارغ: استخدمنا كلمات الموضوع"), () => {
          if ($("#st-story").value.trim()) return; // a new story was typed in the meantime: keep it
          S.story = before.story; S.storyMode = "own";
          S.pages.forEach((p) => { if (before.texts.has(p)) p.text = before.texts.get(p); });
          $("#st-story").value = S.story;
          refreshTexts(false); paintPageTexts(); paintMsg(); save(); livePreview();
        });
      }
    };
    $("#st-make-pages").onclick = makePages;
    $("#st-clear-words").onclick = clearWords;
    $("#st-clear-pics").onclick = clearPictures;
    // AI prompts
    const cpic = $("#st-char-pic"), cfile = $("#st-char-file");
    cpic.onclick = () => cfile.click();
    cpic.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cfile.click(); } };
    cfile.onchange = () => { if (cfile.files[0]) setCharacter(cfile.files[0]); cfile.value = ""; };
    cpic.ondragover = (e) => { e.preventDefault(); cpic.classList.add("over"); };
    cpic.ondragleave = () => cpic.classList.remove("over");
    cpic.ondrop = (e) => { e.preventDefault(); cpic.classList.remove("over"); if (e.dataTransfer.files[0]) setCharacter(e.dataTransfer.files[0]); };
    $("#st-char-copy").onclick = copyCharacter;
    $("#st-char-notes").value = S.charNotes;
    $("#st-char-notes").oninput = (e) => { S.charNotes = e.target.value; save(); };
    makeChips($("#st-art"), Object.entries(ART_STYLES).map(([k, v]) => [k, v[0]]), S.artStyle, (v) => { S.artStyle = v; save(); });
    $("#st-copy-sheet").onclick = async () => {
      await englishReady();
      if (!S.pages.length) {
        const basic = BASIC_POSES.map((text) => ({ text }));
        return copy(sheetPrompt(basic), T("🧍 Prompt for 8 basic poses copied!", "🧍 نسخنا أمر 8 وضعيات أساسية!"));
      }
      const pages = sheetPages(), nos = pages.map((p) => S.pages.indexOf(p) + 1);
      const run = nos.every((x, i) => !i || x === nos[i - 1] + 1);
      const which = nos.length === 1 ? T(`page ${nos[0]}`, `الصفحة ${nos[0]}`)
        : run ? T(`pages ${nos[0]}–${nos[nos.length - 1]}`, `الصفحات ${nos[0]}–${nos[nos.length - 1]}`)
        : T(`pages ${nos.join(", ")}`, `الصفحات ${nos.join("، ")}`);
      const more = S.pages.filter((p) => p.style === "text").length > pages.length;
      copy(sheetPrompt(pages), arUI()
        ? `🧍 نسخنا الأمر (${which})!` + (more ? " ارفع الورقة، ثم اضغط مرة أخرى للصفحات التالية." : "")
        : `🧍 Prompt for ${which} copied!` + (more ? " Upload that sheet, then press again for the next pages." : ""));
    };
    if (charPic) paintCharacter();
    // one hidden picker for "🖼️ add picture to this page"
    const ppick = document.createElement("input");
    ppick.type = "file"; ppick.accept = "image/*"; ppick.hidden = true; ppick.id = "st-page-file";
    root.appendChild(ppick);
    ppick.onchange = () => { const f = ppick.files[0]; ppick.value = ""; if (f && pickFor) setPagePicture(pickFor, f); };
    makeChips($("#st-layout-all"), LAYOUTS.filter(([v]) => v !== "text"), null, (v) => {
      S.pages.forEach((p) => { if (p.layout !== "text" || p.style !== "text") p.layout = v; });
      paintPages(); livePreview(); save();
      toast(T(`✅ All ${S.pages.length} pages changed`, `✅ تغيّرت كل الصفحات (${S.pages.length})`));
    });

    // words
    $("#st-sub").value = S.sub || "";
    $("#st-sub").placeholder = fill(BOOK[S.lang].sub);
    $("#st-sub").oninput = (e) => { S.sub = e.target.value; save(); livePreview(); };
    $("#st-title").oninput = (e) => { S.title = e.target.value; S.titleCustom = !!S.title.trim(); if (!S.titleCustom) refreshTexts(false); paintMsg(); save(); };
    $("#st-ded").oninput = (e) => { S.ded = e.target.value; S.dedCustom = !!S.ded.trim(); save(); };

    // preview + export
    $("#st-preview").onclick = () => showSheets(false);
    $("#st-pdf").onclick = (e) => exportPDF(false, e.currentTarget);
    $("#st-pdf-preview").onclick = (e) => exportPDF(true, e.currentTarget);
    $("#st-pdf-shop").onclick = (e) => exportPDF(false, e.currentTarget, true);
    $("#st-msg").oninput = () => { S.msgCustom = true; };
    $("#st-copy").onclick = () => { if (S.msgCustom) copy($("#st-msg").value); else copy(message(false)); };
    $("#st-copy-pre").onclick = () => copy(message(true));

    // my books on this device
    $("#st-projects").onchange = (e) => openProject(e.target.value);
    $("#st-proj-del").onclick = deleteProject;
    // paste
    $("#st-paste-btn").onclick = pasteButton;
    // saved stories
    $("#st-stories").onchange = (e) => loadStory(e.target.value);
    $("#st-story-save").onclick = saveStory;
    $("#st-story-del").onclick = deleteStory;
    // book check
    $("#st-check-btn").onclick = () => { paintCheck(checkBook()); $("#st-check").scrollIntoView({ behavior: "smooth", block: "nearest" }); };
    // fix split
    $("#st-fix-canvas").onclick = fixTap;
    $("#st-fix-spread").oninput = (e) => { fix.spread = +e.target.value; fix.join = []; fix.drop = []; runFix(); };
    $("#st-fix-drop").onclick = () => { if (!fix.sel.length) return toast("Tap a box first"); fix.sel.forEach((i) => fix.drop.push(...fix.res.poses[i].src)); runFix(); };
    $("#st-fix-reset").onclick = () => { fix.spread = 1; fix.join = []; fix.drop = []; $("#st-fix-spread").value = 1; runFix(); };
    $("#st-fix-cancel").onclick = () => { $("#st-fix").close(); fix = null; };
    $("#st-fix-ok").onclick = applyFix;
    $("#st-poses-close").onclick = () => $("#st-poses").close();
    // flip-book + video + WhatsApp
    $("#st-flip-btn").onclick = openFlip;
    $("#st-flip-close").onclick = () => $("#st-flip").close();
    $("#st-flip-next").onclick = () => turn(S.lang === "ar" ? -1 : 1);
    $("#st-flip-prev").onclick = () => turn(S.lang === "ar" ? 1 : -1);
    $("#st-flip").onkeydown = (e) => {
      const go = { ArrowRight: S.lang === "ar" ? -1 : 1, ArrowLeft: S.lang === "ar" ? 1 : -1, PageDown: 1, PageUp: -1, " ": 1 }[e.key];
      if (go) { e.preventDefault(); turn(go); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); if (!flip.busy) { flip.i = e.key === "Home" ? 0 : flip.pages.length - 1; paintFlip(); } }
    };
    $("#st-video").onclick = (e) => flipVideo(e.currentTarget);
    $("#st-wa").value = S.wa || "";
    $("#st-wa").oninput = (e) => { S.wa = e.target.value.trim(); save(); };
    $("#st-wa-book").onclick = () => openWhatsApp(false);
    $("#st-shelf").onclick = (e) => sendToShelf(e.currentTarget);
    $("#st-wa-pre").onclick = () => openWhatsApp(true);

    refreshTexts(false);
    paintWords();
    paintPages();
    paintMsg();
    paintStories();
    paintProjects();
  }

  function changed() { refreshTexts(false); paintWords(); paintPageTexts(); paintMsg(); save(); livePreview(); }

  /** keep the page preview fresh while editing (only once it was opened) */
  let previewTimer = 0;
  /* ---- step 5: live cover, cover picture, color sets ---- */
  const PALETTES = [["", "", "🎨 Theme"], ["#e84a7f", "#3a2340", "🍓 Berry"], ["#1f8fd6", "#183247", "🌊 Ocean"], ["#2fa36b", "#1f3a2c", "🌿 Forest"], ["#f2994a", "#4a2a14", "🌅 Sunset"], ["#7b4fe0", "#2a2140", "🍇 Grape"], ["#2b3a67", "#1d2333", "🌙 Night"]];
  function paintPalettes() {
    const box = $("#st-palettes");
    if (!box) return;
    if (!box.children.length) {
      PALETTES.forEach(([col, ink, name]) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "chip st-pal";
        const main = col || themeOf(S.theme).color;
        b.innerHTML = `<i style="background:${main}"></i><i style="background:${ink || INK}"></i><small></small>`;
        b.querySelector("small").textContent = name;
        b.onclick = () => { S.col = col; S.ink = ink; paintWords(); save(); paintPalettes(); livePreview(); };
        box.appendChild(b);
      });
    }
    box.firstChild.querySelector("i").style.background = themeOf(S.theme).color;
    let own = !!(S.col || S.ink);
    [...box.children].forEach((b, i) => { const on = PALETTES[i][0] === (S.col || "") && PALETTES[i][1] === (S.ink || ""); b.classList.toggle("active", on); if (on) own = false; });
    $("#st-col-reset").classList.toggle("hidden", !S.col && !S.ink);
    box.parentElement.classList.toggle("st-own-col", own);
  }
  /** 🖥️ AI cover (ai-book.js): its own picture, used on the cover instead of a page's while chosen */
  let coverAi = null; // { file, url, art, artImg, style }
  async function setCoverAi(file, quiet) {
    if (coverAi && coverAi.url) URL.revokeObjectURL(coverAi.url);
    coverAi = null;
    if (file) {
      const url = URL.createObjectURL(file), img = await loadImage(url);
      coverAi = { file, url, art: url, artImg: img, img, style: "photo", sheet: null };
      if (!quiet) S.coverAi = true; // a restored book keeps the cover it had chosen
    } else S.coverAi = false;
    if (!quiet) { paintCoverPick(); livePreview(); save(); }
  }
  const coverPage = () => (S.coverAi && coverAi ? coverAi : S.pages[S.cover]);
  function paintCoverPick() {
    const box = $("#st-cover-pick");
    if (!box) return;
    const withPic = S.pages.map((p, i) => [p, i]).filter(([p]) => p.art || p.url);
    if (coverAi) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "st-cpick" + (S.coverAi ? " active" : "");
      b.title = T("AI cover", "غلاف الذكاء الاصطناعي");
      b.innerHTML = `<img alt="" src="${coverAi.url}"><span>🖥️</span>`;
      b.onclick = () => { S.coverAi = true; paintCoverPick(); livePreview(); save(); };
      box.replaceChildren(b, ...withPic.map(([p, i]) => {
        const c = document.createElement("button");
        c.type = "button"; c.className = "st-cpick" + (!S.coverAi && i === S.cover ? " active" : "");
        c.title = T(`Page ${i + 1}`, `الصفحة ${i + 1}`);
        c.innerHTML = `<img alt="" src="${p.art || p.url}"><span>${i + 1}</span>`;
        c.onclick = () => { S.coverAi = false; S.cover = i; paintPages(); livePreview(); save(); };
        return c;
      }));
      return;
    }
    if (!withPic.length) { box.innerHTML = `<span class="muted">${T("Add pictures to the pages first", "أضف صورًا للصفحات أولًا")}</span>`; return; }
    box.replaceChildren(...withPic.map(([p, i]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "st-cpick" + (i === S.cover ? " active" : "");
      b.title = T(`Page ${i + 1}`, `الصفحة ${i + 1}`);
      b.innerHTML = `<img alt="" src="${p.art || p.url}"><span>${i + 1}</span>`;
      b.onclick = () => { S.cover = i; paintPages(); livePreview(); save(); };
      return b;
    }));
  }
  let coverTimer = 0;
  function paintCover() {
    clearTimeout(coverTimer);
    coverTimer = setTimeout(async () => {
      const cv = $("#st-cover-canvas");
      if (!cv) return;
      const { w, h } = SIZES[S.size], W = w > h ? 340 : 260, H = Math.round(W * h / w);
      const fig = cv.parentElement;
      fig.classList.toggle("hidden", !S.pages.length);
      if (!S.pages.length) return;
      try {
        await ToonariPDF.ready(); await fontsReady();
        const c = drawSheet(sheetList(false)[0], W * 2, H * 2);
        cv.width = W * 2; cv.height = H * 2; cv.style.inlineSize = W + "px";
        cv.getContext("2d").drawImage(c, 0, 0);
      } catch (e) { console.warn(e); }
    }, 250);
  }
  function livePreview() {
    paintCover();
    const box = $("#st-sheets");
    if (!box || !box.children.length) return;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => showSheets(true), 500);
  }

  /** "8 parts of the story · 14 pictures" + what happens with the extra ones */
  function paintStoryCount() {
    const el = $("#st-story-count");
    if (!el) return;
    const n = S.story.trim() ? paragraphs().length : 0;
    const diff = S.pages.length && S.pages.length !== n;
    el.textContent = !n ? "" : arUI()
      ? `📖 ${n} فقرات = ${n} صفحات` + (diff ? ` (في الكتاب ${S.pages.length} الآن: اضغط 📄 اصنع الصفحات مرة أخرى)` : "")
      : `📖 ${n} paragraphs = ${n} pages` + (diff ? ` (the book has ${S.pages.length} now: press 📄 Make pages again)` : "");
  }
  /** 📄 one page per paragraph; pictures already on pages stay where they are */
  /** 🧹 remove the words of every page (and the story box); pages and pictures stay */
  function clearWords() {
    const n = S.pages.filter((p) => p.text.trim()).length;
    if (!n || !confirm(T(`Remove the words from all ${n} pages? The story box is emptied too.`, `حذف الكلمات من كل الصفحات (${n})؟ سيُفرَّغ مربع القصة أيضًا.`))) return;
    S.story = ""; S.storyMode = "own";
    const box = $("#st-story"); if (box) box.value = "";
    S.pages.forEach((p) => { p.text = ""; p.custom = false; });
    paintStoryCount(); paintPages(); save(); livePreview();
    toast(T("🧹 All words removed. Pictures are kept.", "🧹 حُذفت كل الكلمات. الصور باقية."));
  }
  /** 🧹 remove the picture of every page; the words stay */
  function clearPictures() {
    const n = S.pages.filter((p) => p.style !== "text").length;
    if (!n || !confirm(T(`Remove the pictures from all ${n} pages? The words stay.`, `حذف الصور من كل الصفحات (${n})؟ الكلمات تبقى.`))) return;
    jobs.length = 0;
    S.pages.forEach((p) => {
      if (p.url && p.url.startsWith("blob:")) URL.revokeObjectURL(p.url);
      Object.assign(p, { file: null, url: "", img: null, style: "text", art: null, artImg: null, sheet: undefined, busy: false });
      if (p.layout === "text") p.layout = "auto";
      if (p.ai) { p.ai.draft = false; p.ai.lock = false; }
      delete p._alt;
    });
    S.sel = S.pages[0] ? S.pages[0].id : null;
    paintPages(); save(); livePreview();
    toast(T("🧹 All pictures removed. The words are kept.", "🧹 حُذفت كل الصور. الكلمات باقية."));
  }

  function makePages() {
    S.story = $("#st-story").value;
    if (!S.story.trim()) { toast("Paste the story first 📝"); $("#st-story").focus(); return; }
    S.storyMode = "own";
    const all = paragraphs().length, n = Math.min(all, MAX_PHOTOS);
    if (all > MAX_PHOTOS) toast(`Only ${MAX_PHOTOS} pages fit: join some paragraphs`);
    // drop empty pages past the story, add empty pages for the rest of it
    S.pages = S.pages.filter((p, i) => i < n || p.style !== "text");
    while (S.pages.length < n) S.pages.push({ id: newPageId(), file: null, url: "", img: null, style: "text", art: null, artImg: null, busy: false, text: "", custom: false, layout: "auto" });
    refreshTexts(true);
    paintPages(); save(); livePreview();
    toast(arUI() ? `📄 ${n} صفحات جاهزة. الآن أضف الصور 🖼️` : `📄 ${n} pages ready. Now add the pictures 🖼️`);
    setTimeout(() => $("#st-pages").scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  /* ---------------- AI picture prompts ---------------- */
  let charPic = null; // { url, blob } – the kid's character, stays on this device
  function setCharacter(file) {
    if (!file.type || !file.type.startsWith("image/")) return toast("Please pick a picture file 📷");
    if (charPic) URL.revokeObjectURL(charPic.url);
    charPic = { url: URL.createObjectURL(file), blob: file };
    paintCharacter();
    persist();
    toast(T("🧒 Character ready! Now press 🧍 Copy pose sheet prompt", "🧒 الشخصية جاهزة! اضغط الآن 🧍 نسخ أمر ورقة الوضعيات"));
    const b = $("#st-copy-sheet");
    if (b) { b.classList.remove("st-glow"); void b.offsetWidth; b.classList.add("st-glow"); b.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  }
  function paintCharacter() {
    const box = $("#st-char-pic");
    if (!box || !charPic) return;
    box.innerHTML = `<img alt="" src="${charPic.url}" /><span class="st-char-change">🔁</span>`;
    box.classList.add("has-pic");
    $("#st-char-copy").classList.remove("hidden");
  }
  /** copy the character picture so it can be pasted next to the prompt */
  async function copyCharacter() {
    if (!charPic) return;
    try {
      const im = await loadImage(charPic.url), c = document.createElement("canvas");
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      c.getContext("2d").drawImage(im, 0, 0);
      const png = await new Promise((r) => c.toBlob(r, "image/png"));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      toast("Character picture copied! Paste it in the AI tool 🖼️");
    } catch {
      toast("This browser can't copy pictures: attach the character file instead");
    }
  }
  /** what the picture should look like for this page layout (shape + where the words go) */
  function shapeFor(p, no) {
    const L = layoutOf(Object.assign({}, p, { style: "photo", artImg: true, layout: p.layout === "text" ? "auto" : p.layout }), no);
    const { w, h } = SIZES[S.size], land = w > h;
    if (L === "full") return { ratio: land ? "3:2 (landscape)" : "2:3 (portrait)", note: "Full-page picture. Keep the bottom quarter simple and calm (soft ground or sky, nothing important there), because the story words will be placed on top of it." };
    if (L === "left" || L === "right") return { ratio: land ? "4:5 (portrait)" : "1:2 (tall portrait)", note: `Tall picture, ${kid()} big and centered, full body visible.` };
    return { ratio: land ? "16:9 (wide)" : "4:3 (landscape)", note: "Wide picture with the character in the middle and a clear background around." };
  }
  /* AI prompts are always in English (better pictures), whatever the book language */
  const AR_RE = /[\u0600-\u06FF]/;
  const BASIC_POSES = ["Standing, front view, smiling and waving.", "Side view, walking.", "Back view, looking over the shoulder.", "Running happily.", "Jumping with joy, arms up.", "Sitting on the floor reading a book.", "Laughing out loud.", "Surprised, hands on cheeks."];
  function inEnglish(fn) { const l = S.lang; S.lang = "en"; try { return fn(); } finally { S.lang = l; } }
  const enName = () => inEnglish(kid);
  /** English words of a page: theme pages use the English theme line; own Arabic words stay (the prompt asks to translate) */
  function enText(p) {
    const t = String((p && p.text) || "").trim();
    if (!AR_RE.test(t)) return t;
    if (EN.has(t)) return EN.get(t);
    const i = S.pages.indexOf(p);
    if (S.storyMode !== "own" && !p.custom && i >= 0) return inEnglish(() => fill(linesFor(S.pages.length)[i] || "")) || t;
    return t;
  }
  function enTitle() {
    if (S.titleCustom && S.title && !AR_RE.test(S.title)) return S.title;
    if (S.storyMode === "own") return S.title && !AR_RE.test(S.title) ? S.title : "";
    return inEnglish(() => fill(bookTitle()));
  }
  /* free translation (no key) of own Arabic words, made in the background so prompts copy at once.
     Only story words go out (never photos); Google first, MyMemory if Google says no. */
  const EN = new Map();
  async function toEnglish(t) {
    const q = encodeURIComponent(t);
    try {
      const r = await fetch(`https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=ar&tl=en&q=${q}`);
      if (r.ok) { const j = await r.json(); const x = Array.isArray(j) ? (Array.isArray(j[0]) ? j[0][0] : j[0]) : ""; if (x && !AR_RE.test(x)) return String(x).trim(); }
    } catch { /* try the next one */ }
    try {
      const r = await fetch(`https://api.mymemory.translated.net/get?q=${q}&langpair=ar%7Cen`);
      if (r.ok) { const j = await r.json(); const x = j && j.responseData && j.responseData.translatedText; if (x && !AR_RE.test(x) && !/MYMEMORY WARNING/i.test(x)) return String(x).trim(); }
    } catch { /* offline */ }
    return "";
  }
  const toTranslate = () => [...S.pages.map(enText), String(S.charNotes || "").trim()]
    .filter((t) => t && AR_RE.test(t) && !EN.has(t));
  let enJob = null, enTimer = 0;
  function warmEnglish(now) {
    clearTimeout(enTimer);
    if (!now) { enTimer = setTimeout(() => warmEnglish(true), 900); return; }
    if (enJob) return enJob;
    enJob = (async () => {
      const ar = String(S.nameAr || "").trim(), en = S.name.trim();
      for (const t of toTranslate()) { // the Arabic name goes out as the English one, so it comes back spelled right
        const e = await toEnglish(ar && en && !AR_RE.test(en) ? t.split(ar).join(en) : t);
        if (e) EN.set(t, e);
      }
    })().finally(() => { enJob = null; });
    return enJob;
  }
  /** before copying a prompt: wait (at most a few seconds) for the English words */
  async function englishReady() {
    if (!toTranslate().length) return;
    await Promise.race([warmEnglish(true), new Promise((r) => setTimeout(r, 5000))]);
  }
  const enNotes = () => { const t = String(S.charNotes || "").trim(); return EN.get(t) || t; };
  const arNote = (texts) => (texts.some((t) => AR_RE.test(t))
    ? ["", "NOTE: some story words above are in Arabic. Read and understand them (translate them to English in your head), then draw them. Never write any of these words in the picture."]
    : []);
  /** other characters on this page (👥 Characters step, ai-tools.js): who they are and which attached picture is theirs */
  function castLines(p, scene) {
    const list = window.ToonariCast ? window.ToonariCast.forText(`${p.text || ""} ${scene || ""}`) : [];
    if (!list.length) return [];
    let pic = charPic ? 1 : 0;
    return ["", "OTHER CHARACTERS ON THIS PAGE (draw every one of them):", ...list.map((c) => {
      const ref = c.hasPhoto ? ` Use attached reference picture ${++pic} for ${c.name}: same face, hair, skin tone and outfit.` : "";
      return `- ${c.name}${c.role ? `, ${S.girl ? "her" : "his"} ${c.role}` : ""}${c.age ? `, ${c.age} (draw ${c.name} at that age and size)` : ""}.${ref}`;
    })];
  }
  function promptFor(p, no) {
    const n = enName(), girl = S.girl, age = String(S.age || "").trim();
    const who = `${age ? `a ${age}-year-old` : "a young"} ${girl ? "girl" : "boy"}`;
    const st = ART_STYLES[S.artStyle] || ART_STYLES["3d"], shape = shapeFor(p, no);
    const scene = enText(p) || `${n} in a happy moment of the story.`;
    const prevP = S.pages[no - 2], prev = prevP && enText(prevP);
    const title = enTitle();
    const short = (t) => (t.length > 180 ? t.slice(0, 177).replace(/\s+\S*$/, "") + "…" : t);
    const lines = [
      `Create one illustration for page ${no} of a children's picture book${title ? ` called "${title}"` : ""}.`,
      "",
      `STYLE: ${st[1]}. Kid-friendly, joyful, colorful, high quality, sharp details, print quality.`,
      "",
      `MAIN CHARACTER: ${n}, ${who}. ${girl ? "She" : "He"} is the hero of this book.`,
      `${charPic ? `Use the attached reference picture of ${n}: keep` : `If a reference picture of ${n} is attached, copy it: keep`} exactly the same face, hairstyle, hair color, skin tone, eye color, outfit and accessories, so ${n} looks like the same kid on every page.${enNotes() ? ` Look: ${enNotes()}.` : ""}`,
      ...castLines(p, scene),
      "",
      `SCENE (what happens on this page): ${scene}`,
      ...(prev ? [`(Page before, for continuity only, do not draw it: ${short(prev)})`] : []),
      "",
      `Show this moment. If the words tell more than one thing, show the most important or exciting one. ${n}'s face and body show how ${girl ? "she" : "he"} feels right now. Add a fitting background with small story details, and any other people, animals or things the scene talks about.`,
      "",
      `COMPOSITION: ${shape.note} Aspect ratio ${shape.ratio}.`,
      "",
      "RULES: no text, no letters, no words, no speech bubbles, no captions, no signature or watermark. One single picture, no panels, no frame or border. Safe and gentle for young kids.",
      ...arNote([scene, prev || "", enNotes()]),
    ];
    return lines.join("\n");
  }
  /** ONE prompt → one character sheet with a pose for every page, in story order (fits ToonariPoses.split) */
  const SHEET_MAX = 8; // more poses on one picture = small, soft poses
  /** the pages the next pose sheet is for: the next pages without a picture (8 at most) */
  function sheetPages() {
    const waiting = S.pages.filter((p) => p.style === "text");
    return (waiting.length ? waiting : S.pages).slice(0, SHEET_MAX);
  }
  function sheetPrompt(pages = sheetPages()) {
    const n = enName(), girl = S.girl, age = String(S.age || "").trim(), title = enTitle();
    const who = `${age ? `a ${age}-year-old` : "a young"} ${girl ? "girl" : "boy"}`;
    const st = ART_STYLES[S.artStyle] || ART_STYLES["3d"];
    const N = pages.length;
    const rows = N <= 4 ? 1 : 2, cols = Math.ceil(N / rows);
    const short = (t) => (t.length > 220 ? t.slice(0, 217).replace(/\s+\S*$/, "") + "…" : t);
    const texts = pages.map((p) => short(enText(p)));
    // 👥 other characters (step 2): who is in each moment, and which attached picture is theirs
    const castAll = window.ToonariCast ? window.ToonariCast.list() : [];
    let picNo = charPic ? 1 : 0;
    const castPic = new Map(castAll.map((c) => [c.name, c.hasPhoto ? ++picNo : 0]));
    const onPose = pages.map((p, i) => (window.ToonariCast ? window.ToonariCast.forText(`${p.text || ""} ${texts[i] || ""}`) : []));
    const list = texts.map((t, i) => {
      const with_ = onPose[i].length ? ` (with ${onPose[i].map((c) => c.name).join(" and ")})` : "";
      return `${N === 1 ? "The moment" : `Pose ${i + 1}`}${with_}: ${t || `${n} smiling happily.`}`;
    });
    const shape = N === 1 ? "tall, aspect ratio 2:3 (portrait)" : N === 2 ? "aspect ratio 4:3" : `wide, aspect ratio ${cols >= rows * 2 ? "16:9" : "3:2"}`;
    return [
      `Create ONE character sheet picture of ${n}, ${who}, the hero of a children's picture book${title ? ` called "${title}"` : ""}.`,
      "",
      `STYLE: ${st[1]}. Kid-friendly, joyful, high quality, sharp details, print quality.`,
      "",
      `CHARACTER: ${charPic ? `use the attached reference picture of ${n}. Keep` : `if a reference picture of ${n} is attached, copy it. Keep`} exactly the same face, hairstyle, hair color, skin tone, eye color, outfit and accessories in every pose.${enNotes() ? ` Look: ${enNotes()}.` : ""}`,
      ...(castAll.length ? ["", "OTHER CHARACTERS (draw them only in the poses that name them, standing right next to and touching " + n + ", so each pose is one group):",
        ...castAll.map((c) => `- ${c.name}${c.role ? `, ${girl ? "her" : "his"} ${c.role}` : ""}${c.age ? `, ${c.age} (draw ${c.name} at that age and size)` : ""}.${castPic.get(c.name) ? ` Use attached reference picture ${castPic.get(c.name)}: same face, hair, skin tone and outfit in every pose.` : ""}`),
        ...(charPic ? [`(Attached picture 1 is ${n}.)`] : [])] : []),
      "",
      N === 1 ? `Draw 1 pose of ${n}, in the middle of the picture, for this moment of the story:`
        : `Draw ${N} poses of ${n}, one for each moment of the story below, in this exact order: ${rows > 1 ? `${rows} rows of ${cols} poses, ` : `one row of ${N} poses, `}read left to right, top row first.`,
      `${N === 1 ? "Choose" : "For each pose, choose"} the body pose, action and facial expression that best show ${N === 1 ? "it" : "that moment"} (walking, running, jumping, reading, surprised, laughing, sleepy…). If a moment tells more than one thing, show the most important one.`,
      "",
      ...list,
      "",
      "LAYOUT RULES (very important):",
      "- Plain flat white background behind everything. No scenery, no floor, no sky, no background objects.",
      N === 1 ? "- Full body, with clear empty white space around it." : "- Every pose is full body, about the same size, with clear empty white space around it. Poses must not touch or overlap.",
      `- ${n} is the star${N === 1 ? "" : " of every pose"}. If a moment needs a friend, an animal or a thing (a dragon, a cat, a book, a ball), draw it right next to ${n}, touching ${n}, so they make one group. Keep it small enough that ${n} stays the biggest.`,
      "- Soft small shadow under the feet is OK.",
      "- No text, no numbers, no labels, no letters, no frames, no borders, no grid lines.",
      `- Picture shape: ${shape}. Make it as big and sharp as you can (highest resolution)${N === 1 ? "" : ", each pose large"}.`,
      ...arNote([...texts, enNotes()]),
    ].join("\n");
  }
  let pickFor = null;
  /** a made picture goes onto its page (kept as it is, no cartoon effect) */
  async function setPagePicture(p, file) {
    if (!file.type || !file.type.startsWith("image/")) return toast("Please pick a picture file 📷");
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      if (p.url && p.url.startsWith("blob:")) URL.revokeObjectURL(p.url);
      Object.assign(p, { file, url, img, style: "photo", art: null, artImg: null, sheet: undefined });
      if (p.layout === "text") p.layout = "auto";
      queue(p);
      // next page without a picture is selected, so the next paste goes there
      const next = S.pages.slice(S.pages.indexOf(p) + 1).find((q) => q.style === "text");
      S.sel = next ? next.id : null;
      paintPages(); livePreview();
      toast(`🖼️ Picture added to page ${S.pages.indexOf(p) + 1}${next ? ` · next: page ${S.pages.indexOf(next) + 1}` : ""}`);
    } catch {
      URL.revokeObjectURL(url);
      toast("😮 Could not open that picture (try JPG or PNG)");
    }
  }



  function paintWords() {
    if ($("#st-title") !== document.activeElement) $("#st-title").value = S.title;
    if ($("#st-ded") !== document.activeElement) $("#st-ded").value = S.ded;
    if ($("#st-col")) { $("#st-col").value = S.col || themeOf(S.theme).color; $("#st-ink").value = S.ink || INK; }
    if ($("#st-sub")) { $("#st-sub").placeholder = T("e.g. ", "مثلًا: ") + fill(BOOK[S.lang].sub); if ($("#st-sub") !== document.activeElement) $("#st-sub").value = S.sub || ""; }
    paintPalettes();
    $("#st-filename").textContent = "📄 " + fileName(false);
  }

  /** new book: the current one stays saved in "My books" */
  async function newOrder() {
    clearTimeout(persistT);
    await writeProject();
    resetBook();
    toast("✨ New book. The last one is saved in My books 📂");
  }
  function resetBook() {
    S.pages.forEach((p) => p.url && p.url.startsWith("blob:") && URL.revokeObjectURL(p.url));
    jobs.length = 0;
    for (const k in sheets) delete sheets[k];
    Object.assign(S, { name: "", age: "", girl: false, order: "", code: "", titleCustom: false, dedCustom: false, msgCustom: false, pages: [], cover: 0, story: "", storyMode: "theme", nameAr: "", wa: "", uid: "", orderId: "", parts: 0, charNotes: "", sub: "", projectId: newId(), sel: null });
    if (charPic) { URL.revokeObjectURL(charPic.url); charPic = null; }
    lastBook = null;
    $("#st-char-pic").innerHTML = "<span>🧒 Upload character</span>"; $("#st-char-pic").classList.remove("has-pic");
    $("#st-char-copy").classList.add("hidden"); $("#st-char-notes").value = "";
    $("#st-story").value = "";
    ["#st-kid", "#st-age", "#st-order", "#st-code"].forEach((s) => ($(s).value = ""));
    makeChips($("#st-girl"), [[false, "👦 Boy"], [true, "👧 Girl"]], S.girl, (v) => { S.girl = v; changed(); });
    $("#st-sheets").innerHTML = "";
    $("#st-check").innerHTML = "";
    refreshTexts(true);
    paintWords(); paintPages(); paintMsg(); save(); paintProjects();
  }

  /* ---------------- photos → pages ---------------- */
  async function addFiles(files) {
    const imgs = files.filter((f) => f && f.type && f.type.startsWith("image/"));
    if (imgs.length < files.length) toast("Please pick photo files 📷");
    // pictures fill the words pages first (picture 1 → first words page…), the rest become new pages
    const slots = S.pages.filter((p) => p.style === "text");
    const room = MAX_PHOTOS - S.pages.length + slots.length;
    if (imgs.length > room) toast(`${MAX_PHOTOS} pages is the max`);
    let filled = 0;
    for (const file of imgs.slice(0, Math.max(0, room))) {
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImage(url);
        const prev = [...S.pages].reverse().find((q) => STYLES.some((st) => st[0] === q.style));
        const style = prev ? prev.style : S.storyMode === "own" ? "photo" : "cartoon";
        const pic = { file, url, img, style, art: null, artImg: null, busy: false, sheet: undefined };
        const slot = slots.shift();
        let p;
        if (slot) { p = Object.assign(slot, pic); filled++; }
        else { p = Object.assign({ id: newPageId(), text: "", custom: false, layout: "auto" }, pic); S.pages.push(p); }
        queue(p);
      } catch {
        URL.revokeObjectURL(url);
        toast("😮 Could not open that picture (try JPG or PNG)");
      }
    }
    if (filled) toast(`🖼️ ${filled} pictures put on the story pages`);
    refreshTexts(false);
    paintPages();
  }

  /** character sheet → one page per pose (already drawn, no painting needed) */
  async function addSheet(file) {
    if (!file.type || !file.type.startsWith("image/")) return toast("Please pick a picture file 📷");
    const empty = () => S.pages.filter((p) => p.style === "text");
    const room = MAX_PHOTOS - S.pages.length + empty().length;
    if (room <= 0) return toast(`${MAX_PHOTOS} pages is the max`);
    const url = URL.createObjectURL(file);
    const drop = $("#st-sheet-drop");
    drop.classList.add("busy");
    try {
      const img = await loadImage(url);
      await new Promise((r) => setTimeout(r, 30)); // let "busy" show
      const { bg, poses } = ToonariPoses.split(img);
      if (poses.length < 2) { toast("😮 Could not find poses. Use a sheet with a plain background."); return; }
      const hadPages = S.pages.some((p) => p.artImg || p.img);
      const sid = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      sheets[sid] = { blob: file, poses: poses.map((ps) => ({ ps, bg })) };
      // story pages waiting for pictures: fill only those, in order
      const waiting = empty().length;
      const take = poses.slice(0, waiting || room);
      if (waiting && poses.length > waiting) setTimeout(() => toast(arUI() ? `${poses.length - waiting} وضعيات زائدة لم نستخدمها: تجدها في 🔄 وضعية أخرى` : `${poses.length - waiting} extra poses not used: find them in 🔄 Other pose`), 2600);
      else if (poses.length > room) toast(`Only ${room} of ${poses.length} poses fit (${MAX_PHOTOS} pages max)`);
      // poses fill the words pages first (pose 1 → first words page…), the rest become new pages
      const slots = empty(), got = [];
      let filled = 0;
      for (const ps of take) {
        const cut = ps.cut.toDataURL("image/png"), plain = ps.plain.toDataURL("image/jpeg", 0.92);
        const art = S.sheetCut ? cut : plain;
        const artImg = await loadImage(art);
        const pic = { file: null, url: art, img: artImg, style: "sheet", art, artImg, busy: false, sheet: { cut, plain, bust: ps.bust, bg, sid } };
        const slot = slots.shift();
        if (slot) { Object.assign(slot, pic); filled++; got.push(slot); }
        else { const p = Object.assign({ id: newPageId(), text: "", custom: false, layout: "auto" }, pic); S.pages.push(p); got.push(p); }
      }
      // nice full-body pose on the cover, unless the owner already has pictures
      if (!hadPages) S.cover = S.pages.indexOf(got[Math.min(ToonariPoses.pickCover(take), got.length - 1)]);
      toast(filled ? `🧍 ${filled} poses put on the story pages${take.length > filled ? `, ${take.length - filled} new pages` : ""}` : `🧍 ${take.length} poses added as pages`);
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
      persist();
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
    paintCoverPick(); paintCover();
    list.innerHTML = "";
    if (S.cover >= S.pages.length) S.cover = 0;
    S.pages.forEach((p, i) => {
      const li = document.createElement("li");
      li.className = "st-card";
      li.dataset.id = p.id;
      li.innerHTML = `
        <div class="st-thumb" title="Add or change picture"><img alt="" /><span class="st-empty-pic">🖼️<br>Add picture</span><span class="st-grip" title="Drag to move">⠿</span><span class="st-busy hidden">🎨 Painting…</span></div>
        <div class="st-body">
          <div class="st-page-head"><b>Page ${i + 1}</b><span class="st-style"></span></div>
          <textarea rows="3" dir="auto" class="st-text" aria-label="Page words"></textarea>
          <div class="st-tools">
            <button type="button" class="cbtn cbtn-white st-small st-pic">🖼️ Picture</button>
            <button type="button" class="cbtn cbtn-white st-small st-prompt only-tools" title="Copy this page's prompt for ChatGPT or Gemini">📋 Prompt</button>
            <span class="st-ai-pagebar only-local ai-i">
              <button type="button" class="cbtn cbtn-grape st-small st-ai-make" title="Make this page's picture on this PC">🖥️ Make</button>
              <details class="st-ai-more"><summary class="cbtn cbtn-white st-small" title="More AI">▾</summary>
                <div class="st-ai-menu">
                  <button type="button" class="st-ai-redo">✏️ Redo with a note</button>
                  <button type="button" class="st-ai-again">🎲 New version</button>
                  <button type="button" class="st-ai-alt">🔁 Other option</button>
                  <button type="button" class="st-ai-final">⬆️ Make final size</button>
                  <button type="button" class="st-ai-lock">🔒 Use as the look for other pages</button>
                </div>
              </details>
            </span>
            <button type="button" class="icon-btn st-cover" title="Use as cover">⭐</button>
            <select class="st-layout" aria-label="Page layout" title="Page layout"></select>
            <span class="st-tools-end">
              <button type="button" class="icon-btn" data-mv="-1" title="Move up">⬆️</button>
              <button type="button" class="icon-btn" data-mv="1" title="Move down">⬇️</button>
              <button type="button" class="icon-btn" data-del title="Remove page">🗑️</button>
            </span>
          </div>
        </div>`;
      const ls = li.querySelector(".st-layout");
      LAYOUTS.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; ls.appendChild(o); });
      ls.value = p.layout || "auto";
      ls.onchange = () => { p.layout = ls.value; livePreview(); persist(); };
      if (p.style === "text") {
        li.querySelector(".st-cover").classList.add("hidden");
      } else if (p.style === "sheet") {
        const box = li.querySelector(".st-style");
        if (p.sheet && sheets[p.sheet.sid]) {
          const b = document.createElement("button");
          b.type = "button"; b.className = "chip st-fixbtn"; b.textContent = "🔧 Fix sheet poses";
          b.onclick = () => openFix(p.sheet.sid);
          const c = document.createElement("button");
          c.type = "button"; c.className = "chip st-fixbtn"; c.textContent = "🔄 Other pose";
          c.onclick = () => openPoses(p);
          box.append(c, b);
        }
      }
      else if (p.file) {
        // customer photo: pick the cartoon style
        const ss = document.createElement("select");
        ss.className = "st-style-sel"; ss.setAttribute("aria-label", "Picture style");
        STYLES.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; ss.appendChild(o); });
        ss.value = p.style;
        ss.onchange = () => { p.style = ss.value; queue(p); };
        li.querySelector(".st-style").appendChild(ss);
      }
      const ta = li.querySelector("textarea");
      ta.value = p.text;
      ta.oninput = () => { p.text = ta.value; p.custom = S.storyMode !== "own"; syncStory(); livePreview(); save(); };
      ta.onfocus = () => selectPage(p.id);
      li.onclick = (e) => { if (!e.target.closest("button, textarea, select, input, label")) selectPage(p.id); };
      // drag the ⠿ to move the page
      const grip = li.querySelector(".st-grip");
      grip.onpointerdown = () => (li.draggable = true);
      li.ondragstart = (e) => { if (!li.draggable) return; e.dataTransfer.setData("text/x-st-page", p.id); e.dataTransfer.effectAllowed = "move"; li.classList.add("dragging"); };
      li.ondragend = () => { li.draggable = false; li.classList.remove("dragging"); document.querySelectorAll(".st-card.drop-to").forEach((x) => x.classList.remove("drop-to")); };
      li.ondragover = (e) => { if ([...e.dataTransfer.types].includes("text/x-st-page")) { e.preventDefault(); li.classList.add("drop-to"); } };
      li.ondragleave = () => li.classList.remove("drop-to");
      li.ondrop = (e) => {
        const id = e.dataTransfer.getData("text/x-st-page");
        li.classList.remove("drop-to");
        if (id && id !== p.id) { e.preventDefault(); movePageTo(id, S.pages.indexOf(p)); }
      };
      li.querySelector(".st-cover").onclick = () => { S.cover = S.pages.indexOf(p); paintPages(); };
      li.querySelector(".st-prompt").onclick = async () => (await englishReady(), copy(promptFor(p, S.pages.indexOf(p) + 1), (arUI() ? `نسخنا أمر الصفحة ${S.pages.indexOf(p) + 1}! 🤖` : `Prompt for page ${S.pages.indexOf(p) + 1} copied! 🤖`)));
      li.querySelector(".st-pic").onclick = () => { pickFor = p; selectPage(p.id); $("#st-page-file").click(); };
      li.querySelector(".st-thumb").onclick = (e) => { if (e.target.closest(".st-grip")) return; pickFor = p; selectPage(p.id); $("#st-page-file").click(); };
      const th = li.querySelector(".st-thumb");
      th.ondragover = (e) => { e.preventDefault(); th.classList.add("over"); };
      th.ondragleave = () => th.classList.remove("over");
      th.ondrop = (e) => { e.preventDefault(); th.classList.remove("over"); if (e.dataTransfer.files[0]) setPagePicture(p, e.dataTransfer.files[0]); };
      li.querySelectorAll("[data-mv]").forEach((b) => (b.onclick = () => move(p, +b.dataset.mv)));
      li.querySelector("[data-del]").onclick = () => deletePage(p);
      list.appendChild(li);
      paintCard(p);
    });
    const n = S.pages.length;
    $("#st-count").textContent = n ? `\u2066(${n})\u2069` : "";
    $("#st-pages-empty").classList.toggle("hidden", n > 0);
    $("#st-layout-row").classList.toggle("hidden", n === 0);
    $("#st-clear-row").classList.toggle("hidden", n === 0);
    $("#st-clear-words").disabled = !S.pages.some((p) => p.text.trim());
    $("#st-clear-pics").disabled = !S.pages.some((p) => p.style !== "text");
    { // the "all pages" chip is lit when every page uses it
      const one = n && S.pages.every((p) => (p.layout || "auto") === (S.pages[0].layout || "auto")) ? S.pages[0].layout || "auto" : null;
      const keys = LAYOUTS.filter(([v]) => v !== "text").map(([v]) => v);
      $("#st-layout-all").querySelectorAll(".chip").forEach((b, i) => b.classList.toggle("active", keys[i] === one));
    }
    $("#st-count").classList.toggle("st-warn", n > 0 && n < MIN_PHOTOS);
    $("#st-cut-row").classList.toggle("hidden", !S.pages.some((p) => p.style === "sheet"));
    paintStoryCount();
    persist();
  }
  function paintCard(p) {
    const li = document.querySelector(`.st-card[data-id="${p.id}"]`);
    if (!li) return;
    if (p.art || p.url) li.querySelector("img").src = p.art || p.url;
    li.classList.toggle("st-is-text", p.style === "text");
    li.classList.toggle("st-has-pic", !!(p.art || p.url));
    li.querySelector(".st-busy").classList.toggle("hidden", !p.busy);
    li.classList.toggle("st-is-cover", S.pages.indexOf(p) === S.cover);
    li.classList.toggle("st-is-pose", p.style === "sheet");
    li.classList.toggle("st-sel", S.sel === p.id);
  }
  function paintPageTexts() {
    S.pages.forEach((p) => {
      const ta = document.querySelector(`.st-card[data-id="${p.id}"] textarea`);
      if (ta && ta !== document.activeElement) ta.value = p.text;
    });
  }
  /** 🗑️ remove a page (words and picture together), with ↩️ Undo for a few seconds */
  function deletePage(p) {
    const k = S.pages.indexOf(p), cover = S.cover;
    if (k < 0) return;
    S.pages.splice(k, 1);
    if (S.cover > k || S.cover >= S.pages.length) S.cover = Math.max(0, S.cover - 1);
    afterReorder();
    undoBar(arUI() ? `حذفنا الصفحة ${k + 1}` : `Page ${k + 1} removed`, () => {
      S.pages.splice(k, 0, p); S.cover = cover; afterReorder();
    }, () => { if (p.url && !S.pages.includes(p)) URL.revokeObjectURL(p.url); });
  }
  function undoBar(text, undo, gone) {
    let bar = $("#st-undo");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "st-undo"; bar.className = "st-undo";
      document.body.appendChild(bar);
    }
    if (bar._gone) bar._gone();
    bar.innerHTML = `<span></span><button type="button" class="cbtn cbtn-sun st-small">↩️ ${arUI() ? "تراجع" : "Undo"}</button>`;
    bar.querySelector("span").textContent = text;
    bar.classList.add("show");
    const close = () => { clearTimeout(bar._t); bar.classList.remove("show"); bar._gone = null; };
    bar._gone = () => { close(); if (gone) gone(); };
    bar.querySelector("button").onclick = () => { close(); undo(); };
    clearTimeout(bar._t);
    bar._t = setTimeout(() => bar._gone && bar._gone(), 7000);
  }
  /** after pages change order: words stay with their page */
  function afterReorder(moved) {
    if (S.storyMode === "own") syncStory();
    else if (moved) moved.forEach((p) => (p.custom = true));
    else refreshTexts(false);
    paintPages(); livePreview(); save();
  }
  function movePageTo(id, j) {
    const i = S.pages.findIndex((q) => q.id === id);
    if (i < 0 || j < 0) return;
    const coverP = S.pages[S.cover];
    const [p] = S.pages.splice(i, 1);
    S.pages.splice(j, 0, p);
    S.cover = Math.max(0, S.pages.indexOf(coverP));
    afterReorder(S.pages.slice(Math.min(i, j), Math.max(i, j) + 1));
  }
  function move(p, d) {
    const i = S.pages.indexOf(p), j = i + d;
    if (j < 0 || j >= S.pages.length) return;
    const coverP = S.pages[S.cover];
    [S.pages[i], S.pages[j]] = [S.pages[j], S.pages[i]];
    S.cover = S.pages.indexOf(coverP);
    afterReorder([S.pages[i], S.pages[j]]);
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
  /* ---------------- theme decorations (vector, so they print sharp) ---------------- */
  const MOTIF = { birthday: "party", sibling: "love", eid: "eid", ramadan: "eid", bedtime: "night", space: "space", sea: "sea", petra: "desert", wadirum: "desert" };
  const motif = () => MOTIF[S.theme] || "sky";
  /** night / space cover with the theme colors (an own main color wins) */
  const darkSky = () => !S.col && (motif() === "night" || motif() === "space");
  const INK = "#2b2b40"; // words color unless the owner picks one
  /** three little pictures under "The End", one set per motif */
  const endEmoji = () => ({ party: ["🎉", "🎂", "🎈"], eid: ["🌙", "⭐", "🏮"], night: ["🌙", "⭐", "💤"], space: ["🚀", "⭐", "🪐"], sea: ["🐠", "🐚", "🌊"], desert: ["🐪", "☀️", "⭐"], love: ["💖", "🍼", "⭐"] })[motif()] || ["🎉", "⭐", "🎈"];
  /** night / space books: dark sky colors (cover and scenes match) */
  const SKY = { night: ["#4b4f9e", "#8a8fd6"], space: ["#2f3470", "#6b5cc8"], sea: ["#bfeaff", "#5cc2e8"], undersea: ["#8fdcf7", "#2f8fc9"], desert: ["#ffe9c7", "#ffc98a"] };
  const GROUND = { sea: ["#ffe2a8", "#f5cf86"], undersea: ["#ffe2a8", "#f5cf86"], desert: ["#f4b46a", "#e89a4f"], night: ["#6f7ad0", "#5a64b8"], space: ["#8a7be0", "#7464cf"] };
  /** sea book page whose words happen under the water */
  const underwater = (p) => motif() === "sea" && /under\s*(?:the\s*)?(?:water|sea|ocean)|underwater|div(?:e|ed|ing)|swim|fish|coral|تحت\s*(?:الماء|البحر)|غاص|يسبح|تسبح|سمك|مرجان/i.test((p && p.text) || "");
  function seaweedAt(cx, x, y, h, u, color) {
    cx.save(); cx.strokeStyle = color; cx.lineWidth = Math.max(4, 12 * u); cx.lineCap = "round";
    cx.beginPath(); cx.moveTo(x, y);
    for (let k = 1; k <= 4; k++) cx.quadraticCurveTo(x + (k % 2 ? 1 : -1) * h * 0.12, y - h * (k - 0.5) / 4, x, y - h * k / 4);
    cx.stroke(); cx.restore();
  }
  const PARTY = ["#ff6b8b", "#ffb84d", "#5bc0ff", "#8e7bff", "#4cd3a0"];
  function seeded(seed) { let r = (seed * 7919 + 13) % 233280 || 7; return () => ((r = (r * 9301 + 49297) % 233280) / 233280); }
  function starAt(cx, x, y, s, color) {
    cx.fillStyle = color; cx.beginPath();
    for (let k = 0; k < 10; k++) { const a = Math.PI / 5 * k - Math.PI / 2, q = k % 2 ? s * 0.45 : s; cx[k ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); }
    cx.closePath(); cx.fill();
  }
  function heartAt(cx, x, y, s, color) {
    cx.fillStyle = color; cx.beginPath(); cx.moveTo(x, y + s * 0.9);
    cx.bezierCurveTo(x - s * 1.2, y + s * 0.1, x - s * 0.6, y - s * 0.8, x, y - s * 0.2);
    cx.bezierCurveTo(x + s * 0.6, y - s * 0.8, x + s * 1.2, y + s * 0.1, x, y + s * 0.9); cx.fill();
  }
  function cloudAt(cx, x, y, s, color) {
    cx.fillStyle = color; cx.beginPath();
    [[0, 0, 0.5], [0.45, -0.18, 0.42], [0.85, 0.02, 0.36], [-0.4, 0.08, 0.34]].forEach(([dx, dy, r]) => { cx.moveTo(x + dx * s + r * s, y + dy * s); cx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); });
    cx.fill();
  }
  function sunAt(cx, x, y, r, color) {
    cx.strokeStyle = color; cx.lineWidth = r * 0.14; cx.lineCap = "round";
    for (let k = 0; k < 12; k++) { const a = Math.PI / 6 * k; cx.beginPath(); cx.moveTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3); cx.lineTo(x + Math.cos(a) * r * 1.65, y + Math.sin(a) * r * 1.65); cx.stroke(); }
    ellipse(cx, x, y, r, r, color);
  }
  function moonAt(cx, x, y, r, color) {
    cx.save(); const p = new Path2D(); p.rect(x - r * 2, y - r * 2, r * 4, r * 4); p.arc(x + r * 0.45, y - r * 0.25, r * 0.85, 0, Math.PI * 2);
    cx.clip(p, "evenodd"); ellipse(cx, x, y, r, r, color); cx.restore();
  }
  function balloonAt(cx, x, y, r, color, u) {
    cx.strokeStyle = "rgba(80,80,100,.45)"; cx.lineWidth = 3 * u; cx.beginPath(); cx.moveTo(x, y + r * 1.1);
    cx.bezierCurveTo(x - r * 0.4, y + r * 1.8, x + r * 0.4, y + r * 2.4, x, y + r * 3.2); cx.stroke();
    cx.fillStyle = color; cx.beginPath(); cx.ellipse(x, y, r * 0.85, r, 0, 0, Math.PI * 2); cx.fill();
    cx.beginPath(); cx.moveTo(x, y + r * 0.95); cx.lineTo(x - r * 0.14, y + r * 1.15); cx.lineTo(x + r * 0.14, y + r * 1.15); cx.fill();
    ellipse(cx, x - r * 0.32, y - r * 0.38, r * 0.16, r * 0.26, "rgba(255,255,255,.55)");
  }
  function lanternAt(cx, x, y, s, color, u) {
    cx.strokeStyle = "rgba(90,70,40,.5)"; cx.lineWidth = 3 * u; cx.beginPath(); cx.moveTo(x, y - s * 2.2); cx.lineTo(x, y - s * 0.9); cx.stroke();
    const g = cx.createRadialGradient(x, y, 0, x, y, s * 1.6); g.addColorStop(0, "rgba(255,220,120,.55)"); g.addColorStop(1, "rgba(255,220,120,0)");
    cx.fillStyle = g; cx.fillRect(x - s * 1.6, y - s * 1.6, s * 3.2, s * 3.2);
    cx.fillStyle = color; rr(cx, x - s * 0.5, y - s * 0.7, s, s * 1.4, s * 0.35); cx.fill();
    cx.fillStyle = "#ffe08a"; rr(cx, x - s * 0.28, y - s * 0.45, s * 0.56, s * 0.9, s * 0.2); cx.fill();
    cx.fillStyle = color; cx.beginPath(); cx.moveTo(x - s * 0.45, y - s * 0.7); cx.lineTo(x, y - s * 1.0); cx.lineTo(x + s * 0.45, y - s * 0.7); cx.fill();
    cx.fillRect(x - s * 0.35, y + s * 0.7, s * 0.7, s * 0.12);
  }
  function planetAt(cx, x, y, r, color) {
    ellipse(cx, x, y, r, r, color);
    cx.save(); cx.translate(x, y); cx.rotate(-0.35); cx.strokeStyle = "rgba(255,255,255,.75)"; cx.lineWidth = r * 0.16;
    cx.beginPath(); cx.ellipse(0, 0, r * 1.6, r * 0.42, 0, 0, Math.PI * 2); cx.stroke(); cx.restore();
  }
  function bubbleAt(cx, x, y, r, u) {
    cx.strokeStyle = "rgba(255,255,255,.8)"; cx.lineWidth = 4 * u; cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.stroke();
    ellipse(cx, x - r * 0.35, y - r * 0.35, r * 0.18, r * 0.18, "rgba(255,255,255,.85)");
  }
  function confetti(cx, x, y, w, h, u, rnd, n) {
    for (let i = 0; i < n; i++) {
      cx.save(); cx.translate(x + rnd() * w, y + rnd() * h); cx.rotate(rnd() * Math.PI);
      cx.fillStyle = PARTY[i % PARTY.length]; cx.fillRect(-7 * u, -3 * u, 14 * u, 6 * u); cx.restore();
    }
  }
  /** soft story scene behind a cut-out pose: sky, theme things, hills */
  function sceneBg(cx, x, y, w, h, col, u, seed, under) {
    const m = under ? "undersea" : motif(), rnd = seeded(seed || 1), s = Math.min(w, h);
    const sky = SKY[m] || (m === "eid" ? ["#fff3d6", tint(col, 0.7)] : [tint(col, 0.9), tint(col, 0.68)]);
    const g = cx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    cx.fillStyle = g; cx.fillRect(x, y, w, h);
    cx.save(); cx.beginPath(); cx.rect(x, y, w, h); cx.clip();
    cx.globalAlpha = 0.85;
    if (m === "night" || m === "space") {
      for (let i = 0; i < 22; i++) starAt(cx, x + rnd() * w, y + rnd() * h * 0.7, (5 + rnd() * 9) * u * s / 900, "rgba(255,240,180,.9)");
      if (m === "night") { moonAt(cx, x + w * 0.8, y + h * 0.16, s * 0.08, "#fff1b8"); cloudAt(cx, x + w * 0.2, y + h * 0.3, s * 0.12, "rgba(255,255,255,.25)"); }
      else { planetAt(cx, x + w * 0.82, y + h * 0.18, s * 0.06, "#ffb84d"); planetAt(cx, x + w * 0.14, y + h * 0.4, s * 0.035, "#4cd3a0"); }
    } else if (m === "undersea") {
      // under the water: light rays, bubbles, seaweed, no sun
      cx.fillStyle = "rgba(255,255,255,.12)";
      for (let i = 0; i < 4; i++) { const rx = x + w * (0.1 + i * 0.25); cx.beginPath(); cx.moveTo(rx, y); cx.lineTo(rx + w * 0.08, y); cx.lineTo(rx + w * 0.2, y + h); cx.lineTo(rx + w * 0.06, y + h); cx.fill(); }
      for (let i = 0; i < 18; i++) bubbleAt(cx, x + rnd() * w, y + rnd() * h * 0.85, (8 + rnd() * 22) * u * s / 900, u);
      [[0.08, 0.3], [0.15, 0.22], [0.86, 0.28], [0.93, 0.2]].forEach(([fx, fh], i) => seaweedAt(cx, x + w * fx, y + h * 0.97, h * fh, u * s / 900, i % 2 ? "#2fa37a" : "#3cc48f"));
    } else if (m === "sea") {
      for (let i = 0; i < 12; i++) bubbleAt(cx, x + rnd() * w, y + rnd() * h * 0.75, (8 + rnd() * 22) * u * s / 900, u);
      sunAt(cx, x + w * 0.85, y + h * 0.12, s * 0.05, "rgba(255,230,120,.9)");
    } else if (m === "party" || m === "love") {
      if (m === "party") {
        balloonAt(cx, x + w * 0.1, y + h * 0.2, s * 0.06, PARTY[0], u); balloonAt(cx, x + w * 0.2, y + h * 0.12, s * 0.05, PARTY[2], u);
        balloonAt(cx, x + w * 0.88, y + h * 0.18, s * 0.06, PARTY[1], u); balloonAt(cx, x + w * 0.79, y + h * 0.1, s * 0.045, PARTY[3], u);
        confetti(cx, x, y, w, h * 0.6, u * s / 900, rnd, 26);
      } else for (let i = 0; i < 10; i++) heartAt(cx, x + rnd() * w, y + rnd() * h * 0.6, (12 + rnd() * 16) * u * s / 900, ["#ff8fab", "#ffb3c6", "#ffffff"][i % 3]);
      cloudAt(cx, x + w * 0.5, y + h * 0.1, s * 0.07, "rgba(255,255,255,.7)");
    } else if (m === "eid") {
      lanternAt(cx, x + w * 0.12, y + h * 0.2, s * 0.05, "#e2476a", u); lanternAt(cx, x + w * 0.88, y + h * 0.24, s * 0.05, "#5b8cff", u);
      moonAt(cx, x + w * 0.5, y + h * 0.1, s * 0.05, "#ffc93c");
      for (let i = 0; i < 10; i++) starAt(cx, x + rnd() * w, y + rnd() * h * 0.5, (5 + rnd() * 7) * u * s / 900, "#ffc93c");
    } else {
      sunAt(cx, x + w * 0.84, y + h * 0.14, s * 0.06, m === "desert" ? "#ff9f43" : "#ffd447");
      cloudAt(cx, x + w * 0.18, y + h * 0.16, s * 0.09, "rgba(255,255,255,.85)");
      cloudAt(cx, x + w * 0.58, y + h * 0.28, s * 0.06, "rgba(255,255,255,.65)");
    }
    cx.globalAlpha = 1;
    // ground
    const gc = GROUND[m] || [tint(col, 0.5), tint(col, 0.35)];
    ellipse(cx, x + w * 0.15, y + h * 1.04, w * 0.6, h * 0.14, gc[0]);
    ellipse(cx, x + w * 0.85, y + h * 1.05, w * 0.6, h * 0.13, gc[1]);
    cx.restore();
    // soft light behind the kid
    const rg = cx.createRadialGradient(x + w / 2, y + h * 0.5, 0, x + w / 2, y + h * 0.5, s * 0.5);
    rg.addColorStop(0, "rgba(255,255,255,.75)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = rg; cx.fillRect(x, y, w, h);
  }
  /** little theme things in the corners of cover, dedication and end pages */
  function cornerDecor(cx, W, H, u, seed, bottomOnly) {
    const m = motif(), rnd = seeded(seed), s = Math.min(W, H);
    const spots = bottomOnly === "top" ? [[0.12, 0.08], [0.88, 0.08]] : bottomOnly ? [[0.08, 0.8], [0.92, 0.8]] : [[0.09, 0.1], [0.91, 0.1], [0.08, 0.83], [0.92, 0.83]];
    spots.forEach(([fx, fy], i) => {
      const x = W * fx, y = H * fy, r = s * 0.045;
      if (m === "party") { balloonAt(cx, x - r * 0.6, y, r, PARTY[i % 5], u); balloonAt(cx, x + r * 0.7, y - r * 0.5, r * 0.85, PARTY[(i + 2) % 5], u); }
      else if (m === "eid") lanternAt(cx, x, y + r, r * 0.9, i % 2 ? "#5b8cff" : "#e2476a", u);
      else if (m === "night") { moonAt(cx, x, y, r * 0.8, "#ffe9a8"); starAt(cx, x + r * 1.2, y + r * 0.8, r * 0.3, "#fff3c4"); }
      else if (m === "space") planetAt(cx, x, y, r * 0.6, PARTY[i % 5]);
      else if (m === "sea") { bubbleAt(cx, x, y, r * 0.6, u); bubbleAt(cx, x + r, y + r * 0.8, r * 0.35, u); }
      else if (m === "love") heartAt(cx, x, y, r * 0.7, "#ff8fab");
      else { starAt(cx, x, y, r * 0.6, "#ffd447"); starAt(cx, x + r * 0.9, y + r * 0.7, r * 0.3, "#ffffff"); }
    });
    if (m === "party" && bottomOnly !== "top") confetti(cx, 0, 0, W, H, u, rnd, 30);
  }
  /** a row of small theme things along the bottom strip of story pages */
  function bottomDecor(cx, W, H, u, col, no) {
    const m = motif(), y = H - 70 * u, r = 20 * u;
    [0.12, 0.26, 0.74, 0.88].forEach((fx, i) => {
      const x = W * fx;
      if (m === "party") balloonAt(cx, x, y - r, r, PARTY[(i + no) % 5], u * 0.6);
      else if (m === "eid") starAt(cx, x, y, r, "#ffc93c");
      else if (m === "night" || m === "space") starAt(cx, x, y, r, tint(col, 0.35));
      else if (m === "sea") bubbleAt(cx, x, y, r * 0.8, u);
      else if (m === "love") heartAt(cx, x, y, r * 0.9, "#ff8fab");
      else starAt(cx, x, y, r * 0.9, tint(col, 0.4));
    });
  }
  /** a pose inside a box: story scene behind a cut-out pose, or the sheet paper */
  function drawPoseBox(cx, p, x, y, w, h, col, u, figBottom = 0.92) {
    if (!isCutPose(p)) {
      cx.fillStyle = p.sheet.bg; cx.fillRect(x, y, w, h);
      const m = Math.min(w, h) * 0.05;
      drawContainImg(cx, p.artImg, x + m, y + m, w - m * 2, h * figBottom / 0.92 - m * 2);
      return;
    }
    sceneBg(cx, x, y, w, h, col, u, S.pages.indexOf(p) + 3, underwater(p));
    const fb = figBottom / 0.92; // < 1 when a words box covers the bottom of the picture
    if (p.sheet.bust) { drawPoseFigure(cx, p.artImg, x + w * 0.18, y + h * 0.2 * fb, w * 0.64, h * 0.8 * fb, u); return; }
    const f = drawPoseFigure(cx, p.artImg, x + w * 0.08, y + h * 0.05, w * 0.84, h * (figBottom - 0.05), u);
    ellipse(cx, f.x + f.w / 2, y + h * figBottom, f.w * 0.32, h * 0.018, "rgba(0,0,0,.12)");
  }
  /** cover with a big cut-out pose standing on a hill under the title */
  function heroCover(cx, p, W, H, u, col, B) {
    cx.save(); cx.shadowColor = "rgba(0,0,0,.35)"; cx.shadowBlur = 14 * u; cx.shadowOffsetY = 4 * u;
    const y = fitText(cx, S.title || fill(bookTitle()), W / 2, H * 0.045, W * 0.86, H * 0.22, TITLE_FONT, 160 * u, "#fff");
    cx.restore();
    const y2 = subPill(cx, S.sub, W / 2, y + 14 * u, W, u, col);
    cornerDecor(cx, W, H, u, 21, true);
    const top = y2 + 24 * u, bot = H * 0.885;
    const gy = top + (bot - top) * 0.45;
    const rg = cx.createRadialGradient(W / 2, gy, 0, W / 2, gy, W * 0.52);
    rg.addColorStop(0, "rgba(255,255,255,.85)"); rg.addColorStop(0.6, "rgba(255,255,255,.35)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = rg; cx.fillRect(0, 0, W, H);
    const gr = darkSky() ? GROUND[motif()] : [tint(col, 0.35), tint(col, 0.55)];
    ellipse(cx, W * 0.2, H * 1.0, W * 0.55, H * 0.11, gr[0]);
    ellipse(cx, W * 0.5, H * 0.99, W * 0.75, H * 0.1, gr[1]);
    const f = drawPoseFigure(cx, p.artImg, W * 0.08, top, W * 0.84, bot - top, u);
    ellipse(cx, W / 2, bot - 4 * u, f.w * 0.3, 16 * u, "rgba(0,0,0,.14)");
    brandPill(cx, W / 2, H - 92 * u, 104 * u);
  }

  /** optional small line in a white pill under the cover title (empty = nothing); returns bottom y */
  function subPill(cx, text, midX, y, W, u, col) {
    text = String(text || "").trim();
    if (!text) return y;
    const fs = 40 * u;
    cx.font = fz(BODY_FONT, fs);
    const tw = Math.min(cx.measureText(text).width, W * 0.8), ph = fs * 1.6, pw = tw + fs * 1.6;
    cx.save(); cx.shadowColor = "rgba(0,0,0,.2)"; cx.shadowBlur = 16 * u; cx.shadowOffsetY = 5 * u;
    rr(cx, midX - pw / 2, y, pw, ph, ph / 2); cx.fillStyle = "rgba(255,255,255,.95)"; cx.fill(); cx.restore();
    cx.fillStyle = darkSky() ? SKY[motif()][0] : col; // light theme colors are hard to read on a night sky
    cx.textAlign = "center"; cx.textBaseline = "middle";
    cx.fillText(text, midX, y + ph / 2 + 2 * u, W * 0.8);
    return y + ph;
  }
  /** wrapped text that shrinks until it fits maxH; returns bottom y */
  function fitText(cx, text, midX, y, maxW, maxH, font, size, color) {
    const P = ToonariPDF;
    let s = size;
    for (; s > size * 0.5; s -= 2) {
      cx.font = fz(font, s);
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
    useFont();
    const u = Math.sqrt((W * H) / (1240 * 1754)), B = BOOK[S.lang], th = themeOf(S.theme), col = S.col || th.color;
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H);

    if (sheet.kind === "cover") {
      const g = cx.createLinearGradient(0, 0, 0, H), dark = darkSky();
      g.addColorStop(0, dark ? SKY[motif()][0] : tint(col, 0.15)); g.addColorStop(1, dark ? SKY[motif()][1] : col);
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      stars(cx, W, H, dark ? "rgba(255,240,180,.7)" : "rgba(255,255,255,.35)", 11);
      const cp = coverPage();
      if (!(isCutPose(cp) && !cp.sheet.bust)) cornerDecor(cx, W, H, u, 21, true);
      if (isCutPose(cp) && !cp.sheet.bust) { heroCover(cx, cp, W, H, u, col, B); return c; }
      const fw = W * 0.78, fh = H * 0.5, fx = (W - fw) / 2, fy = H * 0.09;
      cx.save(); cx.shadowColor = "rgba(0,0,0,.25)"; cx.shadowBlur = 30 * u; cx.shadowOffsetY = 10 * u;
      rr(cx, fx - 18 * u, fy - 18 * u, fw + 36 * u, fh + 36 * u, 60 * u); cx.fillStyle = "#fff"; cx.fill(); cx.restore();
      cx.save(); rr(cx, fx, fy, fw, fh, 44 * u); cx.clip();
      cx.fillStyle = tint(col, 0.8); cx.fillRect(fx, fy, fw, fh);
      if (isPose(cp)) drawPoseBox(cx, cp, fx, fy, fw, fh, col, u);
      else if (cp && cp.artImg) drawCoverImg(cx, cp.artImg, fx, fy, fw, fh);
      else { cx.font = fz(TITLE_FONT, 300 * u); cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000"; cx.fillText(th.emoji, W / 2, fy + fh / 2); }
      cx.restore();
      cx.save(); cx.shadowColor = "rgba(0,0,0,.35)"; cx.shadowBlur = 14 * u; cx.shadowOffsetY = 4 * u;
      const y = fitText(cx, S.title || fill(bookTitle()), W / 2, fy + fh + 60 * u, W * 0.86, H * 0.2, TITLE_FONT, 150 * u, "#fff");
      cx.restore();
      subPill(cx, S.sub, W / 2, Math.min(y + 18 * u, H * 0.86), W, u, col);
      brandPill(cx, W / 2, H - 130 * u, 150 * u);
    } else if (sheet.kind === "ded") {
      cx.fillStyle = tint(col, 0.92); cx.fillRect(0, 0, W, H);
      stars(cx, W, H, tint(col, 0.6), 3);
      cornerDecor(cx, W, H, u, 5);
      cx.strokeStyle = tint(col, 0.45); cx.lineWidth = 8 * u;
      rr(cx, 60 * u, 60 * u, W - 120 * u, H - 120 * u, 50 * u); cx.stroke();
      cx.font = fz(TITLE_FONT, 170 * u); cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#e2476a";
      cx.fillText("❤️", W / 2, H * 0.3);
      const y = ToonariPDF.drawText(cx, fill(B.forN), W / 2, H * 0.4, W * 0.76, TITLE_FONT, 88 * u, col);
      fitText(cx, S.ded || fill(B.ded), W / 2, y + 40 * u, W * 0.74, H * 0.4, BODY_FONT, 54 * u, S.ink || "#3a3a4f");
    } else if (sheet.kind === "story") {
      drawStoryPage(cx, sheet.page, sheet.no, W, H, u, col);
    } else if (sheet.kind === "end") {
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#fff"); g.addColorStop(1, tint(col, 0.6));
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      stars(cx, W, H, tint(col, 0.3), 5);
      cornerDecor(cx, W, H, u, 9);
      const last = S.pages[S.pages.length - 1];
      const r = Math.min(W, H) * 0.24, ccy = H * 0.33;
      if (last && last.artImg) {
        cx.save(); cx.beginPath(); cx.arc(W / 2, ccy, r, 0, Math.PI * 2); cx.clip();
        if (isPose(last)) drawPoseBox(cx, last, W / 2 - r, ccy - r, r * 2, r * 2, col, u);
        else drawCoverImg(cx, last.artImg, W / 2 - r, ccy - r, r * 2, r * 2);
        cx.restore();
        cx.strokeStyle = "#fff"; cx.lineWidth = 16 * u; cx.beginPath(); cx.arc(W / 2, ccy, r, 0, Math.PI * 2); cx.stroke();
      } else {
        cx.font = fz(TITLE_FONT, 260 * u); cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000";
        cx.fillText(endEmoji()[0], W / 2, ccy);
      }
      const y = ToonariPDF.drawText(cx, B.end, W / 2, ccy + r + 70 * u, W * 0.8, TITLE_FONT, 140 * u, col);
      cx.font = fz(TITLE_FONT, 90 * u); cx.textAlign = "center"; cx.textBaseline = "top"; cx.fillStyle = "#000";
      cx.fillText(endEmoji().join(" "), W / 2, y + 20 * u);
      ToonariPDF.drawText(cx, B.endSub, W / 2, H - 350 * u, W * 0.8, BODY_FONT, 44 * u, "#4a4a60");
      brandPill(cx, W / 2, H - 180 * u, 150 * u);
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
      cx.font = fz(BODY_FONT, s);
      n = ToonariPDF.wrap(cx, text, w).length;
      if (n * s * 1.42 <= h) break;
    }
    ToonariPDF.drawText(cx, text, x + w / 2, y + Math.max(0, (h - n * s * 1.42) / 2), w, BODY_FONT, s, color, s * 1.42);
  }
  /** height the words need at a size (for the words box on full pictures) */
  function textHeight(cx, text, w, size) {
    cx.font = fz(BODY_FONT, size);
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
    cx.font = fz(TITLE_FONT, 34 * u); cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.textBaseline = "middle";
    cx.fillText(String(no), W / 2, y + 2 * u);
  }
  function drawStoryPage(cx, p, no, W, H, u, col) {
    const L = layoutOf(p, no), m = 70 * u, ink = S.ink || INK, fs = 72 * u;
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
    bottomDecor(cx, W, H, u, col, no);

    if (L === "text") {
      // words page: a frame, stars, and a small round picture when there is one
      cx.fillStyle = tint(col, 0.93); cx.fillRect(0, 0, W, H - 26 * u);
      stars(cx, W, H, tint(col, 0.65), 13 + no);
      cx.strokeStyle = tint(col, 0.45); cx.lineWidth = 8 * u;
      rr(cx, 50 * u, 50 * u, W - 100 * u, H - 190 * u, 46 * u); cx.stroke();
      cornerDecor(cx, W, H, u, 31 + no, "top");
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
        cx.font = fz(TITLE_FONT, 110 * u); cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000";
        cx.fillText(endEmoji()[1], W / 2, top + 110 * u);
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
    cx.font = fz(TITLE_FONT, Math.round(W * 0.17));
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
    await ToonariPDF.ready(); await fontsReady();
    const { w, h } = SIZES[S.size];
    const tw = w > h ? 440 : 320, thh = Math.round(tw * h / w);
    const imgs = [];
    for (const sh of sheetList(false)) {
      const c = drawSheet(sh, tw, thh);
      const im = new Image();
      im.src = c.toDataURL("image/jpeg", 0.8);
      im.alt = "";
      im.className = "st-sheet";
      im.title = "Tap to edit";
      im.onclick = () => goTo(sh.kind === "story" ? sh.page.id : sh.kind === "cover" ? "#st-title" : sh.kind === "ded" ? "#st-ded" : null);
      imgs.push(im);
      await new Promise((r) => setTimeout(r, 0));
    }
    box.replaceChildren(...imgs); // swap at once so the live preview does not flicker
    if (!quiet) box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* ---------------- 📖 flip-book preview + 🎬 page-turn video ---------------- */
  const flip = { pages: [], i: 0, busy: false };
  async function openFlip() {
    if (!pagesReady(true)) return;
    await ToonariPDF.ready(); await fontsReady();
    const { w, h } = SIZES[S.size], tw = Math.min(900, w > h ? 900 : 640), th = Math.round(tw * h / w);
    flip.pages = [];
    for (const sh of sheetList(false)) { flip.pages.push(drawSheet(sh, tw, th).toDataURL("image/jpeg", 0.85)); await new Promise((r) => setTimeout(r, 0)); }
    flip.i = 0;
    const dlg = $("#st-flip");
    dlg.classList.toggle("rtl", S.lang === "ar");
    $("#st-flip-book").style.aspectRatio = `${w} / ${h}`;
    paintFlip();
    dlg.showModal();
  }
  function paintFlip() {
    $("#st-flip-top").src = flip.pages[flip.i];
    $("#st-flip-top").className = "";
    $("#st-flip-count").textContent = `${flip.i + 1} / ${flip.pages.length}`;
    // no arrow where there is no page to turn to (in Arabic books the left side goes forward)
    const fwd = S.lang === "ar" ? $("#st-flip-prev") : $("#st-flip-next"), back = S.lang === "ar" ? $("#st-flip-next") : $("#st-flip-prev");
    fwd.disabled = flip.i >= flip.pages.length - 1; back.disabled = flip.i <= 0;
  }
  function turn(d) {
    const j = flip.i + d;
    if (flip.busy || j < 0 || j >= flip.pages.length) return;
    flip.busy = true;
    const top = $("#st-flip-top"), under = $("#st-flip-under");
    if (d > 0) { under.src = flip.pages[j]; top.className = "turn"; }
    else { under.src = flip.pages[flip.i]; top.src = flip.pages[j]; top.className = "turned"; void top.offsetWidth; top.className = "back"; }
    setTimeout(() => { flip.i = j; paintFlip(); flip.busy = false; }, 620);
  }
  /** a short watermarked video: cover + first pages turning, to send before payment */
  async function flipVideo(btn) {
    if (!pagesReady(true)) return;
    if (typeof MediaRecorder === "undefined") return toast("This browser can't make videos. Try Chrome.");
    const label = btn.textContent;
    btn.disabled = true;
    try {
      await ToonariPDF.ready(); await fontsReady();
      const { w, h } = SIZES[S.size], VW = 720, VH = Math.round(VW * h / w) & ~1;
      const list = sheetList(false).slice(0, 5).map((sh) => { const c = drawSheet(sh, VW, VH); watermark(c); return c; });
      const c = document.createElement("canvas"); c.width = VW; c.height = VH;
      const cx = c.getContext("2d");
      const type = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 4e6 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise((r) => (rec.onstop = r));
      const rtl = S.lang === "ar";
      const frame = () => new Promise((r) => setTimeout(r, 33)); // not rAF: keeps going in a hidden tab
      const hold = async (img, ms) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { cx.drawImage(img, 0, 0); await frame(); } };
      rec.start();
      for (let k = 0; k < list.length; k++) {
        btn.textContent = T(`🎬 Recording page ${k + 1} of ${list.length}…`, `🎬 نسجّل الصفحة ${k + 1} من ${list.length}…`);
        await hold(list[k], 1600);
        if (k === list.length - 1) break;
        const t0 = performance.now(), TURN_MS = 700;
        for (let t = 0; t < 1; t = (performance.now() - t0) / TURN_MS) {
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, sx = Math.cos(e * Math.PI / 2);
          cx.drawImage(list[k + 1], 0, 0);
          cx.save();
          // the page folds toward the spine: left edge (or right edge in Arabic books)
          cx.shadowColor = "rgba(0,0,0,.35)"; cx.shadowBlur = 30; cx.shadowOffsetX = rtl ? -12 : 12;
          if (rtl) cx.translate(VW * (1 - sx), 0);
          cx.scale(Math.max(sx, 0.001), 1);
          cx.drawImage(list[k], 0, 0);
          cx.fillStyle = `rgba(0,0,0,${0.25 * e})`; cx.fillRect(0, 0, VW, VH);
          cx.restore();
          await frame();
        }
      }
      await hold(list[list.length - 1], 400);
      rec.stop(); await done;
      const ext = type.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: type.split(";")[0] });
      const name = fileName(true).replace(/\.pdf$/i, "") + "." + ext;
      const file = new File([blob], name, { type: blob.type });
      if (!blob.size) throw new Error("empty video");
      const how = await ToonariPDF.share(blob, name, message(true));
      const where = how === "saved" ? T(` Saved: ${name} (Downloads folder)`, ` حُفظ: ${name} (مجلد التنزيلات)`) : "";
      toast((ext === "mp4" ? T("🎬 Video ready!", "🎬 الفيديو جاهز!") : T("🎬 Video ready (WebM: if WhatsApp refuses it, send it as a file)", "🎬 الفيديو جاهز (WebM: إن رفضه واتساب أرسله كملف)")) + where);
    } catch (e) {
      console.error(e);
      toast("Could not make the video");
    }
    btn.disabled = false;
    btn.textContent = label;
  }
  /** 📲 WhatsApp chat with the message ready (customer number when known) */
  function waNumber() {
    let d = String(S.wa || "").replace(/\D/g, "");
    if (d.startsWith("00")) d = d.slice(2);
    if (/^07\d{8}$/.test(d)) d = "962" + d.slice(1);
    else if (/^7\d{8}$/.test(d)) d = "962" + d; // Jordan mobile typed without the 0
    return d;
  }
  function openWhatsApp(preview) {
    const text = preview ? message(true) : S.msgCustom ? $("#st-msg").value : message(false);
    window.open(`https://wa.me/${waNumber()}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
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

  /** print shop copy: 3 mm bleed around the page, filled by mirroring the edges */
  function withBleed(c, b) {
    const out = document.createElement("canvas");
    const W = c.width, H = c.height;
    out.width = W + b * 2; out.height = H + b * 2;
    const x = out.getContext("2d");
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
      x.setTransform(dx ? -1 : 1, 0, 0, dy ? -1 : 1, dx === -1 ? b : dx === 1 ? b + 2 * W : b, dy === -1 ? b : dy === 1 ? b + 2 * H : b);
      x.drawImage(c, 0, 0);
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    return out;
  }
  async function exportPDF(preview, btn, shop) {
    if (!preview) {
      const list = checkBook();
      paintCheck(list);
      if (list.some((x) => x.stop)) { toast("Fix the ⛔ items first"); $("#st-check").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      if (list.length && !confirm(list.length === 1 ? "1 thing to look at (see the list). Make the PDF anyway?" : `${list.length} things to look at (see the list). Make the PDF anyway?`)) { $("#st-check").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    }
    if (!pagesReady(preview)) return;
    const label = btn.textContent;
    btn.disabled = true;
    btn.classList.add("st-progress");
    try {
      await ToonariPDF.ready(); await fontsReady();
      const { w, h } = SIZES[S.size];
      const k = shop ? 2 : preview ? 0.6 : 1; // print shop: 300 dpi
      const W = Math.round(w * k), H = Math.round(h * k), bleed = shop ? Math.round(3 / 25.4 * 300) : 0;
      const list = sheetList(preview), out = [];
      if (shop) while (list.length % 4) list.splice(list.length - 1, 0, { kind: "blank" }); // booklets need pages in fours
      for (let i = 0; i < list.length; i++) {
        btn.textContent = (document.documentElement.lang === "ar" ? `⏳ الصفحة ${i + 1} من ${list.length}` : `⏳ Page ${i + 1} of ${list.length}`);
        btn.style.setProperty("--p", Math.round((i / list.length) * 100) + "%");
        await new Promise((r) => setTimeout(r, 0));
        let c;
        if (list[i].kind === "blank") { c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); }
        else c = drawSheet(list[i], W, H);
        if (preview) watermark(c);
        if (shop) c = withBleed(c, bleed);
        out.push({ w: c.width, h: c.height, dpi: shop ? 300 : undefined, jpg: await toJpeg(c, preview ? 0.7 : shop ? 0.95 : 0.9) });
      }
      const blob = ToonariPDF.makePDF(out);
      if (!preview) lastBook = { blob, name: fileName(false), cover: coverThumb(list[0]) };
      const name = shop ? fileName(false).replace(/\.pdf$/, "-print-shop.pdf") : fileName(preview);
      const how = await ToonariPDF.share(blob, name, name);
      if (shop) toast(T(`🖨️ Print-shop PDF: ${list.length} pages, ${SIZES[S.size].label} + 3 mm bleed, 300 dpi`, `🖨️ ملف المطبعة: ${list.length} صفحة، ${SIZES[S.size].label} + 3 مم زيادة قص، 300 dpi`));
      else toast(how === "saved" ? T(`📄 PDF saved: ${fileName(preview)} (Downloads folder)`, `📄 حُفظ الملف: ${fileName(preview)} (مجلد التنزيلات)`) : T("PDF ready!", "الملف جاهز!"));
    } catch (err) {
      console.error(err);
      toast("Could not make the PDF");
    }
    btn.disabled = false;
    btn.classList.remove("st-progress");
    btn.textContent = label;
  }

  /* ---------------- put the finished PDF in the customer's account (My Shelf) ---------------- */
  var lastBook = null; // var: resetBook() may run before this line
  function coverThumb(sheet) {
    try { const c = drawSheet(sheet, 360, Math.round(360 * SIZES[S.size].h / SIZES[S.size].w)); return c.toDataURL("image/jpeg", 0.6); }
    catch { return ""; }
  }
  async function sendToShelf(btn) {
    const B = Toonari.backend;
    if (!S.uid) return toast(T("Open this book from 📦 Orders → 🎨 Make in Studio first", "افتح الكتاب من 📦 الطلبات ← 🎨 اصنع في الاستوديو أولًا"));
    if (!lastBook) return toast(T("Make the book PDF first (📕)", "اصنع ملف الكتاب أولًا (📕)"));
    const id = S.orderId || ("b" + Date.now());
    const label = btn.textContent;
    btn.disabled = true;
    try {
      const bytes = new Uint8Array(await lastBook.blob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
      const b64 = btoa(bin), PART = 700000, n = Math.ceil(b64.length / PART);
      const base = `users/${S.uid}/delivered/${id}`;
      for (let i = 0; i < n; i++) {
        btn.textContent = `⏳ ${i + 1} / ${n}`;
        await B.db.set(`${base}/parts/${i}`, { d: b64.slice(i * PART, (i + 1) * PART) }, {});
      }
      await B.db.set(base, { title: S.title || fill(bookTitle()), file: lastBook.name, parts: n, size: bytes.length, cover: lastBook.cover, color: "#6a3fd8", order: S.order || "", at: Date.now() }, {});
      toast(T("📬 Book is in the customer's My Shelf", "📬 الكتاب الآن في رفّ الزبون"));
    } catch (e) {
      console.error(e); B.errors.report(e, "studio send to shelf");
      toast(T("Could not send the book. Try again.", "لم يُرسل الكتاب. حاول مرة أخرى."));
    }
    btn.disabled = false; btn.textContent = label;
  }

  function message(preview) {
    const ar = S.lang === "ar", n = kid(), title = S.title || fill(bookTitle());
    const code = S.code;
    const size = S.size === "a5" ? (ar ? "A5 (أو A4)" : "A5 (or A4)") : S.size === "a4l" ? (ar ? "A4 بالعرض" : "A4 landscape") : "A4";
    if (preview) {
      return ar
        ? `مرحبًا! 🎨 هذه معاينة لصفحتين من كتاب ${n} «${title}» 📖\nالكتاب الكامل (بدون العلامة المائية) يصلكم بعد الدفع مباشرة.${S.order ? `\nرقم الطلب: ${S.order}` : ""}`
        : `Hi! 🎨 Here is a 2-page preview of ${n}'s book "${title}" 📖\nThe full book (without the watermark) comes right after payment.${S.order ? `\nOrder: #${S.order}` : ""}`;
    }
    return ar
      ? `مرحبًا! 🎉 هذا كتاب قصة ${n}: «${title}» 📖✨\n\nالكتاب ملف PDF: افتحوه على الهاتف أو الجهاز اللوحي أو الكمبيوتر.\n🖨️ للطباعة: اختاروا ورق ${size}، بالألوان، و«ملاءمة الصفحة». اطبعوه في البيت أو في أي مكتبة، ثم ثبّتوه بالدبّاسة من الجهة اليمنى.\n\nشكرًا لطلبكم من تونآري! 💛 نتمنى أن يعجب ${n}.${code ? `\n🎁 كود خصم لكتابكم القادم: ${code}` : ""}${S.order ? `\nرقم الطلب: ${S.order}` : ""}`
      : `Hi! 🎉 Here is ${n}'s story book: "${title}" 📖✨\n\nIt's a PDF file: open it on a phone, tablet or computer.\n🖨️ To print: pick ${size} paper, color, and "Fit to page". Print at home or at any print shop, then staple on the left side.\n\nThank you for ordering from Toonari! 💛 We hope ${n} loves it.${code ? `\n🎁 Your discount code for the next book: ${code}` : ""}${S.order ? `\nOrder: #${S.order}` : ""}`;
  }
  function paintMsg() {
    const ta = $("#st-msg");
    if (!ta) return;
    if (!S.msgCustom) ta.value = message(false);
    paintWords();
  }
  async function copy(text, done) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; }
    catch {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch { /* ignore */ }
      ta.remove();
    }
    toast(ok ? done || "Copied! Paste it in WhatsApp 💬" : "😮 Could not copy. Click on the page first, then try again");
  }

  /* =========================================================
     My books on this device (IndexedDB "toonari-studio").
     Pictures are kept here only, never uploaded.
     ========================================================= */
  const newId = () => "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const sheets = {}; // sid → { blob, opts } – the sheet pictures, for 🔧 fix
  let idbP = null, persistT = 0, booted = false, booting = null;
  function idb() {
    return (idbP ||= new Promise((res, rej) => {
      const r = indexedDB.open("toonari-studio", 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("books", { keyPath: "id" }); r.result.createObjectStore("meta", { keyPath: "id" }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  }
  async function idbReq(store, mode, make) {
    const d = await idb();
    return new Promise((res, rej) => {
      const q = make(d.transaction(store, mode).objectStore(store));
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  }
  const dbGet = (id) => idbReq("books", "readonly", (st) => st.get(id));
  const dbMeta = () => idbReq("meta", "readonly", (st) => st.getAll());
  async function dbPut(rec, meta) { await idbReq("books", "readwrite", (st) => st.put(rec)); await idbReq("meta", "readwrite", (st) => st.put(meta)); }
  async function dbDel(id) { await idbReq("books", "readwrite", (st) => st.delete(id)); await idbReq("meta", "readwrite", (st) => st.delete(id)); }

  function persist() {
    if (!booted) return;
    clearTimeout(persistT);
    persistT = setTimeout(writeProject, 700);
  }
  async function writeProject() {
    if (!booted) return;
    if (!S.projectId) S.projectId = newId();
    if (!S.pages.length && !S.name.trim() && !String(S.story || "").trim()) return; // nothing to keep yet
    const state = {};
    KEEP.forEach((k) => (state[k] = S[k]));
    state.cover = S.cover;
    const used = new Set(S.pages.map((p) => p.sheet && p.sheet.sid).filter(Boolean));
    const rec = {
      id: S.projectId,
      state,
      pages: S.pages.map((p) => ({
        id: p.id, style: p.style, text: p.text, custom: p.custom, layout: p.layout || "auto",
        blob: p.style === "sheet" || p.style === "text" ? null : p.file || null,
        art: p.style === "sheet" || p.style === "text" ? null : p.art,
        sheet: p.sheet ? { cut: p.sheet.cut, plain: p.sheet.plain, bust: p.sheet.bust, bg: p.sheet.bg, sid: p.sheet.sid } : null,
        ai: p.ai ? { scene: p.ai.scene || "", cast: p.ai.cast || [], note: p.ai.note || "", seed: p.ai.seed || 0, lock: !!p.ai.lock, draft: !!p.ai.draft } : null,
      })),
      sheets: Object.entries(sheets).filter(([sid]) => used.has(sid)).map(([sid, v]) => ({ sid, blob: v.blob, opts: v.opts || null })),
      char: charPic ? charPic.blob : null,
      coverAi: coverAi ? coverAi.file : null,
    };
    const meta = { id: S.projectId, name: S.name.trim(), order: S.order, count: S.pages.length, updated: Date.now() };
    try { await dbPut(rec, meta); } catch (e) { console.warn("studio save", e); return; }
    paintProjects();
  }
  async function restorePage(r) {
    const p = { id: r.id, style: r.style, text: r.text || "", custom: !!r.custom, layout: r.layout || "auto", file: r.blob || null, url: "", img: null, art: null, artImg: null, busy: false, sheet: r.sheet || undefined };
    p.ai = r.ai || null;
    if (p.style === "sheet" && p.sheet) {
      p.art = S.sheetCut ? p.sheet.cut : p.sheet.plain;
      p.artImg = await loadImage(p.art);
      p.img = p.artImg; p.url = p.art;
    } else if (p.style !== "text") {
      if (p.file) { p.url = URL.createObjectURL(p.file); p.img = await loadImage(p.url); }
      if (r.art) { p.art = r.art; p.artImg = await loadImage(r.art); }
      else if (p.img) queue(p);
      else p.style = "text";
    }
    return p;
  }
  /** load a saved book into the studio */
  async function applyProject(rec) {
    S.pages.forEach((p) => p.url && p.url.startsWith("blob:") && URL.revokeObjectURL(p.url));
    jobs.length = 0;
    for (const k in sheets) delete sheets[k];
    (rec.sheets || []).forEach((x) => (sheets[x.sid] = { blob: x.blob, opts: x.opts }));
    if (charPic) URL.revokeObjectURL(charPic.url);
    charPic = rec.char ? { url: URL.createObjectURL(rec.char), blob: rec.char } : null;
    Object.assign(S, rec.state, { projectId: rec.id, pages: [], sel: null, msgCustom: false });
    const pages = [];
    for (const r of rec.pages || []) { try { pages.push(await restorePage(r)); } catch (e) { console.warn("studio page", e); } }
    S.pages = pages;
    await setCoverAi(rec.coverAi || null, true);
    if (S.cover >= S.pages.length) S.cover = 0;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(rec.state)); } catch { /* ignore */ }
    built = false;
    build($("#studio-root")); // build() reads the saved words back from SAVE_KEY
  }
  /** first open: bring back the last book */
  function boot() {
    return (booting ||= (async () => {
      try {
        const rec = S.projectId ? await dbGet(S.projectId) : null;
        if (rec) await applyProject(rec);
      } catch (e) { console.warn("studio boot", e); }
      if (!S.projectId) S.projectId = newId();
      booted = true;
      paintProjects();
    })());
  }
  async function openProject(id) {
    if (!id || id === S.projectId) return;
    clearTimeout(persistT);
    await writeProject();
    const rec = await dbGet(id).catch(() => null);
    if (!rec) { toast("😮 Could not open that book"); paintProjects(); return; }
    await applyProject(rec);
    toast(`📂 ${rec.state.name || "Book"} opened`);
  }
  async function deleteProject() {
    if (!confirm("Delete this book from this device? Its pictures and words will be gone. This can't be undone.")) return;
    clearTimeout(persistT);
    try { await dbDel(S.projectId); } catch { /* not saved yet */ }
    resetBook();
    toast("🗑️ Book deleted");
  }
  const esc = (t) => String(t || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  async function paintProjects() {
    const sel = $("#st-projects");
    if (!sel) return;
    let list = [];
    try { list = await dbMeta(); } catch { /* no IndexedDB */ }
    list.sort((a, b) => b.updated - a.updated);
    const ar = document.documentElement.lang === "ar";
    const day = (t) => new Date(t).toLocaleDateString(ar ? "ar" : undefined, { day: "numeric", month: "short" });
    const opts = list.map((m) => `<option value="${esc(m.id)}">${esc(m.name || (ar ? "بدون اسم" : "No name"))}${m.order ? " #" + esc(m.order) : ""} · ${m.count} ${ar ? "صفحات" : "pages"} · ${day(m.updated)}</option>`);
    if (!list.some((m) => m.id === S.projectId)) {
      const has = S.name.trim() || S.pages.length || String(S.story || "").trim();
      opts.unshift(`<option value="${esc(S.projectId)}">✨ ${has ? `${esc(S.name.trim() || T("New book", "كتاب جديد"))} ${T("(not saved yet)", "(لم يُحفظ بعد)")}` : T("New book", "كتاب جديد")}</option>`);
    }
    sel.innerHTML = opts.join("");
    sel.value = S.projectId;
  }

  /* ---------------- backup file: every book (words + pictures) in one .toonari file ---------------- */
  const blobToData = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  async function packBlobs(v) {
    if (v instanceof Blob) return { __blob: await blobToData(v), name: v.name || "" };
    if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await packBlobs(x)); return out; }
    if (v && typeof v === "object") { const out = {}; for (const k in v) out[k] = await packBlobs(v[k]); return out; }
    return v;
  }
  async function unpackBlobs(v) {
    if (v && typeof v === "object" && typeof v.__blob === "string") {
      const b = await (await fetch(v.__blob)).blob();
      return v.name ? new File([b], v.name, { type: b.type }) : b;
    }
    if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await unpackBlobs(x)); return out; }
    if (v && typeof v === "object") { const out = {}; for (const k in v) out[k] = await unpackBlobs(v[k]); return out; }
    return v;
  }
  async function saveBackup(btn) {
    clearTimeout(persistT);
    await writeProject();
    const label = btn.textContent;
    btn.disabled = true;
    try {
      const metas = await dbMeta();
      if (!metas.length) { toast(T("No books to save yet", "لا كتب للحفظ بعد")); return; }
      const books = [];
      for (let i = 0; i < metas.length; i++) {
        btn.textContent = `⏳ ${i + 1} / ${metas.length}`;
        const rec = await dbGet(metas[i].id);
        if (rec) books.push({ meta: metas[i], rec: await packBlobs(rec) });
      }
      let stories = null;
      try { stories = JSON.parse(localStorage.getItem(STORIES_KEY) || "null"); } catch { /* ignore */ }
      const file = { toonari: "studio-backup", v: 1, at: Date.now(), books, stories };
      const blob = new Blob([JSON.stringify(file)], { type: "application/json" });
      const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `toonari-studio-backup-${day}.toonari`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 20000);
      toast(T(`💾 Backup saved: ${books.length} books (${(blob.size / 1048576).toFixed(1)} MB). Keep it on Google Drive or a USB stick.`, `💾 حُفظت النسخة: ${books.length} كتب (${(blob.size / 1048576).toFixed(1)} م.ب). احفظها على Google Drive أو فلاشة.`));
    } catch (e) {
      console.error(e); toast(T("Could not make the backup", "لم نستطع صنع النسخة"));
    } finally { btn.disabled = false; btn.textContent = label; }
  }
  async function loadBackup(f) {
    let data;
    try { data = JSON.parse(await f.text()); } catch { data = null; }
    if (!data || data.toonari !== "studio-backup" || !Array.isArray(data.books)) return toast(T("😮 This is not a Toonari backup file", "😮 هذا ليس ملف نسخة من تونآري"));
    const have = new Map((await dbMeta().catch(() => [])).map((m) => [m.id, m]));
    let added = 0, kept = 0;
    for (const b of data.books) {
      if (!b || !b.rec || !b.meta || !b.rec.id) continue;
      const mine = have.get(b.rec.id);
      if (mine && mine.updated >= (b.meta.updated || 0)) { kept++; continue; } // the copy here is newer
      try { await dbPut(await unpackBlobs(b.rec), b.meta); added++; } catch (e) { console.warn("backup book", e); }
    }
    if (data.stories && typeof data.stories === "object") {
      try {
        const cur = JSON.parse(localStorage.getItem(STORIES_KEY) || "null");
        if (Array.isArray(cur) && Array.isArray(data.stories)) {
          const seen = new Set(cur.map((x) => JSON.stringify(x)));
          data.stories.forEach((x) => { if (!seen.has(JSON.stringify(x))) cur.push(x); });
          localStorage.setItem(STORIES_KEY, JSON.stringify(cur));
        } else if (!cur) localStorage.setItem(STORIES_KEY, JSON.stringify(data.stories));
      } catch { /* ignore */ }
    }
    await paintProjects();
    toast(T(`📂 ${added} books loaded${kept ? `, ${kept} already here` : ""}. Pick one in "My books".`, `📂 حُمّل ${added} كتب${kept ? `، و${kept} موجودة أصلًا` : ""}. اختر من «كتبي».`));
  }

  /* ---------------- open the studio from an order (📦 Orders → 🎨 Studio) ---------------- */
  async function takeOrder() {
    let o = null;
    try { o = JSON.parse(sessionStorage.getItem("toonari-studio-order") || "null"); } catch { /* ignore */ }
    sessionStorage.removeItem("toonari-studio-order");
    if (!o) return;
    clearTimeout(persistT);
    await writeProject();
    resetBook();
    Object.assign(S, { order: String(o.order || ""), lang: o.lang === "ar" ? "ar" : "en", wa: String(o.wa || ""), uid: String(o.uid || ""), orderId: String(o.id || "") });
    const r = o.req; // what the parent filled in on the story book order form
    if (r && r.name) {
      const name = String(r.name).slice(0, 30);
      Object.assign(S, { name, girl: !!r.girl, age: String(r.age || ""), lang: r.lang === "ar" ? "ar" : "en" });
      if (/[\u0600-\u06FF]/.test(name)) S.nameAr = name;
      const idea = String(r.idea || "").trim();
      if (r.theme === "own" && idea) Object.assign(S, { storyMode: "own", story: idea });
      else {
        if (THEME_ORDER.includes(r.theme)) S.theme = r.theme;
        if (idea) S.charNotes = idea;
      }
    }
    refreshTexts(true);
    save();
    built = false;
    build($("#studio-root"));
    if (o.req && o.req.name) toast(T(`🎨 Book for ${S.name}: details filled from order #${S.order}`, `🎨 كتاب ${S.name}: التفاصيل من الطلب #${S.order}`));
    else { $("#st-kid").focus(); toast(`🎨 New book for order #${S.order}${o.parent ? ` (${o.parent})` : ""}. Type the kid's name.`); }
  }

  /* ---------------- paste a picture (Ctrl+V or 📋 button) ---------------- */
  let pasteBusy = false;
  async function incoming(files) {
    const f = files.filter((x) => x && x.type && x.type.startsWith("image/"));
    if (!f.length) return toast("No picture to paste 📋");
    if (f.length > 1) return addFiles(f);
    if (pasteBusy) return;
    pasteBusy = true;
    try {
      const file = f[0];
      // a sheet with many poses on a plain background → split it
      let poses = 0;
      try {
        const url = URL.createObjectURL(file), im = await loadImage(url);
        URL.revokeObjectURL(url);
        const r = ToonariPoses.split(im);
        poses = r.sheetLike ? r.poses.length : 0;
      } catch { /* not a sheet */ }
      if (poses >= 3) { await addSheet(file); return; }
      const target = S.pages.find((p) => p.id === S.sel) || S.pages.find((p) => p.style === "text");
      if (target) await setPagePicture(target, file);
      else await addFiles([file]);
    } finally { pasteBusy = false; }
  }
  document.addEventListener("paste", (e) => {
    if (!built || $("#view-studio").classList.contains("hidden") || $("#st-fix")?.open) return;
    const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter((x) => x.type.startsWith("image/"));
    if (!files.length) return; // normal text paste
    e.preventDefault();
    incoming(files);
  });
  async function pasteButton() {
    try {
      const items = await navigator.clipboard.read(), files = [];
      for (const it of items) {
        const t = it.types.find((x) => x.startsWith("image/"));
        if (t) files.push(new File([await it.getType(t)], "pasted." + t.split("/")[1], { type: t }));
      }
      incoming(files);
    } catch {
      toast("Press Ctrl+V to paste (this browser blocked the button)");
    }
  }
  function selectPage(id) {
    S.sel = id;
    document.querySelectorAll(".st-card").forEach((li) => li.classList.toggle("st-sel", li.dataset.id === id));
  }
  /** jump to a page card (page id) or a field ("#st-title") */
  function goTo(target) {
    if (!target) return;
    const el = target.startsWith("#") ? $(target) : document.querySelector(`.st-card[data-id="${target}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (target.startsWith("#")) setTimeout(() => el.focus({ preventScroll: true }), 300);
    else { selectPage(target); el.classList.remove("st-flash"); void el.offsetWidth; el.classList.add("st-flash"); }
  }

  /* ---------------- ✅ book check ---------------- */
  function checkBook() {
    const out = [];
    const stop = (msg, go) => out.push({ stop: true, msg, go }), warn = (msg, go) => out.push({ msg, go });
    const n = S.pages.length;
    if (!S.name.trim()) stop(T("The kid's name is missing", "اسم الطفل ناقص"), "#st-kid");
    if (!n) stop(T("The book has no pages yet", "الكتاب بلا صفحات بعد"), "#st-drop");
    if (S.pages.some((p) => p.busy)) stop(T("Pictures are still painting: wait a moment", "ما زلنا نرسم الصور: انتظر لحظة"), null);
    if (n && n < MIN_PHOTOS) stop(T(`Only ${n} pages: a book needs at least ${MIN_PHOTOS}`, `${n} صفحات فقط: الكتاب يحتاج ${MIN_PHOTOS} صفحات على الأقل`), "#st-drop");
    const { w, h } = SIZES[S.size];
    const soft = [];
    S.pages.forEach((p, i) => {
      const no = i + 1, t = (p.text || "").trim(), L = layoutOf(p, no);
      if (p.style === "text" && p.layout !== "text") warn(T(`Page ${no} has no picture yet (or pick "📝 Words page" for it)`, `الصفحة ${no} بلا صورة بعد (أو اختر لها «📝 صفحة كلمات»)`), p.id);
      if (!t && L === "text" && p.layout === "text") warn(T(`Page ${no} has no words and no picture`, `الصفحة ${no} بلا كلمات وبلا صورة`), p.id);
      if (t.length > 450) warn(T(`Page ${no} has a lot of words: the letters will be small`, `الصفحة ${no} فيها كلمات كثيرة: ستكون الحروف صغيرة`), p.id);
      if (p.artImg && L !== "text") {
        const iw = p.artImg.naturalWidth || p.artImg.width, ih = p.artImg.naturalHeight || p.artImg.height;
        const sc = L === "full" ? Math.max(w / iw, h / ih) : L === "left" || L === "right" ? Math.min((w * 0.5) / iw, (h * 0.8) / ih) : Math.min((w * 0.88) / iw, (h * 0.5) / ih);
        if (sc > 2.2) soft.push(p);
      }
    });
    if (soft.length === 1) warn(T(`Page ${S.pages.indexOf(soft[0]) + 1} picture is small: it may print soft`, `صورة الصفحة ${S.pages.indexOf(soft[0]) + 1} صغيرة: قد تُطبع غير واضحة`), soft[0].id);
    else if (soft.length) warn(T(`${soft.length} pictures are small and may print soft (pages ${soft.map((p) => S.pages.indexOf(p) + 1).join(", ")}). Bigger pictures or a bigger sheet print sharper`, `${soft.length} صور صغيرة وقد تُطبع غير واضحة (الصفحات ${soft.map((p) => S.pages.indexOf(p) + 1).join("، ")}). الصور الأكبر أو الورقة الأكبر تُطبع أوضح`), soft[0].id);
    if (S.storyMode === "own") {
      const k = paragraphs().length;
      if (!k) warn(T("Your story box is empty", "صندوق القصة فارغ"), "#st-story");
      else if (k !== n) warn(T(`The story has ${k} parts but the book has ${n} pages`, `القصة فيها ${k} أجزاء لكن الكتاب فيه ${n} صفحات`), "#st-story");
    }
    const cp = coverPage();
    if (n && !(cp && cp.artImg)) warn(T("The cover has no picture: tap ⭐ on a page", "الغلاف بلا صورة: اضغط ⭐ على صفحة"), null);
    return out;
  }
  function paintCheck(list) {
    const box = $("#st-check");
    if (!box) return;
    if (!list.length) { box.innerHTML = `<p class="st-ok">✅ ${T("All good! The book is ready.", "كل شيء جاهز! الكتاب جاهز.")}</p>`; return; }
    box.innerHTML = "";
    const ul = document.createElement("ul");
    list.forEach((x) => {
      const li = document.createElement("li");
      li.className = x.stop ? "st-stop" : "st-warn-item";
      li.innerHTML = `<span>${x.stop ? "⛔" : "⚠️"} ${esc(x.msg)}</span>`;
      if (x.go) { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = T("Go ➜", "اذهب ⬅"); b.onclick = () => goTo(x.go); li.appendChild(b); }
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  /* ---------------- 🔧 fix a bad sheet split ---------------- */
  let fix = null; // { sid, img, spread, join, drop, sel, res }
  async function posePic(ps, bg, sid) {
    const cut = ps.cut.toDataURL("image/png"), plain = ps.plain.toDataURL("image/jpeg", 0.92);
    const art = S.sheetCut ? cut : plain, artImg = await loadImage(art);
    return { file: null, url: art, img: artImg, style: "sheet", art, artImg, busy: false, sheet: { cut, plain, bust: ps.bust, bg, sid } };
  }
  /** all poses of a sheet (split again after a reload) */
  async function sheetPoses(sid) {
    const sh = sheets[sid];
    if (!sh) return [];
    if (!sh.poses) {
      const url = URL.createObjectURL(sh.blob), img = await loadImage(url);
      URL.revokeObjectURL(url);
      const r = ToonariPoses.split(img, sh.opts || {});
      sh.poses = r.poses.map((ps) => ({ ps, bg: r.bg }));
    }
    return sh.poses;
  }
  /** 🔄 pick which pose of the sheet goes on this page */
  async function openPoses(p) {
    const sid = p.sheet && p.sheet.sid, list = await sheetPoses(sid);
    if (!list.length) return toast("The sheet picture is gone: add the sheet again");
    const dlg = $("#st-poses"), grid = $("#st-poses-grid");
    const used = new Set(S.pages.filter((q) => q.sheet && q.sheet.sid === sid).map((q) => q.sheet.cut));
    grid.innerHTML = "";
    const cuts = list.map(({ ps }) => ps.cut.toDataURL("image/png"));
    list.forEach(({ ps, bg }, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "st-pose-pick";
      const cut = cuts[i];
      if (cut === p.sheet.cut) b.classList.add("on");
      else if (used.has(cut)) b.classList.add("used");
      b.innerHTML = `<img alt="" src="${cut}"><span>${i + 1}</span>`;
      b.onclick = async () => {
        // a pose already on another page: the two pages swap poses (no pose twice in the book)
        const other = S.pages.find((q) => q !== p && q.sheet && q.sheet.sid === sid && q.sheet.cut === cut);
        const mine = cuts.indexOf(p.sheet.cut);
        Object.assign(p, await posePic(ps, bg, sid));
        if (other && mine >= 0) {
          Object.assign(other, await posePic(list[mine].ps, list[mine].bg, sid));
          toast(T(`🔄 Swapped with page ${S.pages.indexOf(other) + 1}`, `🔄 بدّلنا مع الصفحة ${S.pages.indexOf(other) + 1}`));
        }
        dlg.close(); paintPages(); livePreview(); save();
      };
      grid.appendChild(b);
    });
    dlg.showModal();
  }
  async function openFix(sid) {
    const sh = sheets[sid];
    if (!sh) return toast("The sheet picture is gone: add the sheet again");
    const url = URL.createObjectURL(sh.blob), img = await loadImage(url);
    URL.revokeObjectURL(url);
    const o = sh.opts || {};
    fix = { sid, img, spread: o.spread || 1, join: (o.join || []).map((g) => [...g]), drop: [...(o.drop || [])], sel: [] };
    $("#st-fix-spread").value = fix.spread;
    $("#st-fix").showModal();
    runFix();
  }
  function runFix() {
    fix.res = ToonariPoses.split(fix.img, { spread: fix.spread, join: fix.join, drop: fix.drop });
    fix.sel = [];
    drawFix();
  }
  function drawFix() {
    const c = $("#st-fix-canvas"), im = fix.img;
    const maxW = Math.min(1000, $("#st-fix").clientWidth - 40 || 800);
    const s = Math.min(1, maxW / im.naturalWidth, (window.innerHeight * 0.55) / im.naturalHeight);
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    const cx = c.getContext("2d");
    cx.drawImage(im, 0, 0, c.width, c.height);
    fix.res.poses.forEach((ps, i) => {
      const b = ps.box, x = b.x * c.width, y = b.y * c.height, w = b.w * c.width, h = b.h * c.height, on = fix.sel.includes(i);
      const col = on ? "#ff4d8d" : "#7c5cff";
      cx.lineWidth = on ? 5 : 3; cx.strokeStyle = col; cx.strokeRect(x, y, w, h);
      cx.fillStyle = col; cx.fillRect(x, y, 30, 26);
      cx.fillStyle = "#fff"; cx.font = "bold 16px sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle";
      cx.fillText(String(i + 1), x + 15, y + 13);
    });
    $("#st-fix-count").textContent = T(`${fix.res.poses.length} poses found`, `وجدنا ${fix.res.poses.length} وضعيات`) + (fix.sel.length ? T(" · 1 selected: tap another box to join, or 🗑️", " · اخترت واحدًا: اضغط مربعًا آخر للدمج، أو 🗑️") : "");
  }
  function fixTap(e) {
    const c = e.currentTarget, r = c.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    let hit = -1, best = Infinity;
    fix.res.poses.forEach((ps, i) => {
      const b = ps.box;
      if (fx >= b.x && fx <= b.x + b.w && fy >= b.y && fy <= b.y + b.h && b.w * b.h < best) { best = b.w * b.h; hit = i; }
    });
    if (hit < 0) return;
    if (fix.sel.includes(hit)) { fix.sel = []; drawFix(); return; }
    fix.sel.push(hit);
    if (fix.sel.length === 2) {
      const u = new Set([...fix.res.poses[fix.sel[0]].src, ...fix.res.poses[fix.sel[1]].src]);
      fix.join = fix.join.filter((g) => !g.some((k) => u.has(k)));
      fix.join.push([...u].sort((a, b) => a - b));
      runFix();
    } else drawFix();
  }
  async function applyFix() {
    const { sid, res } = fix, poses = res.poses;
    if (!poses.length) return toast("No poses left");
    sheets[sid].opts = { spread: fix.spread, join: fix.join, drop: fix.drop }; // kept with the book, so a reload splits the same way
    sheets[sid].poses = poses.map((ps) => ({ ps, bg: res.bg }));
    // the same pages get the new poses in order; the book never grows here
    const own = S.pages.filter((p) => p.sheet && p.sheet.sid === sid);
    for (let i = 0; i < own.length && i < poses.length; i++) Object.assign(own[i], await posePic(poses[i], res.bg, sid));
    // fewer poses now: those pages wait for a picture (their words stay)
    own.slice(poses.length).forEach((p) => Object.assign(p, { style: "text", art: null, artImg: null, img: null, url: "", sheet: undefined }));
    $("#st-fix").close();
    fix = null;
    paintPages(); livePreview(); save();
    const spare = poses.length - Math.min(own.length, poses.length);
    toast(arUI() ? `🔧 أصلحنا الوضعيات` + (spare > 0 ? `. ${spare} وضعيات زائدة: استخدم 🔄 وضعية أخرى على صفحة` : "")
      : `🔧 Poses fixed` + (spare > 0 ? `. ${spare} spare poses: use 🔄 Other pose on a page` : ""));
  }

  /* ---------------- 💾 saved stories (this device) ---------------- */
  const STORIES_KEY = "toonari-studio-stories";
  const myStories = () => { try { return JSON.parse(localStorage.getItem(STORIES_KEY)) || []; } catch { return []; } };
  const putStories = (list) => { try { localStorage.setItem(STORIES_KEY, JSON.stringify(list.slice(0, 60))); } catch { toast("Storage is full"); } };
  function paintStories() {
    const sel = $("#st-stories");
    if (!sel) return;
    const list = myStories();
    sel.innerHTML = `<option value="">📚 My saved stories (${list.length})</option>` + list.map((x) => `<option value="${esc(x.id)}" data-no-i18n>${esc(x.title)}</option>`).join("");
  }
  function saveStory() {
    const text = String(S.story || "").trim();
    if (!text) return toast("Write or paste a story first 📝");
    const title = prompt("Name for this story:", S.title || text.slice(0, 40));
    if (!title || !title.trim()) return;
    const name = bookName();
    const list = myStories();
    list.unshift({ id: "st" + Date.now().toString(36), title: title.trim(), text: name ? text.split(name).join("{n}") : text, lang: S.lang, at: Date.now() });
    putStories(list);
    paintStories();
    toast("💾 Story saved. The kid's name changes by itself next time");
  }
  function loadStory(id) {
    const x = myStories().find((s) => s.id === id);
    if (!x) return;
    if (String(S.story || "").trim() && !confirm("Put this story in the box? The words there now will be replaced.")) { $("#st-stories").value = ""; return; }
    S.story = x.text.split("{n}").join(bookName() || "{n}");
    $("#st-story").value = S.story;
    refreshTexts(true); paintPageTexts(); save(); livePreview();
    toast(`📚 "${x.title}" loaded`);
  }
  function deleteStory() {
    const id = $("#st-stories").value;
    const x = myStories().find((s) => s.id === id);
    if (!x) return toast("Pick a saved story first");
    if (!confirm(`Delete the saved story "${x.title}"?`)) return;
    putStories(myStories().filter((s) => s.id !== id));
    paintStories();
  }

  // save right away when the page is hidden or closed
  document.addEventListener("visibilitychange", () => { if (document.hidden && booted) { clearTimeout(persistT); writeProject(); } });

  // for testing in the console
  window.ToonariStudio = { state: S, addFiles, render, checkBook, incoming,
    // 🖥️ local AI (ai-studio.js): prompts, the character picture and where results go
    ai: {
      styles: ART_STYLES,
      basicPoses: BASIC_POSES,
      character: () => charPic && charPic.blob,
      pagePrompt: async (id) => { await englishReady(); const i = S.pages.findIndex((p) => p.id === id); return i < 0 ? "" : promptFor(S.pages[i], i + 1); },
      sheetPrompt: async () => { await englishReady(); return sheetPrompt(S.pages.length ? sheetPages() : BASIC_POSES.map((text) => ({ text }))); },
      setPicture: (id, file) => { const p = S.pages.find((q) => q.id === id); return p && setPagePicture(p, file); },
      addSheet,
      setStory: (txt) => { const box = $("#st-story"); box.value = txt; box.dispatchEvent(new Event("input")); },
      makePages: () => $("#st-make-pages").click(),
      setCharacter: (file) => setCharacter(file),
      setCover: (file) => setCoverAi(file),
      save: () => save(),
      repaint: () => paintPages(),
    },
    // every finished page as a canvas (used to make the home page sample book)
    sheets: async (W, H) => { await fontsReady(); return sheetList(false).map((s) => drawSheet(s, W, H)); } };
  // first render last: everything above (consts too) must exist before build() runs
  if ((location.hash || "").slice(1) === "studio" && !$("#view-studio").classList.contains("hidden")) render();
})();
