// الأنِيس — المتابعة والإنتاجية: اليوم، العادات، الأهداف، السلسلة وتحدي التسعين، الرسائل
// البيانات: مستند واحد لكل مستخدم، يُحفظ محلياً فوراً ويُزامَن مع الخادم بعد ثانية
import { TQ, CONTEXTS, TAGS, HABIT_TEMPLATES, HABIT_GROUPS, PHASES, TERMS } from "./track-content.js";

export function createTracker(K) {
  const { $, $$, esc, toast, openModal, confirmBox, topbar, navBar, footer, I, S, state, LS, sfx, hijri, fWeekday, fFull, app } = K;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const today = () => S.todayISO();
  const wd = (iso) => S.fromISO(iso).getDay();
  const SHORT = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
  const TABS = [
    ["today", "اليوم"],
    ["habits", "العادات"],
    ["goals", "الأهداف"],
    ["streak", "السلسلة والتحدي"],
    ["quotes", "الرسائل"],
  ];

  /* ============ البيانات والمزامنة ============ */
  let T = null, saveT = null, tab = "today", lastQuoteAt = 0;
  const key = () => "track." + state.user.username;
  const blank = () => ({ v: 1, rev: 0, created: today(), settings: { grace: 2, minRatio: 0.5, linkReading: true }, days: {}, habits: [], goals: [], challenge: null, quotes: [], fav: [], seen: {} });
  function load() {
    T = LS.get(key()) || blank();
    T.settings = { grace: 2, minRatio: 0.5, linkReading: true, ...T.settings };
    T.seen ||= {}; T.fav ||= []; T.quotes ||= [];
  }
  function save() {
    T.rev = Date.now();
    LS.set(key(), T);
    clearTimeout(saveT);
    saveT = setTimeout(push, 1200);
    syncDot("wait");
  }
  async function req(method, body) {
    try {
      return { status: 200, j: await K.bcall("track", method, body) };
    } catch (e) {
      return { status: e.status || 500, j: { data: e.data, error: e.message } };
    }
  }
  async function push(keepalive = false) {
    clearTimeout(saveT);
    saveT = null;
    try {
      const { status, j } = await req("PUT", { data: T });
      if (status === 409 && j.data) {
        T = j.data;
        LS.set(key(), T);
        toast("وصلت نسخة أحدث من جهاز آخر، فاعتمدناها");
        paint(true);
      } else if (status >= 400) throw new Error(j.error || "تعذّر الحفظ");
      syncDot("ok");
    } catch {
      syncDot("err");
    }
  }
  async function pull() {
    try {
      const { status, j } = await req("GET");
      if (status !== 200) return false;
      if (j.data && Number(j.data.rev) > Number(T.rev)) {
        T = j.data;
        LS.set(key(), T);
        return true;
      }
      if (T.rev && (!j.data || Number(j.data.rev) < Number(T.rev))) push();
    } catch {}
    return false;
  }
  document.addEventListener("visibilitychange", () => document.hidden && saveT && push(true));
  function syncDot(s) {
    const d = $("#trk-sync");
    if (!d) return;
    d.dataset.s = s;
    d.title = s === "ok" ? "محفوظ" : s === "wait" ? "يُحفظ…" : "لم يُحفظ على الخادم بعد، سنعيد المحاولة";
    if (s === "err") setTimeout(() => saveT || push(), 8000);
  }

  /* ============ ربط ورد القراءة ============ */
  // من غرف القراءة: هل على المستخدم ورد في هذا اليوم؟ وهل أنجزه؟
  function readingOn(d) {
    if (!T.settings.linkReading) return null;
    const rooms = (state.rooms || []).filter((r) => r.recent && d in r.recent);
    if (!rooms.length) return T.days[d]?.read != null ? { due: true, done: !!T.days[d].read } : null;
    return { due: true, done: rooms.every((r) => r.recent[d] === 1), n: rooms.length };
  }
  function syncReading() {
    let changed = false;
    for (const d of [S.addDays(today(), -1), today()]) {
      const r = readingOn(d);
      if (!r || !(state.rooms || []).some((x) => x.recent && d in x.recent)) continue;
      const v = r.done ? 1 : 0;
      if (T.days[d]?.read !== v) {
        (T.days[d] ||= {}).read = v;
        changed = true;
      }
    }
    if (changed) save();
  }

  /* ============ المنطق ============ */
  const day = (d) => T.days[d] || {};
  const dayW = (d) => (T.days[d] ||= {});
  const alive = (h, d) => !h.archivedAt || d < h.archivedAt;
  const dailyOn = (d) => T.habits.filter((h) => h.freq !== "weekly" && h.created <= d && alive(h, d) && (h.wdays || [0, 1, 2, 3, 4, 5, 6]).includes(wd(d)));
  const weeklyAll = () => T.habits.filter((h) => h.freq === "weekly" && !h.archivedAt);
  const val = (h, d) => h.log?.[d] || 0;
  const weekStart = (d) => S.addDays(d, -wd(d));
  const weekCount = (h, d) => { const s = weekStart(d); let n = 0; for (let i = 0; i < 7; i++) if (val(h, S.addDays(s, i))) n++; return n; };
  function dayScore(d) {
    const hs = dailyOn(d);
    const rd = d <= today() ? readingOn(d) : null;
    const total = hs.length + (rd?.due ? 1 : 0);
    const done = hs.filter((h) => val(h, d)).length + (rd?.done ? 1 : 0);
    const weeklyDone = weeklyAll().some((h) => val(h, d));
    return { total, done, ratio: total ? done / total : 0, weeklyDone };
  }
  function committed(d) {
    const x = day(d);
    if (x.rest) return false;
    const s = dayScore(d);
    return (s.total > 0 && s.ratio >= T.settings.minRatio) || (!!x.top && !!x.topDone) || (s.total === 0 && s.weeklyDone);
  }
  // السلسلة: يوم السماح يسدّ يوماً واحداً بين يومين ملتزمين (عدد محدود كل شهر)، ويوم الراحة محايد
  function streakInfo() {
    const end = today();
    const todayDone = committed(end);
    const stop = todayDone ? end : S.addDays(end, -1);
    let run = 0, best = 0, pending = null, graceUsed = {}, graces = new Set(), lastMiss = null, prevRun = 0;
    const first = T.created < end ? T.created : end;
    for (let d = first; d <= stop; d = S.addDays(d, 1)) {
      if (day(d).rest) continue;
      if (committed(d)) {
        if (pending) { graceUsed[pending.slice(0, 7)] = (graceUsed[pending.slice(0, 7)] || 0) + 1; graces.add(pending); pending = null; }
        run++;
        best = Math.max(best, run);
      } else {
        const m = d.slice(0, 7);
        if (!pending && run > 0 && (graceUsed[m] || 0) < T.settings.grace) pending = d;
        else { if (run) prevRun = run; run = 0; pending = null; lastMiss = d; }
      }
    }
    const m = end.slice(0, 7);
    return {
      cur: run, best, todayDone, atRisk: !!pending && !todayDone, pending,
      graceLeft: Math.max(0, T.settings.grace - (graceUsed[m] || 0) - (pending && pending.slice(0, 7) === m ? 1 : 0)),
      graces, broken: run === 0 && prevRun > 0 && lastMiss && S.daysBetween(lastMiss, end) <= 3, prevRun,
    };
  }
  function dayKind(d, info) {
    if (d > today()) return "future";
    if (day(d).rest) return "rest";
    if (committed(d)) return "on";
    if (info.graces.has(d) || info.pending === d) return "grace";
    if (d === today()) return "now";
    if (d < T.created) return "none";
    return "miss";
  }
  // تحدي التسعين
  function chDay(d) {
    const c = T.challenge;
    if (!c || d < c.start) return "future";
    const hs = T.habits.filter((h) => c.habitIds.includes(h.id));
    const ok = hs.length ? hs.every((h) => val(h, d)) : committed(d);
    if (ok) return "on";
    if (day(d).rest) return "rest";
    return d > today() ? "future" : d === today() ? "now" : "miss";
  }
  function chStats() {
    const c = T.challenge;
    const cells = Array.from({ length: 90 }, (_, i) => { const d = S.addDays(c.start, i); return { d, k: chDay(d) }; });
    const idx = Math.min(89, Math.max(0, S.daysBetween(c.start, today())));
    const done = cells.filter((x) => x.k === "on").length;
    let run = 0, best = 0;
    for (const x of cells) { if (x.k === "on") best = Math.max(best, ++run); else if (x.k === "miss") run = 0; }
    return { cells, idx, done, best, phase: Math.floor(idx / 30), finished: S.daysBetween(c.start, today()) >= 89 };
  }

  /* ============ الرسائل ============ */
  const allQuotes = () => [...T.quotes.map((q) => ({ ...q, mine: true })), ...TQ];
  function pickQuote(ctx, seed) {
    const pool = allQuotes().filter((q) => q.ctx?.includes(ctx));
    if (!pool.length) return null;
    const w = pool.flatMap((q) => Array(q.mine || T.fav.includes(q.id) ? 3 : 1).fill(q));
    if (seed == null) return w[Math.floor(Math.random() * w.length)];
    let h = 0;
    for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return w[h % w.length];
  }
  const quoteHTML = (q, cls = "") =>
    !q ? "" : `<figure class="tq ${cls}">${q.a ? `<div class="tq-verse"><span>${esc(q.a)}</span><span>${esc(q.b)}</span></div>` : `<blockquote>${esc(q.t)}</blockquote>`}${q.by ? `<figcaption>— ${esc(q.by)}${q.src ? ` <small>(${esc(q.src)})</small>` : ""}</figcaption>` : ""}</figure>`;
  // بطاقة رسالة منبثقة أسفل الشاشة (لا تقاطع العمل)
  function popQuote(ctx, title, quiet = false) {
    if (Date.now() - lastQuoteAt < 90_000 && ctx === "done") return;
    lastQuoteAt = Date.now();
    const q = pickQuote(ctx);
    if (!q) return;
    $("#tq-pop")?.remove();
    const el = document.createElement("div");
    el.id = "tq-pop";
    el.className = "tq-pop";
    el.setAttribute("role", "status");
    el.innerHTML = `<div class="tq-pop-h">${esc(title)}<button aria-label="إغلاق">×</button></div>${quoteHTML(q)}`;
    document.body.appendChild(el);
    if (!quiet) setTimeout(() => sfx.slide(), 120);
    const kill = () => { el.classList.add("out"); setTimeout(() => el.remove(), 300); };
    el.querySelector("button").onclick = kill;
    setTimeout(kill, 6500);
  }

  /* ============ مؤثرات ============ */
  function burst(el, color = "var(--gold)") {
    if (!el || reduced()) return;
    const r = el.getBoundingClientRect();
    const b = document.createElement("span");
    b.className = "burst";
    b.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--c:${color}`;
    b.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg;--d:${22 + (i % 3) * 8}px"></i>`).join("");
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 700);
  }
  function confetti() {
    if (reduced()) return;
    const c = document.createElement("div");
    c.className = "trk-confetti";
    const cols = ["#d9ad52", "#f0cf85", "#1f9d6b", "#1d524d", "#c4532d"];
    c.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="--x:${Math.random() * 100}vw;--r:${Math.random() * 720 - 360}deg;--t:${1.6 + Math.random() * 1.2}s;--dl:${Math.random() * 0.25}s;background:${cols[i % 5]}"></i>`).join("");
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3200);
  }
  // جرّة قلم حقيقية عند الإنجاز، وصمت عند التراجع
  const tick = (ok = true) => ok && sfx.tick();
  function countUp(el, to) {
    if (!el) return;
    const from = Number(el.dataset.v || 0);
    el.dataset.v = to;
    if (reduced() || from === to) return (el.textContent = to);
    const t0 = performance.now(), dur = 520;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const stagger = (root, sel) => {
    if (reduced()) return;
    $$(sel, root).slice(0, 30).forEach((el, i) => {
      el.style.animationDelay = Math.min(i * 45, 420) + "ms";
      el.classList.add("st");
      const end = (e) => { if (e.animationName !== "stLand") return; el.removeEventListener("animationend", end); el.classList.remove("st"); el.style.animationDelay = ""; };
      el.addEventListener("animationend", end);
    });
  };

  /* ============ الإطار ============ */
  async function render(t) {
    tab = TABS.some(([k]) => k === t) ? t : "today";
    load();
    app.innerHTML = `${topbar()}<main class="wrap view with-nav trk" id="trk">
      <div class="trk-head"><h1>المتابعة</h1><span id="trk-sync" class="trk-sync" data-s="ok" title="محفوظ"></span></div>
      <nav class="trk-tabs" role="tablist">${TABS.map(([k, l]) => `<a href="#/track/${k}" role="tab" class="${k === tab ? "on" : ""}" aria-selected="${k === tab}">${l}</a>`).join("")}</nav>
      <div id="trk-panel" class="trk-panel"></div>
    </main>${footer()}${navBar("track")}`;
    $("#trk").addEventListener("click", onClick);
    $("#trk").addEventListener("change", onChange);
    syncReading();
    paint(true);
    milestone();
    if (await pull()) paint(false);
    if (!state.rooms) K.loadRooms?.().then(() => { syncReading(); paint(false); });
  }
  // تبديل التبويب بانزلاق بدل إعادة بناء الصفحة
  function switchTab(t) {
    if (t === tab) return;
    const dir = TABS.findIndex(([k]) => k === t) > TABS.findIndex(([k]) => k === tab) ? 1 : -1;
    tab = t;
    $$(".trk-tabs a").forEach((a) => { const on = a.getAttribute("href").endsWith("/" + t); a.classList.toggle("on", on); a.setAttribute("aria-selected", on); });
    history.replaceState(null, "", "#/track/" + t);
    const p = $("#trk-panel");
    p.style.setProperty("--dir", dir);
    if (reduced()) return paint(true);
    // يخرج المحتوى القديم بحركة حاسمة (0.16ث) ثم يدخل الجديد وهو متحرك
    p.classList.remove("swap");
    p.classList.add("leave");
    clearTimeout(switchTab.t);
    switchTab.t = setTimeout(() => { p.classList.remove("leave"); p.style.setProperty("--dir", dir); paint(true); }, 160);
  }
  function paint(animate = false, flash = null) {
    const p = $("#trk-panel");
    if (!p) return;
    const info = streakInfo();
    p.innerHTML = { today: pToday, habits: pHabits, goals: pGoals, streak: pStreak, quotes: pQuotes }[tab](info);
    if (animate && !reduced()) {
      p.classList.remove("swap");
      void p.offsetWidth;
      p.classList.add("swap");
      stagger(p, ".trk-card, .goal, .q-item, .hrow");
    }
    $$(".hm-grid, .ch-grid", p).forEach((g) => animate && !reduced() && g.classList.add("cells-in"));
    $$("[data-count]", p).forEach((el) => countUp(el, Number(el.dataset.count)));
    if (animate && !reduced()) $$(".trk-hero h2, .sb-n, .big-n", p).forEach((el, i) => { el.style.animationDelay = 120 + i * 60 + "ms"; el.classList.add("land"); });
    if (flash) {
      const el = p.querySelector(`[data-key="${flash}"]`);
      if (el) { el.classList.add("just"); burst(el.querySelector(".hchk") || el); }
    }
  }

  /* ============ اليوم ============ */
  function pToday(info) {
    const t = today(), x = day(t), sc = dayScore(t), hs = dailyOn(t), rd = readingOn(t);
    const pct = sc.total ? Math.round(sc.ratio * 100) : x.topDone ? 100 : 0;
    const startQ = pickQuote("start", t + state.user.username);
    const C = 2 * Math.PI * 34;
    const week = Array.from({ length: 7 }, (_, i) => S.addDays(t, i - 6));
    const fri = wd(t) === 5;
    return `
    ${info.broken ? `<div class="trk-card trk-stumble"><div class="row between"><b>انقطعت السلسلة، والباب مفتوح</b><span class="muted tiny">أفضل سلسلة لك ${info.best} ${info.best > 10 ? "يوماً" : "أيام"}</span></div>
      <p class="muted" style="margin:6px 0 10px">العبرة بالعودة لا بالكمال. أنجز اليوم الحد الأدنى من عاداتك وتبدأ سلسلة جديدة.</p>${quoteHTML(pickQuote("stumble", t))}</div>` : ""}
    ${info.atRisk ? `<div class="trk-card trk-risk"><b>🕊️ استعملنا لك يوم سماح أمس</b><p class="muted" style="margin:4px 0 0">أكمل يومك هذا لتبقى سلسلتك (${info.cur}) قائمة. بقي لك هذا الشهر ${info.graceLeft} ${info.graceLeft === 1 ? "يوم سماح" : "أيام سماح"}.</p></div>` : ""}
    <section class="trk-card trk-hero">
      <div class="trk-hero-top">
        <div><div class="muted tiny">${esc(fWeekday.format(new Date()))} • ${esc(hijri(t, true))} • ${esc(fFull.format(new Date()))}</div>
          <h2>${x.rest ? "يوم راحة" : pct >= 100 ? "يوم مكتمل، بارك الله فيك" : pct > 0 ? "واصل، أنت في الطريق" : "ابدأ يومك بنيّة"}</h2></div>
        <div class="ring" aria-label="إنجاز اليوم ${pct}%"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" class="ring-bg"/><circle cx="40" cy="40" r="34" class="ring-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/></svg><b><span data-count="${pct}">0</span>%</b></div>
      </div>
      <div class="trk-stats">
        <div class="st-chip streak-chip ${info.cur ? "lit" : ""}"><span class="flame">${I.fire}</span><b data-count="${info.cur}">0</b><small>يوماً متتالياً</small></div>
        <div class="st-chip"><b>${sc.done}/${sc.total}</b><small>عادات اليوم</small></div>
        <div class="st-chip"><b>${info.graceLeft}</b><small>أيام سماح متبقية</small></div>
      </div>
      ${quoteHTML(startQ, "tq-start")}
    </section>

    <section class="trk-card">
      <div class="trk-title"><h3>الأولوية التي لا تقبل التأجيل</h3></div>
      <div class="top-row ${x.topDone ? "done" : ""}" data-key="top">
        <button class="hchk" data-t="topdone" aria-pressed="${!!x.topDone}" aria-label="أنجزت الأولوية" ${x.top ? "" : "disabled"}>${I.check}</button>
        <input class="input top-in" id="top-in" maxlength="140" placeholder="أهم أمر واحد إن أنجزته فيومك ناجح" value="${esc(x.top || "")}">
      </div>
      <details class="side-tasks" ${x.tasks?.length ? "open" : ""}><summary>مهام مساندة (حتى ثلاث)</summary>
        ${(x.tasks || []).map((k) => `<div class="task ${k.done ? "done" : ""}" data-key="k:${k.id}"><button class="hchk sm" data-t="task" data-id="${k.id}" aria-pressed="${!!k.done}">${I.check}</button><span>${esc(k.t)}</span><button class="x" data-t="deltask" data-id="${k.id}" aria-label="حذف">×</button></div>`).join("")}
        ${(x.tasks || []).length < 3 ? `<form class="task-add" data-f="task"><input class="input" name="t" maxlength="100" placeholder="أضف مهمة"><button class="btn btn-soft btn-sm">${I.plus}</button></form>` : ""}
      </details>
    </section>

    <section class="trk-card">
      <div class="trk-title"><h3>عادات اليوم</h3><a class="tiny" href="#/track/habits">إدارة العادات</a></div>
      ${rd?.due ? `<div class="hrow auto ${rd.done ? "done" : ""}"><span class="hchk auto-chk" aria-hidden="true">${I.check}</span><div class="hname"><b>📚 ورد القراءة</b><small>${rd.done ? "أنجزته في غرفتك" : `يُحتسب تلقائياً حين تنجز وردك${rd.n > 1 ? ` في ${rd.n} قراءات` : ""}`}</small></div><a class="btn btn-ghost btn-sm" href="#/">افتح</a></div>` : ""}
      ${hs.length ? hs.map((h) => habitRow(h, t)).join("") : !rd?.due ? `<div class="trk-empty"><p>لا عادات بعد. ابدأ بعادة واحدة صغيرة، فالقليل الدائم خير من الكثير المنقطع.</p><button class="btn btn-primary btn-sm" data-t="pickopen">${I.plus} اختر من القائمة</button></div>` : ""}
      ${weeklyAll().length ? `<div class="weekly-today">${weeklyAll().map((h) => { const n = weekCount(h, t); return `<button class="wk-chip ${val(h, t) ? "on" : ""}" data-t="hab" data-id="${h.id}" data-key="h:${h.id}"><span>${esc(h.icon || "•")} ${esc(h.name)}</span><small>${n}/${h.times || 1} هذا الأسبوع</small></button>`; }).join("")}</div>` : ""}
    </section>

    <section class="trk-card">
      <div class="trk-title"><h3>كيف كان يومك؟</h3>${x.rating ? `<span class="muted tiny">${["", "متعب", "دون المأمول", "مقبول", "جيد", "ممتاز"][x.rating]}</span>` : ""}</div>
      <div class="stars" role="radiogroup" aria-label="تقييم اليوم">${[1, 2, 3, 4, 5].map((n) => `<button role="radio" aria-checked="${x.rating === n}" class="${x.rating >= n ? "on" : ""}" data-t="rate" data-n="${n}" aria-label="${n} من 5">★</button>`).join("")}</div>
      <input class="input" id="day-note" maxlength="200" placeholder="سطر اليوم: ماذا تعلمت أو ما الذي تحسّنه غداً؟" value="${esc(x.note || "")}">
      <label class="rest-tg"><span class="switch"><input type="checkbox" data-c="rest" ${x.rest ? "checked" : ""}><i></i></span><span>اجعل اليوم يوم راحة <small class="muted">(لا يُحتسب ولا يقطع السلسلة)</small></span></label>
    </section>

    <section class="trk-card">
      <div class="trk-title"><h3>آخر سبعة أيام</h3></div>
      <div class="week7">${week.map((d) => `<div class="w7"><i class="k-${dayKind(d, info)}"></i><small>${SHORT[wd(d)]}</small></div>`).join("")}</div>
      ${legend()}
    </section>
    ${fri ? weeklyReview(t, info) : ""}`;
  }
  function habitRow(h, d) {
    const v = val(h, d);
    return `<div class="hrow ${v ? "done" : ""} ${v === 0.5 ? "half" : ""}" data-key="h:${h.id}">
      <button class="hchk" data-t="hab" data-id="${h.id}" aria-pressed="${!!v}" aria-label="${esc(h.name)}">${I.check}</button>
      <div class="hname"><b>${esc(h.icon || "")} ${esc(h.name)}</b><small>${v === 0.5 ? `أنجزت الحد الأدنى: ${esc(h.mini)}` : !v && h.remind ? `🔔 ${esc(fmtTime(h.remind))}${hStreak(h) > 1 ? ` • ${hStreak(h)} أيام متتالية` : ""}` : hStreak(h) > 1 ? `${hStreak(h)} أيام متتالية` : h.goalId ? `يخدم: ${esc(T.goals.find((g) => g.id === h.goalId)?.title || "")}` : ""}</small></div>
      ${h.mini && !v ? `<button class="btn btn-soft btn-sm mini-btn" data-t="mini" data-id="${h.id}" title="${esc(h.mini)}">الحد الأدنى</button>` : ""}
    </div>`;
  }
  function hStreak(h) {
    let n = 0, d = val(h, today()) ? today() : S.addDays(today(), -1);
    for (let i = 0; i < 400; i++, d = S.addDays(d, -1)) {
      if (!(h.wdays || [0, 1, 2, 3, 4, 5, 6]).includes(wd(d)) || day(d).rest) continue;
      if (val(h, d)) n++; else break;
    }
    return n;
  }
  const legend = () => `<div class="legend"><span><i class="k-on"></i>ملتزم</span><span><i class="k-grace"></i>سماح</span><span><i class="k-rest"></i>راحة</span><span><i class="k-miss"></i>فائت</span></div>`;
  function weeklyReview(t, info) {
    const days = Array.from({ length: 7 }, (_, i) => S.addDays(weekStart(t), i));
    const on = days.filter((d) => committed(d)).length;
    const bestH = dailyOnAll().map((h) => [h, days.filter((d) => val(h, d)).length]).sort((a, b) => b[1] - a[1])[0];
    const x = day(t);
    return `<section class="trk-card review"><div class="trk-title"><h3>🗓️ مراجعة الأسبوع</h3><span class="muted tiny">${on} من 7 أيام ملتزمة</span></div>
      ${bestH && bestH[1] ? `<p class="muted" style="margin:0 0 8px">أثبت عادة هذا الأسبوع: <b>${esc(bestH[0].name)}</b> (${bestH[1]} أيام)</p>` : ""}
      <textarea class="input" id="review-in" rows="2" maxlength="400" placeholder="ما الذي نجح هذا الأسبوع؟ وما خطوة واحدة تحسّنها في القادم؟">${esc(x.review || "")}</textarea></section>`;
  }
  const dailyOnAll = () => T.habits.filter((h) => h.freq !== "weekly" && !h.archivedAt);

  /* ============ العادات ============ */
  function pHabits(info) {
    const t = today();
    const start = S.addDays(weekStart(t), -77); // 12 أسبوعاً
    const cells = Array.from({ length: 84 }, (_, i) => S.addDays(start, i));
    const act = T.habits.filter((h) => !h.archivedAt), arch = T.habits.filter((h) => h.archivedAt);
    return `
    <section class="trk-card">
      <div class="trk-title"><h3>سجل الالتزام</h3><span class="muted tiny">آخر ١٢ أسبوعاً</span></div>
      <div class="hm-wrap"><div class="hm-days">${["أحد", "", "ثلاثاء", "", "خميس", "", "سبت"].map((d) => `<small>${d}</small>`).join("")}</div>
      <div class="hm-grid">${cells.map((d, i) => `<i class="k-${dayKind(d, info)}" style="--i:${Math.floor(i / 7) + (i % 7)}" title="${esc(d)}"></i>`).join("")}</div></div>
      ${legend()}
    </section>
    <section class="trk-card">
      <div class="trk-title"><h3>عاداتي</h3><button class="btn btn-primary btn-sm" data-t="newhab">${I.plus} عادة جديدة</button></div>
      ${act.length ? act.map((h) => habitCard(h)).join("") : `<div class="trk-empty"><p>اختر عادة من القوالب أو أنشئ عادتك.</p></div>`}
    </section>
    ${remindersCard()}
    <section class="trk-card" id="pick-card">
      <div class="trk-title"><h3>اختر ما تتابعه</h3><span class="muted tiny">حدّد ثم أضف</span></div>
      ${pickerHTML()}
    </section>
    ${arch.length ? `<details class="trk-card"><summary><b>عادات مؤرشفة (${arch.length})</b></summary>${arch.map((h) => `<div class="row between arch"><span>${esc(h.icon || "")} ${esc(h.name)}</span><button class="btn btn-ghost btn-sm" data-t="unarch" data-id="${h.id}">استعادة</button></div>`).join("")}</details>` : ""}`;
  }
  function habitCard(h) {
    const t = today();
    const last = Array.from({ length: 14 }, (_, i) => S.addDays(t, i - 13));
    const sched = h.freq === "weekly" ? null : h.wdays || [0, 1, 2, 3, 4, 5, 6];
    const doneN = last.filter((d) => val(h, d)).length;
    const due = sched ? last.filter((d) => sched.includes(wd(d)) && d >= h.created).length : 0;
    return `<div class="hcard" data-key="h:${h.id}">
      <div class="row between"><b class="hc-name">${esc(h.icon || "")} ${esc(h.name)}</b><button class="btn btn-ghost btn-sm" data-t="edithab" data-id="${h.id}">تعديل</button></div>
      <div class="muted tiny">${h.freq === "weekly" ? `أسبوعية: ${h.times || 1} في الأسبوع • هذا الأسبوع ${weekCount(h, t)}` : `${sched.length === 7 ? "يومية" : sched.map((d) => K.WEEKDAYS[d]).join("، ")} • التزام آخر أسبوعين ${due ? Math.round((doneN / due) * 100) : 0}%`}${h.mini ? ` • الحد الأدنى: ${esc(h.mini)}` : ""}${h.remind ? ` • 🔔 ${esc(fmtTime(h.remind))}` : ""}</div>
      <div class="h14">${last.map((d) => `<i class="${val(h, d) === 1 ? "on" : val(h, d) ? "half" : sched && !sched.includes(wd(d)) ? "off" : ""}" title="${esc(d)}"></i>`).join("")}</div>
    </div>`;
  }
  /* ---- قائمة المهام الشائعة: اختيار متعدد ---- */
  const normN = (n) => String(n || "").replace(/[\u064B-\u0652\u0640]/g, "").trim();
  const hasTpl = (x) => T.habits.some((h) => !h.archivedAt && (h.tpl === x.key || normN(h.name) === normN(x.name)));
  function pickerHTML() {
    return `<div class="pick-list">${HABIT_GROUPS.map((g) => `<div class="pick-grp"><h4>${esc(g.name)}</h4><div class="pick-chips">${g.items.map((x) => {
      const on = hasTpl(x);
      return `<label class="pick ${on ? "added" : ""}"><input type="checkbox" name="tpl" value="${x.key}" ${on ? "disabled" : ""}><span><i>${x.icon}</i>${esc(x.name)}${x.freq === "weekly" ? `<small>${x.times}× أسبوعياً</small>` : ""}${on ? `<b class="pk-ok">✓</b>` : ""}</span></label>`;
    }).join("")}</div></div>`).join("")}</div>
      <div class="pick-bar"><button class="btn btn-primary" data-t="pickadd" disabled>${I.plus} أضف المحدد</button><button class="btn btn-ghost btn-sm" data-t="newhab">عادة خاصة</button></div>`;
  }
  function pickCount(root) {
    const n = $$(".pick input:checked", root).length, b = $("[data-t=pickadd]", root);
    if (!b) return;
    b.disabled = !n;
    b.innerHTML = `${I.plus} ${n ? `أضف المحدد (${n})` : "أضف المحدد"}`;
  }
  function addPicked(root) {
    const keys = $$(".pick input:checked", root).map((i) => i.value);
    if (!keys.length) return 0;
    keys.forEach((k) => {
      const x = HABIT_TEMPLATES.find((y) => y.key === k);
      if (!x || hasTpl(x)) return;
      T.habits.push({ id: uid(), created: today(), log: {}, tpl: x.key, name: x.name, icon: x.icon, freq: x.freq || "daily", wdays: [0, 1, 2, 3, 4, 5, 6], times: x.times || 1, mini: x.mini || "", goalId: null, remind: "" });
    });
    save();
    sfx.card();
    toast(keys.length > 1 ? `أُضيفت ${keys.length} عادات، ابدأ بها اليوم 🌱` : "أُضيفت العادة، ابدأ بها اليوم 🌱");
    return keys.length;
  }
  function pickerModal() {
    openModal(`<h2>اختر ما تتابعه</h2><p class="muted tiny" style="margin:-4px 0 10px">حدّد ما يناسبك، ويمكنك تعديل أي عادة بعد إضافتها (أيامها وحدّها الأدنى وتذكيرها).</p><div id="pk-m">${pickerHTML()}</div>`, (m, close) => {
      m.addEventListener("change", (e) => e.target.matches(".pick input") && pickCount(m));
      m.addEventListener("click", (e) => {
        const b = e.target.closest("[data-t]");
        if (!b) return;
        if (b.dataset.t === "pickadd") { if (addPicked(m)) { close(); paint(true); } }
        else if (b.dataset.t === "newhab") { close(); habitForm(); }
      });
    });
  }

  function habitForm(h = null, tpl = null) {
    const x = h || { name: tpl?.name || "", icon: tpl?.icon || "", freq: tpl?.freq || "daily", times: tpl?.times || 3, wdays: [0, 1, 2, 3, 4, 5, 6], mini: tpl?.mini || "", goalId: null };
    openModal(`<h2>${h ? "تعديل العادة" : "عادة جديدة"}</h2>
      <form class="stack" id="hf">
        <div class="row" style="gap:8px;flex-wrap:nowrap"><label class="field" style="width:76px"><span>رمز</span><input class="input" name="icon" maxlength="4" value="${esc(x.icon)}" placeholder="📖" style="text-align:center"></label>
        <label class="field" style="flex:1"><span>اسم العادة</span><input class="input" name="name" required maxlength="60" value="${esc(x.name)}" placeholder="مثال: ورد القرآن"></label></div>
        <div class="seg"><button type="button" class="${x.freq !== "weekly" ? "on" : ""}" data-fq="daily">يومية</button><button type="button" class="${x.freq === "weekly" ? "on" : ""}" data-fq="weekly">أسبوعية</button></div>
        <div id="fq-daily" ${x.freq === "weekly" ? "hidden" : ""}><span class="muted tiny">أيامها</span><div class="wd-pick">${K.WEEKDAYS.map((n, i) => `<label><input type="checkbox" name="wd" value="${i}" ${(x.wdays || []).includes(i) ? "checked" : ""}><span>${SHORT[i]}</span></label>`).join("")}</div></div>
        <label class="field" id="fq-weekly" ${x.freq === "weekly" ? "" : "hidden"}><span>كم مرة في الأسبوع؟</span><input class="input" type="number" name="times" min="1" max="7" value="${x.times || 1}"></label>
        <label class="field"><span>🔔 تذكير في وقتها <small class="muted">(اختياري، يصل إشعاراً إن لم تُنجزها)</small></span><input class="input" type="time" name="remind" step="900" value="${esc(x.remind || "")}" style="max-width:180px"></label>
        <label class="field"><span>الحد الأدنى <small class="muted">(نسخة صغيرة لليوم المتعب تحفظ السلسلة)</small></span><input class="input" name="mini" maxlength="60" value="${esc(x.mini)}" placeholder="مثال: صفحة واحدة"></label>
        ${T.goals.length ? `<label class="field"><span>تخدم هدفاً</span><select class="input" name="goalId"><option value="">بلا</option>${T.goals.filter((g) => !g.done).map((g) => `<option value="${g.id}" ${x.goalId === g.id ? "selected" : ""}>${esc(g.title)}</option>`).join("")}</select></label>` : ""}
        <div class="row" style="gap:8px">${h ? `<button type="button" class="btn btn-danger btn-sm" id="h-arch">أرشفة</button>` : ""}<span style="flex:1"></span><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary">${h ? "حفظ" : "إضافة"}</button></div>
      </form>`, (m, close) => {
      let fq = x.freq;
      $$("[data-fq]", m).forEach((b) => (b.onclick = () => {
        fq = b.dataset.fq;
        $$("[data-fq]", m).forEach((y) => y.classList.toggle("on", y === b));
        $("#fq-daily", m).hidden = fq === "weekly";
        $("#fq-weekly", m).hidden = fq !== "weekly";
      }));
      $("#h-arch", m) && ($("#h-arch", m).onclick = () => { h.archivedAt = today(); save(); close(); paint(); toast("أُرشفت العادة، وسجلها محفوظ"); });
      $("#hf", m).onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const wdays = fd.getAll("wd").map(Number);
        if (fq !== "weekly" && !wdays.length) return toast("اختر يوماً واحداً على الأقل", true);
        const o = h || { id: uid(), created: today(), log: {} };
        Object.assign(o, { name: String(fd.get("name")).trim(), icon: String(fd.get("icon") || "").trim(), freq: fq, wdays, times: Math.min(7, Math.max(1, Number(fd.get("times")) || 1)), mini: String(fd.get("mini") || "").trim(), goalId: fd.get("goalId") || null, remind: String(fd.get("remind") || "") });
        if (!h) T.habits.push(o);
        save();
        close();
        paint(true, "h:" + o.id);
        if (!h) sfx.card();
        toast(h ? "حُفظت العادة" : "أُضيفت العادة، ابدأ بها اليوم 🌱");
      };
    });
  }


  /* ============ التذكيرات ============ */
  const RKINDS = { start: "بداية اليوم", left: "ما بقي من اليوم", review: "مراجعة المساء", custom: "رسالة خاصة" };
  const RPRESETS = [["start", "06:00"], ["left", "21:00"], ["review", "22:30"]];
  const fmtTime = (hm) => { const [h, m] = hm.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "ص" : "م"}`; };
  let pushState = null; // null: لم نتحقق بعد
  async function checkPush() {
    const P = K.push;
    if (!P.supported()) return (pushState = P.iosNeedsInstall() ? "ios" : "unsupported");
    if (Notification.permission === "denied") return (pushState = "denied");
    try {
      const st = await P.status();
      if (!st.available) return (pushState = "server");
      pushState = st.enabled && (await P.localSub()) ? "on" : "off";
    } catch { pushState = "off"; }
  }
  function remindersCard() {
    if (pushState === null) checkPush().then(() => tab === "habits" && $("#rem-card") && ($("#rem-card").outerHTML = remindersCard()));
    const rs = T.settings.reminders || [];
    const withTime = T.habits.filter((h) => !h.archivedAt && h.remind);
    const msg = {
      ios: `<div class="alert info" style="margin:0">على الآيفون: ثبّت الأنِيس على الشاشة الرئيسية، وافتحه من أيقونته، ثم فعّل الإشعارات من هنا.</div>`,
      unsupported: `<div class="muted tiny">هذا المتصفح لا يدعم الإشعارات.</div>`,
      denied: `<div class="alert" style="margin:0">الإشعارات محظورة لهذا الموقع. اسمح بها من إعدادات المتصفح ثم عد إلى هنا.</div>`,
      server: `<div class="alert calm" style="margin:0">التذكيرات متوقفة حالياً في الموقع كله. ما تضبطه هنا يُحفظ، ويعمل حين تُفعَّل.</div>`,
      off: `<div class="rem-off"><span>فعّل الإشعارات على هذا الجهاز لتصلك التذكيرات</span><button class="btn btn-gold btn-sm" data-t="pushon">🔔 تفعيل</button></div>`,
      on: `<div class="rem-on"><span>✓ الإشعارات مفعّلة على هذا الجهاز<small class="muted" style="display:block">قد يصل التذكير متأخراً عن وقته، فلا تعتمد عليه وحده في المواعيد الدقيقة</small></span><button class="btn btn-ghost btn-sm" data-t="pushtest">إشعار تجريبي</button></div>`,
    }[pushState] || `<div class="muted tiny">جارٍ التحقق من الإشعارات…</div>`;
    return `<section class="trk-card" id="rem-card">
      <div class="trk-title"><h3>🔔 التذكيرات</h3><span class="muted tiny">بتوقيت جهازك</span></div>
      ${msg}
      <div class="rem-sec"><b>تذكيرات يومية</b><small class="muted">تختار وقتها ونوعها، ولا يصلك تذكير «ما بقي» إن أنجزت كل شيء</small></div>
      ${rs.map((r) => `<div class="rem-row ${r.on === false ? "off" : ""}" data-key="r:${r.id}">
        <select class="input" data-r="kind" data-id="${r.id}">${Object.entries(RKINDS).map(([k, l]) => `<option value="${k}" ${r.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <input class="input" type="time" step="900" data-r="time" data-id="${r.id}" value="${esc(r.time)}">
        <span class="switch"><input type="checkbox" data-r="on" data-id="${r.id}" ${r.on === false ? "" : "checked"} aria-label="تشغيل التذكير"><i></i></span>
        <button class="x" data-t="remdel" data-id="${r.id}" aria-label="حذف">×</button>
        ${r.kind === "custom" ? `<input class="input rem-text" data-r="text" data-id="${r.id}" maxlength="160" placeholder="نص التذكير، مثال: لا تنسَ ورد المساء" value="${esc(r.text || "")}">` : ""}
      </div>`).join("")}
      ${rs.length < 5 ? `<div class="rem-add">${rs.length ? `<button class="btn btn-soft btn-sm" data-t="remadd">${I.plus} تذكير يومي</button>` : RPRESETS.map(([k, t]) => `<button class="btn btn-soft btn-sm" data-t="remadd" data-k="${k}" data-time="${t}">${I.plus} ${RKINDS[k]} ${fmtTime(t)}</button>`).join("")}</div>` : ""}
      <div class="rem-sec"><b>تذكير كل عادة في وقتها</b><small class="muted">يصل فقط إن لم تُنجزها، ولا يصل في يوم الراحة</small></div>
      ${withTime.length ? `<div class="rem-habits">${withTime.map((h) => `<button class="rem-h" data-t="edithab" data-id="${h.id}">${esc(h.icon || "•")} ${esc(h.name)} <b>${esc(fmtTime(h.remind))}</b></button>`).join("")}</div>` : ""}
      <p class="muted tiny" style="margin:6px 0 0">${withTime.length ? "لتغيير وقت عادة أو إضافة وقت لعادة أخرى: «تعديل» في بطاقتها." : "لم تضبط وقتاً لأي عادة بعد. افتح «تعديل» في بطاقة العادة واختر وقت التذكير."}</p>
    </section>`;
  }

  /* ============ الأهداف ============ */
  function pGoals() {
    return `<section class="trk-card goals-intro"><p class="muted" style="margin:0">قسّم أهدافك على ثلاثة آفاق، واربط كل هدف بخطوات عملية أو بعادة تخدمه يومياً.</p>
      <button class="btn btn-primary btn-sm" data-t="newgoal">${I.plus} هدف جديد</button></section>
      ${Object.entries(TERMS).map(([k, tm]) => {
        const gs = T.goals.filter((g) => g.term === k).sort((a, b) => a.done - b.done);
        return `<section class="trk-card"><div class="trk-title"><h3>أهداف ${tm.name}</h3><span class="muted tiny">${tm.hint}</span></div>
          ${gs.length ? gs.map(goalCard).join("") : `<div class="trk-empty sm"><button class="btn btn-ghost btn-sm" data-t="newgoal" data-term="${k}">${I.plus} أضف هدفاً ${tm.name}</button></div>`}</section>`;
      }).join("")}`;
  }
  function goalCard(g) {
    const st = g.steps || [], n = st.filter((s) => s.done).length, pct = st.length ? Math.round((n / st.length) * 100) : g.done ? 100 : 0;
    const hs = T.habits.filter((h) => h.goalId === g.id && !h.archivedAt);
    const left = g.due ? S.daysBetween(today(), g.due) : null;
    return `<div class="goal ${g.done ? "done" : ""}" data-key="g:${g.id}">
      <div class="row between" style="flex-wrap:nowrap;gap:8px"><b class="g-title">${g.done ? "✅ " : ""}${esc(g.title)}</b><button class="btn btn-ghost btn-sm" data-t="editgoal" data-id="${g.id}">تعديل</button></div>
      ${g.why ? `<div class="g-why">النية والدافع: ${esc(g.why)}</div>` : ""}
      <div class="row between tiny muted"><span>${st.length ? `${n} من ${st.length} خطوات` : "بلا خطوات بعد"}</span>${left != null && !g.done ? `<span class="${left < 0 ? "late" : ""}">${left < 0 ? `تأخر ${-left} يوماً` : left === 0 ? "موعده اليوم" : `بقي ${left} يوماً`}</span>` : ""}</div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${st.map((s) => `<div class="task ${s.done ? "done" : ""}" data-key="s:${s.id}"><button class="hchk sm" data-t="step" data-g="${g.id}" data-id="${s.id}" aria-pressed="${!!s.done}">${I.check}</button><span>${esc(s.t)}</span></div>`).join("")}
      ${hs.length ? `<div class="g-habits">${hs.map((h) => `<span class="${val(h, today()) ? "on" : ""}">${esc(h.icon || "•")} ${esc(h.name)}</span>`).join("")}</div>` : ""}
      ${!g.done && st.length && n === st.length ? `<button class="btn btn-gold btn-sm" data-t="goaldone" data-id="${g.id}">حققت الهدف 🎯</button>` : ""}
    </div>`;
  }
  function goalForm(g = null, term = "short") {
    const x = g || { title: "", why: "", term, due: "", steps: [] };
    openModal(`<h2>${g ? "تعديل الهدف" : "هدف جديد"}</h2>
      <form class="stack" id="gf">
        <label class="field"><span>الهدف</span><input class="input" name="title" required maxlength="100" value="${esc(x.title)}" placeholder="مثال: ختم كتاب زاد المعاد"></label>
        <div class="seg">${Object.entries(TERMS).map(([k, tm]) => `<button type="button" data-tm="${k}" class="${x.term === k ? "on" : ""}">${tm.name}</button>`).join("")}</div>
        <label class="field"><span>النية والدافع</span><input class="input" name="why" maxlength="160" value="${esc(x.why)}" placeholder="لماذا هذا الهدف مهم لك؟"></label>
        <label class="field"><span>الموعد المستهدف <small class="muted">(اختياري)</small></span><input class="input" type="date" name="due" value="${esc(x.due || "")}"></label>
        <label class="field"><span>الخطوات العملية <small class="muted">(سطر لكل خطوة)</small></span><textarea class="input" name="steps" rows="4" placeholder="قراءة المجلد الأول&#10;تلخيص الفوائد">${esc((x.steps || []).map((s) => s.t).join("\n"))}</textarea></label>
        ${T.habits.filter((h) => !h.archivedAt).length ? `<div><span class="muted tiny">عادات داعمة</span><div class="hab-pick">${T.habits.filter((h) => !h.archivedAt).map((h) => `<label><input type="checkbox" name="hab" value="${h.id}" ${g && h.goalId === g.id ? "checked" : ""}><span>${esc(h.icon || "")} ${esc(h.name)}</span></label>`).join("")}</div></div>` : ""}
        <div class="row" style="gap:8px">${g ? `<button type="button" class="btn btn-danger btn-sm" id="g-del">${I.trash}</button>` : ""}<span style="flex:1"></span><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary">${g ? "حفظ" : "إضافة"}</button></div>
      </form>`, (m, close) => {
      let tm = x.term;
      $$("[data-tm]", m).forEach((b) => (b.onclick = () => { tm = b.dataset.tm; $$("[data-tm]", m).forEach((y) => y.classList.toggle("on", y === b)); }));
      $("#g-del", m) && ($("#g-del", m).onclick = async () => {
        close();
        if (!(await confirmBox("حذف الهدف", "سيُحذف الهدف وخطواته، وتبقى العادات المرتبطة به.", "حذف", true))) return;
        T.goals = T.goals.filter((y) => y.id !== g.id);
        T.habits.forEach((h) => h.goalId === g.id && (h.goalId = null));
        save();
        paint();
      });
      $("#gf", m).onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const lines = String(fd.get("steps") || "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 30);
        const o = g || { id: uid(), created: today(), done: false };
        const old = o.steps || [];
        Object.assign(o, { title: String(fd.get("title")).trim(), why: String(fd.get("why") || "").trim(), term: tm, due: fd.get("due") || "", steps: lines.map((t) => old.find((s) => s.t === t) || { id: uid(), t, done: false }) });
        const hab = fd.getAll("hab");
        T.habits.forEach((h) => { if (hab.includes(h.id)) h.goalId = o.id; else if (h.goalId === o.id) h.goalId = null; });
        if (!g) T.goals.push(o);
        save();
        close();
        paint(false, "g:" + o.id);
        if (!g) sfx.card();
      };
    });
  }

  /* ============ السلسلة والتحدي ============ */
  function pStreak(info) {
    const marks = [3, 7, 14, 21, 30, 40, 60, 90, 120, 180, 365];
    const next = marks.find((m) => m > info.cur) || info.cur + 30;
    const c = T.challenge;
    let ch = "";
    if (c) {
      const s = chStats();
      const ph = PHASES[s.phase];
      ch = `<section class="trk-card ch">
        <div class="trk-title"><h3>🏔️ ${esc(c.title || "تحدي التسعين يوماً")}</h3><span class="muted tiny">بدأ ${esc(c.start)}</span></div>
        <div class="ch-top"><div><b class="big-n" data-count="${s.finished ? 90 : s.idx + 1}">0</b><small> من 90</small></div><div><b class="big-n" data-count="${s.done}">0</b><small> يوماً منجزاً</small></div><div><b class="big-n" data-count="${s.best}">0</b><small> أطول تتابع</small></div></div>
        <div class="phases">${PHASES.map((p, i) => { const seg = s.cells.slice(i * 30, i * 30 + 30), dn = seg.filter((x) => x.k === "on").length; return `<div class="phase ${i === s.phase ? "cur" : i < s.phase ? "past" : ""}"><b>${i + 1}. ${p.name}</b><div class="bar"><i style="width:${Math.round((dn / 30) * 100)}%"></i></div><small>${dn}/30</small></div>`; }).join("")}</div>
        <p class="ph-hint">${s.finished ? "أتممت التسعين! ما بنيته الآن صار جزءاً منك، فاختر ما تبنيه فوقه." : esc(ph.hint)}</p>
        <div class="ch-grid">${s.cells.map((x, i) => `<i class="k-${x.k} ${i === s.idx && !s.finished ? "today" : ""} ${i % 30 === 29 ? "ph-end" : ""}" style="--i:${i}" title="اليوم ${i + 1} — ${esc(x.d)}"></i>`).join("")}</div>
        <div class="muted tiny">عادات التحدي: ${c.habitIds.length ? T.habits.filter((h) => c.habitIds.includes(h.id)).map((h) => esc(h.name)).join("، ") : "الالتزام اليومي العام"}</div>
        <div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-ghost btn-sm" data-t="chedit">تعديل</button><button class="btn btn-ghost btn-sm" data-t="chreset">${s.finished ? "تحدٍّ جديد" : "إعادة البدء"}</button></div>
      </section>`;
    } else {
      ch = `<section class="trk-card ch-empty"><div class="ch-art" aria-hidden="true">${[0, 1, 2].map((i) => `<span style="--i:${i}">${30 * (i + 1)}</span>`).join("")}</div>
        <h3>تحدي التسعين يوماً</h3><p class="muted">ثلاث مراحل، كل مرحلة ثلاثون يوماً: <b>التأسيس</b> ثم <b>الثبات</b> ثم <b>الرسوخ</b>. اختر عادة أو ثلاثاً جذرية تريد أن تصير جزءاً منك.</p>
        <button class="btn btn-gold" data-t="chnew">ابدأ التحدي</button></section>`;
    }
    return `<section class="trk-card streak-big">
      <div class="sb-flame ${info.cur ? "lit" : ""}">${I.fire}</div>
      <div><b class="sb-n" data-count="${info.cur}">0</b><div class="sb-l">${info.cur === 1 ? "يوم متتالٍ" : "يوماً متتالياً"}${info.todayDone ? " • اليوم محسوب ✓" : " • أكمل اليوم ليُحتسب"}</div></div>
      <div class="sb-meta"><span>أفضل سلسلة <b>${info.best}</b></span><span>السماح المتبقي <b>${info.graceLeft}/${T.settings.grace}</b></span><span>الهدف التالي <b>${next}</b></span></div>
      <div class="bar"><i style="width:${Math.min(100, Math.round((info.cur / next) * 100))}%"></i></div>
      <details class="rules"><summary>كيف تُحسب السلسلة؟</summary>
        <p>يُحتسب اليوم ملتزماً إذا أنجزت <b>${Math.round(T.settings.minRatio * 100)}%</b> من عادات اليوم على الأقل (والحد الأدنى يُحتسب إنجازاً)، أو أنجزت أولوية اليوم.</p>
        <p><b>يوم السماح:</b> إذا فاتك يوم واحد بين يومين ملتزمين لا تنقطع السلسلة، ولك منه ${T.settings.grace} كل شهر. يومان متتاليان يقطعانها.</p>
        <p><b>يوم الراحة:</b> تعلنه مسبقاً أو في يومه، فلا يُحتسب ولا يقطع السلسلة.</p>
        <div class="row" style="gap:10px;flex-wrap:wrap"><label class="field" style="flex:1;min-width:140px"><span>أيام السماح شهرياً</span><select class="input" data-c="grace">${[0, 1, 2, 3, 4].map((n) => `<option ${n === T.settings.grace ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label class="field" style="flex:1;min-width:140px"><span>نسبة اليوم الملتزم</span><select class="input" data-c="minRatio">${[0.34, 0.5, 0.75, 1].map((n) => `<option value="${n}" ${n === T.settings.minRatio ? "selected" : ""}>${Math.round(n * 100)}%</option>`).join("")}</select></label></div>
        <label class="rest-tg"><span class="switch"><input type="checkbox" data-c="linkReading" ${T.settings.linkReading ? "checked" : ""}><i></i></span><span>احتساب ورد القراءة من غرفي عادةً يومية</span></label>
      </details>
    </section>${ch}`;
  }
  function challengeForm(edit = false) {
    const c = edit ? T.challenge : { title: "تحدي التسعين يوماً", start: today(), habitIds: [] };
    const hs = T.habits.filter((h) => !h.archivedAt && h.freq !== "weekly");
    openModal(`<h2>${edit ? "تعديل التحدي" : "ابدأ تحدي التسعين"}</h2>
      <form class="stack" id="cf">
        <label class="field"><span>اسم التحدي</span><input class="input" name="title" maxlength="60" value="${esc(c.title)}"></label>
        <label class="field"><span>يبدأ في</span><input class="input" type="date" name="start" value="${esc(c.start)}"></label>
        <div><span class="muted tiny">العادات الجذرية (يُحتسب اليوم إذا أنجزتها كلها، ويكفي الحد الأدنى)</span>
        ${hs.length ? `<div class="hab-pick">${hs.map((h) => `<label><input type="checkbox" name="hab" value="${h.id}" ${c.habitIds.includes(h.id) ? "checked" : ""}><span>${esc(h.icon || "")} ${esc(h.name)}</span></label>`).join("")}</div>` : `<p class="muted tiny">لا عادات يومية بعد، فسيُحتسب يومك الملتزم العام. يمكنك إضافة عادات لاحقاً.</p>`}</div>
        <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-gold">${edit ? "حفظ" : "ابدأ"}</button></div>
      </form>`, (m, close) => {
      $("#cf", m).onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const habitIds = fd.getAll("hab").slice(0, 5);
        T.challenge = { ...(T.challenge && edit ? T.challenge : {}), title: String(fd.get("title") || "").trim() || "تحدي التسعين يوماً", start: fd.get("start") || today(), habitIds };
        save();
        close();
        paint(true);
        if (!edit) { confetti(); sfx.stamp(); popQuote("start", "بداية التسعين يوماً", true); }
      };
    });
  }

  /* ============ الرسائل ============ */
  let qFilter = "all";
  function pQuotes() {
    const list = allQuotes().filter((q) => qFilter === "all" || (qFilter === "fav" ? T.fav.includes(q.id) : qFilter === "mine" ? q.mine : q.ctx?.includes(qFilter) || q.tags?.includes(qFilter)));
    const chips = [["all", "الكل"], ["fav", "المفضلة"], ["mine", "رسائلي"], ...Object.entries(CONTEXTS), ...TAGS.map((t) => [t, t])];
    return `<section class="trk-card"><div class="trk-title"><h3>رسائل الهمة</h3><button class="btn btn-primary btn-sm" data-t="newq">${I.plus} أضف عبارة أو بيتاً</button></div>
      <p class="muted tiny" style="margin:0 0 10px">تظهر الرسائل في مواضعها: عند بدء اليوم، وعند الإنجاز، وعند الحفاظ على السلسلة، وعند التعثر. المفضلة ورسائلك تظهر أكثر من غيرها.</p>
      <div class="q-chips">${chips.map(([k, l]) => `<button class="${qFilter === k ? "on" : ""}" data-t="qf" data-k="${esc(k)}">${esc(l)}</button>`).join("")}</div></section>
      ${list.length ? list.map((q) => `<div class="trk-card q-item" data-key="q:${q.id}">${quoteHTML(q)}
        <div class="q-foot"><span class="q-tags">${(q.ctx || []).map((c) => `<span>${esc(CONTEXTS[c] || c)}</span>`).join("")}${(q.tags || []).map((t) => `<span class="t">${esc(t)}</span>`).join("")}</span>
        <span class="row" style="gap:4px">${q.mine ? `<button class="btn btn-ghost btn-sm" data-t="delq" data-id="${q.id}" aria-label="حذف">${I.trash}</button>` : ""}<button class="fav ${T.fav.includes(q.id) ? "on" : ""}" data-t="fav" data-id="${q.id}" aria-label="مفضلة" aria-pressed="${T.fav.includes(q.id)}">★</button></span></div></div>`).join("") : `<div class="trk-card trk-empty"><p>لا رسائل هنا بعد.</p></div>`}`;
  }
  function quoteForm() {
    openModal(`<h2>عبارة أو بيت جديد</h2>
      <form class="stack" id="qf">
        <div class="seg"><button type="button" class="on" data-qt="q">قول</button><button type="button" data-qt="v">بيت شعر</button></div>
        <label class="field" id="q-t"><span>النص</span><textarea class="input" name="t" rows="3" maxlength="400"></textarea></label>
        <div id="q-v" hidden class="stack"><label class="field"><span>الشطر الأول</span><input class="input" name="a" maxlength="120"></label><label class="field"><span>الشطر الثاني</span><input class="input" name="b" maxlength="120"></label></div>
        <label class="field"><span>القائل</span><input class="input" name="by" maxlength="60" placeholder="اتركه فارغاً إن لم تعرفه"></label>
        <div><span class="muted tiny">متى تظهر؟</span><div class="hab-pick">${Object.entries(CONTEXTS).map(([k, l]) => `<label><input type="checkbox" name="ctx" value="${k}" ${k === "start" ? "checked" : ""}><span>${l}</span></label>`).join("")}</div></div>
        <div><span class="muted tiny">التصنيف والحالة</span><div class="hab-pick">${TAGS.map((t) => `<label><input type="checkbox" name="tag" value="${t}"><span>${t}</span></label>`).join("")}</div></div>
        <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary">إضافة</button></div>
      </form>`, (m, close) => {
      let qt = "q";
      $$("[data-qt]", m).forEach((b) => (b.onclick = () => { qt = b.dataset.qt; $$("[data-qt]", m).forEach((y) => y.classList.toggle("on", y === b)); $("#q-t", m).hidden = qt === "v"; $("#q-v", m).hidden = qt !== "v"; }));
      $("#qf", m).onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const ctx = fd.getAll("ctx");
        const o = { id: "m" + uid(), by: String(fd.get("by") || "").trim(), ctx: ctx.length ? ctx : ["start"], tags: fd.getAll("tag") };
        if (qt === "v") { o.a = String(fd.get("a")).trim(); o.b = String(fd.get("b")).trim(); if (!o.a || !o.b) return toast("اكتب الشطرين", true); }
        else { o.t = String(fd.get("t")).trim(); if (!o.t) return toast("اكتب النص", true); }
        T.quotes.unshift(o);
        save();
        close();
        qFilter = "mine";
        paint(true, "q:" + o.id);
      };
    });
  }

  /* ============ الأحداث ============ */
  function afterDone(prevScore, el) {
    const t = today(), sc = dayScore(t);
    if (sc.total && sc.done === sc.total && prevScore.done < sc.total) {
      confetti();
      setTimeout(() => sfx.flip(), 180);
      popQuote("streak", "أتممت عادات اليوم كلها", true);
    } else popQuote("done", "أحسنت");
    milestone();
  }
  function milestone() {
    const info = streakInfo();
    const marks = [3, 7, 14, 21, 30, 40, 60, 90, 120, 180, 365];
    // يُعرض كل معلم مرة واحدة في السلسلة الواحدة، ويُصفَّر إذا انقطعت
    if (info.cur < (T.seen.lastCur || 0)) T.seen.msM = 0;
    const m = marks.filter((x) => x <= info.cur).pop();
    const show = m && m > (T.seen.msM || 0);
    if (T.seen.lastCur !== info.cur || show) {
      T.seen.lastCur = info.cur;
      if (show) T.seen.msM = m;
      LS.set(key(), T);
    }
    if (!show) return;
    save();
    setTimeout(() => {
      confetti();
      sfx.stamp();
      openModal(`<div class="ms"><div class="ms-n">${m}</div><h2>${m} ${m > 10 ? "يوماً" : "أيام"} متتالية</h2>${quoteHTML(pickQuote("streak"))}<button class="btn btn-gold btn-block" data-close>أواصل بإذن الله</button></div>`);
    }, 500);
  }
  function toggleHabit(id, mini = false) {
    const h = T.habits.find((x) => x.id === id);
    if (!h) return;
    const t = today(), prev = dayScore(t);
    h.log ||= {};
    const was = h.log[t];
    if (was && !mini) delete h.log[t];
    else h.log[t] = mini ? 0.5 : 1;
    save();
    const on = !!h.log[t];
    tick(on);
    if (navigator.vibrate && on) navigator.vibrate(12);
    paint(false, on ? "h:" + id : null);
    if (!on) $(`[data-key="h:${id}"]`)?.classList.add("undo");
    if (on) afterDone(prev);
  }
  function onClick(e) {
    const tabA = e.target.closest(".trk-tabs a");
    if (tabA) { e.preventDefault(); return switchTab(tabA.getAttribute("href").split("/").pop()); }
    const b = e.target.closest("[data-t]");
    if (!b) return;
    const t = today(), id = b.dataset.id, x = dayW(t);
    e.preventDefault();
    switch (b.dataset.t) {
      case "hab": return toggleHabit(id);
      case "mini": return toggleHabit(id, true);
      case "topdone": {
        const prev = dayScore(t);
        x.topDone = !x.topDone;
        save();
        if (x.topDone) sfx.stamp();
        paint(false, x.topDone ? "top" : null);
        if (x.topDone) afterDone(prev);
        return;
      }
      case "task": { const k = x.tasks.find((y) => y.id === id); k.done = !k.done; save(); tick(k.done); return paint(false, k.done ? "k:" + id : null); }
      case "deltask": x.tasks = x.tasks.filter((y) => y.id !== id); save(); return paint();
      case "rate": x.rating = Number(b.dataset.n); save(); tick(true); paint(); return $$(".stars button").slice(0, x.rating).forEach((s, i) => { s.style.animationDelay = i * 40 + "ms"; s.classList.add("pop"); });
      case "newhab": return habitForm();
      case "pickopen": return pickerModal();
      case "pickadd": { const root = $("#pick-card"); if (root && addPicked(root)) paint(true); return; }
      case "tpl": return habitForm(null, HABIT_TEMPLATES[b.dataset.i]);
      case "edithab": return habitForm(T.habits.find((h) => h.id === id));
      case "unarch": { const h = T.habits.find((y) => y.id === id); delete h.archivedAt; save(); return paint(); }
      case "newgoal": return goalForm(null, b.dataset.term || "short");
      case "editgoal": return goalForm(T.goals.find((g) => g.id === id));
      case "step": { const g = T.goals.find((y) => y.id === b.dataset.g), s = g.steps.find((y) => y.id === id); s.done = !s.done; save(); tick(s.done); return paint(false, s.done ? "s:" + id : null); }
      case "goaldone": { const g = T.goals.find((y) => y.id === id); g.done = true; g.doneAt = t; save(); confetti(); sfx.stamp(); paint(); return popQuote("done", "تحقق هدفك، بارك الله لك", true); }
      case "chnew": return challengeForm(false);
      case "chedit": return challengeForm(true);
      case "chreset": return confirmBox("بدء تحدٍّ جديد", "سيبدأ عدّ التسعين من اليوم بالعادات نفسها، ويبقى سجل عاداتك كما هو.", "ابدأ من جديد").then((ok) => { if (!ok) return; T.challenge = { ...T.challenge, start: today(), restarts: (T.challenge.restarts || 0) + 1 }; save(); paint(true); });
      case "newq": return quoteForm();
      case "pushon": b.disabled = true; return K.push.enable().then(() => { pushState = "on"; toast("🔔 فُعّلت الإشعارات على هذا الجهاز"); sfx.tick(); }).catch((er) => toast(er.message, true, 4500)).finally(() => paint());
      case "pushtest": return K.push.test().then(() => toast("أُرسل إشعار تجريبي ✓")).catch((er) => toast(er.message, true));
      case "remadd": {
        const r = { id: uid(), kind: b.dataset.k || "left", time: b.dataset.time || "20:00", on: true };
        (T.settings.reminders ||= []).push(r);
        save();
        sfx.card();
        paint(false, "r:" + r.id);
        if (pushState === "off") toast("فعّل الإشعارات على هذا الجهاز ليصلك التذكير");
        return;
      }
      case "remdel": T.settings.reminders = (T.settings.reminders || []).filter((r) => r.id !== id); save(); return paint();
      case "qf": qFilter = b.dataset.k; return paint(true);
      case "fav": T.fav = T.fav.includes(id) ? T.fav.filter((y) => y !== id) : [...T.fav, id]; save(); paint(); if (T.fav.includes(id)) { burst($(`[data-key="q:${id}"] .fav`)); sfx.sticker(); } return;
      case "delq": T.quotes = T.quotes.filter((q) => q.id !== id); T.fav = T.fav.filter((y) => y !== id); save(); return paint();
    }
  }
  function onChange(e) {
    const el = e.target, t = today();
    if (el.matches(".pick input")) return pickCount($("#pick-card"));
    if (el.id === "top-in") { const x = dayW(t); x.top = el.value.trim(); if (!x.top) x.topDone = false; save(); return paint(); }
    if (el.id === "day-note") { dayW(t).note = el.value.trim(); return save(); }
    if (el.id === "review-in") { dayW(t).review = el.value.trim(); save(); return toast("حُفظت مراجعتك"); }
    if (el.dataset.r) {
      const r = (T.settings.reminders || []).find((y) => y.id === el.dataset.id);
      if (!r) return;
      const k = el.dataset.r;
      if (k === "on") r.on = el.checked;
      else if (k === "time") { if (!el.value) return; r.time = el.value; }
      else r[k] = el.value.trim();
      save();
      if (k === "kind") paint();
      else if (k === "time" || k === "on") toast(r.on === false ? "أُوقف التذكير" : `سيصلك يومياً ${fmtTime(r.time)}`);
      return;
    }
    const c = el.dataset.c;
    if (c === "rest") { dayW(t).rest = el.checked; save(); return paint(); }
    if (c === "grace") { T.settings.grace = Number(el.value); save(); return paint(); }
    if (c === "minRatio") { T.settings.minRatio = Number(el.value); save(); return paint(); }
    if (c === "linkReading") { T.settings.linkReading = el.checked; save(); return paint(); }
  }
  document.addEventListener("submit", (e) => {
    const f = e.target.closest?.("[data-f=task]");
    if (!f || !$("#trk")?.contains(f)) return;
    e.preventDefault();
    const v = f.t.value.trim();
    if (!v) return;
    const x = dayW(today());
    (x.tasks ||= []).push({ id: uid(), t: v.slice(0, 100), done: false });
    save();
    paint();
    $(".task-add input")?.focus();
  });

  // ملخص صغير للرئيسية
  function homeCard() {
    if (!state.user) return "";
    load();
    const info = streakInfo(), sc = dayScore(today()), x = day(today());
    return `<a class="card trk-home" href="#/track">
      <div class="th-flame ${info.cur ? "lit" : ""}">${I.fire}<b>${info.cur}</b></div>
      <div class="th-txt"><b>${T.habits.length || x.top ? `عادات اليوم ${sc.done}/${sc.total}` : "المتابعة اليومية"}</b><small>${x.top ? `${x.topDone ? "✓ " : ""}الأولوية: ${esc(x.top)}` : T.habits.length ? "اكتب أولوية يومك" : "ابدأ عاداتك وتحدي التسعين"}</small></div>
      <span class="th-go">${I.next}</span></a>`;
  }

  return { render, homeCard };
}
