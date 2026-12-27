// الأنِيس — المتابعة والإنتاجية: اليوم، العادات، الأهداف، السلسلة وتحدي التسعين، الرسائل
// البيانات: مستند واحد لكل مستخدم، يُحفظ محلياً فوراً ويُزامَن مع الخادم بعد ثانية
import { TQ, CONTEXTS, TOPICS, HABIT_TEMPLATES, HABIT_GROUPS, PACKS, SLOTS, PHASES, TERMS, PRAYERS } from "./track-content.js?v=37";
import { ic, pic, habitPic, picOf, PICS } from "./art.js?v=37";
import { habitTimes, notifyPrefs } from "./notify-rules.js?v=37";
import { fmtTime, alertsWord } from "./notify.js?v=37";
import { createGarden, speciesOf } from "./garden.js?v=37";

export function createTracker(K) {
  const { $, $$, esc, toast, openModal, confirmBox, topbar, navBar, footer, I, S, state, LS, sfx, hijri, fWeekday, fFull, app } = K;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const today = () => S.todayISO();
  const wd = (iso) => S.fromISO(iso).getDay();
  const SHORT = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
  const TABS = [
    ["today", "اليوم"],
    ["garden", "البستان"],
    ["habits", "العادات"],
    ["goals", "الأهداف"],
    ["streak", "السلسلة"],
    ["quotes", "الهمة"],
  ];

  /* ============ البيانات والمزامنة ============ */
  let T = null, saveT = null, tab = "today", lastQuoteAt = 0;
  const key = () => "track." + state.user.username;
  // fresh: جهاز لم يستلم نسخة الخادم بعد، فلا يُرسل شيئاً قبل أن يستلمها (وإلا محا بيانات الأجهزة الأخرى)
  const blank = () => ({ v: 1, rev: 0, fresh: true, created: today(), settings: { grace: 2, minRatio: 0.5, linkReading: true, readKeeps: true }, days: {}, habits: [], goals: [], challenge: null, quotes: [], fav: [], seen: {} });
  function load() {
    T = state.demo ? state.demo.track : LS.get(key()) || blank();
    T.settings = { grace: 2, minRatio: 0.5, linkReading: true, readKeeps: true, ...T.settings };
    T.seen ||= {}; T.fav ||= []; T.quotes ||= []; T.goals ||= []; T.hideQ ||= [];
    // الصلاة والرواتب المضافة قبل الخانات تأخذ خاناتها، وما سُجّل كاملاً يبقى كاملاً
    for (const h of T.habits || []) {
      if (h.parts !== undefined || h.qty || h.freq === "weekly") continue;
      const x = HABIT_TEMPLATES.find((y) => y.parts && (h.tpl ? h.tpl === y.key : normN(h.name) === normN(y.name)));
      if (x) { h.parts = [...x.parts]; h.all = !!x.all; }
    }
  }
  function save() {
    if (state.demo) return; // متابعة الضيف للعرض، فلا يُحفظ منها شيء
    T.rev = Math.max(Date.now(), (Number(T.rev) || 0) + 1); // يتقدم دائماً ولو اختلفت ساعات الأجهزة
    markGone(LS.get(key()));
    LS.set(key(), T);
    K.changed?.();
    clearTimeout(saveT);
    if (T.fresh) return;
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
      const sent = T.rev, { status, j } = await req("PUT", { data: T, base: LS.get(bk(), 0) });
      if (status === 409 && j.data) {
        T = merge(T, j.data);
        T.rev = Math.max(Date.now(), Number(j.data.rev) + 1);
        LS.set(key(), T); LS.set(bk(), j.data.rev);
        paint();
        return push();
      }
      if (status >= 400) throw new Error(j.error || "تعذّر الحفظ");
      LS.set(bk(), sent);
      syncDot("ok");
    } catch {
      syncDot("err");
    }
  }
  // رقم آخر نسخة خادم رآها هذا الجهاز. إن تغيّر الخادم بعدها ضُمّت النسختان، ولا تمحو إحداهما الأخرى
  const bk = () => "trackbase." + state.user.username, LISTS = ["habits", "goals", "quotes", "nb"];
  // ما حُذف يُسجَّل رقمه، حتى لا تعيده نسخة قديمة من جهاز آخر عند الضم
  function markGone(was) {
    if (!was) return;
    const now = new Set(LISTS.flatMap((k) => (T[k] || []).map((x) => x.id)));
    for (const k of LISTS) for (const x of was[k] || []) if (x.id && !now.has(x.id)) (T.gone ||= {})[x.id] = T.rev;
    if (!T.gone) return;
    for (const id in T.gone) if (now.has(id)) delete T.gone[id]; // تراجع عن الحذف
    const l = Object.entries(T.gone);
    if (l.length > 200) T.gone = Object.fromEntries(l.sort((a, b) => b[1] - a[1]).slice(0, 200));
  }
  function merge(a, b) {
    const [n, o] = Number(a.rev) >= Number(b.rev) ? [a, b] : [b, a], out = { ...o, ...n, days: { ...o.days } };
    const gone = { ...a.gone, ...b.gone }, byId = (x = [], y = []) => [...new Map([...y, ...x].map((i) => [i.id, i])).values()].filter((i) => !gone[i.id]);
    for (const d in n.days) {
      const p = out.days[d], q = n.days[d];
      out.days[d] = { ...p, ...q };
      if (p?.tasks && q.tasks) out.days[d].tasks = byId(q.tasks, p.tasks);
      if (p?.foc && q.foc) out.days[d].foc = byId(q.foc, p.foc); // جلسات تركيز من جهازين في يوم واحد
    }
    if (Object.keys(gone).length) out.gone = gone;
    for (const k of LISTS) {
      const m = new Map((n[k] || []).map((x) => [x.id, x]));
      for (const y of o[k] || []) { const x = m.get(y.id); m.set(y.id, x ? { ...y, ...x, ...(x.log || y.log ? { log: { ...y.log, ...x.log }, pt: { ...y.pt, ...x.pt }, cnt: { ...y.cnt, ...x.cnt } } : {}) } : y); }
      if (o[k] || n[k]) out[k] = [...m.values()].filter((x) => !gone[x.id]);
    }
    for (const k of ["rv", "part", "catchup"]) if (o[k] || n[k]) out[k] = { ...o[k], ...n[k] };
    if (o.sess || n.sess) { out.sess = { ...o.sess }; for (const c in n.sess) { const l = [...(o.sess?.[c] || []), ...n.sess[c]]; out.sess[c] = l.filter((x, i) => l.findIndex((y) => y.d === x.d && y.s === x.s && y.p === x.p) === i).slice(-200); } }
    return out;
  }
  async function pull() {
    if (state.demo) return false;
    try {
      const { status, j } = await req("GET");
      if (status !== 200) return false;
      if (T.fresh && j.data) {
        // ما أضيف هنا قبل وصول نسخة الخادم يُضم إليها ولا يضيع
        const mine = T, add = (k) => { const has = new Set((j.data[k] || []).map((x) => x.id)); return (mine[k] || []).filter((x) => !has.has(x.id)); };
        T = j.data; LS.set(bk(), j.data.rev);
        const extra = ["habits", "goals", "quotes"].map((k) => [k, add(k)]).filter(([, l]) => l.length);
        extra.forEach(([k, l]) => (T[k] = [...(T[k] || []), ...l]));
        const plan = mine.catchup && Object.keys(mine.catchup).length;
        if (plan) T.catchup = { ...T.catchup, ...mine.catchup };
        LS.set(key(), T);
        load();
        if (extra.length || plan) save();
        return true;
      }
      if (T.fresh) { delete T.fresh; LS.set(key(), T); }
      // جهاز لم يسجّل رقم الخادم بعد (أول فتح بعد هذا الإصدار): إن كانت نسخته أقدم أخذ نسخة الخادم، وإن كانت هي فلا جديد
      const srv = Number(j.data?.rev) || 0, known = LS.get(bk()), base = known == null ? (srv === Number(T.rev) ? srv : 0) : Number(known);
      const dirty = known == null ? Number(T.rev) > srv : Number(T.rev) !== base;
      if (known == null && base) LS.set(bk(), base);
      if (j.data && srv > base) { // رد أقدم مما حفظناه للتو لا يُؤخذ به
        T = dirty ? merge(T, j.data) : j.data;
        LS.set(bk(), j.data.rev); LS.set(key(), T);
        load();
        if (dirty) save();
        return true;
      }
      if (T.rev && dirty) push();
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
    for (const g of T.goals) {
      const r = g.link?.type === "room" && (state.rooms || []).find((x) => x.code === g.link.code);
      if (r && (g.link.pct !== r.myPercent || g.link.end !== r.endDate)) { Object.assign(g.link, { pct: r.myPercent, end: r.endDate, book: r.book?.title || r.name }); changed = true; }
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
    if (T.settings.readKeeps && d <= today() && readingOn(d)?.done) return true; // إتمام ورد القراءة يحفظ اليوم وحده
    return (s.total > 0 && s.ratio >= T.settings.minRatio) || (!!x.top && !!x.topDone) || (s.total === 0 && s.weeklyDone);
  }
  // السلسلة: يوم السماح يسدّ يوماً واحداً بين يومين ملتزمين (عدد محدود كل شهر)، ويوم الراحة محايد
  // العودة: من انقطع ثلاثة أيام أو أقل ثم التزم ثلاثة متتالية، تعود إليه سلسلته السابقة (مرة كل شهر)
  const BACK = 3, IDLE = 14;
  function streakInfo() {
    const end = today();
    const todayDone = committed(end);
    const stop = todayDone ? end : S.addDays(end, -1);
    let run = 0, best = 0, pending = null, saved = null, restored = null;
    const graceUsed = {}, backUsed = {}, graces = new Set();
    let idle = 0; // أيام متتالية لا ورد فيها ولا عادة مجدولة: محايدة كيوم الراحة
    const first = T.created < end ? T.created : end;
    for (let d = first; d <= stop; d = S.addDays(d, 1)) {
      if (day(d).rest) continue;
      if (!dayScore(d).total && !committed(d) && ++idle <= IDLE) continue;
      const m = d.slice(0, 7);
      if (committed(d)) {
        idle = 0;
        if (pending) { const pm = pending.slice(0, 7); graceUsed[pm] = (graceUsed[pm] || 0) + 1; graces.add(pending); pending = null; }
        run++;
        if (saved && run >= BACK) {
          if (!backUsed[m]) { run += saved.run; backUsed[m] = 1; restored = d; }
          saved = null;
        }
        best = Math.max(best, run);
      } else if (!pending && run > 0 && (graceUsed[m] || 0) < T.settings.grace) pending = d;
      else {
        if (run) saved = run < BACK ? null : { run, miss: pending ? 2 : 1 };
        else if (saved && ++saved.miss > BACK) saved = null;
        run = 0;
        pending = null;
      }
    }
    const m = end.slice(0, 7);
    return {
      cur: run, best, todayDone, atRisk: !!pending && !todayDone, pending,
      graceLeft: Math.max(0, T.settings.grace - (graceUsed[m] || 0) - (pending && pending.slice(0, 7) === m ? 1 : 0)),
      graces, back: saved && !backUsed[m] ? { run: saved.run, need: BACK - run } : null, restored: restored === end,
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
    const all = T.habits.filter((h) => c.habitIds.includes(h.id)), hs = all.filter((h) => alive(h, d) && (onDay(h, d) || val(h, d))); // العادة في أيامها فقط
    const ok = hs.length ? hs.every((h) => val(h, d)) : !all.length && committed(d);
    if (ok) return "on";
    if (day(d).rest || (all.length && !hs.length && d <= today())) return "rest";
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
  // short: للمواضع الضيقة، فلا تُختار قطعة طويلة (ولا تُقطع قطعة أبداً)
  function pickQuote(ctx, seed, short = false) {
    const pool = allQuotes().filter((q) => !T.hideQ.includes(q.id) && q.ctx?.includes(ctx) && (!short || (lines(q)?.length || 1) <= 2));
    if (!pool.length) return null;
    const w = pool.flatMap((q) => Array(q.mine || T.fav.includes(q.id) ? 3 : 1).fill(q));
    if (seed == null) return w[Math.floor(Math.random() * w.length)];
    let h = 0;
    for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return w[h % w.length];
  }
  const lines = (q) => q.v || (q.vs ? q.vs.map((x) => [x.a, x.b]) : null) || (q.a ? [[q.a, q.b]] : null);
  const quoteHTML = (q, cls = "") =>
    !q ? "" : `<figure class="tq ${cls}">${lines(q) ? `<div class="tq-verse">${lines(q).map(([a, b]) => `<p><span>${esc(a)}</span><span>${esc(b)}</span></p>`).join("")}</div>` : `<blockquote>${esc(q.t)}</blockquote>`}${q.by ? `<figcaption>— ${esc(q.by)}${q.src ? ` <small>(${esc(q.src)})</small>` : ""}</figcaption>` : ""}</figure>`;
  // بطاقة رسالة منبثقة أسفل الشاشة (لا تقاطع العمل)
  function popQuote(ctx, title, quiet = false) {
    if (!notifyPrefs(T.settings.notify).site.pop) return;
    if (Date.now() - lastQuoteAt < 90_000 && ctx === "done") return;
    lastQuoteAt = Date.now();
    const q = pickQuote(ctx, null, true);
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
      <div class="trk-head"><h1>المتابعة</h1><span id="trk-sync" class="trk-sync" data-s="ok" title="محفوظ" ${state.demo ? "hidden" : ""}></span></div>
      ${K.demoNote("track")}
      <nav class="trk-tabs" role="tablist">${TABS.map(([k, l]) => `<a href="#/track/${k}" role="tab" class="${k === tab ? "on" : ""}" aria-selected="${k === tab}">${l}</a>`).join("")}</nav>
      <div id="trk-panel" class="trk-panel"></div>
      ${K.demoEnd("track")}
    </main>${footer()}${navBar("track")}`;
    $("#trk").addEventListener("click", onClick);
    $("#trk").addEventListener("change", onChange);
    $("#trk").addEventListener("input", (e) => { if (e.target.id !== "q-find") return; qFind = e.target.value; qMax = 12; $("#q-out").innerHTML = qOut(); });
    syncReading();
    paint(true);
    milestone();
    if (await pull()) { syncReading(); paint(false); }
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
    p.innerHTML = { today: pToday, garden: () => G.html(), habits: pHabits, goals: pGoals, streak: pStreak, quotes: pQuotes }[tab](info);
    if (animate && !reduced()) {
      p.classList.remove("swap");
      void p.offsetWidth;
      p.classList.add("swap");
      stagger(p, ".trk-card, .goal, .q-item, .hrow");
    }
    $$(".hm-grid, .ch-grid", p).forEach((g) => animate && !reduced() && g.classList.add("cells-in"));
    $$("[data-count]", p).forEach((el) => countUp(el, Number(el.dataset.count)));
    if (animate && !reduced()) $$(".trk-hero h2, .sb-n, .big-n", p).forEach((el, i) => { el.style.animationDelay = 120 + i * 60 + "ms"; el.classList.add("land"); });
    if (tab === "garden") G.after(p);
    if (flash) {
      const el = p.querySelector(`[data-key="${flash}"]`);
      if (el) { el.classList.add("just"); burst(el.querySelector(".hchk") || el); }
    }
  }

  /* ============ اليوم ============ */
  const nDays = (n) => (n === 1 ? "يوم واحد" : n === 2 ? "يومان" : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? "أيام" : "يوماً"}`);
  const runWord = (n) => (n % 100 >= 3 && n % 100 <= 10 ? "أيام متتالية" : n === 1 ? "يوم متتالٍ" : "يوماً متتالياً");
  const canFix = (d) => d <= today() && d >= S.addDays(today(), -6);
  function weekStrip(info) {
    const t = today();
    return `<div class="wstrip" role="group" aria-label="آخر سبعة أيام">${Array.from({ length: 7 }, (_, i) => S.addDays(t, i - 6)).map((d) => `<button class="k-${dayKind(d, info)} ${d === t ? "is-today" : ""}" data-t="fixday" data-d="${d}" aria-label="${esc(K.WEEKDAYS[wd(d)])} ${esc(hijri(d))}"><i>${dayKind(d, info) === "on" ? I.check : ""}</i><small>${SHORT[wd(d)]}</small></button>`).join("")}</div>`;
  }
  function pToday(info) {
    const t = today(), x = day(t), sc = dayScore(t), hs = dailyOn(t), rd = readingOn(t);
    const pct = sc.total ? Math.round(sc.ratio * 100) : x.topDone ? 100 : 0;
    const left = sc.total - sc.done;
    const C = 2 * Math.PI * 34;
    const evening = new Date().getHours() >= 18 || x.rating || x.note;
    const goals = T.goals.filter((g) => !g.done).map((g) => [g, goalProg(g)]).sort((a, b) => b[1].pct - a[1].pct).slice(0, 3);
    const groups = Object.entries(SLOTS).map(([k, l]) => [k, l, hs.filter((h) => (h.slot || "day") === k)]).filter(([, , l]) => l.length);
    return `
    ${info.back ? `<div class="trk-card trk-back"><b>${info.back.need === BACK ? "سلسلتك محفوظة لك" : `بقي ${nDays(info.back.need)} وتعود سلسلتك`}</b><p class="muted">التزم ${nDays(BACK)} متتالية وتعود إليك ${nDays(info.back.run)}. ابدأ اليوم بالحد الأدنى.</p>${quoteHTML(pickQuote("stumble", t, true))}</div>` : ""}
    ${info.restored ? `<div class="trk-card trk-risk"><b>عادت سلسلتك، ثبّتك الله</b></div>` : ""}
    ${info.atRisk ? `<div class="trk-card trk-risk"><b>${ic("leaf")} استعملنا لك يوم سماح أمس</b><p class="muted" style="margin:4px 0 0">أكمل يومك هذا لتبقى سلسلتك قائمة. ${info.graceLeft ? `بقي لك هذا الشهر ${info.graceLeft === 1 ? "يوم سماح واحد" : `${info.graceLeft} أيام سماح`}.` : "وهو آخر أيام السماح هذا الشهر."}</p></div>` : ""}
    <section class="trk-card trk-hero">
      <div class="trk-hero-top">
        <div><div class="muted tiny">${esc(fWeekday.format(new Date()))} ${esc(hijri(t, true))}</div>
          <h2>${x.rest ? "يوم راحة" : pct >= 100 ? "يوم مكتمل، بارك الله فيك" : pct > 0 ? `بقي لك ${left === 1 ? "أمر واحد" : left === 2 ? "أمران" : `${left} أمور`} اليوم` : "ابدأ يومك بنيّة"}</h2>
          <div class="hero-streak ${info.cur ? "lit" : ""}"><span class="flame">${I.fire}</span>${info.cur > 2 ? `<b data-count="${info.cur}">0</b> ${runWord(info.cur)}` : info.cur === 2 ? "يومان متتاليان" : info.cur === 1 ? "يوم واحد، والبداية هنا" : "سلسلتك تبدأ اليوم"}</div></div>
        <div class="ring" aria-label="إنجاز اليوم ${pct}%"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" class="ring-bg"/><circle cx="40" cy="40" r="34" class="ring-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/></svg><b><span data-count="${pct}">0</span>%</b></div>
      </div>
      ${weekStrip(info)}
    </section>
    ${G.peek()}

    <section class="trk-card">
      <div class="trk-title"><h3>عادات اليوم</h3><a class="tiny" href="#/track/habits">إدارة العادات</a></div>
      ${rd?.due ? `<div class="hrow auto ${rd.done ? "done" : ""}"><span class="hchk auto-chk" aria-hidden="true">${I.check}</span>${pic("books", 44)}<div class="hname"><b>ورد القراءة</b><small>${rd.done ? "أتممته، ويومك محفوظ" : `يُحتسب وحده حين تتم وردك${rd.n > 1 ? ` في ${rd.n} قراءات` : ""}`}</small></div>${rd.done ? "" : `<a class="btn btn-ghost btn-sm" href="#/">افتح</a>`}</div>` : ""}
      ${groups.map(([k, l, list]) => `${groups.length > 1 ? `<h4 class="slot">${l}</h4>` : ""}${list.map((h) => habitRow(h, t)).join("")}`).join("")}
      ${!hs.length ? `<div class="trk-empty"><p>${rd?.due ? "أضف عادة أو اثنتين بجانب وردك." : "ابدأ بعادة واحدة صغيرة، فالقليل الدائم خير من الكثير المنقطع."}</p>${packsHTML(2)}<button class="btn btn-ghost btn-sm" data-t="pickopen">${I.plus} اختر من القائمة</button></div>` : ""}
      ${weeklyAll().length ? `<h4 class="slot">هذا الأسبوع</h4><div class="weekly-today">${weeklyAll().map((h) => { const n = weekCount(h, t), of = h.times || 1; return `<button class="wk-chip ${val(h, t) ? "on" : ""}" data-t="hab" data-id="${h.id}" data-key="h:${h.id}" aria-pressed="${!!val(h, t)}">${habitPic(h, 40)}<span>${esc(h.name)}</span><small>${n >= of ? "تمّ هذا الأسبوع" : `${n} من ${of}`}</small></button>`; }).join("")}</div>` : ""}
    </section>

    ${goals.length ? `<section class="trk-card"><div class="trk-title"><h3>أهدافي</h3><a class="tiny" href="#/track/goals">كل الأهداف</a></div>
      ${goals.map(([g, p]) => `<a class="g-mini" href="#/track/goals"><span><b>${esc(g.title)}</b><small>${esc(p.label)}</small></span><i class="bar"><i style="width:${p.pct}%"></i></i><em>${p.pct}%</em></a>`).join("")}</section>` : ""}

    <section class="trk-card">
      <div class="trk-title"><h3>أهم أمر اليوم</h3></div>
      <div class="top-row ${x.topDone ? "done" : ""}" data-key="top">
        <button class="hchk" data-t="topdone" aria-pressed="${!!x.topDone}" aria-label="أنجزت الأولوية" ${x.top ? "" : "disabled"}>${I.check}</button>
        <input class="input top-in" id="top-in" maxlength="140" placeholder="أمر واحد إن أنجزته فيومك ناجح" value="${esc(x.top || "")}">
      </div>
      <details class="side-tasks" ${x.tasks?.length ? "open" : ""}><summary>مهام مساندة (حتى ثلاث)</summary>
        ${(x.tasks || []).map((k) => `<div class="task ${k.done ? "done" : ""}" data-key="k:${k.id}"><button class="hchk sm" data-t="task" data-id="${k.id}" aria-pressed="${!!k.done}" aria-label="${esc(k.t)}">${I.check}</button><span>${esc(k.t)}</span><button class="x" data-t="deltask" data-id="${k.id}" aria-label="حذف">×</button></div>`).join("")}
        ${(x.tasks || []).length < 3 ? `<form class="task-add" data-f="task"><input class="input" name="t" maxlength="100" placeholder="أضف مهمة" aria-label="مهمة جديدة"><button class="btn btn-soft btn-sm" aria-label="إضافة">${I.plus}</button></form>` : ""}
      </details>
    </section>

    <details class="trk-card fold" ${evening ? "open" : ""}><summary><b>ختام اليوم</b><span class="muted tiny">${x.rating ? RATE[x.rating] : "تقييم وسطر واحد"}</span></summary>
      <div class="rate" role="radiogroup" aria-label="كيف كان يومك؟">${[1, 2, 3, 4, 5].map((n) => `<button role="radio" aria-checked="${x.rating === n}" class="${x.rating === n ? "on" : ""}" data-t="rate" data-n="${n}">${RATE[n]}</button>`).join("")}</div>
      <input class="input" id="day-note" maxlength="200" placeholder="ماذا تعلمت؟ أو ما الذي تحسّنه غداً؟" value="${esc(x.note || "")}">
      <label class="rest-tg"><span class="switch"><input type="checkbox" data-c="rest" ${x.rest ? "checked" : ""}><i></i></span><span>اجعل اليوم يوم راحة <small class="muted">(لا يُحتسب ولا يقطع السلسلة)</small></span></label>
    </details>
    ${wd(t) === 5 ? weeklyReview(t) : ""}
    ${info.back ? "" : `<section class="trk-card tq-day">${quoteHTML(pickQuote("start", t + state.user.username))}</section>`}`;
  }
  const RATE = ["", "متعب", "دون المأمول", "مقبول", "جيد", "ممتاز"];
  const cntOf = (h, d) => h.cnt?.[d] ?? (val(h, d) === 1 ? h.qty.n : 0);
  /* ---- خانات اليوم: الصلوات الخمس والأكواب ونحوها، لكل خانة علامة ---- */
  const CELLS_MAX = 10; // ما زاد مقداره على عشرة يبقى بزري الزيادة والإنقاص
  const hasCells = (h) => !!h.parts?.length || (h.qty && h.qty.n > 1 && h.qty.n <= CELLS_MAX);
  const fullMask = (h) => 2 ** h.parts.length - 1;
  const maskOf = (h, d) => h.pt?.[d] ?? (val(h, d) === 1 ? fullMask(h) : 0); // كل بت خانة
  const bits = (n) => { let c = 0; for (; n; n >>= 1) c += n & 1; return c; };
  const cellN = (h) => (h.parts?.length ? h.parts.length : h.qty.n);
  const cellDone = (h, d) => (h.parts?.length ? bits(maskOf(h, d)) : cntOf(h, d));
  // تمام العادة في يوم أو مسحه، بمقدارها أو خاناتها
  function markDay(h, d, on) {
    h.log ||= {};
    if (on) h.log[d] = 1; else delete h.log[d];
    if (h.qty) { if (on) (h.cnt ||= {})[d] = h.qty.n; else if (h.cnt) delete h.cnt[d]; }
    if (h.parts?.length) { if (on) (h.pt ||= {})[d] = fullMask(h); else if (h.pt) delete h.pt[d]; }
  }
  function setCell(h, d, i) {
    h.log ||= {};
    let c;
    if (h.parts?.length) {
      const m = maskOf(h, d) ^ (1 << i);
      (h.pt ||= {})[d] = m;
      if (!m) delete h.pt[d];
      c = bits(m);
    } else {
      c = i < cntOf(h, d) ? i : i + 1; // كالأكواب: الضغط على خانة يملأ ما قبلها، وعلى ممتلئة يفرّغ من عندها
      (h.cnt ||= {})[d] = c;
      if (!c) delete h.cnt[d];
    }
    const n = cellN(h);
    if (c >= n) h.log[d] = 1; else if (!h.all && c * 2 >= n) h.log[d] = 0.5; else delete h.log[d];
    if (d < h.created && c) h.created = d;
    save();
    return c;
  }
  function cellsHTML(h, d) {
    const n = cellN(h), m = h.parts?.length ? maskOf(h, d) : 2 ** cntOf(h, d) - 1;
    return `<div class="cells" role="group" aria-label="${esc(h.name)}" style="--c:${n > 6 ? Math.ceil(n / 2) : n}">${Array.from({ length: n }, (_, i) => { const on = !!(m & (1 << i)), l = h.parts?.length ? h.parts[i] : i + 1; return `<button type="button" class="${on ? "on" : ""}" data-t="cell" data-id="${h.id}" data-i="${i}" data-d="${d}" aria-pressed="${on}" aria-label="${esc(h.parts?.length ? l : `${l} من ${n} ${h.qty.unit}`)}"><i>${I.check}</i><span>${esc(String(l))}</span></button>`; }).join("")}</div>`;
  }
  const cellNote = (h, d) => { const c = cellDone(h, d), n = cellN(h); return c >= n ? (h.parts?.length ? "تمّت كلها" : `${n} ${h.qty.unit}`) : `${c} من ${n}${h.parts?.length ? "" : ` ${h.qty.unit}`}`; };
  // نافذة خانات يوم واحد: من الرئيسية، ولتصحيح يوم سابق
  function cellsModal(h, d, after = () => {}) {
    const body = () => `${cellsHTML(h, d)}<p class="muted tiny" style="margin:10px 0 0" aria-live="polite">${esc(cellNote(h, d))}</p>`;
    openModal(`<h2 class="h-pic">${habitPic(h, 52)}<span>${esc(h.name)}</span></h2><p class="muted tiny" style="margin:0 0 12px">${d === today() ? "علّم ما أتممته اليوم" : `${esc(K.WEEKDAYS[wd(d)])} ${esc(hijri(d))}`}</p><div id="cm">${body()}</div><button class="btn btn-primary btn-block" data-close style="margin-top:14px">تم</button>`, (m) => {
      m.addEventListener("click", (e) => {
        const b = e.target.closest("[data-t=cell]");
        if (!b) return;
        const was = cellDone(h, d), c = setCell(h, d, +b.dataset.i);
        if (c > was) tick(true);
        $("#cm", m).innerHTML = body();
        $(`[data-i="${b.dataset.i}"]`, m)?.focus({ preventScroll: true });
        after();
      });
    });
  }
  function habitRow(h, d) {
    const v = val(h, d), st = hStreak(h);
    const note = h.qty ? "" : v === 0.5 ? `الحد الأدنى: ${esc(h.mini)}` : !v && habitTimes(h).length === 1 ? `${ic("bell", 13)} ${esc(fmtTime(habitTimes(h)[0].t))}` : "";
    const run = st > 1 ? `${nDays(st)} متتالية` : "";
    if (hasCells(h))
      return `<div class="hrow celled ${v === 1 ? "done" : ""}" data-key="h:${h.id}">
        <button class="hchk" data-t="hab" data-id="${h.id}" aria-pressed="${v === 1}" aria-label="${esc(h.name)}، كلها">${I.check}</button>
        ${habitPic(h, 44)}<div class="hname"><b>${esc(h.name)}</b><small>${esc(cellNote(h, d))}${run ? `، ${run}` : ""}</small></div>
        ${cellsHTML(h, d)}</div>`;
    if (h.qty) {
      const c = cntOf(h, d);
      return `<div class="hrow qty ${v === 1 ? "done" : ""}" data-key="h:${h.id}">
        <button class="hchk" data-t="hab" data-id="${h.id}" aria-pressed="${v === 1}" aria-label="${esc(h.name)}">${I.check}</button>
        ${habitPic(h, 44)}<div class="hname"><b>${esc(h.name)}</b><span class="bar thin"><i style="width:${Math.min(100, Math.round((c / h.qty.n) * 100))}%"></i></span><small>${c} من ${h.qty.n} ${esc(h.qty.unit)}${run ? `، ${run}` : ""}</small></div>
        <div class="step"><button data-t="dec" data-id="${h.id}" aria-label="إنقاص" ${c ? "" : "disabled"}>−</button><button data-t="inc" data-id="${h.id}" aria-label="زيادة">+</button></div></div>`;
    }
    return `<div class="hrow ${v ? "done" : ""} ${v === 0.5 ? "half" : ""}" data-key="h:${h.id}">
      <button class="hchk" data-t="hab" data-id="${h.id}" aria-pressed="${!!v}" aria-label="${esc(h.name)}">${I.check}</button>
      ${habitPic(h, 44)}<div class="hname"><b>${esc(h.name)}</b><small>${[note, run].filter(Boolean).join("، ") || (h.goalId ? `يخدم: ${esc(T.goals.find((g) => g.id === h.goalId)?.title || "")}` : "")}</small></div>
      ${h.mini && !v ? `<button class="btn btn-soft btn-sm mini-btn" data-t="mini" data-id="${h.id}" title="${esc(h.mini)}">الحد الأدنى</button>` : ""}
    </div>`;
  }
  const onDay = (h, d) => h.freq !== "weekly" && (h.wdays || [0, 1, 2, 3, 4, 5, 6]).includes(wd(d));
  function hStreak(h) {
    if (h.freq === "weekly") return 0;
    let n = 0, d = val(h, today()) ? today() : S.addDays(today(), -1);
    for (let i = 0; i < 400 && d >= h.created; i++, d = S.addDays(d, -1)) {
      if (!onDay(h, d) || day(d).rest) continue;
      if (val(h, d)) n++; else break;
    }
    return n;
  }
  function hStats(h) {
    const t = today(), from = h.created > S.addDays(t, -29) ? h.created : S.addDays(t, -29);
    let due = 0, ok = 0, total = 0, best = 0, run = 0;
    for (let d = from; d <= t; d = S.addDays(d, 1)) if (onDay(h, d) && !day(d).rest && (d < t || val(h, d))) { due++; if (val(h, d)) ok++; }
    for (const d of Object.keys(h.log || {})) if (h.log[d]) total++;
    for (let d = h.created; d <= t; d = S.addDays(d, 1)) { if (!onDay(h, d) || day(d).rest) continue; if (val(h, d)) best = Math.max(best, ++run); else if (d < t) run = 0; }
    return { rate: due ? Math.round((ok / due) * 100) : 0, total, best };
  }
  // رسوخ العادة: يرتفع مع كل مرة، ويهبط قليلاً مع الفوات، فلا يمحو يومٌ فائت ما بُني قبله. نصف الأثر بعد عشرة أيام مستحقة
  function hRoot(h) {
    if (h.freq === "weekly") return null;
    const t = today(), k = 0.5 ** (1 / 10), out = [];
    let s = 0;
    for (let d = h.created, i = 0; d <= t && i < 1500; i++, d = S.addDays(d, 1)) {
      const v = val(h, d);
      if (!onDay(h, d) || day(d).rest || (d === t && !v)) continue;
      s = s * k + (v === 1 ? 1 : v ? 0.6 : 0) * (1 - k);
      out.push(s);
    }
    return out.length >= 5 ? { now: Math.round(s * 100), line: out.slice(-56) } : null;
  }
  const rootWord = (n) => (n >= 75 ? "راسخة" : n >= 50 ? "تثبت" : n >= 25 ? "نبتة تنمو" : "بذرة");
  const rootHTML = (h) => {
    const r = hRoot(h);
    if (!r) return "";
    const W = 280, H = 44, n = r.line.length, P = r.line.map((y, i) => `${(W - (i / (n - 1)) * W).toFixed(1)},${(H - 3 - y * (H - 6)).toFixed(1)}`); // الأقدم يميناً
    return `<div class="hroot"><div class="row between"><b>${ic("sprout", 18)} رسوخها: ${rootWord(r.now)}</b><span>${r.now}%</span></div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="M${W},${H}L${P.join("L")}L0,${H}Z"/><polyline points="${P.join(" ")}"/></svg><small class="muted">يزيد مع كل مرة، ولا يمحوه فوات يوم.</small></div>`;
  };
  // تصحيح يوم سابق: من نسي التسجيل لا يخسر يومه (آخر سبعة أيام)
  function fixDay(d) {
    if (!canFix(d)) return toast("يمكن تصحيح آخر سبعة أيام فقط");
    if (d === today()) return toast("سجّل عادات اليوم من القائمة");
    const body = () => {
      const hs = dailyOn(d), rd = readingOn(d);
      return `${rd?.due ? `<div class="hrow auto ${rd.done ? "done" : ""}"><span class="hchk auto-chk">${I.check}</span>${pic("books", 44)}<div class="hname"><b>ورد القراءة</b><small>يُسجَّل من صفحة الكتاب أو الغرفة</small></div></div>` : ""}
      ${hs.length ? hs.map((h) => { const c = hasCells(h), on = c ? val(h, d) === 1 : !!val(h, d); return `<div class="hrow ${c ? "celled" : ""} ${on ? "done" : ""}"><button class="hchk" data-fx="${h.id}" aria-pressed="${on}" aria-label="${esc(h.name)}">${I.check}</button>${habitPic(h, 44)}<div class="hname"><b>${esc(h.name)}</b>${c ? `<small>${esc(cellNote(h, d))}</small>` : ""}</div>${c ? cellsHTML(h, d) : ""}</div>`; }).join("") : rd?.due ? "" : `<p class="muted">لا عادات مسجلة لهذا اليوم.</p>`}
      <label class="rest-tg"><span class="switch"><input type="checkbox" id="fx-rest" ${day(d).rest ? "checked" : ""}><i></i></span><span>كان يوم راحة</span></label>`;
    };
    openModal(`<h2>${esc(K.WEEKDAYS[wd(d)])} ${esc(hijri(d))}</h2><p class="muted tiny" style="margin:-4px 0 10px">نسيت التسجيل؟ علّم ما أنجزته في هذا اليوم.</p><div id="fx">${body()}</div><button class="btn btn-primary btn-block" data-close style="margin-top:14px">تم</button>`, (m) => {
      m.addEventListener("click", (e) => {
        const cell = e.target.closest("[data-t=cell]"), b = cell || e.target.closest("[data-fx]");
        if (!b) return;
        const h = T.habits.find((y) => y.id === (cell ? b.dataset.id : b.dataset.fx));
        if (cell) { const was = cellDone(h, d); if (setCell(h, d, +b.dataset.i) > was) tick(true); }
        else { const on = hasCells(h) ? val(h, d) !== 1 : !val(h, d); markDay(h, d, on); if (on) tick(true); }
        save(); $("#fx", m).innerHTML = body(); paint();
      });
      m.addEventListener("change", (e) => { if (e.target.id === "fx-rest") { dayW(d).rest = e.target.checked; save(); paint(); } });
    });
  }
  const legend = () => `<div class="legend"><span><i class="k-on"></i>ملتزم</span><span><i class="k-grace"></i>سماح</span><span><i class="k-rest"></i>راحة</span><span><i class="k-miss"></i>فائت</span></div>`;
  // ملخص الأسبوع: مقارنة القارئ بنفسه فقط
  function weekSummary() {
    const t = today(), s0 = weekStart(t);
    const wk = (s) => Array.from({ length: 7 }, (_, i) => S.addDays(s, i)).filter((d) => d <= t);
    const cur = wk(s0), prev = wk(S.addDays(s0, -7)).slice(0, cur.length);
    const on = (l) => l.filter((d) => committed(d)).length;
    const cnt = (l) => T.habits.reduce((n, h) => n + l.filter((d) => val(h, d)).length, 0);
    const a = on(cur), b = on(prev), x = cnt(cur), y = cnt(prev);
    const top = T.habits.filter((h) => !h.archivedAt).map((h) => [h, cur.filter((d) => val(h, d)).length]).sort((p, q) => q[1] - p[1])[0];
    const diff = (n, o) => (o === 0 && n === 0 ? "" : n > o ? "أكثر من الأسبوع الماضي" : n === o ? "مثل الأسبوع الماضي" : `الأسبوع الماضي ${o} في مثل هذا اليوم`);
    // صفحات أوراد الأسبوع من غرف القارئ وقراءاته، مقارنة بمثلها من الأسبوع الماضي
    const wks = (state.rooms || []).map((r) => r.week).filter((w) => w && w.s === s0);
    const pg = wks.reduce((n, w) => n + w.read, 0), pp = wks.reduce((n, w) => n + w.prev, 0);
    const inWk = (s) => Object.values(T.sess || {}).flat().filter((v) => v.d >= s && v.d <= S.addDays(s, cur.length - 1)).reduce((n, v) => n + v.s, 0) / 60;
    const mn = Math.round(inWk(s0)), mp = Math.round(inWk(S.addDays(s0, -7)));
    return `<section class="trk-card"><div class="trk-title"><h3>أسبوعك</h3><span class="muted tiny">لك وحدك</span></div>
      <div class="wk-sum"><div><b class="big-n" data-count="${a}">0</b><small>أيام ملتزمة</small><em>${diff(a, b)}</em></div><div><b class="big-n" data-count="${x}">0</b><small>مرة أنجزت فيها عادة</small><em>${diff(x, y)}</em></div>${wks.length ? `<div><b class="big-n" data-count="${pg}">0</b><small>صفحة من أوراد الأسبوع</small><em>${diff(pg, pp)}</em></div>` : ""}${mn || mp ? `<div><b class="big-n" data-count="${mn}">0</b><small>دقيقة في جلسات القراءة</small><em>${diff(mn, mp)}</em></div>` : ""}</div>
      <div class="wk-bars">${Array.from({ length: 7 }, (_, i) => S.addDays(s0, i)).map((d) => { const sc = d <= t ? dayScore(d) : { ratio: 0, total: 0, done: 0 }; return `<div title="${sc.done} من ${sc.total}"><i style="height:${Math.max(4, Math.round(sc.ratio * 100))}%" class="${sc.ratio >= 1 ? "full" : ""}"></i><small>${SHORT[wd(d)]}</small></div>`; }).join("")}</div>
      ${top && top[1] ? `<p class="muted tiny" style="margin:10px 0 0">أثبت عاداتك هذا الأسبوع: <b>${esc(top[0].name)}</b></p>` : ""}</section>`;
  }
  function weeklyReview(t) {
    const days = Array.from({ length: 7 }, (_, i) => S.addDays(weekStart(t), i));
    const on = days.filter((d) => committed(d)).length;
    const bestH = dailyOnAll().map((h) => [h, days.filter((d) => val(h, d)).length]).sort((a, b) => b[1] - a[1])[0];
    const x = day(t);
    return `<section class="trk-card review"><div class="trk-title"><h3>${ic("calendar-days", 20)} مراجعة الأسبوع</h3><span class="muted tiny">${on} من 7 أيام ملتزمة</span></div>
      ${bestH && bestH[1] ? `<p class="muted" style="margin:0 0 8px">أثبت عادة هذا الأسبوع: <b>${esc(bestH[0].name)}</b> (${bestH[1]} أيام)</p>` : ""}
      <textarea class="input" id="review-in" rows="2" maxlength="400" placeholder="ما الذي نجح هذا الأسبوع؟ وما خطوة واحدة تحسّنها في القادم؟">${esc(x.review || "")}</textarea></section>`;
  }
  const dailyOnAll = () => T.habits.filter((h) => h.freq !== "weekly" && !h.archivedAt);

  /* ============ العادات ============ */
  function pHabits() {
    const act = T.habits.filter((h) => !h.archivedAt), arch = T.habits.filter((h) => h.archivedAt);
    return `
    <section class="trk-card">
      <div class="trk-title"><h3>عاداتي</h3><button class="btn btn-primary btn-sm" data-t="newhab">${I.plus} عادة جديدة</button></div>
      ${act.length ? act.map((h) => habitCard(h)).join("") : `<div class="trk-empty"><p>ابدأ بباقة خفيفة، أو اختر من القائمة في الأسفل.</p></div>${packsHTML()}`}
    </section>
    <section class="trk-card" id="pick-card">
      <div class="trk-title"><h3>أضف عادات</h3><span class="muted tiny">حدّد ثم أضف</span></div>
      ${act.length ? `<details class="fold-in"><summary>باقات جاهزة</summary>${packsHTML()}</details>` : ""}
      ${pickerHTML()}
    </section>
    ${remindersCard()}
    ${widgetEntry()}
    ${arch.length ? `<details class="trk-card fold"><summary><b>عادات مؤرشفة</b><span class="muted tiny">${arch.length}</span></summary>${arch.map((h) => `<div class="row between arch"><span class="nt-hn">${habitPic(h, 32)}${esc(h.name)}</span><button class="btn btn-ghost btn-sm" data-t="unarch" data-id="${h.id}">استعادة</button></div>`).join("")}</details>` : ""}`;
  }
  function packsHTML(n = PACKS.length) {
    return `<div class="packs">${PACKS.slice(0, n).map((p, i) => { const items = p.keys.map((k) => HABIT_TEMPLATES.find((x) => x.key === k)); const all = items.every(hasTpl); return `<button class="pack" data-t="pack" data-i="${i}" ${all ? "disabled" : ""}><b>${esc(p.name)}</b><small>${esc(p.hint)}</small><span class="pk-pics">${items.slice(0, 5).map((x) => pic(x.icon, 38)).join("")}</span><span>${items.map((x) => esc(x.name)).join("، ")}</span></button>`; }).join("")}</div>`;
  }
  function addPack(i) {
    const keys = PACKS[i].keys;
    const n = keys.filter(addTpl).length;
    save(); sfx.card(); paint(true);
    toast(n ? `أُضيفت باقة «${PACKS[i].name}»، ابدأ بها اليوم` : "هذه العادات عندك من قبل");
  }
  function habitCard(h) {
    const t = today(), st = hStats(h), run = hStreak(h), root = run > 1 ? null : hRoot(h);
    const last = Array.from({ length: 7 }, (_, i) => S.addDays(t, i - 6));
    const sched = h.wdays || [0, 1, 2, 3, 4, 5, 6];
    const when = h.freq === "weekly" ? `${h.times || 1} في الأسبوع، وهذا الأسبوع ${weekCount(h, t)}` : sched.length === 7 ? "كل يوم" : sched.map((d) => K.WEEKDAYS[d]).join("، ");
    return `<div class="hcard" data-key="h:${h.id}">
      <div class="row between" style="flex-wrap:nowrap"><div class="hc-name">${habitPic(h, 46)}<span><b>${esc(h.name)}</b><small>${when}${h.parts?.length ? `، ${h.parts.length} خانات` : h.qty ? `، ${h.qty.n} ${esc(h.qty.unit)}` : ""}${remindText(h)}</small></span></div><button class="btn btn-ghost btn-sm" data-t="habinfo" data-id="${h.id}">التفاصيل</button></div>
      <div class="h7">${last.map((d) => { const off = h.freq !== "weekly" && !sched.includes(wd(d)), v = val(h, d); return `<button data-t="hfix" data-id="${h.id}" data-d="${d}" class="${v === 1 ? "on" : v ? "half" : off || d < h.created ? "off" : ""} ${d === t ? "is-today" : ""}" aria-pressed="${!!v}" aria-label="${esc(h.name)}، ${esc(K.WEEKDAYS[wd(d)])}"><i>${v ? I.check : ""}</i><small>${SHORT[wd(d)]}</small></button>`; }).join("")}</div>
      ${h.freq === "weekly" ? "" : `<div class="hc-meta"><span>${run === 2 ? "يومان متتاليان" : run > 2 ? `${nDays(run)} متتالية` : root?.now >= 25 ? `رسوخها محفوظ: <b>${root.now}%</b>` : "ابدأ سلسلتها اليوم"}</span><span>التزام الشهر <b>${st.rate}%</b></span></div>`}
    </div>`;
  }
  // أي الخانات أثبت؟ (كأن يثبت على العشاء ويفوته الفجر) في آخر ثلاثين يوماً
  function partStats(h) {
    if (!h.parts?.length) return "";
    const t = today(), days = Array.from({ length: 30 }, (_, i) => S.addDays(t, -i)).filter((d) => d >= h.created && onDay(h, d) && !day(d).rest && (d < t || maskOf(h, d)));
    if (days.length < 3) return "";
    return `<div class="pt-stats">${h.parts.map((p, i) => { const n = days.filter((d) => maskOf(h, d) & (1 << i)).length; return `<div><span>${esc(p)}</span><span class="bar thin"><i style="width:${Math.round((n / days.length) * 100)}%"></i></span><small>${n} من ${days.length}</small></div>`; }).join("")}</div>`;
  }
  function habitInfo(h) {
    const t = today(), st = hStats(h), run = hStreak(h);
    const start = S.addDays(weekStart(t), -28);
    const cells = Array.from({ length: 35 }, (_, i) => S.addDays(start, i));
    const g = T.goals.find((x) => x.id === h.goalId);
    openModal(`<h2 class="h-pic">${habitPic(h, 56)}<span>${esc(h.name)}</span></h2>
      <div class="hi-stats">${h.freq === "weekly" ? "" : `<div><b>${run}</b><small>السلسلة الآن</small></div><div><b>${st.best}</b><small>أطول سلسلة</small></div>`}<div><b>${st.total}</b><small>مرة أنجزتها</small></div>${h.freq === "weekly" ? `<div><b>${weekCount(h, t)}/${h.times || 1}</b><small>هذا الأسبوع</small></div>` : `<div><b>${st.rate}%</b><small>التزام الشهر</small></div>`}</div>
      <div class="cal"><div class="cal-h">${SHORT.map((d) => `<small>${d}</small>`).join("")}</div><div class="cal-g">${cells.map((d) => { const v = val(h, d); return `<i class="${v === 1 ? "on" : v ? "half" : d > t ? "fut" : !onDay(h, d) && h.freq !== "weekly" ? "off" : d < h.created ? "off" : ""} ${d === t ? "is-today" : ""}">${S.fromISO(d).getDate()}</i>`; }).join("")}</div></div>
      ${rootHTML(h)}${partStats(h)}${h.mini ? `<p class="muted tiny">الحد الأدنى في اليوم المتعب: ${esc(h.mini)}</p>` : ""}${g ? `<p class="muted tiny">تخدم هدف: ${esc(g.title)}</p>` : ""}
      <div class="row" style="gap:8px;margin-top:14px"><button class="btn btn-ghost" data-close>إغلاق</button><span style="flex:1"></span><button class="btn btn-primary" id="hi-edit">تعديل</button></div>`, (m, close) => { $("#hi-edit", m).onclick = () => { close(); habitForm(h); }; });
  }
  /* ---- قائمة المهام الشائعة: اختيار متعدد ---- */
  const normN = (n) => String(n || "").replace(/[\u064B-\u0652\u0640]/g, "").trim();
  const hasTpl = (x) => T.habits.some((h) => !h.archivedAt && (h.tpl === x.key || normN(h.name) === normN(x.name)));
  function pickerHTML() {
    return `<div class="pick-list">${HABIT_GROUPS.map((g, gi) => `<details class="pick-grp" ${gi ? "" : "open"}><summary>${esc(g.name)}<small>${g.items.length}</small></summary><div class="pick-chips">${g.items.map((x) => {
      const on = hasTpl(x);
      return `<label class="pick ${on ? "added" : ""}"><input type="checkbox" name="tpl" value="${x.key}" ${on ? "disabled" : ""}><span>${pic(x.icon, 46)}<em>${esc(x.name)}</em>${x.freq === "weekly" ? `<small>${x.times}× أسبوعياً</small>` : ""}<b class="pk-ok">${I.check}</b></span></label>`;
    }).join("")}</div></details>`).join("")}</div>
      <div class="pick-bar"><button class="btn btn-primary" data-t="pickadd" disabled>${I.plus} أضف المحدد</button><button class="btn btn-ghost btn-sm" data-t="newhab">عادة خاصة</button></div>`;
  }
  function pickCount(root) {
    const n = $$(".pick input:checked", root).length, b = $("[data-t=pickadd]", root);
    if (!b) return;
    b.disabled = !n;
    b.innerHTML = `${I.plus} ${n ? `أضف المحدد (${n})` : "أضف المحدد"}`;
  }
  function addTpl(k) {
    const x = HABIT_TEMPLATES.find((y) => y.key === k);
    if (!x || hasTpl(x)) return false;
    T.habits.push({ id: uid(), created: today(), log: {}, tpl: x.key, name: x.name, icon: x.icon, freq: x.freq || "daily", wdays: [0, 1, 2, 3, 4, 5, 6], times: x.times || 1, mini: x.mini || "", slot: x.slot || "day", qty: x.qty ? { ...x.qty } : null, parts: x.parts ? [...x.parts] : null, all: !!x.all, goalId: null, remind: "" });
    return true;
  }
  function addPicked(root) {
    const keys = $$(".pick input:checked", root).map((i) => i.value);
    if (!keys.length) return 0;
    keys.forEach(addTpl);
    save();
    sfx.card();
    toast(keys.length === 2 ? "أُضيفت عادتان، ابدأ بهما اليوم" : keys.length > 2 ? `أُضيفت ${keys.length} ${keys.length > 10 ? "عادة" : "عادات"}، ابدأ بها اليوم` : "أُضيفت العادة، ابدأ بها اليوم");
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
        <div class="row" style="gap:8px;flex-wrap:nowrap"><button type="button" class="pic-btn" id="pic-btn" aria-label="تغيير أيقونة العادة" aria-expanded="false">${habitPic(x, 58)}<i>${ic("pencil", 13)}</i></button><input type="hidden" name="icon" value="${esc(picOf(x) || "")}">
        <label class="field" style="flex:1"><span>اسم العادة</span><input class="input" name="name" required maxlength="60" value="${esc(x.name)}" placeholder="مثال: ورد القرآن"></label></div>
        <div class="pic-grid" id="pic-grid" hidden>${Object.entries(PICS).map(([k, l]) => `<button type="button" data-pic="${k}" class="${picOf(x) === k ? "on" : ""}" aria-label="${esc(l)}" title="${esc(l)}">${pic(k, 56)}</button>`).join("")}</div>
        <div class="seg"><button type="button" class="${x.freq !== "weekly" ? "on" : ""}" data-fq="daily">يومية</button><button type="button" class="${x.freq === "weekly" ? "on" : ""}" data-fq="weekly">أسبوعية</button></div>
        <div id="fq-daily" ${x.freq === "weekly" ? "hidden" : ""}><span class="muted tiny">أيامها</span><div class="wd-pick">${K.WEEKDAYS.map((n, i) => `<label><input type="checkbox" name="wd" value="${i}" ${(x.wdays || []).includes(i) ? "checked" : ""}><span>${SHORT[i]}</span></label>`).join("")}</div></div>
        <label class="field" id="fq-weekly" ${x.freq === "weekly" ? "" : "hidden"}><span>كم مرة في الأسبوع؟</span><input class="input" type="number" name="times" min="1" max="7" value="${x.times || 1}"></label>
        <div id="slot-f" class="blk" ${x.freq === "weekly" ? "hidden" : ""}><span class="muted tiny">وقتها</span><div class="seg">${Object.entries(SLOTS).map(([k, l]) => `<button type="button" data-sl="${k}" class="${(x.slot || "day") === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div><label class="rest-tg" style="margin-top:0"><span class="switch"><input type="checkbox" id="q-on" ${x.qty ? "checked" : ""}><i></i></span><span>لها مقدار أعدّه <small class="muted">(مثل 8 أكواب أو 10 صفحات)</small></span></label>
        <div class="row" id="q-f" style="gap:8px;margin-top:8px" ${x.qty ? "" : "hidden"}><input class="input" type="number" name="qn" min="1" max="1000" value="${x.qty?.n || 10}" aria-label="المقدار" style="width:110px"><input class="input" name="qu" maxlength="16" value="${esc(x.qty?.unit || "")}" placeholder="صفحات" aria-label="الوحدة" style="flex:1"></div></div>
        <div id="p-box" ${x.freq === "weekly" ? "hidden" : ""}><label class="rest-tg" style="margin-top:0"><span class="switch"><input type="checkbox" id="p-on" ${x.parts?.length ? "checked" : ""}><i></i></span><span>لها خانات في اليوم <small class="muted">(مثل الصلوات الخمس، لكل خانة علامة)</small></span></label>
        <div id="p-f" style="margin-top:8px" ${x.parts?.length ? "" : "hidden"}><input class="input" name="parts" maxlength="160" value="${esc((x.parts?.length ? x.parts : []).join("، "))}" placeholder="الصباح، الظهر، المساء" aria-label="أسماء الخانات بينها فاصلة"><div class="row" style="gap:12px;margin-top:6px"><button type="button" class="link-btn" id="p-five">الصلوات الخمس</button><span class="muted tiny">افصل بين الأسماء بفاصلة، حتى 10 خانات</span></div>
        <label class="rest-tg"><span class="switch"><input type="checkbox" id="p-all" ${x.all ? "checked" : ""}><i></i></span><span>لا تُحتسب إلا بتمامها <small class="muted">(وإلا كفى نصفها)</small></span></label></div></div>
        ${habitTimes(x).length > 1 || habitTimes(x).some((y) => y.p >= 0) ? `<p class="muted tiny" style="margin:0">${ic("bell", 15)} مضبوط لها ${alertsWord(habitTimes(x).length)}، تعدّلها من <a href="#/notify" data-close>التذكيرات والرسائل</a>.</p>` : `<label class="field"><span>${ic("bell", 15)} تذكير في وقتها <small class="muted">(اختياري، يصل إن لم تُنجزها)</small></span><input class="input" type="time" name="remind" value="${esc(habitTimes(x)[0]?.t || "")}" style="max-width:180px"></label>`}
        <label class="field"><span>الحد الأدنى <small class="muted">(نسخة صغيرة لليوم المتعب تحفظ السلسلة)</small></span><input class="input" name="mini" maxlength="60" value="${esc(x.mini)}" placeholder="مثال: صفحة واحدة"></label>
        ${T.goals.length ? `<label class="field"><span>تخدم هدفاً</span><select class="input" name="goalId"><option value="">بلا</option>${T.goals.filter((g) => !g.done).map((g) => `<option value="${g.id}" ${x.goalId === g.id ? "selected" : ""}>${esc(g.title)}</option>`).join("")}</select></label>` : ""}
        <div class="row" style="gap:8px">${h ? `<button type="button" class="btn btn-danger btn-sm" id="h-arch">أرشفة</button>` : ""}<span style="flex:1"></span><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary">${h ? "حفظ" : "إضافة"}</button></div>
      </form>`, (m, close) => {
      let fq = x.freq, sl = x.slot || "day", chosen = !!h || !!tpl;
      // الأيقونة: تُقترح من اسم العادة حتى يختار بنفسه
      const icon = $("[name=icon]", m), grid = $("#pic-grid", m), btn = $("#pic-btn", m);
      const showPic = (o) => { btn.firstElementChild.outerHTML = habitPic(o, 58); $$("[data-pic]", grid).forEach((b) => b.classList.toggle("on", b.dataset.pic === picOf(o))); };
      btn.onclick = () => { grid.hidden = !grid.hidden; btn.setAttribute("aria-expanded", String(!grid.hidden)); };
      grid.onclick = (e) => { const b = e.target.closest("[data-pic]"); if (!b) return; chosen = true; icon.value = b.dataset.pic; showPic({ icon: b.dataset.pic }); grid.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.focus(); };
      $("[name=name]", m).addEventListener("input", (e) => { if (!chosen) { const o = { name: e.target.value }; icon.value = picOf(o) || ""; showPic(o); } });
      $$("[data-sl]", m).forEach((b) => (b.onclick = () => { sl = b.dataset.sl; $$("[data-sl]", m).forEach((y) => y.classList.toggle("on", y === b)); }));
      const only = (a, b) => (e) => { $(`#${a}-f`, m).hidden = !e.target.checked; if (e.target.checked) { $(`#${b}-on`, m).checked = false; $(`#${b}-f`, m).hidden = true; } };
      $("#q-on", m).onchange = only("q", "p");
      $("#p-on", m).onchange = only("p", "q");
      $("#p-five", m).onclick = () => { $("[name=parts]", m).value = PRAYERS.join("، "); $("#p-all", m).checked = true; };
      $$("[data-fq]", m).forEach((b) => (b.onclick = () => {
        fq = b.dataset.fq;
        $$("[data-fq]", m).forEach((y) => y.classList.toggle("on", y === b));
        $("#fq-daily", m).hidden = fq === "weekly";
        $("#fq-weekly", m).hidden = fq !== "weekly";
        $("#slot-f", m).hidden = $("#p-box", m).hidden = fq === "weekly";
      }));
      $("#h-arch", m) && ($("#h-arch", m).onclick = () => { h.archivedAt = today(); save(); close(); paint(); toast("أُرشفت العادة، وسجلها محفوظ"); });
      $("#hf", m).onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const wdays = fd.getAll("wd").map(Number);
        if (fq !== "weekly" && !wdays.length) return toast("اختر يوماً واحداً على الأقل", true);
        const parts = fq !== "weekly" && $("#p-on", m).checked ? [...new Set(String(fd.get("parts") || "").split(/[،,\n]/).map((p) => p.trim().slice(0, 14)).filter(Boolean))].slice(0, CELLS_MAX) : [];
        if (fq !== "weekly" && $("#p-on", m).checked && parts.length < 2) return toast("اكتب خانتين على الأقل بينهما فاصلة", true);
        const o = h || { id: uid(), created: today(), log: {} };
        // التذكيرات تتبع خاناتها بأسمائها، وما حُذفت خانته حُذف تذكيره
        const old = habitTimes(o).map((y) => (y.p < 0 ? y : { ...y, p: parts.indexOf(o.parts?.[y.p]) })).filter((y, i) => habitTimes(o)[i].p < 0 || y.p >= 0);
        const reminds = fd.has("remind") ? (fd.get("remind") ? [{ t: String(fd.get("remind")), p: -1 }] : []) : old;
        // تغيّر ترتيب الخانات أو أسماؤها: تنتقل العلامات مع أسمائها
        if (o.pt && o.parts?.length) for (const d of Object.keys(o.pt)) { const old = o.pt[d], nm = parts.reduce((n, p, i) => { const j = o.parts.indexOf(p); return j >= 0 && old & (1 << j) ? n | (1 << i) : n; }, 0); if (o.log?.[d] === 1 && parts.length) delete o.pt[d]; else if (nm) { o.pt[d] = nm; if (nm === 2 ** parts.length - 1) (o.log ||= {})[d] = 1; } else delete o.pt[d]; }
        Object.assign(o, { name: String(fd.get("name")).trim(), icon: String(fd.get("icon") || "").trim(), freq: fq, wdays, times: Math.min(7, Math.max(1, Number(fd.get("times")) || 1)), mini: String(fd.get("mini") || "").trim(), slot: sl, qty: $("#q-on", m).checked && Number(fd.get("qn")) > 0 ? { n: Math.min(1000, Math.round(Number(fd.get("qn")))), unit: String(fd.get("qu") || "").trim() || "مرة" } : null, parts: parts.length ? parts : null, all: parts.length ? $("#p-all", m).checked : false, goalId: fd.get("goalId") || null, reminds, remind: reminds[0]?.t || "" });
        if (!h) T.habits.push(o);
        save();
        close();
        paint(true, "h:" + o.id);
        if (!h) sfx.card();
        toast(h ? "حُفظت العادة" : "أُضيفت العادة، ابدأ بها اليوم");
      };
    });
  }


  /* ============ التذكيرات ============ */
  // تُضبط كلها في صفحة واحدة (notify.js)، وهنا مدخلها
  const widgetEntry = () => `<a class="trk-card nt-entry" href="#/widget"><span><b>${ic("smartphone")} ودجت الشاشة الرئيسية</b><small>وردك وعاداتك على شاشة الآيفون</small></span><i>${I.next}</i></a>`;
  const remindersCard = () => `<a class="trk-card nt-entry" href="#/notify"><span><b>${ic("bell")} التذكيرات والرسائل</b><small>${esc(K.notifySummary())}</small></span><i>${I.next}</i></a>`;
  const remindText = (h) => { const l = habitTimes(h); return l.length ? `، ${ic("bell", 13)} ${l.length === 1 ? esc(fmtTime(l[0].t)) : alertsWord(l.length)}` : ""; };

  /* ============ الأهداف ============ */
  // كيف يُقاس الهدف: خطوات، أو كتاب يتحدث من القراءة، أو تكرار عادة، أو عدد
  const GTYPES = { steps: ["خطوات", "قائمة أعمال تنجزها واحداً واحداً"], room: ["ختم كتاب", "يتحدث وحده من وردك"], habit: ["تكرار عادة", "يتحدث كلما أنجزت العادة"], num: ["عدد", "مثل أجزاء أو أبواب، تزيده بيدك"] };
  const gType = (g) => g.link?.type || "steps";
  // التاريخ المتوقع بالمعدل الفعلي منذ بداية الهدف
  function etaOf(done, total, from) {
    const days = S.daysBetween(from, today()) + 1;
    if (done <= 0 || done >= total || days < 3) return "";
    const n = Math.ceil(((total - done) * days) / done);
    if (n > 730) return "";
    return `بمعدلك تبلغه نحو ${hijri(S.addDays(today(), n))}`;
  }
  function goalProg(g) {
    const l = g.link, k = gType(g), cap = (n) => Math.max(0, Math.min(100, Math.round(n)));
    if (k === "room") {
      const pct = g.done ? 100 : cap(l.pct || 0);
      return { pct, full: pct >= 100, label: "يتحدث وحده من وردك", eta: (state.rooms || []).some((r) => r.code === l.code && r.paused) ? "الكتاب مؤجّل الآن" : l.end && pct < 100 ? (l.end >= today() ? `الختم المتوقع ${hijri(l.end)}` : "") : "" };
    }
    if (k === "habit") {
      const h = T.habits.find((x) => x.id === l.id);
      const c = h ? Object.entries(h.log || {}).filter(([d, v]) => v && d >= g.created).length : l.c || 0;
      return { pct: g.done ? 100 : cap((c / l.n) * 100), full: c >= l.n, label: `${c} من ${l.n} مرة${h ? ` من «${h.name}»` : ""}`, eta: etaOf(c, l.n, g.created) };
    }
    if (k === "num") return { pct: g.done ? 100 : cap(((l.v || 0) / l.n) * 100), full: (l.v || 0) >= l.n, label: `${l.v || 0} من ${l.n} ${l.unit || ""}`.trim(), eta: etaOf(l.v || 0, l.n, g.created) };
    const st = g.steps || [], n = st.filter((x) => x.done).length;
    return { pct: g.done ? 100 : st.length ? cap((n / st.length) * 100) : 0, full: st.length > 0 && n === st.length, label: st.length ? `${n} من ${st.length} خطوات` : "أضف خطواته", eta: "" };
  }
  function pGoals() {
    const act = T.goals.filter((g) => !g.done), done = T.goals.filter((g) => g.done);
    const reading = (state.rooms || []).filter((r) => r.myPercent < 100 && !T.goals.some((g) => g.link?.code === r.code));
    return `<section class="trk-card"><div class="trk-title"><h3>${act.length ? "أهدافي" : "ابدأ هدفاً"}</h3><button class="btn btn-primary btn-sm" data-t="newgoal">${I.plus} هدف جديد</button></div>
      ${act.length ? "" : `<p class="muted" style="margin:0 0 12px">اختر كيف تقيس هدفك، ونحسب لك التقدم والموعد المتوقع.</p>`}
      ${reading.length ? `<div class="g-sug"><small class="muted">تقرؤه الآن، اجعله هدفاً بضغطة:</small>${reading.slice(0, 3).map((r) => `<button class="btn btn-soft btn-sm" data-t="roomgoal" data-code="${esc(r.code)}">${I.plus} ختم «${esc(r.book?.title || r.name)}»</button>`).join("")}</div>` : ""}
      ${act.length ? "" : `<div class="g-types">${Object.entries(GTYPES).map(([k, [l, h]]) => `<button data-t="newgoal" data-k="${k}"><b>${l}</b><small>${h}</small></button>`).join("")}</div>`}</section>
      ${Object.entries(TERMS).map(([k, tm]) => {
        const gs = act.filter((g) => g.term === k);
        return gs.length ? `<section class="trk-card"><div class="trk-title"><h3>${tm.name}</h3><span class="muted tiny">${tm.hint}</span></div>${gs.map(goalCard).join("")}</section>` : "";
      }).join("")}
      ${done.length ? `<details class="trk-card fold"><summary><b>أهداف تحققت</b><span class="muted tiny">${done.length}</span></summary>${done.map(goalCard).join("")}</details>` : ""}`;
  }
  function goalCard(g) {
    const st = g.steps || [], p = goalProg(g), k = gType(g);
    const hs = T.habits.filter((h) => h.goalId === g.id && !h.archivedAt);
    const left = g.due ? S.daysBetween(today(), g.due) : null;
    return `<div class="goal ${g.done ? "done" : ""}" data-key="g:${g.id}">
      <div class="g-top"><div class="g-ring" style="--p:${p.pct}"><b>${p.pct}%</b></div>
        <div style="min-width:0;flex:1"><b class="g-title">${esc(g.title)}</b><div class="tiny muted">${esc(p.label)}</div>${!g.done && p.eta ? `<div class="tiny g-eta">${esc(p.eta)}</div>` : ""}</div>
        <button class="btn btn-ghost btn-sm" data-t="editgoal" data-id="${g.id}">تعديل</button></div>
      ${g.why ? `<div class="g-why">${esc(g.why)}</div>` : ""}
      ${left != null && !g.done ? `<div class="tiny muted">${left < 0 ? "مضى موعده، والباب مفتوح: عدّل الموعد من «تعديل»" : left === 0 ? "موعده اليوم" : `بقي على موعده ${nDays(left)}`}</div>` : ""}
      ${k === "num" && !g.done ? `<div class="g-num"><button class="btn btn-soft btn-sm" data-t="gdec" data-id="${g.id}" aria-label="إنقاص" ${g.link.v ? "" : "disabled"}>−</button><b>${g.link.v || 0}</b><button class="btn btn-soft btn-sm" data-t="ginc" data-id="${g.id}" aria-label="زيادة">+ ${esc(g.link.unit || "")}</button></div>` : ""}
      ${st.map((x) => `<div class="task ${x.done ? "done" : ""}" data-key="s:${x.id}"><button class="hchk sm" data-t="step" data-g="${g.id}" data-id="${x.id}" aria-pressed="${!!x.done}" aria-label="${esc(x.t)}">${I.check}</button><span>${esc(x.t)}</span></div>`).join("")}
      ${hs.length ? `<div class="g-habits">${hs.map((h) => `<span class="${val(h, today()) ? "on" : ""}">${habitPic(h, 24)} ${esc(h.name)}</span>`).join("")}</div>` : ""}
      ${!g.done && p.full ? `<button class="btn btn-gold btn-sm" data-t="goaldone" data-id="${g.id}">حققت الهدف</button>` : ""}
    </div>`;
  }
  function goalForm(g = null, term = "short", type = "steps") {
    const x = g || { title: "", why: "", term, due: "", steps: [], link: type === "steps" ? null : { type } };
    const l = x.link || {}, rooms = state.rooms || [], habs = T.habits.filter((h) => !h.archivedAt);
    openModal(`<h2>${g ? "تعديل الهدف" : "هدف جديد"}</h2>
      <form class="stack" id="gf">
        <label class="field"><span>الهدف</span><input class="input" name="title" required maxlength="100" value="${esc(x.title)}" placeholder="مثال: حفظ جزء عمّ"></label>
        <div><span class="muted tiny">كيف نقيسه؟</span><div class="g-pick">${Object.entries(GTYPES).map(([k, [n]]) => `<button type="button" data-gt="${k}">${n}</button>`).join("")}</div><small class="muted tiny" id="gt-h"></small></div>
        <div data-for="room">${rooms.length || l.code ? `<label class="field"><span>الكتاب</span><select class="input" name="code">${l.code && !rooms.some((r) => r.code === l.code) ? `<option value="${esc(l.code)}" selected>${esc(l.book || "كتاب سابق")}</option>` : ""}${rooms.map((r) => `<option value="${esc(r.code)}" ${l.code === r.code ? "selected" : ""}>${esc(r.book?.title || r.name)} (${r.myPercent}%)</option>`).join("")}</select></label>` : `<p class="muted tiny" style="margin:0">لا تقرأ كتاباً الآن. ابدأ قراءة من الرئيسية ثم اربطها بهدفك.</p>`}</div>
        <div data-for="habit">${habs.length ? `<div class="row" style="gap:8px;flex-wrap:nowrap"><label class="field" style="flex:1"><span>العادة</span><select class="input" name="hid">${habs.map((h) => `<option value="${h.id}" ${l.id === h.id ? "selected" : ""}>${esc(h.name)}</option>`).join("")}</select></label><label class="field" style="width:110px"><span>كم مرة؟</span><input class="input" type="number" name="hn" min="1" max="999" value="${l.type === "habit" && l.n ? l.n : 30}"></label></div>` : `<p class="muted tiny" style="margin:0">أضف عادة أولاً ثم اربطها بهدفك.</p>`}</div>
        <div data-for="num" class="row" style="gap:8px;flex-wrap:nowrap"><label class="field" style="width:110px"><span>العدد</span><input class="input" type="number" name="nn" min="1" max="9999" value="${l.type === "num" && l.n ? l.n : 10}"></label><label class="field" style="flex:1"><span>الوحدة</span><input class="input" name="nu" maxlength="16" value="${esc(l.unit || "")}" placeholder="جزء، باب، درس"></label></div>
        <div data-for="steps"><label class="field"><span>الخطوات <small class="muted">(سطر لكل خطوة)</small></span><textarea class="input" name="steps" rows="4" placeholder="قراءة المجلد الأول&#10;تلخيص الفوائد">${esc((x.steps || []).map((y) => y.t).join("\n"))}</textarea></label></div>
        <div class="blk"><span class="muted tiny">مداه</span><div class="seg">${Object.entries(TERMS).map(([k, tm]) => `<button type="button" data-tm="${k}" class="${x.term === k ? "on" : ""}">${tm.name}</button>`).join("")}</div></div>
        <details class="fold-in" ${x.why || x.due || (g && habs.some((h) => h.goalId === g.id)) ? "open" : ""}><summary>المزيد: النية والموعد والعادات الداعمة</summary><div class="stack">
          <label class="field"><span>النية والدافع</span><input class="input" name="why" maxlength="160" value="${esc(x.why)}" placeholder="لماذا هذا الهدف مهم لك؟"></label>
          <label class="field"><span>الموعد المستهدف</span><input class="input" type="date" name="due" value="${esc(x.due || "")}"></label>
          ${habs.length ? `<div><span class="muted tiny">عادات تخدمه</span><div class="hab-pick">${habs.map((h) => `<label><input type="checkbox" name="hab" value="${h.id}" ${g && h.goalId === g.id ? "checked" : ""}><span class="hp">${habitPic(h, 26)}${esc(h.name)}</span></label>`).join("")}</div></div>` : ""}</div></details>
        <div class="row" style="gap:8px">${g ? `<button type="button" class="btn btn-danger btn-sm" id="g-del" aria-label="حذف الهدف">${I.trash}</button>` : ""}<span style="flex:1"></span><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary">${g ? "حفظ" : "إضافة"}</button></div>
      </form>`, (m, close) => {
      let tm = x.term, gt = gType(x);
      const title = $("[name=title]", m);
      const suggest = () => { if (gt === "room" && !title.value.trim()) { const o = $("[name=code]", m)?.selectedOptions[0]; if (o) title.value = `ختم ${o.textContent.replace(/\s*\(\d+%\)$/, "")}`.slice(0, 100); } };
      const showT = () => { $$("[data-gt]", m).forEach((b) => b.classList.toggle("on", b.dataset.gt === gt)); $$("[data-for]", m).forEach((d) => (d.hidden = d.dataset.for !== gt)); $("#gt-h", m).textContent = GTYPES[gt][1]; };
      $$("[data-gt]", m).forEach((b) => (b.onclick = () => { gt = b.dataset.gt; showT(); suggest(); }));
      showT();
      suggest();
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
        let link = null;
        if (gt === "room") {
          const code = fd.get("code"), r = rooms.find((y) => y.code === code);
          if (!code) return toast("لا يوجد كتاب لربطه، اختر قياساً آخر", true);
          link = r ? { type: "room", code, pct: r.myPercent, end: r.endDate, book: r.book?.title || r.name } : l;
        } else if (gt === "habit") {
          if (!fd.get("hid")) return toast("أضف عادة أولاً، أو اختر قياساً آخر", true);
          link = { type: "habit", id: fd.get("hid"), n: Math.max(1, Math.round(Number(fd.get("hn"))) || 30) };
        } else if (gt === "num") link = { type: "num", n: Math.max(1, Math.round(Number(fd.get("nn"))) || 1), unit: String(fd.get("nu") || "").trim(), v: l.type === "num" ? l.v || 0 : 0 };
        const rows = String(fd.get("steps") || "").split("\n").map((y) => y.trim()).filter(Boolean).slice(0, 30);
        const o = g || { id: uid(), created: today(), done: false };
        const old = o.steps || [];
        // الخطوات القديمة لا تُمسح عند تغيير طريقة القياس
        Object.assign(o, { title: String(fd.get("title")).trim(), why: String(fd.get("why") || "").trim(), term: tm, due: fd.get("due") || "", link, steps: rows.map((t) => old.find((y) => y.t === t) || { id: uid(), t, done: false }) });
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
        <div class="trk-title"><h3>${ic("mountain", 20)} ${esc(c.title || "تحدي التسعين يوماً")}</h3><span class="muted tiny">بدأ ${esc(c.start)}</span></div>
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
    const start = S.addDays(weekStart(today()), -77); // 12 أسبوعاً
    const cells = Array.from({ length: 84 }, (_, i) => S.addDays(start, i));
    return `${info.back ? `<div class="trk-card trk-back"><b>سلسلتك السابقة (${nDays(info.back.run)}) محفوظة</b><p class="muted">${info.back.need === BACK ? `التزم ${nDays(BACK)} متتالية وتعود إليك.` : `بقي ${nDays(info.back.need)} وتعود إليك.`}</p></div>` : ""}
    <section class="trk-card streak-big">
      <div class="sb-flame ${info.cur ? "lit" : ""}">${I.fire}</div>
      <div><b class="sb-n" data-count="${info.cur}">0</b><div class="sb-l">${runWord(info.cur)}${info.todayDone ? " • اليوم محسوب" : " • أكمل اليوم ليُحتسب"}</div></div>
      <div class="sb-meta"><span>أفضل سلسلة <b>${info.best}</b></span><span>السماح المتبقي <b>${info.graceLeft}/${T.settings.grace}</b></span><span>الهدف التالي <b>${next}</b></span></div>
      <div class="bar"><i style="width:${Math.min(100, Math.round((info.cur / next) * 100))}%"></i></div>
      <details class="rules"><summary>كيف تُحسب السلسلة؟</summary>
        <p><b>ورد القراءة:</b> سلسلة واحدة لكل قراءتك وعاداتك، وإتمام وردك يحفظ يومك وحده.</p>
        <p>ويُحتسب اليوم أيضاً إذا أنجزت <b>${Math.round(T.settings.minRatio * 100)}%</b> من عادات اليوم على الأقل (والحد الأدنى يُحتسب إنجازاً)، أو أنجزت أولوية اليوم.</p>
        <p><b>يوم السماح:</b> إذا فاتك يوم واحد بين يومين ملتزمين لا تنقطع السلسلة، ولك منه ${T.settings.grace} كل شهر.</p>
        <p><b>العودة بعد الانقطاع:</b> إن انقطعت ثلاثة أيام أو أقل ثم التزمت ثلاثة متتالية، عادت إليك سلسلتك السابقة، مرة في كل شهر.</p>
        <p><b>يوم الراحة:</b> تعلنه مسبقاً أو في يومه، فلا يُحتسب ولا يقطع السلسلة.</p>
        <div class="row" style="gap:10px;flex-wrap:wrap"><label class="field" style="flex:1;min-width:140px"><span>أيام السماح شهرياً</span><select class="input" data-c="grace">${[0, 1, 2, 3, 4].map((n) => `<option ${n === T.settings.grace ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label class="field" style="flex:1;min-width:140px"><span>نسبة اليوم الملتزم</span><select class="input" data-c="minRatio">${[0.34, 0.5, 0.75, 1].map((n) => `<option value="${n}" ${n === T.settings.minRatio ? "selected" : ""}>${Math.round(n * 100)}%</option>`).join("")}</select></label></div>
        <label class="rest-tg"><span class="switch"><input type="checkbox" data-c="linkReading" ${T.settings.linkReading ? "checked" : ""}><i></i></span><span>احتساب ورد القراءة من غرفي عادةً يومية</span></label>
        <label class="rest-tg"><span class="switch"><input type="checkbox" data-c="readKeeps" ${T.settings.readKeeps ? "checked" : ""} ${T.settings.linkReading ? "" : "disabled"}><i></i></span><span>إتمام الورد يكفي لحفظ اليوم</span></label>
      </details>
    </section>
    ${weekSummary()}
    <section class="trk-card">
      <div class="trk-title"><h3>سجل الالتزام</h3><span class="muted tiny">آخر 12 أسبوعاً</span></div>
      <div class="hm-wrap"><div class="hm-days">${["أحد", "", "ثلاثاء", "", "خميس", "", "سبت"].map((d) => `<small>${d}</small>`).join("")}</div>
      <div class="hm-grid">${cells.map((d, i) => `<i class="k-${dayKind(d, info)}" style="--i:${Math.floor(i / 7) + (i % 7)}" title="${esc(d)}"></i>`).join("")}</div></div>
      ${legend()}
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
        ${hs.length ? `<div class="hab-pick">${hs.map((h) => `<label><input type="checkbox" name="hab" value="${h.id}" ${c.habitIds.includes(h.id) ? "checked" : ""}><span class="hp">${habitPic(h, 26)}${esc(h.name)}</span></label>`).join("")}</div>` : `<p class="muted tiny">لا عادات يومية بعد، فسيُحتسب يومك الملتزم العام. يمكنك إضافة عادات لاحقاً.</p>`}</div>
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
  let qFilter = "all", qMax = 12, qFind = "";
  const plain = (x) => String(x || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
  // ترتيب يتغير كل يوم ويثبت فيه، فلا ترى النصوص الأولى نفسها كلما فتحت
  const dayOrder = (q) => { let h = 7; for (const c of today() + q.id) h = (h * 33 + c.charCodeAt(0)) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
  function quoteList() {
    const f = qFilter, w = plain(qFind).split(/\s+/).filter(Boolean), off = (q) => T.hideQ.includes(q.id);
    return allQuotes().filter((q) => (f === "off" ? off(q) : !off(q) && (f === "all" || (f === "fav" ? T.fav.includes(q.id) : f === "mine" ? q.mine : f === "verse" ? !!lines(q) : f === "nass" ? q.kind === "nass" : q.topic === f)))
      && (!w.length || w.every((x) => plain([q.t, q.by, q.src, ...(lines(q) || []).flat()].join(" ")).includes(x)))).sort((a, b) => !!b.mine - !!a.mine || dayOrder(a) - dayOrder(b));
  }
  const textsWord = (n) => (n === 1 ? "نص واحد" : n === 2 ? "نصّان" : n % 100 >= 3 && n % 100 <= 10 ? `${n} نصوص` : `${n} نصاً`);
  function qOut() {
    const list = quoteList();
    return list.length ? `<p class="muted tiny q-n">${textsWord(list.length)}</p><div class="q-list">${list.slice(0, qMax).map((q) => { const off = T.hideQ.includes(q.id), fav = T.fav.includes(q.id); return `<div class="trk-card q-item" data-key="q:${q.id}">${quoteHTML(q)}
        <div class="q-acts"><span class="q-tags">${q.topic ? `<span>${esc(TOPICS[q.topic])}</span>` : (q.ctx || []).map((c) => `<span>${esc(CONTEXTS[c] || c)}</span>`).join("")}</span><button data-t="copyq" data-id="${q.id}">نسخ</button>${navigator.share ? `<button data-t="shareq" data-id="${q.id}">مشاركة</button>` : ""}${q.mine ? `<button data-t="editq" data-id="${q.id}">تعديل</button>` : ""}<button data-t="hideq" data-id="${q.id}">${off ? "إعادة إظهاره" : "إيقاف"}</button>${q.mine ? `<button class="del" data-t="delq" data-id="${q.id}">حذف</button>` : ""}<button class="fav ${fav ? "on" : ""}" data-t="fav" data-id="${q.id}" aria-label="مفضلة" aria-pressed="${fav}">${ic("star", 22)}</button></div></div>`; }).join("")}</div>${list.length > qMax ? `<button class="btn btn-soft btn-block" data-t="qmore">اعرض المزيد (${list.length - qMax})</button>` : ""}`
      : `<div class="trk-card trk-empty"><p>${qFind ? "لا نص يطابق بحثك." : qFilter === "fav" ? "اضغط النجمة على ما يعجبك ليظهر هنا." : qFilter === "mine" ? "أضف بيتاً أو قولاً تحبه، ويظهر لك مع المختارات." : "لا نصوص هنا بعد."}</p></div>`;
  }
  function pQuotes() {
    if (qFilter === "off" && !T.hideQ.length) qFilter = "all";
    const chips = [["all", "الكل"], ["fav", "المفضلة"], ["mine", "إضافاتي"], ...Object.entries(TOPICS), ["verse", "شعر"], ["nass", "آيات وأحاديث"], ...(T.hideQ.length ? [["off", "الموقوفة"]] : [])];
    return `<section class="trk-card"><div class="trk-title"><h3>مختارات الهمة</h3><button class="btn btn-primary btn-sm" data-t="newq">${I.plus} أضف نصاً</button></div>
      <p class="muted tiny" style="margin:0 0 10px">أبيات بتمامها، وأقوال وأحاديث بمصادرها. يظهر لك منها ما يناسب حالك، والمفضلة تظهر أكثر، وما توقفه لا يظهر.</p>
      <input class="input" id="q-find" type="search" placeholder="ابحث في النص أو القائل" aria-label="بحث في المختارات" value="${esc(qFind)}">
      <div class="q-chips" style="margin-top:10px">${chips.map(([k, l]) => `<button class="${qFilter === k ? "on" : ""}" data-t="qf" data-k="${esc(k)}" aria-pressed="${qFilter === k}">${esc(l)}</button>`).join("")}</div>
      <a class="nt-link" href="#/notify" style="margin-top:12px"><span>تصلك فائدة كل يوم في الوقت الذي تختاره</span><b>ضبط ${I.next}</b></a></section>
      <div id="q-out">${qOut()}</div>`;
  }
  const quoteText = (q) => `${lines(q) ? lines(q).map(([a, b]) => `${a} … ${b}`).join("\n") : q.t}${q.by ? `\n— ${q.by}${q.src ? ` (${q.src})` : ""}` : ""}`;
  function quoteForm(q0 = null) {
    const v0 = q0 && lines(q0);
    openModal(`<h2>${q0 ? "تعديل النص" : "نص جديد"}</h2>
      <form class="stack" id="qf">
        <div class="seg"><button type="button" class="${v0 ? "" : "on"}" data-qt="q">قول</button><button type="button" class="${v0 ? "on" : ""}" data-qt="v">أبيات</button></div>
        <label class="field"><span id="q-l">${v0 ? "الأبيات" : "النص"}</span><textarea class="input" name="t" rows="4" maxlength="800">${q0 ? esc(v0 ? v0.map((x) => x.join(" * ")).join("\n") : q0.t) : ""}</textarea></label>
        <small class="muted tiny" id="q-h" ${v0 ? "" : "hidden"}>اكتب كل بيت في سطر، وافصل بين الشطرين بنجمة *</small>
        <label class="field"><span>القائل</span><input class="input" name="by" maxlength="60" value="${esc(q0?.by || "")}" placeholder="اتركه فارغاً إن لم تعرفه"></label>
        <label class="field"><span>المصدر <small class="muted">(اختياري)</small></span><input class="input" name="src" maxlength="60" value="${esc(q0?.src || "")}"></label>
        <div><span class="muted tiny">متى تظهر؟</span><div class="hab-pick">${Object.entries(CONTEXTS).map(([k, l]) => `<label><input type="checkbox" name="ctx" value="${k}" ${(q0 ? q0.ctx || [] : ["start"]).includes(k) ? "checked" : ""}><span>${l}</span></label>`).join("")}</div></div>
        <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary">${q0 ? "حفظ" : "إضافة"}</button></div>
      </form>`, (m, close) => {
      let qt = v0 ? "v" : "q";
      $$("[data-qt]", m).forEach((b) => (b.onclick = () => { qt = b.dataset.qt; $$("[data-qt]", m).forEach((y) => y.classList.toggle("on", y === b)); $("#q-h", m).hidden = qt !== "v"; $("#q-l", m).textContent = qt === "v" ? "الأبيات" : "النص"; }));
      $("#qf", m).onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target), ctx = fd.getAll("ctx"), t = String(fd.get("t") || "").trim();
        if (!t) return toast("اكتب النص", true);
        const o = { id: q0?.id || "m" + uid(), by: String(fd.get("by") || "").trim(), src: String(fd.get("src") || "").trim(), ctx: ctx.length ? ctx : ["start"] };
        if (qt === "v") {
          const v = t.split("\n").map((x) => x.split(/\s*(?:\*+|\.{3,}|…)\s*/).map((y) => y.trim()).filter(Boolean)).filter((x) => x.length);
          if (v.some((x) => x.length !== 2)) return toast("افصل بين شطري كل بيت بنجمة *", true);
          // قاعدة البيانات لا تقبل مصفوفة داخل مصفوفة، فيُحفظ البيت كائناً
          o.vs = v.map(([a, b]) => ({ a, b }));
        } else o.t = t;
        const at = T.quotes.findIndex((y) => y.id === o.id);
        if (at >= 0) T.quotes[at] = o; else T.quotes.unshift(o);
        save();
        close();
        qFilter = "mine"; qFind = "";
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
      if (!state.demo) LS.set(key(), T);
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
    if (was && !mini && !((h.qty || h.parts?.length) && was === 0.5)) markDay(h, t, false);
    else if (mini) h.log[t] = 0.5;
    else markDay(h, t, true);
    save();
    const on = !!h.log[t];
    tick(on);
    if (navigator.vibrate && on) navigator.vibrate(12);
    paint(false, on ? "h:" + id : null);
    if (!on) $(`[data-key="h:${id}"]`)?.classList.add("undo");
    if (on) afterDone(prev);
  }
  // عادة بمقدار: تُحتسب كاملة عند بلوغه، ونصف إنجاز عند بلوغ نصفه
  function stepHabit(id, dir) {
    const h = T.habits.find((x) => x.id === id), t = today();
    if (!h?.qty) return;
    const by = h.qty.n >= 50 ? 10 : h.qty.n >= 15 ? 5 : 1, prev = dayScore(t), was = val(h, t);
    const c = Math.max(0, Math.min(h.qty.n, cntOf(h, t) + dir * by));
    h.log ||= {};
    (h.cnt ||= {})[t] = c;
    if (c >= h.qty.n) h.log[t] = 1; else if (c * 2 >= h.qty.n) h.log[t] = 0.5; else delete h.log[t];
    if (!c) delete h.cnt[t];
    save();
    if (dir > 0) tick(true);
    const full = c >= h.qty.n && was !== 1;
    paint(false, full ? "h:" + id : null);
    if (full) afterDone(prev);
  }
  function toggleDay(id, d) {
    const h = T.habits.find((x) => x.id === id);
    if (d === today()) return hasCells(h) ? cellsModal(h, d, () => paint()) : toggleHabit(id);
    if (!canFix(d)) return;
    if (hasCells(h)) return cellsModal(h, d, () => paint());
    const on = !val(h, d);
    markDay(h, d, on);
    if (on) { if (d < h.created) h.created = d; tick(true); }
    save();
    paint();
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
      case "inc": return stepHabit(id, 1);
      case "dec": return stepHabit(id, -1);
      case "cell": {
        const h = T.habits.find((y) => y.id === id), prev = dayScore(t), was = val(h, t), c0 = cellDone(h, t), c = setCell(h, t, +b.dataset.i), full = val(h, t) === 1 && was !== 1;
        if (c > c0) { tick(true); if (navigator.vibrate) navigator.vibrate(12); }
        paint(false, full ? "h:" + id : null);
        $(`[data-key="h:${id}"] [data-i="${b.dataset.i}"]`)?.focus({ preventScroll: true });
        if (full) afterDone(prev);
        return;
      }
      case "gopen": return switchTab("garden");
      case "gcells": return cellsModal(T.habits.find((y) => y.id === id), t, () => paint());
      case "fixday": return fixDay(b.dataset.d);
      case "hfix": return toggleDay(id, b.dataset.d);
      case "habinfo": return habitInfo(T.habits.find((h) => h.id === id));
      case "pack": return addPack(Number(b.dataset.i));
      case "roomgoal": {
        const r = (state.rooms || []).find((y) => y.code === b.dataset.code);
        if (!r) return;
        const g = { id: uid(), created: t, done: false, title: `ختم ${r.book?.title || r.name}`.slice(0, 100), why: "", term: "short", due: "", steps: [], link: { type: "room", code: r.code, pct: r.myPercent, end: r.endDate, book: r.book?.title || r.name } };
        T.goals.push(g); save(); sfx.card(); paint(false, "g:" + g.id);
        return toast("صار هدفاً، ويتحدث وحده مع وردك");
      }
      case "ginc": case "gdec": {
        const g = T.goals.find((y) => y.id === id), up = b.dataset.t === "ginc";
        g.link.v = Math.max(0, Math.min(g.link.n, (g.link.v || 0) + (up ? 1 : -1)));
        save(); tick(up);
        return paint(false, up ? "g:" + id : null);
      }
      case "copyq": { const q = allQuotes().find((y) => y.id === id); return navigator.clipboard?.writeText(quoteText(q)).then(() => toast("نُسخ النص"), () => toast("تعذّر النسخ", true)); }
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
      case "rate": x.rating = Number(b.dataset.n); save(); tick(true); return paint();
      case "newhab": return habitForm();
      case "pickopen": return pickerModal();
      case "pickadd": { const root = $("#pick-card"); if (root && addPicked(root)) paint(true); return; }
      case "tpl": return habitForm(null, HABIT_TEMPLATES[b.dataset.i]);
      case "edithab": return habitForm(T.habits.find((h) => h.id === id));
      case "unarch": { const h = T.habits.find((y) => y.id === id); delete h.archivedAt; save(); return paint(); }
      case "newgoal": return goalForm(null, "short", b.dataset.k || "steps");
      case "editgoal": return goalForm(T.goals.find((g) => g.id === id));
      case "step": { const g = T.goals.find((y) => y.id === b.dataset.g), s = g.steps.find((y) => y.id === id); s.done = !s.done; save(); tick(s.done); return paint(false, s.done ? "s:" + id : null); }
      case "goaldone": { const g = T.goals.find((y) => y.id === id); g.done = true; g.doneAt = t; save(); confetti(); sfx.stamp(); paint(); return popQuote("done", "تحقق هدفك، بارك الله لك", true); }
      case "chnew": return challengeForm(false);
      case "chedit": return challengeForm(true);
      case "chreset": return confirmBox("بدء تحدٍّ جديد", "سيبدأ عدّ التسعين من اليوم بالعادات نفسها، ويبقى سجل عاداتك كما هو.", "ابدأ من جديد").then((ok) => { if (!ok) return; T.challenge = { ...T.challenge, start: today(), restarts: (T.challenge.restarts || 0) + 1 }; save(); paint(true); });
      case "newq": return quoteForm();
      case "qf": qFilter = b.dataset.k; qMax = 12; return paint(true);
      case "qmore": qMax += 20; return void ($("#q-out").innerHTML = qOut());
      case "editq": return quoteForm(T.quotes.find((q) => q.id === id));
      case "shareq": { const q = allQuotes().find((y) => y.id === id); return void navigator.share({ text: quoteText(q) }).catch(() => {}); }
      case "hideq": { const on = T.hideQ.includes(id); T.hideQ = on ? T.hideQ.filter((y) => y !== id) : [...T.hideQ, id]; save(); paint(); return toast(on ? "عاد النص إلى المختارات" : "لن يظهر لك هذا النص، وتجده في «الموقوفة»"); }
      case "fav": T.fav = T.fav.includes(id) ? T.fav.filter((y) => y !== id) : [...T.fav, id]; save(); paint(); if (T.fav.includes(id)) { burst($(`[data-key="q:${id}"] .fav`)); sfx.sticker(); } return;
      case "delq": return confirmBox("حذف النص", "يُحذف من إضافاتك نهائياً. إن أردت ألا يظهر فقط فاختر «إيقاف».", "احذف").then((ok) => { if (!ok) return; T.hideQ = T.hideQ.filter((y) => y !== id); T.quotes = T.quotes.filter((q) => q.id !== id); T.fav = T.fav.filter((y) => y !== id); save(); paint(); });
      default: G.act(b, () => paint());
    }
  }
  function onChange(e) {
    const el = e.target, t = today();
    if (el.matches(".pick input")) return pickCount($("#pick-card"));
    if (el.id === "top-in") { const x = dayW(t); x.top = el.value.trim(); if (!x.top) x.topDone = false; save(); return paint(); }
    if (el.id === "day-note") { dayW(t).note = el.value.trim(); return save(); }
    if (el.id === "review-in") { dayW(t).review = el.value.trim(); save(); return toast("حُفظت مراجعتك"); }
    const c = el.dataset.c;
    if (c === "rest") { dayW(t).rest = el.checked; save(); return paint(); }
    if (c === "grace") { T.settings.grace = Number(el.value); save(); return paint(); }
    if (c === "minRatio") { T.settings.minRatio = Number(el.value); save(); return paint(); }
    if (c === "readKeeps") { T.settings.readKeeps = el.checked; save(); return paint(); }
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

  // بطاقة الرئيسية: عادات اليوم تُسجَّل منها مباشرة
  let homePulled = {};
  const firstPull = () => { const h = homePulled[key()]; return h && Date.now() - h.at < 6e4 ? h.p : (homePulled[key()] = { at: Date.now(), p: pull() }).p; };
  function homeCard() {
    if (!state.user) return "";
    load();
    if (state.rooms) syncReading();
    if (!homePulled[key()]) {
      firstPull().then((ok) => { const el = $(".trk-home"); if (ok && el) { const t = document.createElement("template"); t.innerHTML = homeCard(); el.replaceWith(t.content.firstElementChild); } });
    }
    const t = today(), info = streakInfo(), hs = dailyOn(t), n = hs.filter((h) => val(h, t)).length;
    const show = [...hs].sort((a, b) => !!val(a, t) - !!val(b, t)).slice(0, 8);
    return `<div class="card trk-home">
      <a class="th-top" href="#/track"><div class="th-flame ${info.cur ? "lit" : ""}">${I.fire}<b>${info.cur}</b></div>
      <div class="th-txt"><b>${hs.length ? (n === hs.length ? "أتممت عادات اليوم" : `عادات اليوم ${n} من ${hs.length}`) : "المتابعة والعادات"}</b><small>${info.back ? `بقي ${nDays(info.back.need)} وتعود سلسلتك` : hs.length ? (day(t).top ? esc(day(t).top) : info.cur ? `سلسلتك ${nDays(info.cur)}` : "سلسلتك تبدأ اليوم") : "ابدأ بعادة واحدة صغيرة"}</small></div>
      ${G.mini()}<span class="th-go">${I.next}</span></a>
      ${show.length ? `<div class="th-habits">${show.map((h) => `<button class="${val(h, t) ? "on" : ""}" data-act="habtick" data-id="${h.id}" aria-pressed="${!!val(h, t)}"><span class="th-pic">${habitPic(h, 72)}<i>${I.check}</i>${hasCells(h) && val(h, t) !== 1 ? `<small>${cellDone(h, t)}/${cellN(h)}</small>` : ""}</span><span>${esc(h.name)}</span></button>`).join("")}</div>` : ""}</div>`;
  }
  // تسجيل عادة من الرئيسية، وترجع true إن تمت
  function tickHome(id, redraw) {
    load();
    const h = T.habits.find((x) => x.id === id), t = today();
    if (!h) return false;
    if (hasCells(h)) return cellsModal(h, t, redraw), null;
    const was = !!val(h, t);
    markDay(h, t, !was);
    if (!was) tick(true);
    save();
    return !was;
  }

  // خطة اللحاق تُحفظ في مستند المتابعة، وهو لصاحبه وحده، فلا يراها أحد في الغرفة
  const plans = {
    get(code) { load(); return T.catchup?.[code] || null; },
    set(code, p) {
      load();
      T.catchup ||= {};
      if (p) T.catchup[code] = p; else delete T.catchup[code];
      save();
    },
    // أُجّل الكتاب: لا يبقى وِرده محسوباً على يومه. وإن كان عليه ورد من كتاب آخر أعاده الربط
    free() { load(); const t = today(); if (T.days[t]?.read === 0) { delete T.days[t].read; save(); } },
    // من لا ورد عليه اليوم وأتمّ نصيبه من اللحاق، حُسب له يومه
    effort(on) {
      load();
      const t = today();
      if ((state.rooms || []).some((r) => r.recent && t in r.recent)) return;
      if (on) (T.days[t] ||= {}).read = 1; else if (T.days[t]) delete T.days[t].read;
      save();
    },
    // جهاز جديد: ننتظر نسخة الخادم ثم نعيد الرسم
    ready: (cb) => { load(); firstPull().then((ok) => ok && cb()); },
  };
  // جلسات القراءة: مدتها وصفحاتها، ومنها يُقدَّر معدل القارئ. وpart آخر صفحة بلغها في وِرد لم يتمّه
  const sessions = {
    add(code, x) { load(); T.sess ||= {}; T.sess[code] = [...(T.sess[code] || []), x].slice(-200); save(); },
    pace(code) { load(); const l = (T.sess?.[code] || []).filter((x) => x.s >= 60 && x.p > 0).slice(-10); return l.length ? l.reduce((n, x) => n + x.s, 0) / l.reduce((n, x) => n + x.p, 0) : 0; },
    part(code, v) { load(); T.part ||= {}; if (v) T.part[code] = v; else if (T.part[code]) delete T.part[code]; else return; save(); },
    // تغيّر تاريخ الورد بالتأجيل أو الاستئناف: ينتقل معه ما قُرئ منه
    move(code, sched) { load(); const p = T.part?.[code]; if (!p) return; const e = sched.find((x) => x.from <= p.p && p.p < x.to); if (e) p.d = e.date; else delete T.part[code]; save(); },
    partOf(code, date) { load(); const p = T.part?.[code]; return p && p.d === date ? p.p : 0; },
  };
  /* ============ البستان ============ */
  // ما غُرس في حوض يوم: k رقم النبتة، sp نوعها، p نموها من 0 إلى 1، due من نصيب اليوم، ok احتُسبت
  function plotOf(d) {
    const x = day(d), now = d === today(), items = [], rd = readingOn(d), read = Object.values(T.sess || {}).some((l) => l.some((y) => y.d === d));
    if (rd?.due || read) items.push({ k: "read", sp: "sidr", n: "ورد القراءة", p: rd?.done ? 1 : read ? 0.5 : 0, due: !!rd?.due, ok: !!rd?.done });
    for (const h of T.habits) {
      const v = val(h, d), wk = h.freq === "weekly";
      if (wk ? !v : !(alive(h, d) && h.created <= d && onDay(h, d)) && !v) continue;
      const cells = hasCells(h), c = cells ? cellDone(h, d) : h.qty ? cntOf(h, d) : 0, of = cells ? cellN(h) : h.qty ? h.qty.n : 0;
      items.push({ k: "h:" + h.id, id: h.id, sp: speciesOf(picOf(h)), n: h.name, p: v === 1 ? 1 : Math.max(v, of ? Math.min(0.99, c / of) : 0), due: !wk && alive(h, d) && h.created <= d && onDay(h, d), ok: !!v, act: cells ? "gcells" : "hab", ...(of ? { c, of } : {}) });
    }
    if (x.top) items.push({ k: "top", sp: "ward", n: x.top, p: x.topDone ? 1 : 0, act: "topdone" });
    for (const y of x.tasks || []) items.push({ k: "k:" + y.id, id: y.id, sp: "ward", n: y.t, p: y.done ? 1 : 0, act: "task" });
    for (const f of x.foc || []) items.push({ k: f.id, sp: "lawz", n: f.n || "جلسة تركيز", p: Math.min(1, f.m / 25), m: f.m });
    const sc = dayScore(d);
    return { d, now, items, rest: !!x.rest, full: sc.total > 0 && sc.done === sc.total, on: committed(d), any: items.some((i) => i.p > 0) };
  }
  // إتمام ما كانت الجلسة لأجله، أو إضافة دقائقها إلى عادة تُعدّ بالدقائق
  function markFromFocus(k, d, min = 0) {
    load();
    const prev = dayScore(d), id = k.slice(2), h = k.startsWith("h:") && T.habits.find((y) => y.id === id), x = dayW(d);
    if (h && min) {
      const c = Math.min(h.qty.n, cntOf(h, d) + min);
      (h.cnt ||= {})[d] = c; h.log ||= {};
      if (c >= h.qty.n) h.log[d] = 1; else if (c * 2 >= h.qty.n) h.log[d] = 0.5;
    } else if (h) markDay(h, d, true);
    else if (k === "top") x.topDone = true;
    else { const y = x.tasks?.find((z) => z.id === id); if (y) y.done = true; }
    save();
    if (min) return;
    tick(true);
    repaint();
    afterDone(prev);
  }
  const repaint = () => { if ($("#trk")) { load(); paint(); } else K.rerender?.(); };
  const G = createGarden({
    $, esc, LS, S, I, sfx, toast, openModal, state, hijri, today, plotOf, fixDay, canFix, save, share: K.share, monthName: K.monthName,
    dayName: (d) => K.WEEKDAYS[wd(d)], dayW: (d) => { load(); return dayW(d); }, habits: () => T.habits, markHabit: markFromFocus, redraw: repaint,
    days: () => { const t = today(), from = [T.created, ...T.habits.map((h) => h.created), ...T.habits.map((h) => Object.keys(h.log || {}).sort()[0])].filter(Boolean).sort()[0] || t, a = S.addDays(t, -1100), s = from < a ? a : from, n = Math.max(0, S.daysBetween(s, t)); return Array.from({ length: n + 1 }, (_, i) => S.addDays(s, i)); },
    books: () => (state.rooms || []).filter((r) => !r.paused).map((r) => ({ code: r.code, title: r.book?.title || r.name, pct: r.myPercent })).sort((a, b) => (a.pct >= 100) - (b.pct >= 100) || b.pct - a.pct).slice(0, 12),
  });
  const garden = { shelf: () => { load(); return G.shelf(); }, chip: G.chip, paintTree: G.paintTree };
  // أيام القارئ الملتزمة هذا الأسبوع، لبطاقة آخر الأسبوع في الرئيسية
  const weekDays = () => { load(); const t = today(), s = weekStart(t); return Array.from({ length: 7 }, (_, i) => S.addDays(s, i)).filter((d) => d <= t && committed(d)).length; };
  // لصفحة التذكيرات: القراءة والحفظ في الوثيقة نفسها
  const cfg = { get: () => { load(); return T; }, save, pull: async () => { load(); await pull(); } };
  // ملخص الودجت: ما يظهر على الشاشة الرئيسية وحده، بلا رموز غرف ولا أحد غير صاحبه
  function widgetData() {
    load();
    const t = today(), back = Array.from({ length: 14 }, (_, i) => S.addDays(t, i - 13)), info = streakInfo();
    const slot = { am: 0, day: 1, pm: 2 }, code = (v) => (v === 1 ? "1" : v ? "5" : "0");
    const hs = T.habits.filter((h) => !h.archivedAt).sort((a, b) => (a.freq === "weekly") - (b.freq === "weekly") || slot[a.slot || "day"] - slot[b.slot || "day"]).slice(0, 10);
    return {
      v: 1, d: t, n: String(state.user.displayName || "").split(" ")[0], s: T.widgetSkin || "night", k: T.settings.linkReading ? 1 : 0,
      st: [info.cur, info.best],
      q: back.map((d) => { const x = dayScore(d); return d < T.created || day(d).rest || !x.total ? -1 : Math.round(x.ratio * 100); }),
      h: hs.map((h) => ({ n: h.name, i: picOf(h) || "", f: h.freq === "weekly" ? "w" : "d", w: (h.wdays || [0, 1, 2, 3, 4, 5, 6]).join(""), c: hasCells(h) ? [cellDone(h, t), cellN(h)] : h.qty ? [cntOf(h, t), h.qty.n] : 0, l: back.map((d) => code(val(h, d))).join("") })),
      r: (state.rooms || []).filter((r) => !r.paused).filter((r) => r.myPercent < 100 || r.near?.some((x) => x[0] === t)).slice(0, 4).map((r) => ({ b: String(r.book?.title || r.name).split(" = ")[0], g: r.private ? "" : r.name, p: r.myPercent, s: (r.near || []).map((x) => (r.recent && x[0] in r.recent ? [x[0], x[1], x[2], r.recent[x[0]] ? 1 : 0] : x)) })),
      g: T.goals.filter((g) => !g.done).map((g) => ({ n: g.title, p: goalProg(g).pct })).sort((a, b) => b.p - a.p).slice(0, 2),
    };
  }
  return { cfg, widgetData, push: K.push, garden, render, homeCard, tickHome, plans, sessions, weekDays, hasHabits: () => { load(); return T.habits.some((h) => !h.archivedAt); } };
}
