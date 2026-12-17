/* =========================================================
   Toonari – sample flip-book on the home page (#hm-sample).
   Pages are JPGs made once in the Studio: samples/book/{en|ar}-{i}.jpg
   (cover, dedication, 6 story pages, end page). Language follows <html lang>.
   ========================================================= */
(function () {
  const root = document.getElementById("hm-sample");
  if (!root) return;
  const COUNT = 9, V = "1";
  const isAr = () => document.documentElement.lang === "ar";
  const src = (i) => `samples/book/${isAr() ? "ar" : "en"}-${i}.jpg?v=${V}`;
  let at = 0, busy = false, want = null;

  function paint() {
    const A = isAr();
    root.innerHTML = `
      <h2 class="hm-h2 rv in">${A ? "قلّب كتابًا حقيقيًا من تونآري" : "Flip through a real Toonari book"}</h2>
      <p class="hm-sub">${A ? "هكذا يبدو كتاب طفلك: هو البطل في كل صفحة." : "This is what your kid's book looks like: they are the hero on every page."}</p>
      <div class="sb-stage">
        <button type="button" class="sb-btn sb-prev" aria-label="${A ? "الصفحة السابقة" : "Previous page"}">${A ? "›" : "‹"}</button>
        <div class="sb-book"><img class="sb-page" alt="" width="620" height="877" decoding="async" loading="lazy" src="${src(at)}" /></div>
        <button type="button" class="sb-btn sb-next" aria-label="${A ? "الصفحة التالية" : "Next page"}">${A ? "‹" : "›"}</button>
      </div>
      <div class="sb-dots" role="tablist">${Array.from({ length: COUNT }, (_, i) => `<button type="button" class="sb-dot${i === at ? " on" : ""}" aria-label="${i + 1}"></button>`).join("")}</div>
      <div class="hm-center"><a href="#book" class="cbtn cbtn-sun">✨ ${A ? "اطلب كتابًا مثله لطفلك" : "Order a book like this for your kid"}</a></div>
      <p class="sb-note muted small">${A ? "نموذج من استوديو تونآري. كتابك يُرسم من صور طفلك." : "A sample from the Toonari Studio. Your book is drawn from your kid's photos."}</p>`;
    root.querySelector(".sb-prev").onclick = () => go(at - 1);
    root.querySelector(".sb-next").onclick = () => go(at + 1);
    root.querySelector(".sb-book").onclick = (e) => {
      const r = e.currentTarget.getBoundingClientRect(), left = e.clientX < r.left + r.width / 2;
      go(at + ((left !== isAr()) ? -1 : 1)); // tap the right half = next (left half in Arabic)
    };
    root.querySelectorAll(".sb-dot").forEach((d, i) => (d.onclick = () => go(i)));
    let x0 = null;
    const book = root.querySelector(".sb-book");
    book.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    book.addEventListener("touchend", (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) go(at + ((dx < 0) !== isAr() ? 1 : -1));
    });
  }

  function go(n) {
    n = (n + COUNT) % COUNT;
    if (busy) { want = n; return; } // a fast second tap waits its turn
    if (n === at) return;
    busy = true;
    const img = root.querySelector(".sb-page"), fwd = n > at;
    const pre = new Image(); pre.src = src(n);
    img.className = "sb-page " + (fwd ? "sb-out-f" : "sb-out-b");
    setTimeout(async () => {
      try { await Promise.race([pre.decode(), new Promise((r) => setTimeout(r, 1500))]); } catch { /* show anyway */ }
      img.src = pre.src;
      img.className = "sb-page " + (fwd ? "sb-in-f" : "sb-in-b");
      void img.offsetWidth; // apply the start angle, then turn in
      setTimeout(() => { img.className = "sb-page"; }, 20);
      at = n;
      root.querySelectorAll(".sb-dot").forEach((d, i) => d.classList.toggle("on", i === at));
      new Image().src = src((at + 1) % COUNT); // next page ready
      setTimeout(() => { busy = false; if (want != null) { const w = want; want = null; go(w); } }, 260);
    }, 230);
    if (window.Toonari && Toonari.backend) Toonari.backend.analytics.track("sample_flip", { page: n });
  }

  paint();
  // load every page once the book is near the screen, so turning is instant
  const loaded = {};
  new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting) || loaded[isAr()]) return;
    loaded[isAr()] = true;
    for (let i = 1; i < COUNT; i++) new Image().src = src(i);
  }, { rootMargin: "400px" }).observe(root);
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();
