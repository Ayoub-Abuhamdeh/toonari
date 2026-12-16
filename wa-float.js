/* Floating "Ask us on WhatsApp" button on selling pages (not on the makers, where it would cover tools). */
(function () {
  const SHOW_ON = ["home", "order", "myorders", "mybooks"];
  const a = document.createElement("a");
  a.className = "wa-float";
  a.target = "_blank";
  a.rel = "noopener";
  a.setAttribute("data-no-i18n", "");
  a.innerHTML = '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm0 23.6c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.6Zm5.8-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.7 5 2.1.9 2.9 1 4 .8.6-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5l-.7-.3Z"/></svg><span class="wa-float-txt"></span>';
  document.body.appendChild(a);
  const isAr = () => (document.documentElement.lang || "").startsWith("ar");
  const number = () => {
    const n = (typeof ORDER_CONFIG !== "undefined" && ORDER_CONFIG.whatsapp) || "962797473575";
    return String(n).replace(/\D/g, "");
  };
  function update() {
    const v = (location.hash || "#home").slice(1).split("?")[0] || "home";
    const show = SHOW_ON.includes(v);
    a.hidden = !show;
    if (!show) return;
    const msg = isAr()
      ? "مرحبًا تونآري! عندي سؤال عن "+ (v === "order" ? "طلب كتاب مطبوع" : "الكتب المخصصة")
      : "Hi Toonari! I have a question about " + (v === "order" ? "ordering a printed book" : "your custom books");
    a.href = `https://wa.me/${number()}?text=${encodeURIComponent(msg)}`;
    a.setAttribute("aria-label", isAr() ? "اسألنا على واتساب" : "Ask us on WhatsApp");
    a.querySelector(".wa-float-txt").textContent = isAr() ? "اسألنا" : "Ask us";
  }
  a.addEventListener("click", () => {
    try { Toonari.backend.analytics.track("contact", { method: "whatsapp_float", view: (location.hash || "#home").slice(1) }); } catch {}
  });
  window.addEventListener("hashchange", update);
  update();
  // owner may change the number in settings/shop (order.js reads it)
  if (typeof loadShopSettings === "function") loadShopSettings().then(update);
})();
