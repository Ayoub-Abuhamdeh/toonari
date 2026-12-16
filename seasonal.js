/* Seasonal home banner: points parents to the matching gift-idea page.
   Islamic dates are approximate (moon sighting); windows start ~3 weeks early. */
(function () {
  const S = [
    // [from, to, page, emoji, EN, AR]
    ["2027-01-18", "2027-03-12", "ramadan", "🌙", "Ramadan is coming: make an activity book with your child's name", "رمضان قادم: اصنعوا كتاب أنشطة باسم طفلكم"],
    ["2027-04-25", "2027-05-18", "eid", "🎁", "Eid al-Adha gift: a story book with their name", "عيدية الأضحى: كتاب قصة باسم طفلك"],
    ["2028-01-08", "2028-02-27", "ramadan", "🌙", "Ramadan is coming: make an activity book with your child's name", "رمضان قادم: اصنعوا كتاب أنشطة باسم طفلكم"],
    ["2028-04-14", "2028-05-06", "eid", "🎁", "Eid al-Adha gift: a story book with their name", "عيدية الأضحى: كتاب قصة باسم طفلك"],
    ["*-05-19", "*-06-30", "graduation", "🎓", "KG graduation: a book for every child, with their name", "تخرّج الروضة: كتاب لكل طفل باسمه"],
    ["*-08-01", "*-09-15", "back-to-school", "🎒", "Back to school: notebooks with their name on every page", "العودة للمدارس: دفاتر باسم طفلك على كل صفحة"],
    ["*-11-25", "*-12-31", "", "🎁", "Gift ideas for kids: books with their own name", "أفكار هدايا للأطفال: كتب تحمل أسماءهم"],
  ];
  const today = new Date();
  const ymd = today.toISOString().slice(0, 10);
  const y = String(today.getFullYear());
  const hit = S.find(([a, b]) => {
    const f = a.replace("*", y), t = b.replace("*", y);
    return ymd >= f && ymd <= t;
  });
  if (!hit) return;
  const [, , page, emoji, en, ar] = hit;
  const anchor = document.querySelector("#view-home .hm-cta-note");
  if (!anchor) return;
  const isAr = (document.documentElement.lang || "").startsWith("ar");
  const a = document.createElement("a");
  a.className = "hm-season";
  a.href = "ideas/" + (page ? page + ".html" : "");
  a.setAttribute("data-no-i18n", "");
  a.innerHTML = `<span aria-hidden="true">${emoji}</span> <span>${isAr ? ar : en}</span> <b aria-hidden="true">${isAr ? "←" : "→"}</b>`;
  a.addEventListener("click", () => {
    try { Toonari.backend.analytics.track("promo_click", { where: "season_" + (page || "gifts") }); } catch {}
  });
  anchor.after(a);
})();
