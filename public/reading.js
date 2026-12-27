// جلسة القراءة بمؤقّت، وبطاقة الختم، واقتراح الكتاب التالي
export function createReading(K) {
  const { $, esc, LS, S, I, sfx, toast, openModal, copyText, tracker, coverHTML, hijri, fFull, D, num, pagesWord, daysWord } = K;
  const mins = (s) => { const m = Math.max(1, Math.round(s / 60)); if (m < 60) return m === 1 ? "دقيقة" : m === 2 ? "دقيقتين" : `${m} ${m <= 10 ? "دقائق" : "دقيقة"}`; const h = Math.round(m / 30) / 2; return h === 1 ? "ساعة" : h === 2 ? "ساعتين" : `${h} ${h > 2 && h <= 10 ? "ساعات" : "ساعة"}`; };

  /* ============ جلسة القراءة ============ */
  // الجلسة محفوظة على الجهاز بوقت بدايتها، فلا تضيع بإغلاق التطبيق أو قفل الشاشة
  const cur = () => LS.get("session");
  const secs = (s) => Math.round(s.acc + (s.run ? (Date.now() - s.run) / 1000 : 0));
  const clock = (n) => `${n >= 3600 ? Math.floor(n / 3600) + ":" : ""}${String(Math.floor((n % 3600) / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  let tick = 0, wake = null;
  async function awake(on) {
    try {
      if (on && !wake) wake = await navigator.wakeLock?.request("screen");
      else if (!on && wake) { await wake.release(); wake = null; }
    } catch { wake = null; }
  }
  /** b: {code, title, from, to, left} — left صفحات الكتاب الباقية بعد هذا الورد */
  function start(b, onFinish) {
    const s = cur();
    if (!s || s.code !== b.code || s.date !== b.date) LS.set("session", { ...b, acc: 0, run: Date.now() });
    overlay(onFinish);
  }
  function overlay(onFinish) {
    let s = cur();
    if (!s) return;
    const el = document.createElement("div");
    el.className = "ses"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "جلسة قراءة");
    const pace = tracker.sessions.pace(s.code), n = s.to - s.from + 1;
    el.innerHTML = `<div class="ses-in"><small>جلسة قراءة</small><h2>${esc(s.title)}</h2><p>ص ${s.from} – ${s.to}، ${pagesWord(n)}${pace ? `، تأخذ منك نحو ${mins(n * pace)}` : ""}</p>
        <div class="ses-tree"></div>
        <div class="ses-t" role="timer" aria-live="off">${clock(secs(s))}</div>
        <button type="button" class="btn btn-gold btn-block" data-s="end">أنهيت القراءة</button>
        <div class="row" style="justify-content:center;gap:8px"><button type="button" class="ses-b" data-s="pause"></button><button type="button" class="ses-b" data-s="hide">العودة للتطبيق</button><button type="button" class="ses-b" data-s="drop">إلغاء</button></div></div>`;
    document.body.appendChild(el);
    document.documentElement.classList.add("intro-on");
    // سدرة تنمو مع القراءة، وتكتمل حين يمضي ما يأخذه الوِرد عادةً
    const tree = $(".ses-tree", el), goal = Math.max(300, n * (pace || 100));
    const t = $(".ses-t", el), pb = $('[data-s="pause"]', el);
    const paint = () => { s = cur(); if (!s) return close(); t.textContent = clock(secs(s)); tracker.garden.paintTree(tree, "sidr", secs(s) / goal); pb.textContent = s.run ? "إيقاف مؤقت" : "متابعة"; el.classList.toggle("paused", !s.run); };
    const setRun = (on) => { s = cur() || s; LS.set("session", { ...s, acc: s.run ? secs(s) : s.acc, run: on ? Date.now() : 0 }); awake(on); paint(); };
    const onKey = (e) => e.key === "Escape" && close();
    const vis = () => !document.hidden && s?.run && awake(true);
    function close() { clearInterval(tick); awake(false); document.removeEventListener("keydown", onKey); document.removeEventListener("visibilitychange", vis); document.documentElement.classList.remove("intro-on"); el.remove(); K.redraw(); }
    document.addEventListener("keydown", onKey); document.addEventListener("visibilitychange", vis);
    el.onclick = (e) => {
      const a = e.target.closest("[data-s]")?.dataset.s;
      if (a === "pause") setRun(!s.run);
      else if (a === "hide") close();
      else if (a === "drop") { LS.set("session", null); close(); toast("أُلغيت الجلسة، ولم يُسجَّل شيء"); }
      else if (a === "end") { setRun(false); const done = cur(); close(); finish(done, onFinish); }
    };
    if (s.run) awake(true);
    paint();
    clearInterval(tick);
    tick = setInterval(paint, 1000);
    $('[data-s="end"]', el).focus({ preventScroll: true });
  }
  function finish(s, onFinish) {
    const sec = secs(s);
    openModal(`<h2>إلى أي صفحة وصلت؟</h2><p class="muted" style="margin-top:-4px">قرأت ${mins(sec)} في «${esc(s.title)}».</p>
        <div class="ses-pg"><button type="button" class="btn btn-ghost" data-p="-1" aria-label="صفحة أقل">−</button><input class="input" type="number" inputmode="numeric" id="sesP" min="${s.from}" max="${s.to}" value="${s.to}" aria-label="آخر صفحة قرأتها"><button type="button" class="btn btn-ghost" data-p="1" aria-label="صفحة أكثر">+</button></div>
        <p class="muted tiny" id="sesN" aria-live="polite" style="text-align:center;min-height:22px"></p>
        <button class="btn btn-gold btn-block" id="sesOk">احفظ</button><button class="btn btn-ghost btn-block" style="margin-top:8px" id="sesBack">أكمل القراءة</button>`,
      (m, close) => {
        const inp = $("#sesP", m), max = s.to, val = () => Math.min(max, Math.max(s.from, Math.round(+inp.value) || s.from));
        const say = () => { const p = val(); $("#sesN", m).textContent = p >= s.to ? `${pagesWord(p - s.from + 1)}، وبها يتمّ وِرد اليوم` : `${pagesWord(p - s.from + 1)}، ويبقى من الوِرد ${pagesWord(s.to - p)}`; };
        m.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { inp.value = Math.min(max, Math.max(s.from, val() + +b.dataset.p)); say(); }));
        inp.oninput = say;
        say();
        $("#sesBack", m).onclick = () => { close(); LS.set("session", { ...s, acc: sec, run: Date.now() }); overlay(onFinish); };
        $("#sesOk", m).onclick = async () => {
          const p = val(), read = p - s.from + 1;
          LS.set("session", null);
          tracker.sessions.add(s.code, { d: S.todayISO(), s: sec, p: read });
          tracker.sessions.part(s.code, p >= s.to ? null : { d: s.date, p });
          close();
          const pace = tracker.sessions.pace(s.code), left = Math.max(0, (s.last || s.to) - p);
          if (p >= s.to) await onFinish?.(s);
          else K.redraw();
          if (pace && left) setTimeout(() => toast(`بهذا المعدل بقي لك من الكتاب نحو ${mins(left * pace)}`, false, 4200), p >= s.to ? 3300 : 0);
        };
      });
  }
  /** شريط يذكّر بجلسة جارية بعد العودة للتطبيق */
  const chip = () => { const s = cur(); return s ? `<button class="ses-chip" data-act="sesopen">${I.today}<span>جلسة «${esc(s.title)}» ${s.run ? "جارية" : "متوقفة"}، ${mins(secs(s))}</span><b>افتحها ${I.next}</b></button>` : ""; };

  /* ============ بطاقة الختم ============ */
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function wrap(c, text, max) {
    const out = []; let line = "";
    for (const w of text.split(" ")) { const t = line ? `${line} ${w}` : w; if (c.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
    return line ? [...out, line] : out;
  }
  async function drawCard(cv, d) {
    const W = (cv.width = 1080), H = (cv.height = 1350), c = cv.getContext("2d");
    await Promise.all(['700 92px "Amiri"', '700 40px "Tajawal"', '500 34px "Tajawal"', '700 60px "Aref Ruqaa"'].map((f) => document.fonts.load(f, "ختم الأنيس"))).catch(() => {});
    c.direction = "rtl"; c.textAlign = "center";
    c.fillStyle = "#0c2a29"; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, 330, 20, W / 2, 330, 760); g.addColorStop(0, "rgba(240,207,133,.26)"); g.addColorStop(1, "rgba(240,207,133,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(217,173,82,.10)"; c.lineWidth = 2; // نقش النجمة الثمانية
    for (let y = 0; y < H + 90; y += 180) for (let x = 0; x < W + 90; x += 180) for (const r of [0, Math.PI / 4]) { c.save(); c.translate(x, y); c.rotate(r); c.strokeRect(-46, -46, 92, 92); c.restore(); }
    c.fillStyle = "#0c2a29"; c.fillRect(70, 70, W - 140, H - 140); c.fillStyle = g; c.fillRect(70, 70, W - 140, H - 140);
    c.strokeStyle = "#d9ad52"; c.lineWidth = 4; c.strokeRect(70, 70, W - 140, H - 140); c.lineWidth = 1.5; c.strokeRect(86, 86, W - 172, H - 172);
    try { c.drawImage(await load("brand/mark.svg"), W / 2 - 95, 120, 190, 190); } catch {}
    c.fillStyle = "#f0cf85"; c.font = '700 44px "Tajawal"'; c.fillText("خُتم بحمد الله", W / 2, 385);
    let size = 96, lines;
    do { c.font = `700 ${size}px "Amiri"`; lines = wrap(c, d.title, 820); size -= 6; } while (lines.length > 3 && size > 48);
    c.fillStyle = "#fff7e2"; const lh = (size + 6) * 1.32; let y = 385 + 60 + lh * 0.75;
    for (const l of lines) { c.fillText(l, W / 2, y); y += lh; }
    if (d.author) { c.fillStyle = "rgba(247,236,210,.8)"; c.font = '500 38px "Tajawal"'; c.fillText(wrap(c, d.author, 820)[0], W / 2, y); y += 40; }
    y = Math.max(y + 40, 760);
    c.strokeStyle = "rgba(217,173,82,.55)"; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 160, y); c.lineTo(W / 2 + 160, y); c.stroke();
    c.save(); c.translate(W / 2, y); c.rotate(Math.PI / 4); c.fillStyle = "#d9ad52"; c.fillRect(-9, -9, 18, 18); c.restore();
    y += 84;
    [[d.days, "المدة"], [num(d.pages), "صفحة"], [num(d.wirds), "وِرد"]].forEach(([v, l], i) => { const x = W / 2 + (1 - i) * 270; c.fillStyle = "#f0cf85"; c.font = '700 54px "Tajawal"'; c.fillText(v, x, y); c.fillStyle = "rgba(247,236,210,.7)"; c.font = '500 30px "Tajawal"'; c.fillText(l, x, y + 46); });
    y += 118;
    c.fillStyle = "rgba(247,236,210,.9)"; c.font = '500 34px "Tajawal"'; c.fillText(`من ${d.from} إلى ${d.to}`, W / 2, y); y += 66;
    c.fillStyle = "#fff7e2"; c.font = '700 42px "Tajawal"'; c.fillText(d.name, W / 2, y);
    if (d.mates?.length) { c.font = '500 30px "Tajawal"'; c.fillStyle = "rgba(247,236,210,.75)"; const L = wrap(c, `مع: ${d.mates.join("، ")}`, 820).slice(0, 2); L.forEach((l, i) => c.fillText(l, W / 2, y + 50 + i * 40)); }
    try { c.drawImage(await load("brand/word.svg"), W / 2 - 100, H - 186, 200, 83); } catch {}
  }
  /** d: {title, author, name, from, to, days, pages, wirds}، mates أسماء من ختموا معه */
  function card(d, mates = []) {
    openModal(`<h2>بطاقة الختم</h2><canvas id="fc" class="fin-c" role="img" aria-label="بطاقة ختم ${esc(d.title)}"></canvas>
        ${mates.length ? `<label class="rest-tg"><span class="switch"><input type="checkbox" id="fcM"><i></i></span><span>أسماء من ختموا معي <small class="muted">(${esc(mates.slice(0, 3).join("، "))}${mates.length > 3 ? "…" : ""})</small></span></label>` : ""}
        <div class="grid-2" style="margin-top:12px"><button class="btn btn-gold" id="fcS">${I.share} مشاركة</button><button class="btn btn-ghost" id="fcD">حفظ الصورة</button></div><button class="btn btn-ghost btn-block" style="margin-top:8px" data-close>إغلاق</button>`,
      (m) => {
        const cv = $("#fc", m), draw = () => drawCard(cv, { ...d, mates: $("#fcM", m)?.checked ? mates : [] });
        draw();
        if ($("#fcM", m)) $("#fcM", m).onchange = draw;
        const blob = () => new Promise((ok) => cv.toBlob(ok, "image/png")), name = `ختم ${d.title}.png`.replace(/[\\/:*?"<>|]/g, "");
        const save = async () => { const a = document.createElement("a"); a.href = URL.createObjectURL(await blob()); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); toast("حُفظت البطاقة"); };
        $("#fcD", m).onclick = save;
        $("#fcS", m).onclick = async () => {
          const f = new File([await blob()], name, { type: "image/png" });
          if (!navigator.canShare?.({ files: [f] })) return save();
          try { await navigator.share({ files: [f], title: "بطاقة الختم" }); } catch (e) { if (e.name !== "AbortError") save(); }
        };
      });
  }
  return { start, resume: overlay, chip, cur, mins, card };
}
