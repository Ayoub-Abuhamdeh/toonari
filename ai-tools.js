/* =========================================================
   Toonari – 🖥️ Local AI buttons (owner only)
   Studio: ✨ write story, 🪄 fix wording, 🖥️ make page picture,
           🖥️ make pose sheet, 🎨 draw from words.
   Owner:  ✍️ draft WhatsApp reply on each order, 📣 Posts tab.
   The buttons carry class "ai-t" (needs text AI) or "ai-i"
   (needs picture AI) and stay hidden while those are off.
   Uses window.ToonariAI (local-ai.js). Loaded after studio.js.
   ========================================================= */
(function (w) {
  "use strict";
  const AI = () => w.ToonariAI;
  const T = (en, ar) => (document.documentElement.lang === "ar" ? ar : en);
  const say = (m) => (typeof toast === "function" ? toast(m) : console.log(m));
  const STUDIO = () => w.ToonariStudio;
  const asFile = (blob, name) => new File([blob], name, { type: blob.type || "image/png" });

  const BRAND = "Toonari (@toonari_kids) is a kids' book shop from Jordan: kids make their own personalized story books and coloring books. Printed books are delivered in Jordan (paid in JD, cash or CliQ); PDF books are sent worldwide. Orders come on WhatsApp.";
  const langName = (l) => (l === "ar" ? "Arabic (simple Modern Standard Arabic a child understands)" : "English");

  /* ======================= Studio ======================= */
  const STORY_SYSTEM = `You write short picture-book stories for young children for ${BRAND}
Rules: warm, simple, positive and safe. No violence, nothing scary, no romance, no brands, no real people.
Each paragraph is one book page: 1 to 3 short sentences that show one moment that is easy to draw.
Return ONLY the story paragraphs, separated by one blank line. No title, no numbers, no notes, no markdown.`;

  const MAX_PAGES = 10;
  async function storyDialog(preIdea) {
    const S = STUDIO().state;
    await castLoad();
    const name = (S.lang === "ar" && String(S.nameAr || "").trim()) || String(S.name || "").trim();
    const idea = String(S.story || "").trim().length < 400 ? String(S.story || "").trim() : "";
    AI().dialog({
      title: T("✨ Write the story", "✨ اكتب القصة"),
      intro: T(`Each paragraph becomes one page (max ${MAX_PAGES}).${castLine() ? " Also in the story: " + castLine() + "." : ""}`, `كل فقرة تصبح صفحة (حتى ${MAX_PAGES}).${castLine() ? " وفي القصة أيضًا: " + castLine() + "." : ""}`),
      fields: [
        { id: "name", label: T("Hero's name", "اسم البطل"), value: name },
        { id: "age", label: T("Age", "العمر"), type: "number", value: S.age || "" },
        { id: "hero", label: T("Hero", "البطل"), type: "select", value: S.girl ? "girl" : "boy", options: [["girl", T("Girl", "بنت")], ["boy", T("Boy", "ولد")]] },
        { id: "lang", label: T("Book language", "لغة الكتاب"), type: "select", value: S.lang, options: [["ar", "العربية"], ["en", "English"]] },
        { id: "pages", label: T(`Pages (max ${MAX_PAGES})`, `عدد الصفحات (حتى ${MAX_PAGES})`), type: "number", value: 8 },
        { id: "idea", label: T("Idea (from the parent, or yours)", "الفكرة (من الأهل أو منك)"), type: "textarea", value: preIdea || idea || S.charNotes || "", rows: 3 },
      ],
      run: (v) => AI().chat({
        system: STORY_SYSTEM,
        prompt: [
          `Write the story in ${langName(v.lang)}.`,
          `Hero: ${v.name || "the child"}, a ${v.age ? v.age + "-year-old" : "young"} ${v.hero}. Use the name often.`,
          S.theme && S.theme !== "own" ? `Theme: ${S.theme}.` : "",
          castLine() ? `Other characters who must all appear by name: ${castLine()}.` : "",
          v.idea ? `Idea: ${v.idea}` : "Idea: a happy everyday adventure.",
          `Exactly ${Math.max(3, Math.min(MAX_PAGES, +v.pages || 8))} paragraphs. The last one is a happy ending.`,
        ].filter(Boolean).join("\n"),
      }).then(tidyStory),
      actions: [{ label: T("📥 Use this story", "📥 استخدم هذه القصة"), onClick: (txt, close) => {
        STUDIO().ai.setStory(txt); close();
        say(T("📝 Story added. Press 📄 Make pages", "📝 أضفنا القصة. اضغط 📄 اصنع الصفحات"));
      } }],
    });
  }
  /** 💡 story ideas from the hero + the added characters; picking one opens ✨ Write the story with it */
  async function ideasDialog() {
    const S = STUDIO().state;
    await castLoad();
    const name = String(S.name || "").trim() || T("the hero", "البطل");
    let ideas = [];
    AI().dialog({
      title: T("💡 Story ideas", "💡 أفكار قصص"),
      intro: T(`Characters: ${[name + (S.girl ? " (girl)" : " (boy)"), castLine()].filter(Boolean).join(", ")}. Add more in step 3 → 👥 More characters.`,
        `الشخصيات: ${[name, castLine()].filter(Boolean).join("، ")}. أضف المزيد في الخطوة 3 ← 👥 شخصيات أخرى.`),
      fields: [
        { id: "about", label: T("Anything to include? (occasion, lesson, place) optional", "أي شيء تريده؟ (مناسبة، درس، مكان) اختياري"), value: S.theme && S.theme !== "own" ? S.theme : "" },
        { id: "lang", label: T("Language", "اللغة"), type: "select", value: S.lang, options: [["ar", "العربية"], ["en", "English"]] },
      ],
      runLabel: T("💡 Give me 3 ideas", "💡 أعطني 3 أفكار"),
      run: async (v) => {
        const out = await AI().chat({
          temp: 0.9, json: true,
          system: `You invent short picture-book story ideas for ${BRAND}\nKid-safe, warm, simple, each idea fits in ${MAX_PAGES} pages or fewer. Reply in JSON only.`,
          prompt: `Hero: ${name}, a ${S.age ? S.age + "-year-old " : ""}${S.girl ? "girl" : "boy"}.\n${castLine() ? `Other characters who must all play a part: ${castLine()}.\n` : ""}${v.about ? `Include: ${v.about}\n` : ""}Write 3 different story ideas in ${v.lang === "ar" ? "Arabic" : "English"}. Each: a short title and 2 sentences (the problem or adventure, and the happy ending), using the characters' names.\nReply exactly: {"ideas": [{"title": "...", "idea": "..."}, {"title": "...", "idea": "..."}, {"title": "...", "idea": "..."}]}`,
        });
        ideas = (JSON.parse(out).ideas || []).slice(0, 3).map((x) => ({ title: stripRef(x.title), idea: stripRef(x.idea) })).filter((x) => x.idea);
        if (!ideas.length) throw new Error(T("No ideas came back, press again", "لم تصل أفكار، اضغط مرة أخرى"));
        return ideas.map((x, i) => `${i + 1}. ${x.title}\n${x.idea}`).join("\n\n");
      },
      actions: [1, 2, 3].map((n) => ({ label: T(`✍️ Write idea ${n}`, `✍️ اكتب الفكرة ${n}`), onClick: (_, close) => {
        const x = ideas[n - 1];
        if (!x) return say(T("Press 💡 first", "اضغط 💡 أولًا"));
        close(); storyDialog(`${x.title}: ${x.idea}`);
      } })),
    });
  }

  /** one blank line between paragraphs, no numbering */
  const tidyStory = (t) => t.split(/\n\s*\n|\n(?=\s*\d+[.)-]\s)/).map((p) => p.replace(/^\s*(\d+[.)-]|[-*•])\s*/, "").replace(/\s*\n\s*/g, " ").trim()).filter(Boolean).join("\n\n");

  function fixDialog() {
    const txt = document.getElementById("st-story").value.trim();
    if (!txt) return say(T("Paste or write the story first 📝", "الصق القصة أو اكتبها أولًا 📝"));
    AI().dialog({
      title: T("🪄 Fix wording", "🪄 حسّن الصياغة"),
      fields: [{ id: "how", label: T("Anything special? (optional)", "أي طلب خاص؟ (اختياري)"), value: "" }],
      runLabel: T("🪄 Fix it", "🪄 حسّنها"),
      run: (v) => AI().chat({
        temp: 0.3,
        system: "You are a careful children's book editor. Fix spelling and grammar and make the text read smoothly for young kids. Keep the same language, meaning, names and the same number of paragraphs (one blank line between them). Return ONLY the fixed text.",
        prompt: (v.how ? `Also: ${v.how}\n\n` : "") + txt,
      }).then(tidyStory),
      actions: [{ label: T("📥 Replace the story", "📥 استبدل القصة"), onClick: (t, close) => { STUDIO().ai.setStory(t); close(); say(T("🪄 Story updated", "🪄 تم تحديث القصة")); } }],
    });
  }

  /* ---------- pictures: short prompts made for the local model ---------- */
  const SHEET_MAX = 8; // poses per sheet (2 rows of 4)
  function hero() {
    const S = STUDIO().state, age = String(S.age || "").trim();
    return { S, kid: S.girl ? "girl" : "boy", she: S.girl ? "she" : "he", her: S.girl ? "her" : "his", age: age ? `${age}-year-old ` : "" };
  }
  const styleOf = () => { const S = STUDIO().state, st = STUDIO().ai.styles; return (st[S.artStyle] || st["3d"])[1]; };
  const stripRef = (t) => String(t || "").replace(/\s+/g, " ").trim();

  /** the text AI turns each page into one short pose of the hero alone (any language in, English out) */
  async function posesFor(pages) {
    const h = hero(), texts = pages.map((p, i) => `${i + 1}. ${stripRef(p.text).slice(0, 300)}`).join("\n");
    try {
      const out = await AI().chat({
        temp: 0.2, json: true,
        system: "You turn picture-book pages into poses for ONE child character drawn alone on a character sheet. Reply in JSON only.",
        prompt: `The hero is a ${h.age}${h.kid}. For each page below, write ONE short English pose of the hero only (max 10 words): body position, action and feeling, holding an object if useful. Never draw other characters, animals or people: if the page is about an animal or someone else, show the hero reacting to it (waving, hugging the air, laughing). Page text may be Arabic.\n${texts}\n\nReply exactly: {"poses": ["...", "..."]} with ${pages.length} items in page order.`,
      });
      const list = (JSON.parse(out).poses || []).map(stripRef).filter(Boolean);
      if (list.length >= pages.length) return list.slice(0, pages.length);
      return pages.map((_, i) => list[i] || STUDIO().ai.basicPoses[i % 8]);
    } catch { return pages.map((_, i) => STUDIO().ai.basicPoses[i % 8]); }
  }

  /* ---------- 👥 more characters (sibling, parent, friend): up to 2 besides the hero ----------
     Saved on this device only (IndexedDB "toonari-ai", per Studio book). */
  const CAST_MAX = 2;
  let cast = [], castKey = null; // [{id, name, role, photo: Blob, url}]
  function castDb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("toonari-ai", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("cast", { keyPath: "id" });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function castLoad() {
    const key = STUDIO().state.projectId || "default";
    if (key === castKey) return cast;
    cast.forEach((c) => c.url && URL.revokeObjectURL(c.url));
    cast = []; castKey = key;
    try {
      const db = await castDb();
      const rec = await new Promise((res) => { const q = db.transaction("cast").objectStore("cast").get(key); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
      cast = ((rec && rec.list) || []).map((c) => ({ ...c, url: c.photo ? URL.createObjectURL(c.photo) : "" }));
    } catch { /* private mode: keep in memory */ }
    return cast;
  }
  async function castSave() {
    try {
      const db = await castDb();
      db.transaction("cast", "readwrite").objectStore("cast").put({ id: castKey, list: cast.map(({ id, name, role, age, photo }) => ({ id, name, role, age, photo })) });
    } catch { /* ignore */ }
  }
  const esc = (t) => String(t || "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  async function paintCast(box) {
    await castLoad();
    box.dataset.painted = castKey;
    box.innerHTML = `${cast.map((c, k) => `
        <div class="st-char-card st-cast-item" data-cid="${c.id}">
          <span class="st-char-no">${k + 2}</span>
          <div class="st-char-pic st-cast-pic${c.url ? " has-pic" : ""}" role="button" tabindex="0" title="${T("Change picture", "غيّر الصورة")}">${c.url ? `<img alt="" src="${c.url}" />` : "<span>📷</span>"}</div>
          <div class="st-char-info">
            <input type="text" class="st-cast-name" maxlength="30" dir="auto" placeholder="${T("Name, e.g. Omar / عمر", "الاسم، مثلًا: عمر / Omar")}" value="${esc(c.name)}" />
            <input type="text" class="st-cast-role" maxlength="40" dir="auto" placeholder="${T("Who? e.g. little brother, mom", "من؟ مثلًا: الأخ الصغير، الأم")}" value="${esc(c.role)}" />
            <label class="st-cast-agebox"><span class="muted">${T("Age", "العمر")}</span><input type="number" class="st-cast-age" min="0" max="99" inputmode="numeric" placeholder="${T("e.g. 3", "مثلًا 3")}" value="${esc(c.age)}" /></label>
          </div>
          <button type="button" class="icon-btn st-cast-del" title="${T("Remove", "احذف")}">🗑️</button>
          ${c.url ? `<button type="button" class="icon-btn st-cast-copy" title="${T("Copy picture (to paste in ChatGPT / Gemini)", "انسخ الصورة (للصق في ChatGPT / Gemini)")}">📋</button>` : ""}
        </div>`).join("")}
      ${cast.length < CAST_MAX ? `<button type="button" class="st-char-card st-cast-add"><span class="st-char-no">${cast.length + 2}</span><b>➕ ${T("Add a character", "أضف شخصية")}</b><span class="muted">${T("Brother, mom, a friend… with a photo. Write their name in the story and they appear in its pictures.", "أخ، أم، صديق… مع صورة. اكتب اسمه في القصة فيظهر في صورها.")}</span></button>` : ""}
      <input type="file" class="st-cast-file" accept="image/*" hidden />`;
    paintHeroName();
  }
  /** put a character picture on the clipboard as PNG (what ChatGPT/Gemini paste accepts) */
  async function copyPicture(blob, no) {
    try {
      const bmp = await createImageBitmap(blob), c = document.createElement("canvas");
      c.width = bmp.width; c.height = bmp.height; c.getContext("2d").drawImage(bmp, 0, 0);
      const png = await new Promise((res) => c.toBlob(res, "image/png"));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      say(T(`📋 Character ${no} picture copied: paste it in the chat as picture ${no}`, `📋 نسخنا صورة الشخصية ${no}: الصقها في المحادثة كصورة رقم ${no}`));
    } catch { say(T("Could not copy the picture", "لم نستطع نسخ الصورة")); }
  }
  let castPickFor = null; // character id waiting for a picture, or "new"
  document.addEventListener("click", (e) => {
    const box = e.target.closest("#st-ai-cast");
    if (!box) return;
    if (e.target.closest(".st-cast-add")) { castPickFor = "new"; box.querySelector(".st-cast-file").click(); }
    const item = e.target.closest(".st-cast-item");
    if (item && e.target.closest(".st-cast-pic")) { castPickFor = item.dataset.cid; box.querySelector(".st-cast-file").click(); }
    if (item && e.target.closest(".st-cast-copy")) {
      const c = cast.find((x) => x.id === item.dataset.cid);
      if (c && c.photo) copyPicture(c.photo, `${cast.indexOf(c) + 2}`);
    }
    if (item && e.target.closest(".st-cast-del")) {
      const c = cast.find((x) => x.id === item.dataset.cid);
      if (c && c.url) URL.revokeObjectURL(c.url);
      cast = cast.filter((x) => x.id !== item.dataset.cid); castSave(); paintCast(box);
    }
  });
  document.addEventListener("change", (e) => {
    const box = e.target.closest("#st-ai-cast");
    if (!box || !e.target.classList.contains("st-cast-file")) return;
    const f = e.target.files[0]; e.target.value = "";
    if (!f || !f.type.startsWith("image/")) return;
    if (castPickFor === "new") cast.push({ id: "c" + Date.now().toString(36), name: "", role: "", photo: f, url: URL.createObjectURL(f) });
    else { const c = cast.find((x) => x.id === castPickFor); if (c) { if (c.url) URL.revokeObjectURL(c.url); Object.assign(c, { photo: f, url: URL.createObjectURL(f) }); } }
    castSave(); paintCast(box).then(() => { const items = box.querySelectorAll(".st-cast-item .st-cast-name"), last = items[items.length - 1]; if (castPickFor === "new" && last) last.focus(); });
  });
  document.addEventListener("input", (e) => {
    const item = e.target.closest("#st-ai-cast .st-cast-item");
    if (!item) return;
    const c = cast.find((x) => x.id === item.dataset.cid);
    if (!c) return;
    if (e.target.classList.contains("st-cast-name")) c.name = e.target.value.trim();
    if (e.target.classList.contains("st-cast-role")) c.role = e.target.value.trim();
    if (e.target.classList.contains("st-cast-age")) c.age = e.target.value.trim();
    clearTimeout(c._t); c._t = setTimeout(castSave, 400);
  });
  // paint the box whenever Studio (re)draws it, or another book is opened
  new MutationObserver(() => {
    const box = document.getElementById("st-ai-cast");
    if (box && STUDIO() && box.dataset.painted !== String(STUDIO().state.projectId || "default")) paintCast(box);
  }).observe(document.documentElement, { childList: true, subtree: true });
  function paintHeroName() {
    const el = document.getElementById("st-hero-name"), S = STUDIO() && STUDIO().state;
    if (!el || !S) return;
    const n = (S.lang === "ar" && String(S.nameAr || "").trim()) || String(S.name || "").trim();
    el.textContent = (n || T("Hero", "البطل")) + " · " + (S.girl ? T("girl", "بنت") : T("boy", "ولد"));
  }
  document.addEventListener("input", (e) => { if (e.target.id === "st-kid" || e.target.id === "st-kid-ar") setTimeout(paintHeroName, 0); });
  document.addEventListener("click", (e) => { if (e.target.closest("#st-girl, #st-lang")) setTimeout(paintHeroName, 0); });
  const castNamed = () => cast.filter((c) => c.name);
  const shortName = (c) => String(c.name || "").split(/[\/,،|]/)[0].trim();
  const ageText = (c) => { const a = parseInt(c.age, 10); return a >= 0 && a < 100 ? (a === 0 ? "a baby" : `${a} years old`) : ""; };
  /** "little brother, 3 years old" */
  const castDesc = (c) => [c.role, ageText(c)].filter(Boolean).join(", ");
  // Studio's 📋 prompts (ChatGPT/Gemini) ask this for the other characters of a page
  w.ToonariCast = {
    list: () => castNamed().map((c) => ({ name: shortName(c), role: c.role, age: ageText(c), hasPhoto: !!c.photo })),
    forText: (text) => castNamed().filter((c) => onPage(c, text, false)).map((c) => ({ name: shortName(c), role: c.role, age: ageText(c), hasPhoto: !!c.photo })),
  };
  const castLine = () => castNamed().map((c) => `${c.name}${castDesc(c) ? " (" + castDesc(c) + ")" : ""}`).join(", ");

  /** the text AI turns one paragraph (any language) into an English picture description of that moment */
  /** loose text match: lower case, no Arabic marks, one alef/ya/ta-marbuta form */
  const norm = (t) => String(t || "").toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036f]/g, "")
    .replace(/[\u0622\u0623\u0625]/g, "\u0627").replace(/\u0649/g, "\u064A").replace(/\u0629/g, "\u0647");
  const GROUP_WORDS = /\b(together|everyone|all of them|the family|they all|both)\b|معا|معًا|جميعا|الجميع|العائله|كلهم|سويا/i;
  /** is this character on this page? the name (either spelling), the role word, a "together" word, or the AI says so */
  function onPage(c, text, aiSays) {
    const t = norm(text), names = String(c.name || "").split(/[\/,،|]/).map(norm).map((n) => n.trim()).filter((n) => n.length > 1);
    if (names.some((n) => t.includes(n))) return true;
    const roles = norm(c.role).split(/[\s,]+/).filter((w) => w.length > 2 && !["little", "big", "the", "her", "his", "best", "older", "younger"].includes(w));
    if (roles.some((w) => t.includes(w))) return true;
    if (GROUP_WORDS.test(t)) return true;
    return aiSays;
  }

  async function sceneFor(p, prev) {
    const h = hero(); await castLoad();
    const others = castNamed();
    const list = others.map((c, k) => `C${k + 1} = ${c.name}${castDesc(c) ? " (" + castDesc(c) + ")" : ""}`).join("; ");
    let j = {};
    try {
      const out = await AI().chat({
        temp: 0.2, json: true,
        system: "You are an art director for children's picture books. You describe ONE illustration for one page. Reply in JSON only.",
        prompt: `Hero: a ${h.age}${h.kid}${h.S.name ? " named " + h.S.name : ""}${h.S.nameAr ? " (" + h.S.nameAr + ")" : ""}.\n${others.length ? `Other main characters: ${list}. Their names may be written in Arabic in the story.\n` : ""}Page text (may be Arabic): ${stripRef(p.text).slice(0, 500)}\n${prev ? "Previous page, for continuity only: " + stripRef(prev).slice(0, 200) + "\n" : ""}Describe the single most important moment of THIS page as one illustration, in English, max 45 words: where it happens, what the hero is doing and feeling, every other character or object the text mentions (animals, people, cake, balloons…) and what they do. No names: say "the ${h.kid}"${others.length ? " and, for the other main characters, their role (e.g. her little brother)" : ""}.${others.length ? `\nFor each of ${others.map((_, k) => "C" + (k + 1)).join(", ")}, say true if that character is in this moment (named, or included by "they", "together", "everyone"), else false.` : ""}\nReply exactly: {"scene": "..."${others.length ? `, "present": {${others.map((_, k) => `"C${k + 1}": true`).join(", ")}}` : ""}}`,
      });
      j = JSON.parse(out) || {};
    } catch { j = {}; }
    const present = j.present || {};
    const cast = others.filter((c, k) => onPage(c, p.text, present["C" + (k + 1)] === true || present["C" + (k + 1)] === "true"));
    // the scene must name every character who is on the page
    let scene = stripRef(j.scene || "");
    const missing = cast.filter((c) => !norm(scene).includes(norm(c.role || c.name)));
    if (scene && missing.length) scene += " Also in the picture: " + missing.map((c) => "the " + (c.role || "friend")).join(", ") + ".";
    return { scene, cast };
  }

  /** one pose sheet for the next pages without a picture → Studio splits it onto those pages */
  async function makeSheet(btn, quiet) {
    const st = STUDIO().ai, h = hero(), char = st.character();
    let pages = h.S.pages.filter((p) => p.style === "text").slice(0, SHEET_MAX);
    if (!pages.length && !h.S.pages.length) pages = st.basicPoses.map((text) => ({ text }));
    if (!pages.length) { if (!quiet) say(T("Every page has a picture ✅", "كل الصفحات فيها صور ✅")); return false; }
    if (!char) say(T("Tip: upload the kid's character first for the same face on every pose", "نصيحة: ارفع صورة الشخصية أولًا ليبقى الوجه نفسه"));
    const label = btn.textContent, set = (s) => (btn.textContent = "⏳ " + s);
    btn.disabled = true;
    try {
      set(T("Planning poses…", "نخطط الوضعيات…"));
      const poses = await posesFor(pages), n = poses.length, cols = Math.min(4, n), rows = Math.ceil(n / cols);
      const who = char ? `the ${h.kid} in the reference photo` : `a ${h.age}${h.kid}`;
      const prompt = [
        `Character sheet of ${who}: exactly ${n} separate full-body poses of the SAME ${h.kid}, arranged in a neat grid of ${rows} row${rows > 1 ? "s" : ""} and ${cols} columns, plain pure white background, generous white space between poses, nothing touching.`,
        char ? `Keep exactly the same face, hair, skin tone, eye color and outfit as the reference photo in every pose.` : "",
        `Poses, left to right, top to bottom:`,
        ...poses.map((p, i) => `${i + 1}. ${p}`),
        `Style: ${styleOf()}. Only the ${h.kid}, no other characters, no animals, no background scenery, no text, no numbers, no borders.`,
      ].filter(Boolean).join("\n");
      const blob = await AI().image({ kind: char ? "edit" : "draw", photo: char, prompt, fresh: true, w: cols * 384, h: rows * 512, onStep: set });
      await st.addSheet(asFile(blob, "ai-sheet.png"));
      return true;
    } catch (e) { say("⚠️ " + (e.message || e)); return false; }
    finally { btn.disabled = false; btn.textContent = label; }
  }

  /** 🖥️ all missing pages: one full scene per page, in order (about 1.5–2 min each) */
  let stopAll = false;
  async function makeAll(btn) {
    const S = STUDIO().state;
    if (!S.pages.length) return say(T("Press 📄 Make pages first", "اضغط 📄 اصنع الصفحات أولًا"));
    if (btn.dataset.running) { stopAll = true; btn.textContent = T("Stopping after this page…", "نتوقف بعد هذه الصفحة…"); return; }
    const todo = S.pages.filter((p) => p.style === "text");
    if (!todo.length) return say(T("Every page has a picture ✅", "كل الصفحات فيها صور ✅"));
    const label = btn.textContent;
    btn.dataset.running = "1"; stopAll = false;
    let done = 0;
    for (const p of todo) {
      if (stopAll || !S.pages.includes(p) || p.style !== "text") continue;
      const no = S.pages.indexOf(p) + 1;
      const card = document.querySelector(`[data-id="${p.id}"] .st-ai-make`) || btn;
      btn.textContent = T(`⏹ Stop · page ${no} (${done + 1}/${todo.length})`, `⏹ إيقاف · صفحة ${no} (${done + 1}/${todo.length})`);
      await makePage(card === btn ? document.createElement("button") : card, p.id);
      if (p.style !== "text") done++;
    }
    delete btn.dataset.running; btn.textContent = label;
    const left = S.pages.filter((p) => p.style === "text").length;
    say(left ? T(`${done} pages made · ${left} still without a picture`, `صنعنا ${done} صفحات · باقي ${left} بلا صور`) : T(`✅ ${done} pages made: every page has a picture`, `✅ صنعنا ${done} صفحات: كل الصفحات فيها صور`));
  }

  /** a picture for one page: a full scene with the hero, the character photo as reference */
  async function makePage(btn, id) {
    const st = STUDIO().ai, h = hero(), char = st.character(), p = h.S.pages.find((q) => q.id === id);
    if (!p) return;
    const label = btn.textContent, set = (s) => (btn.textContent = "⏳ " + s);
    btn.disabled = true;
    try {
      set(T("Reading the page…", "نقرأ الصفحة…"));
      const i = h.S.pages.indexOf(p), prev = i > 0 ? h.S.pages[i - 1].text : "";
      const plan = await sceneFor(p, prev), scene = plan.scene || stripRef(p.text).slice(0, 400);
      // reference pictures: 1 = hero (when uploaded), then the other characters on this page (max 3 in all)
      const others = plan.cast.filter((c) => c.photo).slice(0, char ? 2 : 3);
      const refs = [...(char ? [char] : []), ...others.map((c) => c.photo)];
      const who = [];
      if (char) who.push(`The ${h.kid} in picture 1 is the hero.`);
      others.forEach((c, k) => who.push(`The person in picture ${k + (char ? 2 : 1)} is ${c.role ? "the hero's " + c.role : "another main character"}${c.name ? " (" + shortName(c) + ")" : ""}${ageText(c) ? ", " + ageText(c) + ": draw them at that age and size next to the " + (h.age + h.kid).trim() : ""}.`));
      const prompt = [
        `Children's picture book illustration with a ${h.age}${h.kid} as the main character.`,
        ...who,
        refs.length ? `Keep exactly the same faces, hair, skin tones and outfits as the pictures, all drawn in the same book style. Each person appears once.` : "",
        `Scene: ${scene}`,
        `Style: ${styleOf()}. Full scene with a detailed fitting background, joyful, kid-friendly. No text, no letters, no speech bubbles, no borders, one single picture.`,
      ].filter(Boolean).join("\n");
      const blob = await AI().image({ kind: refs.length ? "edit" : "draw", photo: refs[0], photos: refs.slice(1), prompt, fresh: true, w: 1344, h: 960, onStep: set });
      await st.setPicture(id, asFile(blob, "ai-page.png"));
    } catch (e) { say("⚠️ " + (e.message || e)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }

  function drawDialog() {
    const st = STUDIO().ai, S = STUDIO().state;
    const SIZES = { wide: [1344, 1024], square: [1024, 1024], tall: [1024, 1344] };
    AI().dialog({
      title: T("🎨 Draw from words", "🎨 ارسم من الكلمات"),
      intro: T("Pictures, scenes or coloring pages. Write in English for best results.", "صور أو مشاهد أو صفحات تلوين. الكتابة بالإنجليزية تعطي نتيجة أفضل."),
      fields: [
        { id: "what", label: T("What to draw", "ماذا نرسم"), type: "textarea", value: "", rows: 3 },
        { id: "style", label: T("Style", "الأسلوب"), type: "select", value: S.artStyle, options: Object.entries(st.styles).map(([k, v]) => [k, v[0]]) },
        { id: "size", label: T("Shape", "الشكل"), type: "select", value: "wide", options: [["wide", T("Wide (page)", "عريض (صفحة)")], ["square", T("Square (post)", "مربع (منشور)")], ["tall", T("Tall (story/A4)", "طولي (ستوري/A4)")]] },
      ],
      runLabel: T("🎨 Draw", "🎨 ارسم"),
      run: (v, step) => {
        if (!v.what.trim()) throw new Error(T("Write what to draw", "اكتب ماذا نرسم"));
        const [wd, ht] = SIZES[v.size] || SIZES.wide;
        return AI().image({ kind: "draw", prompt: `${v.what.trim()}\nSTYLE: ${st.styles[v.style][1]}. Kid-friendly, high quality. No text, no letters, no watermark.`, w: wd, h: ht, onStep: step });
      },
      actions: [
        { label: T("📄 Put on next empty page", "📄 ضعها في أول صفحة فارغة"), onClick: async (blob, close) => {
          const p = S.pages.find((q) => q.style === "text");
          if (!p) return say(T("No empty page. Press 📄 Make pages first", "لا توجد صفحة فارغة. اضغط 📄 اصنع الصفحات أولًا"));
          await st.setPicture(p.id, asFile(blob, "ai-draw.png")); close();
        } },
        { label: T("⬇️ Download", "⬇️ تنزيل"), onClick: (blob) => download(blob, `toonari-${Date.now()}.png`) },
      ],
    });
  }
  function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ======================= Owner ======================= */
  const REPLY_SYSTEM = `You draft WhatsApp replies for the owner of ${BRAND}
Write 2 to 5 short lines, friendly and polite, at most 2 emoji. Answer the customer's message using only the facts given.
Never invent prices, dates, discounts or promises: if a fact is missing, say we will check and get back soon.
In Arabic use a warm, polite Jordanian tone. Return ONLY the message text.`;

  function replyDialog(o) {
    const c = o.contact || {}, wa = typeof ownerCustomerWa === "function" ? ownerCustomerWa(o) : "";
    const facts = [
      `Customer name: ${c.name || "-"}`,
      `Order #${String(o.id || "").slice(0, 6)} · status: ${o.status || "new"}`,
      `Item: ${(o.item && o.item.name) || "-"}${o.pkg ? " · package: " + o.pkg : ""} · copies: ${o.copies || 1}`,
      `Payment: ${o.pay || "-"} · ${o.region === "intl" ? "outside Jordan (" + (o.country || "") + ")" : "Jordan" + (c.city ? ", " + c.city : "")}`,
      o.type === "digital" ? "Type: digital PDF book" : "",
      o.request && o.request.name ? `Book for: ${o.request.name}${o.request.age ? ", age " + o.request.age : ""}` : "",
    ].filter(Boolean).join("\n");
    AI().dialog({
      title: T("✍️ Draft a reply", "✍️ اكتب ردًا"),
      intro: facts.split("\n")[1],
      fields: [
        { id: "msg", label: T("Customer's message (paste it)", "رسالة الزبون (الصقها)"), type: "textarea", value: "", rows: 3 },
        { id: "say", label: T("What I want to say (optional)", "ماذا أريد أن أقول (اختياري)"), value: "" },
        { id: "lang", label: T("Language", "اللغة"), type: "select", value: o.lang === "ar" ? "ar" : "en", options: [["ar", "العربية"], ["en", "English"]] },
      ],
      run: (v) => AI().chat({
        system: REPLY_SYSTEM, temp: 0.5,
        prompt: `Order facts:\n${facts}\n\nCustomer wrote: ${v.msg || "(no message: write a short status update)"}\n${v.say ? "Owner wants to say: " + v.say + "\n" : ""}Write the reply in ${v.lang === "ar" ? "Arabic" : "English"}.`,
      }),
      actions: wa ? [{ label: "💬 " + T("Open in WhatsApp", "افتح في واتساب"), onClick: (txt) => w.open(`https://wa.me/${wa}?text=${encodeURIComponent(txt)}`, "_blank", "noopener") }] : [],
    });
  }

  const POSTS_SYSTEM = `You write social media posts for ${BRAND}
Audience: parents in Jordan. Each post: a strong first line, 2 to 4 short lines, a call to action (order on WhatsApp / link in bio), then 5 to 8 hashtags.
Never invent prices, discounts or dates that are not given. Kid-safe and warm.
Separate posts with a line containing only ---. Return ONLY the posts.`;

  function postsDialog() {
    AI().dialog({
      title: T("📣 Write posts", "📣 اكتب منشورات"),
      fields: [
        { id: "topic", label: T("About (product, occasion, offer…)", "عن ماذا (منتج، مناسبة، عرض…)"), type: "textarea", value: "", rows: 2 },
        { id: "facts", label: T("Facts to include (price, dates…) optional", "معلومات لإضافتها (سعر، تاريخ…) اختياري"), value: "" },
        { id: "where", label: T("Platform", "المنصة"), type: "select", value: "instagram", options: [["instagram", "Instagram"], ["facebook", "Facebook"], ["tiktok", "TikTok"], ["youtube", "YouTube (title + description)"], ["whatsapp", "WhatsApp status"]] },
        { id: "lang", label: T("Language", "اللغة"), type: "select", value: "ar", options: [["ar", "العربية"], ["both", "العربية + English"], ["en", "English"]] },
        { id: "n", label: T("How many", "كم منشور"), type: "number", value: 3 },
      ],
      run: (v) => {
        if (!v.topic.trim()) throw new Error(T("Write what the posts are about", "اكتب موضوع المنشورات"));
        const lang = v.lang === "both" ? "Arabic first, then the same post in English" : v.lang === "ar" ? "Arabic" : "English";
        return AI().chat({ system: POSTS_SYSTEM, temp: 0.8, prompt: `Platform: ${v.where}\nTopic: ${v.topic}\n${v.facts ? "Facts: " + v.facts + "\n" : ""}Language: ${lang}\nWrite ${Math.max(1, Math.min(10, +v.n || 3))} different posts.` });
      },
    });
  }

  /** the 📣 Posts owner tab (owner.js asks for it) */
  w.ToonariAITab = {
    paint: () => `
      <section class="panel own-ai">
        <h3>📣 ${T("Posts and captions", "منشورات وتعليقات")}</h3>
        <p class="muted">${T("Made by the AI on this PC, free. Arabic first.", "يصنعها الذكاء الاصطناعي على هذا الجهاز مجانًا. العربية أولًا.")}</p>
        <p class="ai-t"><button type="button" class="cbtn cbtn-grape" id="own-ai-posts">✨ ${T("Write posts", "اكتب منشورات")}</button></p>
        <p class="muted own-ai-off">${T("The AI is off. Run start-ai.bat on this PC, open Toonari from http://localhost:5173, then press 🖥️ AI at the bottom.", "الذكاء الاصطناعي متوقف. شغّل start-ai.bat على هذا الجهاز، وافتح تونآري من http://localhost:5173، ثم اضغط 🖥️ AI في الأسفل.")}</p>
      </section>`,
    wire: (root) => { const b = root.querySelector("#own-ai-posts"); if (b) b.onclick = postsDialog; },
  };

  /* ======================= clicks ======================= */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("#st-ai-write, #st-ai-ideas, #st-ai-fix, #st-ai-sheet, #st-ai-all, #st-ai-draw, .st-ai-make, .own-ai-reply");
    if (!b || !AI()) return;
    e.preventDefault();
    if (b.id === "st-ai-write") storyDialog();
    else if (b.id === "st-ai-ideas") ideasDialog();
    else if (b.id === "st-ai-fix") fixDialog();
    else if (b.id === "st-ai-sheet") makeSheet(b);
    else if (b.id === "st-ai-all") makeAll(b);
    else if (b.id === "st-ai-draw") drawDialog();
    else if (b.classList.contains("st-ai-make")) { const card = b.closest("[data-id]"); if (card) makePage(b, card.dataset.id); }
    else if (b.classList.contains("own-ai-reply")) {
      const card = b.closest("[data-id]"), o = card && typeof ownerOrders !== "undefined" && ownerOrders.find((x) => String(x.id) === card.dataset.id);
      if (o) replyDialog(o);
    }
  });
})(window);
