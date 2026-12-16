/* =========================================================
   Toonari – share + referral.
   - "Share Toonari": Web Share API, else WhatsApp / Facebook / copy link.
   - A signed-in user's link carries ?ref=<first 8 chars of uid>.
   - A visitor who arrives with ?ref= gets it saved in
     localStorage["toonari-ref"] = {"ref":"abcd1234","ts":<ms>}
     (first ref wins, kept 60 days). The order page reads it:
     Toonari.referral.get() -> "abcd1234" | null
   ========================================================= */
(function shareFeature() {
  const T = (window.Toonari = window.Toonari || {});
  const REF_KEY = "toonari-ref";
  const REF_DAYS = 60;
  const REF_RE = /^[A-Za-z0-9_-]{4,40}$/;
  const tt = (s) => (typeof t === "function" ? t(s) : s);
  const track = (method) => { try { T.backend.analytics.track("share", { method }); } catch (e) {} };
  const user = () => (T.backend && T.backend.auth && T.backend.auth.user) || null;
  const myRef = () => { const u = user(); return u && u.uid ? String(u.uid).slice(0, 8) : null; };

  /* ---------- referral: remember who sent this visitor ---------- */
  function readRef() {
    try {
      const o = JSON.parse(localStorage.getItem(REF_KEY) || "null");
      if (!o || !REF_RE.test(o.ref || "") || !(o.ts > 0)) return null;
      if (Date.now() - o.ts > REF_DAYS * 864e5) { localStorage.removeItem(REF_KEY); return null; }
      return o;
    } catch (e) { return null; }
  }
  function captureRef() {
    let url;
    try { url = new URL(location.href); } catch (e) { return; }
    const ref = url.searchParams.get("ref");
    if (ref !== null) {
      // keep the address clean (one canonical URL), keep the #view
      url.searchParams.delete("ref");
      try { history.replaceState(history.state, "", url.pathname + url.search + url.hash); } catch (e) {}
    }
    readRef(); // drops an expired one
    if (!ref || !REF_RE.test(ref) || ref === myRef()) return;
    if (readRef()) return; // first ref wins
    try { localStorage.setItem(REF_KEY, JSON.stringify({ ref, ts: Date.now() })); } catch (e) {}
  }
  captureRef();
  // we only learn who the visitor is after sign-in: never keep your own ref
  if (T.backend && T.backend.auth) {
    T.backend.auth.onChange((u) => {
      const o = readRef();
      if (u && o && o.ref === String(u.uid).slice(0, 8)) localStorage.removeItem(REF_KEY);
    });
  }
  T.referral = { get: () => { const o = readRef(); return o ? o.ref : null; } };

  /* ---------- the link to share ---------- */
  function shareUrl() {
    const canon = document.querySelector('link[rel="canonical"]');
    const base = (canon && canon.href) || location.origin + location.pathname;
    const r = myRef();
    return r ? base + (base.includes("?") ? "&" : "?") + "ref=" + encodeURIComponent(r) : base;
  }
  const shareText = () => tt("Make story books and coloring pages with your kid on Toonari. Free to try!");

  function copyLink(btn) {
    const url = shareUrl();
    const done = () => {
      track("copy");
      if (typeof toast === "function") toast("🔗 " + tt("Link copied"));
      if (btn) { const old = btn.textContent; btn.textContent = "✅ " + tt("Link copied"); setTimeout(() => { btn.textContent = old; }, 1800); }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done, () => { prompt(tt("Copy this link"), url); track("copy"); });
    } else {
      prompt(tt("Copy this link"), url);
      track("copy");
    }
  }
  function openOut(method) {
    const url = shareUrl();
    const href = method === "whatsapp"
      ? "https://wa.me/?text=" + encodeURIComponent(shareText() + " " + url)
      : "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url);
    window.open(href, "_blank", "noopener");
    track(method);
  }

  /** Buttons: WhatsApp, Facebook, Copy link. */
  function fallbackButtons() {
    const row = document.createElement("div");
    row.className = "share-row";
    row.innerHTML = `
      <button type="button" class="cbtn share-wa" data-share="whatsapp">💬 <span>WhatsApp</span></button>
      <button type="button" class="cbtn share-fb" data-share="facebook">👍 <span>Facebook</span></button>
      <button type="button" class="cbtn cbtn-white share-copy" data-share="copy">🔗 <span>Copy link</span></button>`;
    row.addEventListener("click", (e) => {
      const b = e.target.closest("[data-share]");
      if (!b) return;
      if (b.dataset.share === "copy") copyLink(b);
      else openOut(b.dataset.share);
    });
    return row;
  }

  /* ---------- small dialog when the device has no share sheet ---------- */
  let modal = null;
  function showModal() {
    if (!modal) {
      modal = document.createElement("div");
      modal.className = "modal hidden no-print share-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "share-modal-title");
      modal.innerHTML = `
        <div class="modal-box share-box">
          <button type="button" class="modal-close" aria-label="Close">✖</button>
          <h2 id="share-modal-title">Share Toonari</h2>
          <p class="muted">Know a family who would love it? Send them the link.</p>`;
      modal.querySelector(".share-box").appendChild(fallbackButtons());
      const close = () => modal.classList.add("hidden");
      modal.querySelector(".modal-close").onclick = close;
      modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
      document.body.appendChild(modal);
    }
    modal.classList.remove("hidden");
    modal.querySelector(".modal-close").focus();
  }

  async function share() {
    const data = { title: "Toonari", text: shareText(), url: shareUrl() };
    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      try { await navigator.share(data); track("native"); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    showModal();
  }
  T.share = share;

  /* ---------- wire the buttons ---------- */
  const menuBtn = document.getElementById("account-share");
  if (menuBtn) menuBtn.onclick = () => {
    const menu = document.getElementById("account-menu");
    if (menu) menu.classList.add("hidden");
    share();
  };
  const card = document.getElementById("hm-share");
  if (card) {
    const main = card.querySelector("#hm-share-btn");
    if (main) main.onclick = share;
    const slot = card.querySelector(".hm-share-links");
    if (slot) slot.appendChild(fallbackButtons());
  }
})();
