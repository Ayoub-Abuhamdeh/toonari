/* =========================================================
   Toonari – Firebase adapter (Auth + Firestore + Analytics).
   SDK is loaded from Google's CDN on demand (no build step).
   Only this file knows about Firebase.
   ========================================================= */
Toonari.registerAdapter("firebase", async (cfg) => {
  const base = `https://www.gstatic.com/firebasejs/${cfg.firebaseSdkVersion || "13.5.1"}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + "firebase-app.js"),
    import(base + "firebase-auth.js"),
    import(base + "firebase-firestore.js"),
  ]);
  const app = initializeApp(cfg.firebase);
  const auth = A.getAuth(app);
  auth.languageCode = document.documentElement.lang || "en";

  let db;
  try {
    // offline cache: works without internet, syncs when back online
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch {
    db = F.getFirestore(app);
  }

  // analytics only when a measurement id is set and the browser allows it
  let ga = null, GA = null;
  if (cfg.firebase.measurementId) {
    try {
      GA = await import(base + "firebase-analytics.js");
      // kids' site: usage stats only, no ad signals or ad personalization
      if (await GA.isSupported()) ga = GA.initializeAnalytics(app, {
        config: { allow_google_signals: false, allow_ad_personalization_signals: false },
      });
    } catch { ga = null; }
  }

  const toUser = (u) => u && {
    uid: u.uid,
    email: u.email || "",
    name: u.displayName || "",
    photo: u.photoURL || "",
    provider: (u.providerData[0] && u.providerData[0].providerId) || "password",
    emailVerified: !!u.emailVerified,
  };
  // where: [[field, op, value], ...] -> Firestore query
  const coll = (path, opts) => {
    const c = F.collection(db, path);
    const w = (opts && opts.where) || [];
    return w.length ? F.query(c, ...w.map(([f, op, v]) => F.where(f, op, v))) : c;
  };
  const wrap = (fn) => async (...a) => {
    try { return await fn(...a); }
    catch (e) {
      const err = new Error(e.message);
      err.code = String(e.code || "unknown").replace(/^(auth|firestore)\//, "");
      throw err;
    }
  };

  return {
    auth: {
      onChange: (cb) => A.onAuthStateChanged(auth, (u) => cb(toUser(u))),
      signInGoogle: wrap(async () => {
        const p = new A.GoogleAuthProvider();
        p.setCustomParameters({ prompt: "select_account" });
        try { await A.signInWithPopup(auth, p); }
        catch (e) {
          if (e.code === "auth/popup-blocked") return A.signInWithRedirect(auth, p);
          throw e;
        }
      }),
      signInEmail: wrap((email, pass) => A.signInWithEmailAndPassword(auth, email, pass)),
      signUpEmail: wrap(async (email, pass, name) => {
        const c = await A.createUserWithEmailAndPassword(auth, email, pass);
        if (name) await A.updateProfile(c.user, { displayName: name });
        await A.sendEmailVerification(c.user);
      }),
      resetPassword: wrap((email) => A.sendPasswordResetEmail(auth, email)),
      signOut: wrap(() => A.signOut(auth)),
      deleteAccount: wrap(() => A.deleteUser(auth.currentUser)),
      sendVerification: wrap(() => A.sendEmailVerification(auth.currentUser)),
      reload: wrap(async () => {
        if (!auth.currentUser) return null;
        await auth.currentUser.reload();
        await auth.currentUser.getIdToken(true); // new token carries email_verified for the rules
        return toUser(auth.currentUser);
      }),
    },

    db: {
      get: wrap(async (path) => {
        const s = await F.getDoc(F.doc(db, path));
        return s.exists() ? s.data() : null;
      }),
      set: wrap((path, data, opts) => F.setDoc(F.doc(db, path), data, { merge: !!opts.merge })),
      del: wrap((path) => F.deleteDoc(F.doc(db, path))),
      list: wrap(async (path, opts) => {
        const q = await F.getDocs(coll(path, opts));
        return q.docs.map((d) => ({ id: d.id, ...d.data() }));
      }),
      add: wrap(async (path, data) => (await F.addDoc(F.collection(db, path), data)).id),
      watch: (path, cb, onError, opts) => F.onSnapshot(coll(path, opts),
        (q) => cb(q.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (e) => { const err = new Error(e.message); err.code = String(e.code || "").replace(/^firestore\//, ""); onError(err); }),
    },

    analytics: {
      track(name, params) { if (ga) GA.logEvent(ga, name, params); },
      setUser(uid) { if (ga) GA.setUserId(ga, uid); },
    },
  };
});
