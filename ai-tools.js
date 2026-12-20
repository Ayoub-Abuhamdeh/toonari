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
  // what a good picture book does (shared by the local writer and the ChatGPT prompt)
  const STORY_RULES = `How to write it:
- Shape: page 1 shows the hero and a wish or a small problem. The middle pages are 2 or 3 tries or adventure steps that build up. One page is the turning point. The last page is a warm, happy ending that echoes the first page.
- Every page is a different moment with something to see: change the place, the action or who is there, so each page makes a different picture.
- The hero solves the problem (friends and family can help); not magic alone, not an adult doing it.
- Every named character does something that matters to the story.
- Short sentences, simple everyday words, actions and feelings. A small repeated phrase or sound that kids can say along is welcome.
- Kind and safe: no violence, nothing scary, no romance, no brands, no real people.
- Arabic: simple Modern Standard Arabic, correct gender and number agreement, no rare words, no tashkeel.`;
  const STORY_SYSTEM = `You are an award-winning children's picture-book author writing for ${BRAND}
${STORY_RULES}
Return ONLY the story paragraphs, one paragraph per page, separated by one blank line. No title, no numbers, no notes, no markdown.`;
  /** sentence length by age: little kids get less text per page */
  const perPage = (age) => { const a = parseInt(age, 10); return !a ? "1 to 3 short sentences" : a <= 4 ? "1 or 2 very short sentences (max 15 words)" : a <= 7 ? "2 or 3 short sentences (max 30 words)" : "3 or 4 sentences (max 45 words)"; };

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
      run: (v, step) => writeStory(v, step),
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
        ideas = await getIdeas(v);
        return ideas.map((x, i) => `${i + 1}. ${x.title}\n${x.idea}`).join("\n\n");
      },
      actions: [1, 2, 3].map((n) => ({ label: T(`✍️ Write idea ${n}`, `✍️ اكتب الفكرة ${n}`), onClick: (_, close) => {
        const x = ideas[n - 1];
        if (!x) return say(T("Press 💡 first", "اضغط 💡 أولًا"));
        close(); storyDialog(`${x.title}: ${x.idea}`);
      } })),
    });
  }

  /** ✨ the story text (no dialog): {name, age, hero, lang, pages, idea, model} */
  /** the model that writes Arabic best on this PC: ALLaM if installed (tested: far better Arabic than Qwen), else the normal one */
  /** planner + English writer: the bigger Qwen when installed (tested Dec 2026: clearly better shape and prose, ~4 min vs 25 s), else the normal text model */
  const planModel = () => (AI().state.models || []).find((m) => /^qwen3:14b/.test(m)) || "";
  const arabicModel = () => (AI().state.models || []).find((m) => /allam/i.test(m)) || "";
  const SAFE = "Kind and safe: no violence, nothing scary, no romance, no brands, no real people. Small children never use knives, scissors, the stove or fire, and are never alone outside.";
  let lastOutline = null; // the page plan of the last story written (ai-book uses it for scenes)

  /**
   * ✨ the story (no dialog), in two steps like a real author:
   * 1. plan the book in English: title, refrain, and one beat per page (where, what happens, feeling)
   * 2. write the pages from that plan, in the book's language (Arabic: the Arabic model when installed)
   * v: {name, age, hero, lang, pages, idea, model}
   */
  async function writeStory(v, step = () => {}) {
    const S = STUDIO().state;
    await castLoad();
    const n = Math.max(3, Math.min(MAX_PAGES, +v.pages || 8)), lang = v.lang || S.lang, age = v.age || S.age;
    const kid = v.hero || (S.girl ? "girl" : "boy");
    const big = !!planModel() && !v.model;
    const steps = lang === "ar" ? 3 : 2;
    step(T(`1/${steps} Planning the book…${big ? " (bigger model, about 2 min)" : ""}`, `1/${steps} نخطط الكتاب…${big ? " (النموذج الأكبر، حوالي دقيقتين)" : ""}`));
    const plan = JSON.parse(await AI().chat({
      temp: 0.8, json: true, model: v.model || planModel(),
      system: `You are an award-winning children's picture-book author and editor. You plan picture books page by page. Reply in JSON only.`,
      prompt: [
        `Plan a picture book of exactly ${n} pages.`,
        `Hero: ${(lang === "ar" && S.name) || v.name || "the child"}, a ${age ? age + "-year-old" : "young"} ${kid}.`,
        castNamed().length ? `Other characters who must all play a part: ${castNamed().map((c) => `${nameIn(c, "en")}${castDesc(c) ? " (" + castDesc(c) + ")" : ""}`).join(", ")}.` : "",
        S.theme && S.theme !== "own" ? `Theme: ${S.theme}.` : "",
        `Idea: ${v.idea || "a happy everyday adventure"}`,
        `Picture-book shape: page 1 = the hero and a clear wish or small problem; the middle pages = tries that build up, each with a small funny setback; page ${n - 1} = the turning point where the hero has the idea that works (others can help); page ${n} = the payoff: the wish comes true and we SEE it (who it was for reacts), echoing page 1.`,
        "Every page must be a different picture: a different place, action or moment, with something clear to see.",
        SAFE,
        "Every character in the idea must appear on at least one page, and anyone the surprise or wish is for must be in the ending.",
        "Give a short catchy title, a refrain (2 to 5 words kids can shout, used on 3 or 4 pages only: page 1, one or two middle pages, and the last page), and for each page: where, what happens (who does one visible action), and the feeling. Fill every field.",
        `Reply exactly: {"title": "...", "refrain": "...", "pages": [{"where": "...", "happens": "...", "feeling": "..."}]} with ${n} items.`,
      ].filter(Boolean).join("\n"),
    }));
    lastOutline = { project: S.projectId, title: plan.title || "", pages: plan.pages || [] };
    const planText = JSON.stringify(plan);
    // the English writer always works from the plan (for Arabic books too: tested Dec 2026, an Arabic retelling of
    // a good English story reads far better than Arabic written straight from the plan)
    const enNames = [(lang === "ar" && S.name) || v.name, ...castNamed().map((c) => nameIn(c, "en"))].filter(Boolean).join(", ");
    const writeLang = lang === "ar" ? "en" : lang;
    step(T(`2/${lang === "ar" ? 3 : 2} Writing the pages…${big ? " (about 2 min)" : ""}`, `2/${lang === "ar" ? 3 : 2} نكتب الصفحات…${big ? " (حوالي دقيقتين)" : ""}`));
    const book = JSON.parse(await AI().chat({
      temp: 0.75, json: true, model: v.model || planModel(),
      system: "You are an award-winning children's picture-book author. Reply in JSON only.",
      prompt: [
        `Write the text of this picture book in ${langName(writeLang)}, one entry per page, following the plan exactly (same events, same order).`,
        `Each page: ${perPage(age)}.`,
        "Write like a classic picture book read aloud: past tense, lively verbs, a sound word (Splash! Oops!) or a little joke now and then, one short line of dialogue on some pages. Vary sentence length and join ideas with and, but, so, until, so it reads smoothly, not choppy. SHOW feelings through actions and faces (she stomped, he giggled, her eyes shone); never write \"she felt ...\".",
        SAFE + " Do not add any of these, even as a detail (no scissors in hand, no cooking at the stove).",
        `Use the names often (${enNames}). Put the refrain only on the pages the plan meant for it (3 or 4 pages, always the last one), never on every page.`,
        "Plan:", planText,
        `Reply exactly: {"title": "...", "pages": ["...", "..."]} with ${n} items.`,
      ].join("\n"),
    }));
    let pages = (book.pages || []).map((x) => stripRef(typeof x === "string" ? x : x.text || "")).filter(Boolean);
    let title = stripRef(book.title || "");
    if (lang === "ar") {
      step(T(`3/3 Retelling it in Arabic…${arabicModel() ? " (ALLaM)" : ""}`, `3/3 نعيد كتابتها بالعربية…${arabicModel() ? " (ALLaM)" : ""}`));
      const arNames = [v.name, ...castNamed().map((c) => nameIn(c, "ar"))].filter(Boolean).join("، ");
      const ar = await AI().chat({
        temp: 0.5, model: arabicModel() || v.model || planModel(),
        system: "أنت كاتبة قصص أطفال مصورة حائزة على جوائز، تكتبين بالعربية الفصحى البسيطة الجميلة للأطفال.",
        prompt: [
          "أعيدي كتابة هذه القصة المصورة بالعربية الفصحى البسيطة للأطفال، صفحة بصفحة، بأسلوب كاتبة عربية لا مترجمة.",
          "القصة (بالإنجليزية):",
          pages.map((x, k) => `${k + 1}. ${x}`).join("\n"),
          "",
          "القواعد:",
          `- لطفل عمره ${age || 5} سنوات: ${perPageAr(age)} في كل صفحة.`,
          "- كل الأفعال بالماضي، وابدئي الجمل بالفعل (حملت، ركض، قفزت) لا بالاسم.",
          "- لا ترجمة حرفية: استخدمي التعبير العربي الطبيعي (حوض الزهور لا سرير الزهور). كلمات الصوت عربية (طاخ، بوم، أوه) لا إنجليزية.",
          "- أفعال حيّة، وكلمة صوت أحيانًا، وحوار قصير أحيانًا.",
          "- أظهري المشاعر بالأفعال والوجوه (ضحك، قفزت، لمعت عيناها). لا تستخدمي كلمة \"شعر\" أو \"شعرت\".",
          `- الأسماء بالعربية تمامًا: ${arNames}. لا كلمات إنجليزية ولا تشكيل. راعي المثنى والتذكير والتأنيث.`,
          "- اجعلي اللازمة بالعربية قصيرة وجميلة، في الصفحات نفسها.",
          "- قصة آمنة: الأطفال الصغار لا يستخدمون المقص أو السكين أو الموقد أو النار.",
          "",
          `اكتبي أولًا سطر العنوان هكذا: العنوان: ...`,
          `ثم ${pages.length} أسطر مرقمة، سطر لكل صفحة: 1. ... إلى ${pages.length}. ...`,
        ].join("\n"),
      });
      const parsed = parseNumbered(ar, pages.length);
      if (parsed.pages.length) { pages = parsed.pages; title = parsed.title || ""; }
    }
    if (title) { lastOutline.title = title; setTitle(title); }
    return pages.join("\n\n");
  }
  /** "العنوان: …" + "1. …" lines → {title, pages}; ignores any chatty line before them */
  function parseNumbered(txt, n) {
    const lines = String(txt || "").replace(/\r/g, "").split("\n").map((x) => x.trim()).filter(Boolean);
    let title = "";
    const pages = [];
    for (const l of lines) {
      const tm = l.match(/^(?:\*\*)?(?:العنوان|Title)\s*[:：]\s*(.+?)(?:\*\*)?$/i);
      if (tm && !pages.length) { title = stripRef(tm[1]).replace(/\*+/g, "").replace(/^["«]|["»]$/g, "").trim(); continue; }
      const m = l.match(/^(?:\*\*)?([0-9٠-٩]+)\s*[.)\-–:]\s*(?:\*\*)?\s*(.+)$/);
      if (m) pages.push(stripRef(m[2]).replace(/\*+/g, ""));
    }
    return { title, pages: pages.slice(0, n) };
  }
  const perPageAr = (age) => { const a = parseInt(age, 10); return !a ? "من جملة إلى ثلاث جمل قصيرة" : a <= 4 ? "جملة أو جملتان قصيرتان جدًا (15 كلمة على الأكثر)" : a <= 7 ? "جملتان أو ثلاث جمل قصيرة (30 كلمة على الأكثر)" : "ثلاث أو أربع جمل (45 كلمة على الأكثر)"; };
  /** put the story's title on the cover, unless the owner typed their own */
  function setTitle(title) {
    const el = document.getElementById("st-title"), S = STUDIO().state;
    if (!title || S.titleCustom) return;
    S.title = title; if (el) el.value = title;
    STUDIO().ai.save();
  }
  /** 💡 3 ideas (no dialog): {about, lang} → [{title, idea}] */
  async function getIdeas(v) {
    const S = STUDIO().state;
    await castLoad();
    const name = String(S.name || "").trim() || "the hero";
    const out = await AI().chat({
      temp: 0.9, json: true,
      system: `You invent short picture-book story ideas for ${BRAND}\nKid-safe, warm, simple, each idea fits in ${MAX_PAGES} pages or fewer. Reply in JSON only.`,
      prompt: `Hero: ${name}, a ${S.age ? S.age + "-year-old " : ""}${S.girl ? "girl" : "boy"}.\n${castLine() ? `Other characters who must all play a part: ${castLine()}.\n` : ""}${v.about ? `Include: ${v.about}\n` : ""}Write 3 different story ideas in ${(v.lang || S.lang) === "ar" ? "Arabic" : "English"}. Each: a short title and 2 sentences (the problem or adventure, and the happy ending), using the characters' names.\nReply exactly: {"ideas": [{"title": "...", "idea": "..."}, {"title": "...", "idea": "..."}, {"title": "...", "idea": "..."}]}`,
    });
    const ideas = (JSON.parse(out).ideas || []).slice(0, 3).map((x) => ({ title: stripRef(x.title), idea: stripRef(x.idea) })).filter((x) => x.idea);
    if (!ideas.length) throw new Error(T("No ideas came back, press again", "لم تصل أفكار، اضغط مرة أخرى"));
    return ideas;
  }

  /** story prompt for ChatGPT / Gemini (Other tools mode): same rules as the local writer */
  async function copyStoryPrompt() {
    const S = STUDIO().state;
    await castLoad();
    const name = (S.lang === "ar" && String(S.nameAr || "").trim()) || String(S.name || "").trim() || "the child";
    const idea = String(S.charNotes || "").trim() || (String(S.story || "").trim().length < 300 ? String(S.story || "").trim() : "");
    const txt = [
      `Write a children's picture-book story in ${langName(S.lang)}.`,
      `Hero: ${name}, a ${S.age ? S.age + "-year-old" : "young"} ${S.girl ? "girl" : "boy"}. Use the name often.`,
      castLine() ? `Other characters who must all appear by name: ${castLine()}.` : "",
      S.theme && S.theme !== "own" ? `Theme: ${S.theme}.` : "",
      idea ? `Idea: ${idea}` : "",
      "",
      STORY_RULES,
      `Exactly 8 paragraphs (pages). Each page: ${perPage(S.age)}.`,
      "Return ONLY the paragraphs, separated by one empty line. No title, no numbers.",
    ].filter(Boolean).join("\n").replace("\nHow to write it:", "\n\nHow to write it:").replace(S.lang === "ar" ? "@@" : /\n- Arabic:[^\n]*/, "");
    try { await navigator.clipboard.writeText(txt); say(T("Story prompt copied: paste it in ChatGPT or Gemini", "نسخنا أمر القصة: الصقه في ChatGPT أو Gemini")); }
    catch { AI() ? AI().dialog({ title: T("Story prompt", "أمر القصة"), run: async () => txt, runLabel: T("Show", "اعرض") }) : alert(txt); }
  }

  /** 💎 final polish with the bigger model (qwen3:14b): slower, better Arabic */
  const BIG_MODEL = "qwen3:14b";
  function polishDialog() {
    const txt = document.getElementById("st-story").value.trim();
    if (!txt) return say(T("Paste or write the story first 📝", "الصق القصة أو اكتبها أولًا 📝"));
    const have = (AI().state.models || []).some((m) => m.startsWith(BIG_MODEL));
    AI().dialog({
      title: T("💎 Final polish", "💎 اللمسة الأخيرة"),
      intro: have ? T("Uses the bigger model (qwen3:14b): about 2–4 minutes. Best for the last version.", "يستخدم النموذج الأكبر (qwen3:14b): حوالي 2–4 دقائق. للأفضل في النسخة الأخيرة.")
        : T("The bigger model is not installed yet. In a terminal run: ollama pull qwen3:14b (9 GB), then press again.", "النموذج الأكبر غير مثبّت. في الطرفية شغّل: ollama pull qwen3:14b (9 جيجا) ثم اضغط مرة أخرى."),
      fields: [{ id: "how", label: T("Anything special? (optional)", "أي طلب خاص؟ (اختياري)"), value: "" }],
      runLabel: T("💎 Polish it", "💎 حسّنها"),
      run: (v) => AI().chat({
        temp: 0.3, model: BIG_MODEL,
        system: "You are an expert children's book editor and a native speaker of the story's language. Make the text beautiful, correct and natural for young kids (perfect grammar, gender agreement, simple vivid words). Keep the same language, story, names and the same number of paragraphs (one blank line between them). Return ONLY the text.",
        prompt: (v.how ? `Also: ${v.how}\n\n` : "") + txt,
      }).then(tidyStory),
      actions: [{ label: T("📥 Replace the story", "📥 استبدل القصة"), onClick: (t, close) => { STUDIO().ai.setStory(t); close(); say(T("💎 Story polished", "💎 تم تحسين القصة")); } }],
    });
  }

  /** one blank line between paragraphs, no numbering */
  const tidyStory = (t) => {
    const s = String(t || "").trim();
    // no blank lines at all → every line is a page
    const parts = /\n\s*\n/.test(s) ? s.split(/\n\s*\n|\n(?=\s*\d+[.)-]\s)/) : s.split(/\n+/);
    return parts.map((p) => p.replace(/^\s*(\d+[.)-]|[-*•])\s*/, "").replace(/\s*\n\s*/g, " ").trim()).filter(Boolean).join("\n\n");
  };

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
      db.transaction("cast", "readwrite").objectStore("cast").put({ id: castKey, list: cast.map(({ id, name, role, age, looks, photo }) => ({ id, name, role, age, looks, photo })) });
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
            ${c.photo ? "" : `<input type="text" class="st-cast-looks" maxlength="140" dir="auto" placeholder="${T("Looks (no photo): e.g. short curly black hair, blue striped T-shirt", "الشكل (بلا صورة): مثلًا شعر أسود مجعد قصير، قميص أزرق مخطط")}" value="${esc(c.looks)}" />`}
            <label class="st-cast-agebox"><span class="muted">${T("Age", "العمر")}</span><input type="number" class="st-cast-age" min="0" max="99" inputmode="numeric" placeholder="${T("e.g. 3", "مثلًا 3")}" value="${esc(c.age)}" /></label>
          </div>
          <button type="button" class="icon-btn st-cast-del" title="${T("Remove", "احذف")}">🗑️</button>
          ${c.url ? `<button type="button" class="icon-btn st-cast-copy" title="${T("Copy picture (to paste in ChatGPT / Gemini)", "انسخ الصورة (للصق في ChatGPT / Gemini)")}">📋</button>` : ""}
        </div>`).join("")}
      ${cast.length < CAST_MAX ? `<button type="button" class="st-char-card st-cast-add"><span class="st-char-no">${cast.length + 2}</span><b>➕ ${T("Add a character", "أضف شخصية")}</b><span class="muted">${T("Brother, mom, a friend… A photo is best; without one, describe their looks. Write their name in the story and they appear in its pictures.", "أخ، أم، صديق… الصورة أفضل؛ وبدونها اكتب شكله. اكتب اسمه في القصة فيظهر في صورها.")}</span></button>` : ""}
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
    if (e.target.closest(".st-cast-add")) { // photo is optional: add the card now, the photo box is on it
      cast.push({ id: "c" + Date.now().toString(36), name: "", role: "", age: "", looks: "", photo: null, url: "" });
      castSave(); paintCast(box).then(() => { const n = box.querySelectorAll(".st-cast-item .st-cast-name"); if (n.length) n[n.length - 1].focus(); });
    }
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
    if (e.target.classList.contains("st-cast-looks")) c.looks = e.target.value.trim();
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
  /** the spelling of a name for one language: "Omar / عمر" → "عمر" in Arabic, "Omar" otherwise */
  const nameIn = (c, lang) => { const parts = String(c.name || "").split(/[\/,،|]/).map((x) => x.trim()).filter(Boolean), ar = parts.find((x) => /[\u0600-\u06FF]/.test(x)), lat = parts.find((x) => !/[\u0600-\u06FF]/.test(x)); return (lang === "ar" ? ar : lat) || parts[0] || ""; };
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

  /* ---------- shared with ai-book.js (plan, queue, cover, families, whole book) ---------- */
  w.ToonariAIKit = {
    T, say, asFile, BRAND, MAX_PAGES, stripRef, norm, hero, styleOf,
    castLoad, castNamed: () => castNamed(), castDesc, shortName, ageText, onPage, sceneFor,
    castSnapshot: () => cast.map(({ name, role, age, looks, photo }) => ({ name, role, age, looks, photo })),
    castSetLooks: async (c, looks) => { c.looks = looks; await castSave(); },
    lastOutline: () => lastOutline,
    castReplace: async (list) => { await castLoad(); cast.forEach((c) => c.url && URL.revokeObjectURL(c.url)); cast = list.slice(0, CAST_MAX).map((c, k) => ({ id: "c" + Date.now().toString(36) + k, name: c.name || "", role: c.role || "", age: c.age || "", looks: c.looks || "", photo: c.photo || null, url: c.photo ? URL.createObjectURL(c.photo) : "" })); await castSave(); const box = document.getElementById("st-ai-cast"); if (box) await paintCast(box); },
    writeStory, getIdeas,
  };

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
    const b = e.target.closest("#st-copy-story-prompt, #st-ai-write, #st-ai-ideas, #st-ai-fix, #st-ai-polish, #st-ai-sheet, #st-ai-draw, .own-ai-reply");
    if (b && b.id === "st-copy-story-prompt") { e.preventDefault(); copyStoryPrompt(); return; }
    if (!b || !AI()) return;
    e.preventDefault();
    if (b.id === "st-ai-write") storyDialog();
    else if (b.id === "st-ai-ideas") ideasDialog();
    else if (b.id === "st-ai-fix") fixDialog();
    else if (b.id === "st-ai-polish") polishDialog();
    else if (b.id === "st-ai-sheet") makeSheet(b);
    else if (b.id === "st-ai-draw") drawDialog();
    else if (b.classList.contains("own-ai-reply")) {
      const card = b.closest("[data-id]"), o = card && typeof ownerOrders !== "undefined" && ownerOrders.find((x) => String(x.id) === card.dataset.id);
      if (o) replyDialog(o);
    }
  });
})(window);
