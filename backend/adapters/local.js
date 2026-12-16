/* =========================================================
   Toonari – local adapter (dev / offline / demo).
   Same contract as the Firebase adapter, but everything stays
   in this browser's IndexedDB. Accounts are fake (password is
   hashed, never sent anywhere). Google sign-in not available.
   Use with ?backend=local.
   ========================================================= */
Toonari.registerAdapter("local", async () => {
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open("toonari-local-backend", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("docs", { keyPath: "path" });
      r.result.createObjectStore("accounts", { keyPath: "email" });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const idb = await open();
  const tx = (store, mode, fn) => new Promise((res, rej) => {
    const t = idb.transaction(store, mode);
    const q = fn(t.objectStore(store));
    t.oncomplete = () => res(q && q.result);
    t.onerror = () => rej(t.error);
  });
  const fail = (code) => { const e = new Error(code); e.code = code; throw e; };
  const hash = async (salt, pass) => {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pass));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const SESSION = "toonari-local-session";
  let current = null;
  const cbs = new Set();
  const emit = () => cbs.forEach((cb) => cb(current));
  // dev accounts count as verified unless ?verify=1 is in the URL (to test the "check your email" screen)
  const needVerify = new URLSearchParams(location.search).get("verify") === "1";
  const toUser = (a) => a && { uid: a.uid, email: a.email, name: a.name || "", photo: "", provider: "password", emailVerified: !needVerify || !!a.verified };
  const match = (r, where) => (where || []).every(([f, op, v]) => {
    const x = f.split(".").reduce((o, k) => (o == null ? o : o[k]), r);
    return op === "==" ? x === v : op === "!=" ? x !== v : op === "<" ? x < v : op === "<=" ? x <= v : op === ">" ? x > v : op === ">=" ? x >= v : op === "in" ? v.includes(x) : false;
  });
  {
    const email = localStorage.getItem(SESSION);
    if (email) current = toUser(await tx("accounts", "readonly", (s) => s.get(email)));
  }
  const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || "") || fail("invalid-email");

  return {
    auth: {
      onChange(cb) { cbs.add(cb); setTimeout(() => cb(current), 0); return () => cbs.delete(cb); },
      async signInGoogle() { fail("operation-not-allowed"); },
      async signInEmail(email, pass) {
        validEmail(email);
        const a = await tx("accounts", "readonly", (s) => s.get(email.toLowerCase()));
        if (!a || a.hash !== (await hash(a.salt, pass))) fail("invalid-credential");
        localStorage.setItem(SESSION, a.email);
        current = toUser(a); emit();
      },
      async signUpEmail(email, pass, name) {
        validEmail(email);
        if ((pass || "").length < 6) fail("weak-password");
        email = email.toLowerCase();
        if (await tx("accounts", "readonly", (s) => s.get(email))) fail("email-already-in-use");
        const salt = crypto.randomUUID();
        const a = { email, name: name || "", uid: "local-" + crypto.randomUUID().slice(0, 12), salt, hash: await hash(salt, pass) };
        await tx("accounts", "readwrite", (s) => s.put(a));
        localStorage.setItem(SESSION, email);
        current = toUser(a); emit();
      },
      async resetPassword(email) { validEmail(email); console.info("[local] reset link would go to", email); },
      async sendVerification() { console.info("[local] verification link would go to", current && current.email); },
      async reload() {
        if (!current) return null;
        const a = await tx("accounts", "readonly", (s) => s.get(current.email));
        if (needVerify && a) { a.verified = true; await tx("accounts", "readwrite", (s) => s.put(a)); } // dev: reload = "clicked the link"
        current = toUser(a);
        return current;
      },
      async deleteAccount() {
        if (!current) fail("no-current-user");
        await tx("accounts", "readwrite", (s) => s.delete(current.email));
        localStorage.removeItem(SESSION); current = null; emit();
      },
      async signOut() { localStorage.removeItem(SESSION); current = null; emit(); },
    },

    db: {
      async get(path) { const r = await tx("docs", "readonly", (s) => s.get(path)); return r ? r.data : null; },
      async set(path, data, opts) {
        const old = opts.merge ? await this.get(path) : null;
        await tx("docs", "readwrite", (s) => s.put({ path, data: { ...(old || {}), ...data } }));
      },
      async del(path) { await tx("docs", "readwrite", (s) => s.delete(path)); },
      async list(coll, opts) {
        const all = await tx("docs", "readonly", (s) => s.getAll());
        const pre = coll + "/";
        return all.filter((r) => r.path.startsWith(pre) && !r.path.slice(pre.length).includes("/"))
          .map((r) => ({ id: r.path.slice(pre.length), ...r.data }))
          .filter((r) => match(r, opts && opts.where));
      },
      watch(coll, cb, onError, opts) { // no push in IndexedDB: poll
        let last = "";
        const tick = () => this.list(coll, opts).then((r) => { const k = JSON.stringify(r); if (k !== last) { last = k; cb(r); } }).catch(onError);
        tick();
        const t = setInterval(tick, 3000);
        return () => clearInterval(t);
      },
      async add(coll, data) {
        const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
        await this.set(coll + "/" + id, data, {});
        return id;
      },
    },

    analytics: {
      track(name, params) { console.debug("[analytics]", name, params); },
      setUser(uid) { console.debug("[analytics] user", uid); },
    },
  };
});
