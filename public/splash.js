/* شاشة ترحيب الأنِيس: الصوت، الانتقال، ثم الإزالة (الحركة في splash.css)
   الصوت ملف واحد من تسجيلات حقيقية ممزوج على توقيت الحركة (المصادر في sfx/SOURCES.md):
   0.28 انبثاق نقطة النون · 0.50 انبثاق الكتاب وفتح ورقه · 1.08 قلم رصاص يكتب الاسم · 1.92 جرّة الخط · 3.02 قلب الغلاف */
(() => {
  "use strict";
  const root = document.documentElement;
  const first = document.getElementById("splash");
  if (!first) return;
  const SRC = "sfx/splash.mp3", FLIP = 3.0; // موضع قلب الغلاف داخل الملف
  const blank = first.cloneNode(true); // نسخة نظيفة لإعادة العرض
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const soundOn = () => { if (reduced) return false; try { return localStorage.getItem("anees.sound") !== "false"; } catch { return true; } };
  let raw = window.aneesSplashSound || null, live = null; // raw: الملف كما نزل، يبدأ تنزيله من رأس الصفحة
  const file = () => (raw ||= fetch(SRC).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())));

  function run(sp) {
    const LEAVE = reduced ? 1100 : 3050, TOTAL = reduced ? 1400 : 3680;
    const t0 = performance.now();
    let done = false, skipped = false, ctx = null, buf = null, out = null, src = null;

    // ذرات الضوء
    const motes = sp.querySelector(".sp-motes");
    if (motes && !reduced)
      for (let i = 0; i < 16; i++) {
        const m = document.createElement("i");
        m.style.left = 8 + Math.random() * 84 + "%";
        m.style.setProperty("--d", (Math.random() * 1.6).toFixed(2) + "s");
        m.style.setProperty("--x", (Math.random() * 60 - 30).toFixed(0) + "px");
        m.style.transform = `scale(${(0.5 + Math.random()).toFixed(2)})`;
        motes.appendChild(m);
      }

    // الموضع الحالي من الحركة نفسها، فلا يسبق الصوت الصورة ولا يتأخر عنها
    const elapsed = () => (sp.getAnimations?.()[0]?.currentTime ?? performance.now() - t0) / 1000;
    function playFrom(at) {
      src = ctx.createBufferSource();
      out = ctx.createGain();
      src.buffer = buf;
      const t = ctx.currentTime;
      if (at > 0.05) { out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(1, t + 0.06); }
      src.connect(out);
      out.connect(ctx.destination);
      src.start(t, Math.max(0, at));
    }
    function sync() {
      if (!ctx) return;
      const ok = ctx.state === "running";
      if (ok) sp.classList.remove("is-muted");
      if (ok && buf && !src && !done && !skipped) playFrom(elapsed());
    }
    if (soundOn()) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        ctx.addEventListener("statechange", sync);
        if (ctx.state !== "running") ctx.resume().catch(() => {});
        file().then((a) => ctx.decodeAudioData(a.slice(0))).then((b) => { buf = b; sync(); }).catch(() => { raw = null; });
        // المتصفح يمنع الصوت قبل أول لمسة: نعرض زر «بالصوت» لمن يريده
        setTimeout(() => { if (!done && !skipped && ctx.state !== "running") sp.classList.add("is-muted"); }, 450);
      } catch { ctx = null; }
    }

    const timers = [];
    function finish() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      root.classList.remove("splash-on", "splash-leaving");
      sp.remove();
      if (live === stop) live = null;
      if (ctx) setTimeout(() => ctx.close().catch(() => {}), 900);
    }
    function skip() {
      if (done || skipped) return;
      skipped = true;
      root.classList.add("splash-leaving");
      sp.classList.add("is-skipped");
      if (ctx) {
        const flip = () => {
          if (!buf) return;
          if (src) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0, ctx.currentTime, 0.03); }
          const s = ctx.createBufferSource();
          s.buffer = buf;
          s.connect(ctx.destination);
          s.start(ctx.currentTime, FLIP);
        };
        ctx.state === "running" ? flip() : ctx.resume().then(flip).catch(() => {});
      }
      setTimeout(finish, 440);
    }
    // إنهاء فوري بلا انتقال، لتحلّ محلها إعادة العرض
    function stop() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      root.classList.remove("splash-leaving");
      ctx?.close().catch(() => {});
    }
    live = stop;
    timers.push(setTimeout(() => root.classList.add("splash-leaving"), LEAVE), setTimeout(finish, TOTAL + 400));
    sp.addEventListener("animationend", (e) => { if (e.target === sp && /sp-out|sp-fade/.test(e.animationName)) finish(); });
    sp.addEventListener("pointerdown", (e) => { if (!e.target.closest(".sp-hear")) skip(); });
    sp.querySelector(".sp-hear")?.addEventListener("click", (e) => { e.stopPropagation(); if (!skipped && !done) replay(); });
    document.addEventListener("keydown", skip, { once: true });
  }

  // إعادة العرض من أوله: من زر «بالصوت» أو من الإعدادات
  function replay() {
    live?.();
    const sp = blank.cloneNode(true), old = document.getElementById("splash");
    old ? old.replaceWith(sp) : document.body.prepend(sp);
    root.classList.add("splash-on");
    run(sp);
  }
  window.aneesSplash = { play: replay };

  if (root.classList.contains("splash-on")) run(first);
  else first.remove();
})();
