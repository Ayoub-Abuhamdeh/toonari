/* =========================================================
   Toonari – backend door.
   Feature code talks ONLY to Toonari.backend, never to a
   vendor SDK. An adapter (backend/adapters/*.js) plugs a real
   service in behind this contract. To move off Firebase later,
   write one new adapter with the same methods and switch
   TOONARI_CONFIG.backend.

   Adapter contract (all async unless noted):
     auth.onChange(cb)                cb(user|null), user = {uid, email, name, photo, provider, emailVerified}
     auth.signInGoogle()
     auth.signInEmail(email, pass)
     auth.signUpEmail(email, pass, name)
     auth.resetPassword(email)
     auth.signOut()
     auth.sendVerification()          email a "confirm your email" link
     auth.reload()                    -> fresh user (after they clicked the link)
     auth.deleteAccount()             removes the login itself (data first: TStore.deleteCloudData)
     db.get(path)          -> data | null      path = "users/u1/kv/books"
     db.set(path, data, {merge})
     db.del(path)
     db.list(collPath, opts) -> [{id, ...data}]   opts.where = [[field, "==", value], ...]
     db.add(collPath, data) -> id
     db.watch(collPath, cb, onError, opts) -> stop()   (sync) cb([{id, ...data}]) on every change
     analytics.track(name, params)     (sync, fire and forget)
     analytics.setUser(uid|null)       (sync)
   Errors thrown by auth carry .code without vendor prefix,
   e.g. "invalid-credential", "email-already-in-use".
   ========================================================= */
(function () {
  const T = (window.Toonari = window.Toonari || {});
  const factories = {};
  T.registerAdapter = (name, factory) => { factories[name] = factory; };

  function chooseBackend() {
    const cfg = window.TOONARI_CONFIG || {};
    const q = new URLSearchParams(location.search).get("backend");
    if (q === "local" || q === "firebase") localStorage.setItem("toonari-backend", q);
    return localStorage.getItem("toonari-backend") || cfg.backend || "local";
  }

  let impl = null;
  let resolveReady, rejectReady;
  const ready = new Promise((res, rej) => { resolveReady = res; rejectReady = rej; });
  const listeners = new Set();

  const backend = {
    name: chooseBackend(),
    ready,
    started: false,

    async start() {
      if (backend.started) return ready;
      backend.started = true;
      installErrorHandlers();
      try {
        const make = factories[backend.name];
        if (!make) throw new Error("No backend adapter: " + backend.name);
        impl = await make(window.TOONARI_CONFIG || {});
        impl.auth.onChange((u) => {
          backend.auth.user = u;
          backend.auth.known = true;
          impl.analytics.setUser(u ? u.uid : null);
          listeners.forEach((cb) => { try { cb(u); } catch (e) { report(e, "auth listener"); } });
        });
        resolveReady(backend);
      } catch (e) {
        console.error("[Toonari] backend failed to start", e);
        rejectReady(e);
      }
      return ready;
    },

    auth: {
      user: null,
      known: false, // false until the first auth answer arrives
      onChange(cb) {
        listeners.add(cb);
        if (backend.auth.known) cb(backend.auth.user);
        return () => listeners.delete(cb);
      },
      signInGoogle: () => call("auth", "signInGoogle"),
      signInEmail: (e, p) => call("auth", "signInEmail", e, p),
      signUpEmail: (e, p, n) => call("auth", "signUpEmail", e, p, n),
      resetPassword: (e) => call("auth", "resetPassword", e),
      signOut: () => call("auth", "signOut"),
      deleteAccount: () => call("auth", "deleteAccount"),
      sendVerification: () => call("auth", "sendVerification"),
      async reload() {
        const u = await call("auth", "reload");
        backend.auth.user = u;
        listeners.forEach((cb) => { try { cb(u); } catch (e) { report(e, "auth listener"); } });
        return u;
      },
    },

    db: {
      get: (p) => call("db", "get", p),
      set: (p, d, o) => call("db", "set", p, d, o || {}),
      del: (p) => call("db", "del", p),
      list: (p, o) => call("db", "list", p, o || {}),
      add: (p, d) => call("db", "add", p, d),
      watch(p, cb, onError, opts) {
        let stop = null, stopped = false;
        ready.then(() => { if (!stopped) stop = impl.db.watch(p, cb, onError || (() => {}), opts || {}); }).catch(() => {});
        return () => { stopped = true; if (stop) stop(); };
      },
    },

    analytics: {
      track(name, params) {
        ready.then(() => impl.analytics.track(name, params || {})).catch(() => {});
      },
    },

    errors: { report: (err, context) => report(err, context) },
  };

  async function call(area, fn, ...args) {
    await ready;
    return impl[area][fn](...args);
  }

  /* ---- error reporting (web has no Crashlytics: send to analytics + an errors collection) ---- */
  let reported = 0;
  const seen = new Set();
  function report(err, context, fatal) {
    try {
      const message = String((err && (err.message || err.reason)) || err || "unknown").slice(0, 1900);
      if (/^Script error\.?$|ResizeObserver loop/.test(message)) return;
      const key = message + "|" + (context || "");
      if (seen.has(key) || reported >= 10) return;
      seen.add(key); reported++;
      console.error("[Toonari]", context || "", err);
      const stack = String((err && err.stack) || "").slice(0, 4900);
      backend.analytics.track("exception", { description: message.slice(0, 100), fatal: !!fatal });
      backend.db.add("errors", {
        message, stack,
        context: String(context || "").slice(0, 200),
        page: (location.pathname + location.hash).slice(0, 200),
        ua: navigator.userAgent.slice(0, 300),
        uid: backend.auth.user ? backend.auth.user.uid : null,
        backend: backend.name,
        at: Date.now(),
      }).catch(() => {});
    } catch { /* never let reporting crash the app */ }
  }
  function installErrorHandlers() {
    window.addEventListener("error", (e) => report(e.error || e.message, "window.onerror", true));
    window.addEventListener("unhandledrejection", (e) => report(e.reason, "unhandledrejection"));
  }

  T.backend = backend;
})();
