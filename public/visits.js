// عدّاد الزيارات (Google Analytics، نفس حساب «أثَر للألعاب»)
// يحسب شيئًا واحدًا: أن التطبيق فُتح. ولا يرسل اسمًا، ولا غرفة، ولا كتابًا، ولا عبادة.
//  - الرابط المرسل ثابت دائمًا: رموز الغرف ورابط الودجت السري تأتي بعد # أو ? فلا تخرج من هنا
//  - القياس مُطفأ دائمًا إلا لحظة تسجيل الزيارة. المكتبة ترسل من عندها الرابط كاملًا وتتجاهل إعداد الصفحة، فلا تُترك تعمل وحدها
(function () {
  "use strict";
  var ID = "G-BGFXL24QVE", HOST = "anees.athar-games.com", GAP = 30 * 60000, last = 0;
  if (location.hostname !== HOST) return; // لا يعمل في التجربة المحلية ولا الاختبارات
  var off = "ga-disable-" + ID, from = "";
  try { from = document.referrer ? new URL(document.referrer).origin + "/" : ""; } catch (e) { /* بلا مصدر */ }
  window[off] = true;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  var info = { send_to: ID, page_location: "https://" + HOST + "/", page_referrer: from, page_title: "الأنِيس", game_name: "الأنِيس", event_callback: function () { window[off] = true; } };
  function visit() { last = Date.now(); window[off] = false; gtag("event", "page_view", info); }
  function start() {
    gtag("js", new Date()); gtag("set", { allow_google_signals: false, allow_ad_personalization_signals: false }); gtag("config", ID, { send_page_view: false });
    var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
    s.onload = function () {
      setTimeout(visit, 700); // بعد أن تمر تسجيلة المكتبة التلقائية وهي مُطفأة
      // من ثبّت التطبيق يرجع إليه دون تحميل جديد: تُحسب زيارة إذا مضت نصف ساعة
      document.addEventListener("visibilitychange", function () { if (!document.hidden && last && Date.now() - last > GAP) visit(); });
    };
    document.head.appendChild(s);
  }
  // بعد أن يستقر التطبيق، فلا يتأخر فتحه بسبب العدّاد
  window.addEventListener("load", function () { setTimeout(start, 300); });
})();
