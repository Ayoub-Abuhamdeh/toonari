/* =========================================================
   Toonari – backend settings.
   Pick which adapter runs: "firebase" (live) or "local"
   (dev/offline, data stays in this browser).
   Dev override: add ?backend=local to the URL (remembered),
   ?backend=firebase to go back.
   The Firebase web config is public by design; data is
   protected by firestore.rules, not by hiding these keys.
   ========================================================= */
window.TOONARI_CONFIG = {
  backend: "firebase",
  firebase: {
    apiKey: "AIzaSyBhUjlpd6gRt9vKJgE_a0l33fom_GaJma8",
    authDomain: "toonari-kids.firebaseapp.com",
    projectId: "toonari-kids",
    storageBucket: "toonari-kids.firebasestorage.app",
    messagingSenderId: "384844120898",
    appId: "1:384844120898:web:91f6993366e97075a77edb",
    measurementId: "", // fill after linking Google Analytics in the Firebase console
  },
  firebaseSdkVersion: "13.5.1",
};
