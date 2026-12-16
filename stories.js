/* =========================================================
   Toonari – 📚 Story Starters
   Ready-made 6-page stories where the kid is the hero.
   Every picture is a coloring picture, so the kid colors it
   with the Fill tool and can change any words.
   Text tokens: {n} = hero name, {boy text|girl text}.
   ========================================================= */

/** A simple kid drawing, feet at (cx, by). */
function kidFigure(cx, by, s = 1, girl = false) {
  let a = `<g transform="translate(${cx} ${by}) scale(${s})">`;
  a += `<rect x="-15" y="-36" width="11" height="34" rx="5"/><rect x="4" y="-36" width="11" height="34" rx="5"/>`;
  a += `<ellipse cx="-11" cy="-2" rx="11" ry="6"/><ellipse cx="11" cy="-2" rx="11" ry="6"/>`;
  a += `<path class="ln" d="M-22 -74 L-44 -50" stroke-width="10"/><path class="ln" d="M22 -74 L44 -50" stroke-width="10"/>`;
  a += `<circle cx="-46" cy="-47" r="7"/><circle cx="46" cy="-47" r="7"/>`;
  a += girl
    ? `<path d="M-18 -84 H18 L34 -30 H-34 Z"/>`
    : `<rect x="-24" y="-84" width="48" height="52" rx="14"/>`;
  if (girl) a += `<circle cx="-30" cy="-104" r="10"/><circle cx="30" cy="-104" r="10"/>`;
  a += `<circle cx="0" cy="-108" r="26"/>`;
  a += `<path d="M-26 -110 Q-25 -138 0 -136 Q25 -138 26 -110 Q14 -124 0 -120 Q-14 -124 -26 -110 Z"/>`;
  a += `<circle class="dk" cx="-9" cy="-106" r="3.2"/><circle class="dk" cx="9" cy="-106" r="3.2"/>`;
  a += `<path class="ln" d="M-9 -95 Q0 -87 9 -95"/>`;
  return a + `</g>`;
}

/** Story picture: a hill, some icons, maybe the hero. */
function storyScene({ icons = [], kid = null, stars = [] }, girl) {
  let art = `<rect class="bg" width="400" height="280"/>`;
  art += `<path d="M0 238 Q100 218 200 236 T400 230 V280 H0 Z"/>`;
  for (const [x, y, r] of stars) art += starPts(x, y, r);
  for (const [name, x, y, size] of icons) art += placeIcon(name, x, y, size);
  if (kid) art += kidFigure(kid[0], kid[1] || 252, kid[2] || 1, girl);
  return art;
}

const STORIES = [
  {
    id: "space", art: "rocket", emoji: "🚀", color: "#3fa9ff", sticker: "🚀",
    title: { en: "{n} and the Space Rocket", ar: "{n} وصاروخ الفضاء" },
    pages: [
      { scene: { icons: [["moon", 320, 70, 80], ["tree", 75, 150, 130]], kid: [205], stars: [[200, 40, 12], [250, 80, 9]] },
        en: "One night, {n} looked out of the window at the big, round moon.",
        ar: "في ليلة جميلة، نظر{|ت} {n} من النافذة إلى القمر الكبير المستدير." },
      { pic: "rocket",
        en: "{n} built a shiny rocket out of boxes and tape. 3… 2… 1… blast off!",
        ar: "صنع{|ت} {n} صاروخًا لامعًا من الصناديق والشريط اللاصق. ٣… ٢… ١… انطلق!" },
      { scene: { icons: [["moon", 210, 120, 170]], stars: [[55, 55, 16], [345, 45, 14], [70, 190, 11], [340, 180, 12]] },
        en: "The rocket zoomed up, up, up and flew around the moon. {n} waved hello!",
        ar: "طار الصاروخ عاليًا عاليًا ودار حول القمر. لوّح{|ت} {n} وقال{|ت}: مرحبًا!" },
      { scene: { icons: [["frog", 275, 180, 120]], kid: [120], stars: [[200, 50, 12], [350, 60, 10]] },
        en: "On a tiny green planet, {n} met a frog who loved to sing.",
        ar: "على كوكب صغير أخضر، التق{ى|ت} {n} بضفدع يحب الغناء." },
      { scene: { icons: [["gift", 275, 175, 115]], kid: [120], stars: [[275, 60, 18]] },
        en: "The frog gave {n} a present: a little star to keep forever.",
        ar: "أعطى الضفدع {n} هدية: نجمة صغيرة {ي|ت}حتفظ بها إلى الأبد." },
      { pic: "house",
        en: "Then {n} flew home, just in time for bed. Good night, moon!",
        ar: "ثم عاد{|ت} {n} إلى البيت في وقت النوم. تصبح على خير يا قمر!" },
    ],
  },
  {
    id: "sea", art: "fish", emoji: "🐠", color: "#1abc9c", sticker: "🐳",
    title: { en: "{n} and the Sea Treasure", ar: "{n} وكنز البحر" },
    pages: [
      { scene: { icons: [["sun", 330, 65, 85], ["umbrella", 110, 165, 130]], kid: [235] },
        en: "{n} went to the beach with a bucket and a big smile.",
        ar: "ذهب{|ت} {n} إلى الشاطئ ومع{ه|ها} دلو وابتسامة كبيرة." },
      { pic: "fish",
        en: "Under the water, {n} found fish of every color!",
        ar: "تحت الماء، وجد{|ت} {n} أسماكًا بكل الألوان!" },
      { scene: { icons: [["whale", 210, 145, 210]] },
        en: "A gentle whale smiled and said: Hop on, I will show you my home!",
        ar: "ابتسم حوت لطيف وقال: اركب{|ي} على ظهري، سأريك بيتي!" },
      { scene: { icons: [["envelope", 190, 140, 140], ["fish", 335, 190, 75]] },
        en: "Inside a big shell, {n} found a secret letter.",
        ar: "داخل صدفة كبيرة، وجد{|ت} {n} رسالة سرية." },
      { scene: { icons: [["crown", 200, 135, 160]], stars: [[70, 70, 14], [330, 70, 14]] },
        en: "The letter led to the treasure of the sea king: a golden crown!",
        ar: "قادت الرسالة إلى كنز ملك البحر: تاج من ذهب!" },
      { scene: { icons: [["sun", 335, 60, 75], ["fish", 80, 185, 80]], kid: [215] },
        en: "{n} shared the treasure with all the sea friends. What a happy day!",
        ar: "شارك{|ت} {n} الكنز مع كل أصدقاء البحر. يا له من يوم سعيد!" },
    ],
  },
  {
    id: "lion", art: "lion", emoji: "🦁", color: "#ff9f43", sticker: "🦁",
    title: { en: "{n} and the Little Lion", ar: "{n} والأسد الصغير" },
    pages: [
      { scene: { icons: [["lion", 210, 145, 190]] },
        en: "In the jungle lived a little lion who had lost his roar.",
        ar: "في الغابة عاش أسد صغير أضاع زئيره." },
      { scene: { icons: [["tree", 70, 140, 150], ["lion", 305, 175, 115]], kid: [180] },
        en: "{n} said: Don't worry, I will help you find it!",
        ar: "قال{|ت} {n}: لا تقلق، سأساعدك في العثور عليه!" },
      { scene: { icons: [["elephant", 220, 145, 200]] },
        en: "The elephant said: Take a big, deep breath!",
        ar: "قال الفيل: خذ نفسًا عميقًا كبيرًا!" },
      { scene: { icons: [["giraffe", 220, 135, 210]] },
        en: "The giraffe said: Look up high, maybe your roar is in the trees!",
        ar: "قالت الزرافة: انظر إلى الأعلى، ربما زئيرك فوق الأشجار!" },
      { scene: { icons: [["bee", 170, 115, 120], ["rose", 300, 185, 95]] },
        en: "A tiny bee buzzed: Your roar is in your heart. Be brave!",
        ar: "طنّت نحلة صغيرة: زئيرك في قلبك. كن شجاعًا!" },
      { scene: { icons: [["lion", 275, 165, 150]], kid: [105], stars: [[180, 50, 14]] },
        en: "The lion took a big breath… ROAR! Everyone cheered for {n}, the best friend in the jungle.",
        ar: "أخذ الأسد نفسًا كبيرًا… زئييير! هتف الجميع لـ{n}، أفضل صديق{|ة} في الغابة." },
    ],
  },
  {
    id: "castle", art: "castle", emoji: "🏰", color: "#9b6bff", sticker: "👑",
    title: { en: "{n} in the Magic Castle", ar: "{n} في القلعة السحرية" },
    pages: [
      { pic: "castle",
        en: "{n} found a magic key that opened a castle in the clouds.",
        ar: "وجد{|ت} {n} مفتاحًا سحريًا فتح قلعة فوق الغيوم." },
      { scene: { icons: [["crown", 200, 68, 80]], kid: [200, 258, 1.15], stars: [[70, 80, 14], [330, 80, 14]] },
        en: "The guards bowed: Today you are the {king|queen} of the castle!",
        ar: "انحنى الحراس وقالوا: اليوم أنت {ملك|ملكة} القلعة!" },
      { pic: "icecream",
        en: "In the kitchen there was ice cream as tall as a tower!",
        ar: "في المطبخ كان هناك آيس كريم طويل كالبرج!" },
      { pic: "butterfly",
        en: "Butterflies danced and sang a happy song for {n}.",
        ar: "رقصت الفراشات وغنّت أغنية سعيدة لـ{n}." },
      { scene: { icons: [["kite", 280, 85, 120], ["sun", 60, 55, 70]], kid: [150] },
        en: "{n} flew a kite high over the rainbow.",
        ar: "طيّر{|ت} {n} طائرة ورقية عالية فوق قوس قزح." },
      { scene: { icons: [["gift", 200, 150, 150]], stars: [[70, 60, 16], [330, 60, 16], [90, 190, 10], [310, 190, 10]] },
        en: "Before going home, {n} made a wish: that every kid could have a day like this.",
        ar: "قبل العودة إلى البيت، تمنّ{ى|ت} {n} أمنية: أن يعيش كل طفل يومًا مثل هذا." },
    ],
  },
  {
    id: "petra", art: "petra", emoji: "🏛️", color: "#e07a8a", sticker: "🐪",
    title: { en: "{n} in the Pink City of Petra", ar: "{n} في مدينة البتراء الوردية" },
    pages: [
      { scene: { icons: [["sun", 330, 60, 80]], kid: [150] },
        en: "{n} went to Petra, the pink city carved in the rocks of Jordan.",
        ar: "ذهب{|ت} {n} إلى البتراء، المدينة الوردية المنحوتة في صخور الأردن." },
      { scene: { icons: [["camel", 285, 170, 130]], kid: [110] },
        en: "A friendly camel waited at the gate. {n} counted the steps: 1, 2, 3, 4, 5!",
        ar: "انتظر جمل لطيف عند البوابة. عدّ{|ت} {n} الخطوات: ١، ٢، ٣، ٤، ٥!" },
      { scene: { icons: [["tree", 85, 150, 130]], kid: [230] },
        en: "The path between the tall rocks was narrow and cool. {n} walked slowly and looked up.",
        ar: "كان الطريق بين الصخور العالية ضيقًا وباردًا. مشى{|ت} {n} ببطء ونظر{|ت} إلى الأعلى." },
      { pic: "castle",
        en: "Suddenly, the big Treasury appeared! {n} saw pink, orange and red in the stone.",
        ar: "فجأة ظهرت الخزنة الكبيرة! رأ{ى|ت} {n} في الصخر اللون الوردي والبرتقالي والأحمر." },
      { scene: { icons: [["gift", 275, 175, 115]], kid: [120], stars: [[275, 60, 14]] },
        en: "A kind guide gave {n} a small stone as a gift. {n} said: Thank you!",
        ar: "أعطى دليل لطيف {n} حجرًا صغيرًا هدية. فقال{|ت} {n}: شكرًا لك!" },
      { scene: { icons: [["sun", 200, 70, 90]], kid: [200], stars: [[70, 60, 12], [335, 80, 10]] },
        en: "At sunset the rocks glowed like roses. {n} smiled: I love Jordan!",
        ar: "عند الغروب لمعت الصخور كالورد. ابتسم{|ت} {n} وقال{|ت}: أحب الأردن!" },
    ],
  },
  {
    id: "wadirum", art: "desert-stars", emoji: "🏜️", color: "#d9822b", sticker: "🐪",
    title: { en: "{n} and the Wadi Rum Stars", ar: "{n} ونجوم وادي رم" },
    pages: [
      { scene: { icons: [["sun", 60, 55, 70]], kid: [200] },
        en: "{n} and the family went camping in Wadi Rum, where the sand is red and soft.",
        ar: "ذهب{|ت} {n} مع العائلة للتخييم في وادي رم، حيث الرمل أحمر وناعم." },
      { scene: { icons: [["camel", 275, 170, 140]], kid: [120] },
        en: "A big camel gave {n} a slow, bumpy ride. Up and down, up and down!",
        ar: "حمل جمل كبير {n} في رحلة بطيئة. صعودًا ونزولًا، صعودًا ونزولًا!" },
      { scene: { icons: [["tree", 75, 150, 120]], kid: [220] },
        en: "Under the tent, {n} drank warm tea and listened to a story by the fire.",
        ar: "تحت الخيمة، شرب{|ت} {n} شايًا دافئًا واستمع{|ت} إلى قصة قرب النار." },
      { scene: { icons: [["moon", 320, 70, 80]], kid: [160], stars: [[70, 60, 14], [200, 40, 12], [250, 90, 10]] },
        en: "Night came. The moon rose and the sky was full of stars!",
        ar: "جاء الليل. طلع القمر وامتلأت السماء بالنجوم!" },
      { scene: { icons: [], stars: [[100, 80, 28], [200, 130, 20], [300, 80, 28], [200, 200, 14]] },
        en: "{n} counted the stars. Each star has five points. One, two, three, four!",
        ar: "عدّ{|ت} {n} النجوم. لكل نجمة خمس رؤوس. واحد، اثنان، ثلاثة، أربعة!" },
      { scene: { icons: [["moon", 320, 65, 70]], kid: [150], stars: [[200, 50, 14], [250, 100, 10]] },
        en: "{n} yawned and snuggled in the tent. Good night, desert! Good night, stars!",
        ar: "تثاءب{|ت} {n} ونام{|ت} في الخيمة. تصبح على خير يا صحراء! تصبحين على خير يا نجوم!" },
    ],
  },
  {
    id: "ramadan", art: "lantern", emoji: "🏮", color: "#f4b400", sticker: "🌙",
    title: { en: "{n} and the Ramadan Lantern", ar: "{n} وفانوس رمضان" },
    pages: [
      { scene: { icons: [["moon", 320, 70, 85]], kid: [180], stars: [[90, 60, 14], [230, 45, 10]] },
        en: "The new moon came. Ramadan is here! {n} was so happy.",
        ar: "ظهر هلال رمضان. رمضان كريم! فرح{|ت} {n} كثيرًا." },
      { scene: { icons: [["gift", 275, 175, 115]], kid: [120], stars: [[275, 60, 16]] },
        en: "Grandma gave {n} a shiny lantern, a fanous, to light up the night.",
        ar: "أعطت الجدة {n} فانوسًا لامعًا ليضيء الليل." },
      { pic: "house",
        en: "{n} helped Mom set the table and put the dates and soup out.",
        ar: "ساعد{|ت} {n} {أمه|أمها} في ترتيب المائدة ووضع{|ت} التمر والشوربة." },
      { scene: { icons: [["apple", 275, 165, 110]], kid: [120] },
        en: "{n} took a plate of food to the neighbors. They smiled and said: Thank you!",
        ar: "حمل{|ت} {n} طبق طعام إلى الجيران. ابتسموا وقالوا: شكرًا لك!" },
      { scene: { icons: [["moon", 70, 60, 70]], kid: [200], stars: [[330, 60, 14], [260, 100, 10]] },
        en: "The call to prayer rang. Everyone broke the fast together with dates and water.",
        ar: "ارتفع صوت الأذان. أفطر الجميع معًا على التمر والماء." },
      { scene: { icons: [["gift", 200, 150, 150]], stars: [[70, 60, 16], [330, 60, 16], [90, 190, 10], [310, 190, 10]] },
        en: "Sharing makes the heart happy. {n} held the lantern high. Ramadan Kareem!",
        ar: "المشاركة تُفرح القلب. رفع{|ت} {n} الفانوس عاليًا. رمضان كريم!" },
    ],
  },
  {
    id: "school", art: "school", emoji: "🎒", color: "#4caf50", sticker: "📚",
    title: { en: "{n}'s First Day at School", ar: "أول يوم مدرسة لـ{n}" },
    pages: [
      { scene: { icons: [["sun", 330, 60, 80]], kid: [170] },
        en: "Today is {n}'s first day at school. {n} wore a new bag and walked in.",
        ar: "اليوم أول يوم مدرسة لـ{n}. حمل{|ت} {n} حقيبة جديدة ودخل{|ت} المدرسة." },
      { pic: "house",
        en: "The classroom was big and bright. {n} felt a little shy.",
        ar: "كان الصف كبيرًا ومضيئًا. شعر{|ت} {n} بالخجل قليلًا." },
      { scene: { icons: [["apple", 290, 170, 100]], kid: [130] },
        en: "A kind kid said: Hi! Do you want to play? Now they were friends.",
        ar: "قال طفل لطيف: مرحبًا! هل تريد{|ين} أن نلعب؟ وصارا صديقين." },
      { scene: { icons: [["book", 275, 165, 120]], kid: [120] },
        en: "The teacher opened a book and showed the letter of {n}'s name.",
        ar: "فتحت المعلمة كتابًا وأرت {n} حرف {اسمه|اسمها}." },
      { scene: { icons: [["book", 200, 140, 150]], stars: [[70, 60, 16], [330, 60, 16]] },
        en: "{n} said the letter out loud, wrote it, and the teacher clapped.",
        ar: "نطق{|ت} {n} الحرف بصوت عالٍ وكتبه، فصفقت المعلمة." },
      { scene: { icons: [["sun", 60, 55, 70]], kid: [200], stars: [[330, 60, 12]] },
        en: "At home, {n} told Mom: I love school, and I have a new friend!",
        ar: "في البيت قال{|ت} {n} {لأمه|لأمها}: أحب المدرسة، وعندي صديق جديد!" },
    ],
  },
];

const st ={ story: "space", hero: "boy", lang: LANG, name: "" };

function storyText(txt, name, girl) {
  return txt.replace(/\{n\}/g, name).replace(/\{([^|{}]*)\|([^{}]*)\}/g, (_, b, g) => (girl ? g : b));
}
function storyName() {
  return st.name.trim() || (st.lang === "ar" ? "آدم" : "Adam");
}

function renderStoryList() {
  const list = $("#st-list");
  list.innerHTML = "";
  for (const s of STORIES) {
    const b = document.createElement("button");
    b.className = "story-card" + (s.id === st.story ? " active" : "");
    b.style.setProperty("--st-color", s.color);
    b.dataset.noI18n = "";
    b.dir = st.lang === "ar" ? "rtl" : "ltr";
    b.innerHTML = `<span class="story-emoji"><span class="art-ic" data-art="icon:${s.art}"></span></span><b></b>`;
    b.querySelector("b").textContent = storyText(s.title[st.lang], storyName(), st.hero === "girl");
    b.onclick = () => { st.story = s.id; renderStoryList(); };
    list.appendChild(b);
  }
  if (window.ToonArt) ToonArt.render(list);
}

function openStories() {
  $("#st-name").value = st.name;
  makeChips($("#st-hero"), [["boy", t("👦 Boy")], ["girl", t("👧 Girl")]], st.hero, (v) => { st.hero = v; renderStoryList(); });
  makeChips($("#st-lang"), [["en", "English"], ["ar", "العربية"]], st.lang, (v) => { st.lang = v; renderStoryList(); });
  let cartoon = null;
  try { cartoon = TStore.getItem(CARTOON_LAST_KEY); } catch { /* ignore */ }
  $("#st-cartoon-wrap").classList.toggle("hidden", !cartoon);
  renderStoryList();
  $("#st-make").disabled = false;
  $("#st-make").textContent = t("Make my book");
  $("#story-modal").classList.remove("hidden");
}
function closeStories() { $("#story-modal").classList.add("hidden"); }

async function makeStoryBook() {
  const s = STORIES.find((x) => x.id === st.story);
  const girl = st.hero === "girl", name = storyName();
  const hasWork = book.title || book.pages.some((p) => p.img || p.text);
  if (hasWork && !confirm("Start a new book? Unsaved changes will be lost.")) return;
  const btn = $("#st-make");
  btn.disabled = true;
  btn.textContent = t("🪄 Making your story…");

  const nb2 = newBook();
  nb2.title = storyText(s.title[st.lang], name, girl);
  nb2.author = name;
  nb2.color = s.color;
  nb2.sticker = s.sticker;
  const cartoon = !$("#st-cartoon-wrap").classList.contains("hidden") && $("#st-cartoon").checked
    ? TStore.getItem(CARTOON_LAST_KEY) : null;
  if (cartoon) { nb2.coverImg = cartoon; nb2.coverFit = "frame"; }
  nb2.pages = [];
  for (let i = 0; i < s.pages.length; i++) {
    const pg = s.pages[i];
    const page = pg.pic
      ? COLORING_PAGES.find((p) => p.id === pg.pic)
      : { id: `story-${s.id}-${i}`, art: storyScene(pg.scene, girl) };
    let img = null;
    try { img = await coloringToImage(page, {}); } catch { /* keep the words even if a picture fails */ }
    nb2.pages.push({ img, text: storyText(pg[st.lang], name, girl) });
  }
  book = nb2;
  current = -1;
  dirty = true;
  saveDraft();
  closeStories();
  renderBookEditor();
  toast(t("📖 Your story is ready! Color the pictures with the Fill tool."));
}

function setupStories() {
  $("#st-name").oninput = (e) => { st.name = e.target.value; renderStoryList(); };
  $("#st-close").onclick = closeStories;
  $("#st-cancel").onclick = closeStories;
  $("#st-make").onclick = makeStoryBook;
  $("#book-stories").onclick = openStories;
}
setupStories();
if (sessionStorage.getItem("toonari-open-stories")) {
  sessionStorage.removeItem("toonari-open-stories");
  openStories();
}
