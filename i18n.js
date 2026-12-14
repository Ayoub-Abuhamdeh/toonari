/* =========================================================
   Toonari – languages (English / العربية) and theme switch.
   English text in the page is the key. In Arabic mode every
   text node (also ones added later by the app) is looked up
   and swapped, so the rest of the code can stay in English.
   Learning content (letter pages, SVG art) is never touched.
   Loaded before app.js.
   ========================================================= */

const LANG = document.documentElement.getAttribute("lang") === "ar" ? "ar" : "en";

const AR = {
  // header / nav
  "Home": "الرئيسية", "Book Maker": "صانع القصص", "Notebook Maker": "صانع الدفاتر", "Coloring": "التلوين",
  "My Shelf": "رفّي", "Order": "اطلب", "Language": "اللغة", "Dark / light": "داكن / فاتح",
  // home
  "Make your": "اصنع", "very own": "كتابك", "book": "الخاص!",
  "Draw pictures, write stories, add stickers, and design your own notebooks. Then print them out and hold them in your hands":
    "ارسم الصور، واكتب القصص، وأضف الملصقات، وصمّم دفاترك بنفسك. ثم اطبعها وأمسكها بين يديك!",
  "Make a Story Book": "اصنع قصة", "Design a Notebook": "صمّم دفترًا", "Coloring Pages": "صفحات التلوين",
  "How it works": "كيف يعمل؟", "Create": "اصنع",
  "Pick a cover color, draw on every page and write your story": "اختر لون الغلاف، وارسم في كل صفحة، واكتب قصتك.",
  "Preview": "معاينة", "Flip through your book to see how it looks": "قلّب صفحات كتابك وشاهد شكله.",
  "Print": "اطبع", "Print at home and staple or bind it – your own real book": "اطبعه في البيت ودبّسه أو جلّده – كتابك الحقيقي!",
  "Print at home and staple or bind it — your own real book": "اطبعه في البيت ودبّسه أو جلّده – كتابك الحقيقي!",
  "What can you make": "ماذا يمكنك أن تصنع؟", "Story Books": "كتب القصص",
  "Pictures + words on every page. Be the author AND the artist": "صور وكلمات في كل صفحة. كن الكاتب والرسّام معًا!",
  "Notebooks": "الدفاتر", "Lined, grid, dotted or handwriting practice – with your name on the cover": "مسطّر، مربعات، منقّط أو لتعلّم الخط – واسمك على الغلاف.",
  "Lined, grid, dotted or handwriting practice — with your name on the cover": "مسطّر، مربعات، منقّط أو لتعلّم الخط – واسمك على الغلاف.",
  "Sketchbooks": "دفاتر الرسم", "Blank pages ready for big drawings and doodles": "صفحات فارغة جاهزة للرسومات الكبيرة.",
  "Tap to color on screen, print them out, or add them to your book": "لوّن على الشاشة، أو اطبعها، أو أضفها إلى كتابك.",
  "For grown-ups": "للكبار",
  "Toonari runs right in your browser. No sign-up, no ads. Books are saved only on this device. Tip: in the print window choose":
    "تونآري يعمل داخل المتصفح. بلا تسجيل وبلا إعلانات. الكتب تُحفظ على هذا الجهاز فقط. نصيحة: في نافذة الطباعة اختر",
  "Background graphics: on": "رسومات الخلفية: تشغيل", "so cover colors print nicely": "لتُطبع ألوان الغلاف بشكل جميل.",
  "Made with 💖 for little authors · Toonari": "صُنع بـ 💖 للمؤلفين الصغار · تونآري",
  // book maker
  "Story Book Maker": "صانع القصص", "New Book": "كتاب جديد", "Save": "حفظ", "Order printed": "اطلبه مطبوعًا",
  "Pages": "الصفحات", "Add Page": "أضف صفحة", "Add from library": "أضف من المكتبة", "Book title": "عنوان الكتاب",
  "The Brave Little Dragon": "التنين الصغير الشجاع", "Your name": "اسمك", "Cover color": "لون الغلاف",
  "Cover sticker": "ملصق الغلاف", "Cover picture": "صورة الغلاف", "Add a picture": "أضف صورة",
  "In a frame": "داخل إطار", "Whole cover": "الغلاف كاملًا", "Remove picture": "احذف الصورة", "Remove": "احذف",
  "or use one of your drawings": "…أو استخدم إحدى رسوماتك:", "Cover": "الغلاف",
  "Write your story for this page": "اكتب قصتك لهذه الصفحة…", "Give me an idea": "أعطني فكرة",
  "Move up": "للأعلى", "Move down": "للأسفل", "Delete page": "احذف الصفحة", "Tools": "الأدوات",
  "Brush": "فرشاة", "Eraser": "ممحاة", "Fill background": "تعبئة", "Stickers": "ملصقات", "Color": "اللون",
  "Brush size": "حجم الفرشاة", "Undo (Ctrl+Z": "تراجع (Ctrl+Z", "Undo": "تراجع", "Clear": "امسح",
  "My Book": "كتابي", "by Me": "بقلمي", "The End": "النهاية", "Edit": "تعديل",
  "No books yet": "لا توجد كتب بعد!", "Make your first book": "اصنع كتابك الأول",
  "Books you saved live here (only on this computer": "الكتب التي حفظتها تعيش هنا (على هذا الجهاز فقط)",
  "Close": "إغلاق",
  // notebook maker
  "Print Notebook": "اطبع الدفتر", "Name on cover": "الاسم على الغلاف", "Sara's Notebook": "دفتر سارة",
  "Subject": "المادة", "Math, Science, Diary": "رياضيات، علوم، مذكرات…", "Cover pattern": "نقشة الغلاف",
  "Page style": "شكل الصفحة", "Number of pages": "عدد الصفحات", "Paper size": "حجم الورق", "Letter": "Letter",
  "Inside page": "صفحة داخلية", "Plain": "سادة", "Polka dots": "منقّط", "Stripes": "خطوط", "Stars": "نجوم",
  "Hearts": "قلوب", "Checks": "مربعات", "Lined": "مسطّر", "Wide lined": "مسطّر عريض", "Handwriting": "تعلّم الخط",
  "Math grid": "مربعات رياضيات", "Dotted": "منقّط", "Draw + write": "ارسم واكتب", "Blank": "فارغ",
  // coloring
  "Print this set": "اطبع المجموعة", "Order this set": "اطلب المجموعة",
  "Make a coloring book from your photos": "اصنع كتاب تلوين من صورك!",
  "Upload pictures of your kid, family, pets or favorite toys. We turn them into coloring pages with their name on the cover":
    "حمّل صور طفلك أو العائلة أو الحيوانات أو الألعاب المفضلة. نحوّلها إلى صفحات تلوين واسم الطفل على الغلاف.",
  "Start": "ابدأ", "My Pictures": "صوري", "Coloring pages": "صفحات تلوين", "Ready-made pages": "صفحات جاهزة",
  "Pick a set, then a page to color! Tap any shape or letter to fill it": "اختر مجموعة ثم صفحة للتلوين! اضغط على أي شكل أو حرف لتلوينه.",
  "Pictures": "صور", "Photo Coloring Book": "كتاب تلوين من الصور", "Back": "رجوع",
  "Kid's name (for the cover": "اسم الطفل (للغلاف", "Adam": "آدم", "Made with love by (optional": "صُنع بحب من (اختياري",
  "Mom & Dad": "ماما وبابا", "Tap to choose photos": "اضغط لاختيار الصور", "or drag them here": "أو اسحبها إلى هنا",
  "You can pick many at once (up to 30). Photos stay on this device. Nothing is uploaded to the internet":
    "يمكنك اختيار عدة صور معًا (حتى 30). الصور تبقى على هذا الجهاز ولا يُرفع شيء إلى الإنترنت.",
  "Making coloring pages": "نصنع صفحات التلوين…",
  "Tip: clear photos with one big subject (a face, a pet, a toy) make the best coloring pages. Use the \"Lines\" slider to get fewer or more lines":
    "نصيحة: أفضل الصور هي الواضحة التي فيها شيء واحد كبير (وجه، حيوان، لعبة). استخدم شريط «الخطوط» لخطوط أقل أو أكثر.",
  "Print coloring book": "اطبع كتاب التلوين", "Save to color on screen": "احفظ للتلوين على الشاشة",
  "All pictures": "كل الصور", "Crayons": "الألوان", "Add to my book": "أضف إلى كتابي",
  "Print my colors": "اطبع بألواني", "Print blank": "اطبع فارغة", "Start over": "ابدأ من جديد",
  "Page name": "اسم الصفحة", "Lines": "الخطوط", "few": "قليلة", "medium": "متوسطة", "lots": "كثيرة",
  "Thick lines": "خطوط سميكة", "Cartoon": "كرتون", "Sketch": "رسم بالقلم",
  "Kitty & Yarn": "القطة والصوف", "Under the Sea": "تحت البحر", "My House": "بيتي", "Space Rocket": "صاروخ الفضاء",
  "Butterfly": "فراشة", "Race Car": "سيارة سباق", "Snowman": "رجل الثلج", "Magic Castle": "القلعة السحرية", "Ice Cream": "آيس كريم",
  // library
  "Pick pages for your book": "اختر صفحات لكتابك", "Tap pages in the order you want them. Colors you already added come too":
    "اضغط على الصفحات بالترتيب الذي تريده. الألوان التي أضفتها تأتي معها!",
  "Pick the whole set": "اختر المجموعة كاملة", "Cancel": "إلغاء", "Tap pages to pick them": "اضغط على الصفحات لاختيارها",
  "Nothing here yet": "لا يوجد شيء هنا بعد.", "Make photo pages in Coloring → 📸 Photo Coloring Book": "اصنع صفحات من الصور في التلوين ← 📸 كتاب تلوين من الصور.",
  "Adding pages": "نضيف الصفحات…",
  // order
  "Order a printed copy": "اطلب نسخة مطبوعة",
  "We print it, bind it, and bring it to your door. No payment online: we confirm everything with you by message":
    "نطبعه ونجلّده ونوصله إلى بابك. لا دفع عبر الإنترنت: نؤكد كل شيء معك برسالة.",
  "What should we print": "ماذا نطبع؟", "Options": "الخيارات", "Size": "الحجم", "Copies": "عدد النسخ",
  "Delivery": "التوصيل", "Your name *": "اسمك *", "Phone *": "الهاتف *", "Phone": "الهاتف", "City": "المدينة",
  "Address": "العنوان", "Notes": "ملاحظات", "Anything we should know": "هل هناك شيء يجب أن نعرفه؟",
  "Send your order": "أرسل طلبك", "Save the print file (PDF": "احفظ ملف الطباعة (PDF",
  "In the print window choose “Save as PDF”, then attach that file to your message": "في نافذة الطباعة اختر «حفظ كـ PDF»، ثم أرفق الملف برسالتك.",
  "Send on WhatsApp": "أرسل عبر واتساب", "Send by email": "أرسل بالبريد", "Copy order text": "انسخ نص الطلب",
  "The shop has not added its WhatsApp or email yet. You can copy the order text for now":
    "لم يضف المتجر رقم واتساب أو بريدًا بعد. يمكنك نسخ نص الطلب الآن.",
  "Soft cover": "غلاف عادي", "Hard cover": "غلاف مقوّى", "pages": "صفحة", "Book you are making now": "الكتاب الذي تصنعه الآن",
  "From My Shelf": "من رفّي", "My Notebook": "دفتري", "Your notebook design": "تصميم دفترك", "Coloring book": "كتاب تلوين",
  "My photo coloring book": "كتاب التلوين من صوري", "We will send you the price by message": "سنرسل لك السعر برسالة.",
  "Estimated price": "السعر التقريبي", "New Toonari order": "طلب جديد من تونآري", "Item": "المنتج", "Name": "الاسم",
  "I will attach the PDF print file": "سأرفق ملف الطباعة PDF.", "Pick something to print first": "اختر شيئًا لطباعته أولًا",
  "Please add your name and phone": "من فضلك أضف اسمك ورقم هاتفك", "In the print window choose “Save as PDF”": "في نافذة الطباعة اختر «حفظ كـ PDF»",
  "Order text copied": "تم نسخ نص الطلب!", "Could not copy": "تعذّر النسخ",
  // toasts & questions
  "Shelf is full! Delete an old book first": "الرف ممتلئ! احذف كتابًا قديمًا أولًا.",
  "Cover picture set": "تم وضع صورة الغلاف!", "Nothing to undo": "لا يوجد ما نتراجع عنه",
  "Clear this whole drawing": "هل تمسح الرسمة كلها؟", "Wow! 40 pages is the max": "واو! 40 صفحة هي الحد الأقصى.",
  "A book needs at least one page": "الكتاب يحتاج صفحة واحدة على الأقل!",
  "Start a new book? Unsaved changes will be lost": "هل تبدأ كتابًا جديدًا؟ التغييرات غير المحفوظة ستضيع.",
  "Fresh new book": "كتاب جديد!", "Cover picture added": "تمت إضافة صورة الغلاف!",
  "Could not open that picture (try JPG or PNG": "تعذّر فتح الصورة (جرّب JPG أو PNG",
  "Saved to your shelf": "تم الحفظ في رفّك!", "Wash away all the colors on this page": "هل تمسح كل الألوان في هذه الصفحة؟",
  "Your book is full (40 pages": "كتابك ممتلئ (40 صفحة", "Added to your book": "أُضيفت إلى كتابك!",
  "Oops, could not add that page": "عذرًا، تعذّرت إضافة الصفحة.", "Please pick photo files": "من فضلك اختر ملفات صور 📷",
  "Add some photos first": "أضف بعض الصور أولًا 📷", "Could not save. Is storage full": "تعذّر الحفظ. هل الذاكرة ممتلئة؟",
  "Could not save colors": "تعذّر حفظ الألوان", "Language changed": "تم تغيير اللغة",
  // new features
  "Cartoon Me": "كرتوني", "Turn a photo of your kid into a colorful cartoon picture": "حوّل صورة طفلك إلى رسمة كرتون ملوّنة.",
  "Story Starters": "قصص جاهزة", "Ready-made stories where your kid is the hero. Color the pictures": "قصص جاهزة بطلها طفلك. لوّن الصور!",
  "My Name Pages": "صفحات اسمي", "Color and trace your own name, in English or Arabic": "لوّن اسمك وتتبّعه بالعربية أو الإنجليزية.",
  "Read to Me": "اقرأ لي", "Press Preview and listen to your book read out loud": "اضغط معاينة واستمع إلى كتابك مقروءًا بصوت عالٍ.",
  "New": "جديد", "Story starters": "قصص جاهزة", "Read to me": "اقرأ لي", "Stop": "إيقاف",
  "Turn a photo into a colorful cartoon picture. Use it on a book cover, as a book page, or make it a coloring page. Photos stay on this device":
    "حوّل صورة إلى رسمة كرتون ملوّنة. استخدمها غلافًا لكتاب أو صفحة فيه أو صفحة تلوين. الصور تبقى على هذا الجهاز.",
  "Tap to choose a photo": "اضغط لاختيار صورة", "or drag it here": "أو اسحبها إلى هنا",
  "Best: one face or one pet, close up, in good light": "الأفضل: وجه واحد أو حيوان واحد، عن قرب، وفي إضاءة جيدة.",
  "Style": "النمط", "Details": "التفاصيل", "Drawing your cartoon": "نرسم الكرتون…", "Your cartoon will appear here": "سيظهر الكرتون هنا",
  "Before": "قبل", "After": "بعد", "Use as book cover": "اجعلها غلاف الكتاب", "Add as book page": "أضفها صفحة في الكتاب",
  "Make coloring page": "اصنع صفحة تلوين", "Download": "تنزيل", "Pastel": "باستيل", "Comic": "قصص مصوّرة",
  "A ready-made story where your kid is the hero. Then color the pictures and change any words":
    "قصة جاهزة بطلها طفلك. ثم لوّن الصور وغيّر أي كلمة تريدها!",
  "Hero's name": "اسم البطل", "The hero is a": "البطل", "Boy": "ولد", "Girl": "بنت", "Story language": "لغة القصة",
  "Put my Cartoon Me picture on the cover": "ضع صورتي الكرتونية على الغلاف", "Make my book": "اصنع كتابي",
  "Making your story": "نصنع قصتك…", "Your story is ready! Color the pictures with the Fill tool": "قصتك جاهزة! لوّن الصور بأداة التعبئة.",
  "My Name": "اسمي", "Kid's name": "اسم الطفل", "Type a name: the pages change by magic": "اكتب اسمًا: تتغير الصفحات كالسحر!",
  // story ideas
  "A tiny dragon who is afraid of the dark…": "تنين صغير يخاف من الظلام…", "A tiny dragon who is afraid of the dark": "تنين صغير يخاف من الظلام…",
  "One morning, my cat started to talk": "في صباح ما، بدأت قطتي تتكلم!", "A rocket ship lands in the school playground": "صاروخ يهبط في ساحة المدرسة.",
  "The ice cream truck that drives to the moon": "شاحنة الآيس كريم التي تذهب إلى القمر.", "A shy cloud who wants to make a rainbow": "غيمة خجولة تريد أن تصنع قوس قزح.",
  "A treasure map found inside a library book": "خريطة كنز داخل كتاب من المكتبة.", "The day all the toys came alive at night": "اليوم الذي استيقظت فيه الألعاب ليلًا.",
  "A fish who wants to climb a tree": "سمكة تريد أن تتسلق شجرة.", "A robot who learns how to dance": "روبوت يتعلّم الرقص.",
  "My best friend is a dinosaur": "صديقي المفضّل ديناصور!", "A magic pencil that draws real things": "قلم سحري يرسم أشياء حقيقية.",
  "A castle made of candy and one hungry giant": "قلعة من الحلوى وعملاق جائع.", "The bravest little ant in the whole garden": "أشجع نملة صغيرة في الحديقة كلها.",
  "A snowman who wants to visit the beach": "رجل ثلج يريد زيارة الشاطئ.", "What happens next? Draw it and tell us": "ماذا يحدث بعد ذلك؟ ارسمه واحكِ لنا!",
};

// texts with numbers or names inside
const AR_PATTERNS = [
  [/^Page (\d+) of (\d+)$/, (a, b) => `صفحة ${a} من ${b}`],
  [/^Page (\d+)$/, (a) => `صفحة ${a}`],
  [/^(\d+) pages? picked$/, (a) => `اخترت ${a} صفحة`],
  [/^Add (\d+) pages? to my book$/, (a) => `أضف ${a} صفحة إلى كتابي`],
  [/^Added (\d+) pages?(.*)$/, (a, rest) => `أُضيفت ${a} صفحة!` + rest.replace(/\((\d+) did not fit\)/, "($1 لم تتسع)").replace(/^!/, "")],
  [/^(\d+) pages?$/, (a) => `${a} صفحة`],
  [/^by (.+)$/, (a) => `بقلم ${a}`],
  [/^Delete page (\d+)$/, (a) => `هل تحذف الصفحة ${a}؟`],
  [/^Delete "(.*)" forever$/, (a) => `هل تحذف «${a}» نهائيًا؟`],
  [/^Delete "(.*)"$/, (a) => `هل تحذف «${a}»؟`],
  [/^Lines: (few|medium|lots)$/, (a) => `الخطوط: ${AR[a]}`],
  [/^Max (\d+) photos per book$/, (a) => `الحد الأقصى ${a} صورة لكل كتاب`],
  [/^Only the first (\d+) photos were added$/, (a) => `أُضيفت أول ${a} صور فقط`],
  [/^(\d+) photo\(s\) could not be read \(try JPG or PNG$/, (a) => `تعذّرت قراءة ${a} صورة (جرّب JPG أو PNG`],
  [/^(\d+) page\(s\) saved to My Pictures$/, (a) => `حُفظت ${a} صفحة في صوري!`],
  [/^Use page (\d+)$/, (a) => `استخدم الصفحة ${a}`],
];

const CORE_RE = /^([^\p{L}\p{N}"]*)(.*?)([^\p{L}\p{N}"]*)$/su;

/** Translate one English string (keeps emoji/punctuation around it). */
function tr(str) {
  if (LANG !== "ar" || !str) return str;
  const m = String(str).match(CORE_RE);
  if (!m || !m[2]) return str;
  const [, pre, core, post] = m;
  let out = AR[core];
  if (out === undefined) {
    for (const [re, fn] of AR_PATTERNS) {
      const mm = core.match(re);
      if (mm) { out = fn(...mm.slice(1)); break; }
    }
  }
  if (out === undefined) return str;
  // Arabic punctuation: keep "!" and "?" only if the translation has none
  let tail = post;
  if (/[!؟?.…:)]$/.test(out)) tail = post.replace(/^[!?.…]+/, "");
  if (tail.startsWith("?")) tail = "؟" + tail.slice(1);
  return pre + out + tail;
}
const t = tr;

/* ---- translate the page ---- */
const I18N_ATTRS = ["placeholder", "title", "aria-label"];
function skipNode(el) {
  return !el || el.closest("svg, script, style, textarea, [data-no-i18n], #print-area .pcol-title, .color-card-name[dir]");
}
function translateText(node) {
  const parent = node.parentElement;
  if (skipNode(parent)) return;
  const next = tr(node.data);
  if (next !== node.data) node.data = next;
}
function translateTree(root) {
  if (LANG !== "ar") return;
  if (root.nodeType === 3) return translateText(root);
  if (root.nodeType !== 1) return;
  if (skipNode(root)) {
    // still translate hints on text boxes (placeholder / title)
    if (root.matches && root.matches("textarea") && !root.closest("svg, [data-no-i18n]")) {
      for (const a of I18N_ATTRS) {
        const v = root.getAttribute(a);
        if (v) { const nv = tr(v); if (nv !== v) root.setAttribute(a, nv); }
      }
    }
    return;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(translateText);
  const els = [root, ...root.querySelectorAll("[placeholder],[title],[aria-label]")];
  for (const el of els) {
    if (el.closest("svg, [data-no-i18n]")) continue; // text boxes keep the kid's text, but hints get translated
    for (const a of I18N_ATTRS) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v) { const nv = tr(v); if (nv !== v) el.setAttribute(a, nv); }
    }
  }
}

if (LANG === "ar") {
  document.title = "تونآري – اصنع كتبك ودفاترك";
  translateTree(document.body);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "characterData") translateText(m.target);
      else if (m.type === "attributes") translateTree(m.target);
      else m.addedNodes.forEach(translateTree);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });

  // confirm() boxes are not part of the page, translate them here
  const nativeConfirm = window.confirm.bind(window);
  window.confirm = (msg) => nativeConfirm(tr(msg));
}

/* ---- header buttons: language + theme ---- */
(function setupHeaderTools() {
  const langBtn = document.getElementById("lang-toggle");
  langBtn.textContent = LANG === "ar" ? "English" : "عربي";
  langBtn.onclick = () => {
    localStorage.setItem("toonari-lang", LANG === "ar" ? "en" : "ar");
    location.reload(); // the book draft is autosaved, so nothing is lost
  };

  const themeBtn = document.getElementById("theme-toggle");
  const paint = () => {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    themeBtn.textContent = dark ? "☀️" : "🌙";
  };
  themeBtn.onclick = () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("toonari-theme", next);
    paint();
  };
  paint();
})();
