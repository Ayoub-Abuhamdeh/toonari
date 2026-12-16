/* =========================================================
   Toonari – sign-in gate.
   Home is open to everyone; every other view needs an account.
   app.js route() asks Toonari.gate.allow(view) before showing
   a view. Also draws the header account button.
   Loaded after backend/*, before app.js.
   ========================================================= */
(function () {
  const T = window.Toonari;
  const B = T.backend;
  const OPEN_VIEWS = ["home"];
  const el = (id) => document.getElementById(id);
  const say = (s) => (typeof tr === "function" ? tr(s) : s);

  let state = "checking"; // checking | out | verify | syncing | in
  let mode = "signin";    // signin | signup
  let wanted = null;      // view the user tried to open

  const gate = {
    /** called by route(): true = show the view, false = login screen is shown instead */
    allow(view) {
      if (OPEN_VIEWS.includes(view)) return true;
      if (state === "in") return true;
      if (view !== "login") wanted = view;
      paint();
      B.analytics.track("gate_shown", { view });
      return false;
    },
    get state() { return state; },
  };
  T.gate = gate;

  /* ---------------- auth flow ---------------- */
  B.start().catch(() => { state = "out"; paint(); showError("unavailable"); });
  B.auth.onChange(async (user) => {
    if (!user) {
      // signed out (or never signed in). Leftover data of a past account is wiped.
      const m = (() => { try { return JSON.parse(localStorage.getItem("toonari-sync-meta")); } catch { return null; } })();
      if (m && m.uid) { await TStore.wipe(); location.reload(); return; }
      state = "out"; paint(); rerouteIfNeeded(); return;
    }
    // email + password accounts must confirm their email first (Google ones already are)
    if (user.provider === "password" && !user.emailVerified) {
      state = "verify";
      el("auth-verify-email").textContent = user.email;
      paint(); rerouteIfNeeded(); return;
    }
    const firstAnswer = state === "checking";
    state = "syncing"; paint();
    try {
      const { changed, moved } = await TStore.sync(user);
      if (moved) sessionStorage.setItem("toonari-moved", "1");
      // feature files read their saved data at page load, so reload when it changed
      if (changed && !sessionStorage.getItem("toonari-synced-reload")) {
        sessionStorage.setItem("toonari-synced-reload", "1");
        location.reload();
        return;
      }
    } catch (e) {
      B.errors.report(e, "sync on sign-in"); // keep going with local copy
    }
    sessionStorage.removeItem("toonari-synced-reload");
    state = "in"; paint();
    if (sessionStorage.getItem("toonari-moved")) {
      sessionStorage.removeItem("toonari-moved");
      setTimeout(() => typeof toast === "function" && toast(say("Your books are now saved in your account.")), 600);
    }
    if (!firstAnswer || isLoginShown()) rerouteIfNeeded(true);
  });

  const isLoginShown = () => !el("view-login").classList.contains("hidden");
  function rerouteIfNeeded(afterLogin) {
    if (typeof route !== "function") return;
    if (afterLogin && (location.hash === "#login" || !location.hash)) { location.hash = wanted ? "#" + wanted : "#mybooks"; return; }
    if (isLoginShown() || location.hash === "#login") route();
  }

  /* ---------------- login screen ---------------- */
  function paint() {
    const checking = state === "checking" || state === "syncing";
    el("auth-checking").classList.toggle("hidden", !checking);
    el("auth-checking-text").textContent = say(state === "syncing" ? "Getting your books…" : "One moment…");
    el("auth-form-wrap").classList.toggle("hidden", checking || state === "verify");
    el("auth-verify").classList.toggle("hidden", state !== "verify");
    const up = mode === "signup";
    el("auth-title").textContent = say(up ? "Create your Toonari account" : "Sign in to start making");
    el("auth-name-row").classList.toggle("hidden", !up);
    el("auth-submit").textContent = say(up ? "Create account" : "Sign in");
    el("auth-switch").textContent = say(up ? "Have an account? Sign in" : "New here? Create an account");
    el("auth-forgot").classList.toggle("hidden", up);
    el("auth-pass").autocomplete = up ? "new-password" : "current-password";
    paintAccount();
  }

  const MESSAGES = {
    "invalid-credential": "Wrong email or password.",
    "wrong-password": "Wrong email or password.",
    "user-not-found": "Wrong email or password.",
    "invalid-login-credentials": "Wrong email or password.",
    "email-already-in-use": "This email already has an account. Sign in instead.",
    "weak-password": "Password needs at least 6 characters.",
    "invalid-email": "Please check the email address.",
    "missing-email": "Type your email first, then tap Forgot password.",
    "too-many-requests": "Too many tries. Wait a bit and try again.",
    "network-request-failed": "No internet. Check your connection.",
    "operation-not-allowed": "This sign-in way is not turned on yet.",
    "popup-closed-by-user": "Sign-in was closed.",
    "cancelled-popup-request": "Sign-in was closed.",
    "unavailable": "Sign-in is not available right now. Please try again later.",
  };
  function showError(code) {
    const box = el("auth-error");
    box.textContent = code ? say(MESSAGES[code] || "Something went wrong. Please try again.") : "";
    box.classList.remove("ok");
  }
  function showOk(text) { const box = el("auth-error"); box.textContent = say(text); box.classList.add("ok"); }

  async function attempt(fn, method) {
    showError(null);
    el("auth-form-wrap").classList.add("busy");
    try {
      await fn();
      sessionStorage.setItem("toonari-just-signed-in", "1"); // owner.js sends owners to #owner
      B.analytics.track(mode === "signup" ? "sign_up" : "login", { method });
    } catch (e) {
      showError(e.code);
      if (!MESSAGES[e.code]) B.errors.report(e, "auth " + method);
    } finally {
      el("auth-form-wrap").classList.remove("busy");
    }
  }

  function setup() {
    el("auth-google").onclick = () => attempt(() => B.auth.signInGoogle(), "google");
    el("auth-form").onsubmit = (e) => {
      e.preventDefault();
      const email = el("auth-email").value.trim();
      const pass = el("auth-pass").value;
      if (mode === "signup") attempt(() => B.auth.signUpEmail(email, pass, el("auth-name").value.trim()), "password");
      else attempt(() => B.auth.signInEmail(email, pass), "password");
    };
    el("auth-eye").onclick = () => {
      const p = el("auth-pass"), show = p.type === "password";
      p.type = show ? "text" : "password";
      el("auth-eye").textContent = show ? "🙈" : "👁️";
      el("auth-eye").setAttribute("aria-label", say(show ? "Hide password" : "Show password"));
      el("auth-eye").setAttribute("aria-pressed", String(show));
    };
    const verifyMsg = (t, ok) => { const b = el("auth-verify-msg"); b.textContent = say(t); b.classList.toggle("ok", !!ok); };
    el("auth-verify-done").onclick = async () => {
      verifyMsg("");
      try {
        const u = await B.auth.reload(); // if confirmed, onChange carries on to the app
        if (u && !u.emailVerified) verifyMsg("Not confirmed yet. Check your inbox and spam folder.");
      } catch (e) { verifyMsg("Something went wrong. Please try again."); }
    };
    el("auth-verify-resend").onclick = async () => {
      try { await B.auth.sendVerification(); verifyMsg("Sent again. Check your email.", true); }
      catch (e) { verifyMsg(e.code === "too-many-requests" ? "Too many tries. Wait a bit and try again." : "Something went wrong. Please try again."); }
    };
    el("auth-verify-other").onclick = async () => { await B.auth.signOut(); };
    el("auth-switch").onclick = () => { mode = mode === "signup" ? "signin" : "signup"; showError(null); paint(); };
    el("auth-forgot").onclick = async () => {
      const email = el("auth-email").value.trim();
      if (!email) return showError("missing-email");
      try { await B.auth.resetPassword(email); showOk("Reset link sent. Check your email."); }
      catch (e) { showError(e.code); }
    };

    // header account button + menu
    el("account-btn").onclick = (e) => {
      e.stopPropagation();
      if (state !== "in") { location.hash = "#login"; return; }
      el("account-menu").classList.toggle("hidden");
    };
    document.addEventListener("click", (e) => { if (!e.target.closest("#account-menu") || e.target.closest("a")) el("account-menu").classList.add("hidden"); });
    el("account-signout").onclick = async () => {
      el("account-menu").classList.add("hidden");
      if (!confirm("Sign out? Your books stay safe in your account.")) return;
      B.analytics.track("logout", {});
      await TStore.wipe();
      await B.auth.signOut();
      location.hash = "#home";
      location.reload();
    };
    el("account-delete").onclick = async () => {
      el("account-menu").classList.add("hidden");
      if (!confirm("Delete your account? All books, drafts and pictures saved in it are deleted forever.")) return;
      if (!confirm("Are you sure? This cannot be undone.")) return;
      const u = B.auth.user;
      try {
        await TStore.flush();
        await TStore.deleteCloudData(u.uid);
        await B.auth.deleteAccount();
      } catch (e) {
        if (e.code === "requires-recent-login") {
          alert(say("For safety, sign out and sign in again, then delete."));
        } else {
          B.errors.report(e, "delete account");
          alert(say("Something went wrong. Please try again."));
        }
        return;
      }
      B.analytics.track("account_deleted", {});
      await TStore.wipe();
      location.hash = "#home";
      location.reload();
    };
    document.addEventListener("toonari:view", (e) => B.analytics.track("page_view", { page_title: e.detail, page_location: location.href }));
    paint();
  }

  function paintAccount() {
    const btn = el("account-btn");
    if (!btn) return;
    const u = B.auth.user;
    if (state === "in" && u) {
      const label = (u.name || u.email || "?").split(/[ @]/)[0];
      btn.textContent = "👤 " + label;
      btn.setAttribute("data-no-i18n", "");
      el("account-email").textContent = u.email;
    } else {
      btn.removeAttribute("data-no-i18n");
      btn.textContent = say(state === "checking" ? "…" : "Sign in");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
})();
