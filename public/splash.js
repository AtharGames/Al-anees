/* شاشة ترحيب الأنِيس: أصوات ورق خفيفة، الانتقال، ثم الإزالة (الحركة في splash.css) */
(() => {
  "use strict";
  const root = document.documentElement;
  const sp = document.getElementById("splash");
  if (!sp) return;
  if (!root.classList.contains("splash-on")) return sp.remove();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LEAVE = reduced ? 1100 : 3050, TOTAL = reduced ? 1400 : 3680;
  const t0 = performance.now();
  let done = false, skipped = false, ctx = null, buf = null, scheduled = false;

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

  let soundOn = !reduced;
  try { if (localStorage.getItem("anees.sound") === "false") soundOn = false; } catch {}

  function rustle(t, dur, vol, f0, f1, pan = 0, q = 0.9) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; s.loop = true; f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g);
    let out = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(ctx.destination); s.start(t); s.stop(t + dur + 0.05);
  }
  // إشارات الصوت (بالثواني): نَفَس القنديل، فتح الكتاب، كتابة الاسم، قلب الغلاف
  const CUES = [
    [0.35, (t) => rustle(t, 0.6, 0.06, 300, 900, 0, 0.7)],
    [0.5, (t) => { rustle(t, 0.35, 0.14, 1600, 5200, 0.5); rustle(t + 0.12, 0.4, 0.12, 4800, 1400, -0.5); }],
    [1.15, (t) => rustle(t, 0.85, 0.05, 2600, 7000, 0.6, 3)],
    [3.05, (t) => { rustle(t, 0.3, 0.2, 2200, 6500, -0.3); rustle(t + 0.1, 0.42, 0.16, 5200, 900, 0.4); }],
  ];
  const elapsed = () => (performance.now() - t0) / 1000;
  function schedule() {
    if (scheduled || done || skipped || !ctx || ctx.state !== "running") return;
    scheduled = true;
    const now = elapsed();
    CUES.forEach(([at, fn]) => { if (at + 0.05 >= now) fn(ctx.currentTime + Math.max(0, at - now) + 0.02); });
  }
  if (soundOn) {
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      ctx = new C();
      buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ctx.addEventListener("statechange", schedule);
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      schedule();
    } catch { ctx = null; }
  }

  const leave = () => root.classList.add("splash-leaving");
  function finish() {
    if (done) return;
    done = true;
    root.classList.remove("splash-on", "splash-leaving");
    sp.remove();
    if (ctx) setTimeout(() => { try { ctx.close(); } catch {} }, 900);
  }
  function skip() {
    if (done || skipped) return;
    skipped = true;
    leave();
    sp.classList.add("is-skipped");
    if (ctx) { const p = () => { try { rustle(ctx.currentTime + 0.01, 0.35, 0.18, 2400, 900, 0.3); } catch {} }; ctx.state === "running" ? p() : ctx.resume().then(p).catch(() => {}); }
    setTimeout(finish, 440);
  }
  sp.addEventListener("animationend", (e) => { if (e.target === sp && /sp-out|sp-fade/.test(e.animationName)) finish(); });
  setTimeout(leave, LEAVE);
  setTimeout(finish, TOTAL + 400);
  sp.addEventListener("pointerdown", skip);
  document.addEventListener("keydown", skip, { once: true });
})();
