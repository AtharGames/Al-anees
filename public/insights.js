// حصيلتي: تقويم القراءة وأرقامها. ودفتر الفوائد: ما دوّنه القارئ في كتبه كلها، ومراجعته على فترات تتباعد كلما ثبت
import { ic, pic } from "./art.js?v=37";
export function createInsights(K) {
  const { $, $$, esc, LS, S, I, app, state, api, toast, openModal, confirmBox, copyText, setBusy, topbar, footer, navBar, tracker, sfx, hijri, D, num, plural, pagesWord, daysWord, mins, WEEKDAYS, fWeekday, fFull, fDayMonth, fMonth } = K;
  const wd = (d) => S.fromISO(d).getDay(), today = () => S.todayISO(), T = () => tracker.cfg.get();
  const wait = `<div class="card empty"><span class="spin" style="color:var(--gold);width:26px;height:26px;display:inline-block"></span></div>`;
  const page = (id, title, sub, body) => `${topbar()}<main class="wrap view with-nav trk ins" id="${id}"><a class="nt-back" href="#/books">${I.next} كتبي</a>
      <div class="trk-head"><h1>${title}</h1></div><p class="muted" style="margin:4px 0 14px">${sub}</p><div id="${id}-b" class="trk-panel">${body}</div></main>${footer()}${navBar("books")}`;
  const failed = (msg) => `<div class="card empty">${pic("books", 72, "round")}<h3>تعذّر التحميل</h3><p class="muted">${esc(msg)}</p><button class="btn btn-primary" data-x="retry">حاول مرة أخرى</button></div>`;
  const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };

  /* ============ حصيلتي ============ */
  let log = null, ym = "", pick = "";
  const pagesOf = (e) => e.t - e.f + 1;
  // حصيلة كل يوم: أوراده التي أتمّها، ووقت جلساته
  function byDay() {
    const m = {}, at = (d) => (m[d] ||= { p: 0, s: 0, b: [] });
    for (const r of log) for (const e of r.sched) if (e.ok) { const x = at(e.d); x.p += pagesOf(e); x.b.push(`«${r.title}» ص ${e.f}–${e.t}`); }
    for (const l of Object.values(T().sess || {})) for (const x of l) at(x.d).s += x.s;
    return m;
  }
  const monthDays = (k) => { const [y, m] = k.split("-").map(Number); return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${k}-${String(i + 1).padStart(2, "0")}`); };
  const shift = (k, n) => { const [y, m] = k.split("-").map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const sum = (M, days) => days.reduce((a, d) => { const x = M[d]; if (x) { a.p += x.p; a.s += x.s; if (x.p || x.s) a.n++; } return a; }, { p: 0, s: 0, n: 0 });

  function monthHTML(M) {
    const t = today(), days = monthDays(ym), now = ym === t.slice(0, 7), tot = sum(M, days), max = Math.max(1, ...days.map((d) => M[d]?.p || 0));
    const before = sum(M, monthDays(shift(ym, -1))), firsts = log.flatMap((r) => r.sched[0]?.d || []).sort()[0] || t, h1 = hijri(days[0]), h2 = hijri(days[days.length - 1]);
    const month = (h) => h.replace(/^\S+\s/, ""), lvl = (p) => (p ? Math.min(4, Math.ceil((p / max) * 4)) : 0), x = M[pick];
    return `<section class="trk-card"><div class="ins-m"><button class="btn btn-ghost btn-icon" data-x="mon" data-n="-1" aria-label="الشهر السابق" ${ym <= firsts.slice(0, 7) ? "disabled" : ""}>${I.back}</button>
        <h2>${esc(fMonth.format(D(days[0])))}<small>${esc(month(h1) === month(h2) ? month(h1) : `${month(h1)} – ${month(h2)}`)}</small></h2>
        <button class="btn btn-ghost btn-icon" data-x="mon" data-n="1" aria-label="الشهر التالي" ${now ? "disabled" : ""}>${I.next}</button></div>
      <div class="hi-stats ins-n"><div><b>${num(tot.p)}</b><small>صفحة</small></div><div><b>${tot.n}</b><small>${tot.n >= 3 && tot.n <= 10 ? "أيام قراءة" : "يوم قراءة"}</small></div><div><b>${tot.n ? Math.round(tot.p / tot.n) : 0}</b><small>صفحة في اليوم</small></div><div><b class="w">${tot.s ? mins(tot.s) : "—"}</b><small>بالمؤقّت</small></div></div>
      <div class="cal"><div class="cal-h">${WEEKDAYS.map((n) => `<small>${n.replace("ال", "")}</small>`).join("")}</div>
        <div class="cal-g heat">${"<span></span>".repeat(wd(days[0]))}${days.map((d) => { const p = M[d]?.p || 0, s = M[d]?.s || 0; return d > t ? `<i class="fut">${+d.slice(8)}</i>` : `<button type="button" class="l${lvl(p) || (s ? 1 : 0)} ${d === t ? "is-today" : ""} ${d === pick ? "sel" : ""}" data-x="day" data-d="${d}" aria-label="${esc(fFull.format(D(d)))}، ${p ? pagesWord(p) : s ? mins(s) : "لا قراءة"}">${+d.slice(8)}</button>`; }).join("")}</div></div>
      <p class="ins-day" aria-live="polite">${pick && pick.startsWith(ym) ? `<b>${esc(fWeekday.format(D(pick)))} ${esc(hijri(pick))}:</b> ${x?.b.length || x?.s ? `${esc(x.b.join("، "))}${x.s ? `${x.b.length ? "، و" : ""}${mins(x.s)} بالمؤقّت` : ""}` : "لا قراءة مسجّلة"}` : before.p && tot.p > before.p ? `أكثر من الشهر الذي قبله بـ${pagesWord(tot.p - before.p)}، زادك الله.` : "اضغط يوماً لترى ما قرأت فيه."}</p></section>`;
  }
  // ثبات أيام الأسبوع في آخر ثمانية أسابيع: نذكر أثبتها فقط، ولا نعلّق على ما دونه
  function weekHTML() {
    const t = today(), from = S.addDays(t, -56), n = Array(7).fill(0), k = Array(7).fill(0);
    for (const r of log) for (const e of r.sched) if (e.d >= from && (e.d < t || (e.d === t && e.ok))) { n[wd(e.d)]++; if (e.ok) k[wd(e.d)]++; }
    if (n.reduce((a, b) => a + b, 0) < 14) return "";
    const rate = n.map((x, i) => (x ? k[i] / x : -1)), top = Math.max(...rate), low = Math.min(...rate.filter((x) => x >= 0)), best = WEEKDAYS.filter((_, i) => rate[i] === top);
    return `<section class="trk-card"><div class="trk-title"><h3>أي أيامك أثبت؟</h3></div>
      <div class="wk-bars">${rate.map((r, i) => `<div class="${top > low && r === top ? "top" : ""} ${r < 0 ? "none" : ""}"><small>${r < 0 ? "" : Math.round(r * 100) + "%"}</small><i style="height:${Math.max(4, Math.round(Math.max(0, r) * 88))}px"></i><span>${WEEKDAYS[i].replace("ال", "")}</span></div>`).join("")}</div>
      <p class="muted tiny" style="margin:12px 0 0">${top === low ? "ثابت في كل أيامك، بارك الله فيك." : best.length <= 3 ? `أثبت أيامك ${best.join(" و")}. إن فاتك شيء فاجعل تعويضه ${best.length === 1 ? "فيه" : "فيها"}.` : "أكثر أيامك ثابتة، بارك الله فيك."} من أورادك في آخر ثمانية أسابيع.</p></section>`;
  }
  // متى يختم؟ بخطته، وبمعدله الفعلي في آخر أسبوعين
  function booksHTML() {
    const t = today(), open = log.filter((r) => !r.paused && r.sched.length && r.sched.some((e) => !e.ok));
    if (!open.length) return "";
    return `<section class="trk-card"><div class="trk-title"><h3>كتبي الآن</h3></div>${open.map((r) => {
      const all = r.sched.reduce((a, e) => a + pagesOf(e), 0), ok = r.sched.filter((e) => e.ok), read = ok.reduce((a, e) => a + pagesOf(e), 0), left = all - read, end = r.sched[r.sched.length - 1].d;
      const win = Math.min(14, S.daysBetween(r.sched[0].d, t) + 1), from = S.addDays(t, 1 - win), rate = win >= 5 ? ok.filter((e) => e.d >= from && e.d <= t).reduce((a, e) => a + pagesOf(e), 0) / win : 0;
      const eta = rate ? S.addDays(t, Math.ceil(left / rate)) : "", pace = tracker.sessions.pace(r.code);
      const when = eta && eta <= end ? `تختمه في موعده ${fDayMonth.format(D(end))}، أو قبله` : eta ? `بمعدل ${win === 14 ? "الأسبوعين الماضيين" : "أيامك الماضية"} تختمه ${fDayMonth.format(D(eta))}` : `موعد ختمه ${fDayMonth.format(D(end))}`;
      return `<a class="ins-b" href="#/room/${esc(r.code)}"><b>${esc(r.title)}</b><span class="bar"><i style="width:${Math.round((read / all) * 100)}%"></i></span>
        <small>الباقي ${pagesWord(left)}${pace ? `، نحو ${mins(left * pace)} قراءة` : ""}. ${esc(when)}.</small></a>`;
    }).join("")}</section>`;
  }
  function totalsHTML(M) {
    const a = sum(M, Object.keys(M)), done = log.filter((r) => r.sched.length && r.sched.every((e) => e.ok)).length, w = log.reduce((n, r) => n + r.sched.filter((e) => e.ok).length, 0);
    return `<section class="trk-card"><div class="trk-title"><h3>منذ بدأت</h3></div>
      <div class="hi-stats ins-n"><div><b>${num(a.p)}</b><small>صفحة</small></div><div><b>${num(w)}</b><small>${w >= 3 && w <= 10 ? "أوراد" : "وِرداً"}</small></div><div><b>${done}</b><small>${done >= 3 && done <= 10 ? "كتب ختمتها" : "كتاب ختمته"}</small></div><div><b class="w">${a.s ? mins(a.s) : "—"}</b><small>بالمؤقّت</small></div></div>
      <button class="btn btn-gold btn-block" data-x="year" style="margin-top:4px">${ic("sparkles", 17)} حصيلة السنة</button>
      <button class="btn btn-soft btn-block" data-x="csv" style="margin-top:8px">${ic("file-spreadsheet", 17)} نزّل سجل قراءتي</button></section>`;
  }
  function paintStats() {
    const b = $("#st-b");
    if (!b) return;
    if (!log) return (b.innerHTML = wait);
    if (!log.some((r) => r.sched.some((e) => e.ok))) return (b.innerHTML = `<div class="card empty">${pic("books", 76, "round")}<h3>حصيلتك تبدأ بأول ورد</h3><p class="muted">أتمم ورداً واحداً، وتجد هنا تقويم قراءتك وأرقامها.</p><a class="btn btn-primary" href="#/">إلى وِرد اليوم</a></div>`);
    const M = byDay();
    b.innerHTML = `${monthHTML(M)}${booksHTML()}${weekHTML()}${totalsHTML(M)}`;
  }
  function csv() {
    const q = (c) => { const s = String(c); return `"${(/^[=+\-@\t]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"`; }; // لا يُفسَّر النص معادلةً في Excel
    const rows = log.flatMap((r) => r.sched.filter((e) => e.d <= today() || e.ok).map((e) => [e.d, r.title, r.private ? "قراءة فردية" : r.name, e.f, e.t, pagesOf(e), e.ok ? "نعم" : ""])).sort((a, b) => a[0].localeCompare(b[0]));
    save(new Blob(["\ufeff" + [["التاريخ", "الكتاب", "الغرفة", "من صفحة", "إلى صفحة", "الصفحات", "تمّ"], ...rows].map((l) => l.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `سجل قراءتي ${today()}.csv`);
    toast("نُزّل السجل، ويفتح في Excel");
  }
  /* ---- حصيلة السنة ---- */
  const fH = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { year: "numeric", month: "numeric" });
  const hj = {}; // السنة والشهر الهجريان لكل يوم
  const hijriYM = (d) => (hj[d] ||= (() => { const p = Object.fromEntries(fH.formatToParts(D(d)).map((x) => [x.type, x.value])); return [parseInt(p.year), parseInt(p.month)]; })());
  const ymOf = (d, cal) => (cal === "h" ? hijriYM(d) : [+d.slice(0, 4), +d.slice(5, 7)]);
  const HM = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
  const GM = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat("ar", { month: "long" }).format(new Date(2026, i, 1)));
  function yearOf(M, y, cal) {
    const o = { y, cal, p: 0, s: 0, n: 0, m: Array(12).fill(0), books: [] };
    for (const [d, x] of Object.entries(M)) { const [a, b] = ymOf(d, cal); if (a !== y) continue; o.p += x.p; o.s += x.s; if (x.p || x.s) o.n++; o.m[b - 1] += x.p; }
    for (const r of log) {
      if (!r.sched.length || !r.sched.every((e) => e.ok)) continue;
      const end = r.finishedAt ? S.toISO(new Date(r.finishedAt)) : r.sched[r.sched.length - 1].d;
      if (ymOf(end, cal)[0] === y) o.books.push({ t: r.title, d: end });
    }
    o.books.sort((a, b) => a.d.localeCompare(b.d));
    return o;
  }
  const booksWord = (n) => (n >= 3 && n <= 10 ? "كتب ختمتها" : "كتاب ختمته");
  async function drawYear(cv, o, skin) {
    const [, bg, ink, gold, rgb] = SKINS[skin], W = (cv.width = 1080), H = (cv.height = 1350), c = cv.getContext("2d");
    await Promise.all(['700 60px "Amiri"', '500 34px "Tajawal"', '700 34px "Tajawal"'].map((f) => document.fonts.load(f, "حصيلة السنة 1448"))).catch(() => {});
    c.direction = "rtl"; c.textAlign = "center";
    frame(c, W, H, bg, gold, rgb);
    const soft = `rgba(${rgb},.85)`, T1 = (t, y, f, col) => { c.font = f; c.fillStyle = col; c.fillText(t, W / 2, y); };
    T1(`حصيلة عام ${o.y}${o.cal === "h" ? " هـ" : ""}`, 178, '700 46px "Tajawal"', gold);
    T1(String(state.user.displayName || ""), 236, '500 34px "Tajawal"', ink);
    T1(num(o.p), 452, '700 190px "Amiri"', ink);
    T1(o.p >= 3 && o.p <= 10 ? "صفحات" : "صفحة", 520, '700 38px "Tajawal"', gold);
    const cols = [[num(o.books.length), booksWord(o.books.length)], [num(o.n), o.n >= 3 && o.n <= 10 ? "أيام قراءة" : "يوم قراءة"], ...(o.s >= 1800 ? [[mins(o.s), "بالمؤقّت"]] : [])], gap = 860 / cols.length;
    cols.forEach(([v, l], i) => { const x = W / 2 + ((cols.length - 1) / 2 - i) * gap; c.fillStyle = ink; c.font = `700 ${v.length > 6 ? 38 : 56}px "Tajawal"`; c.fillText(v, x, 628); c.fillStyle = soft; c.font = '500 30px "Tajawal"'; c.fillText(l, x, 676); });
    // شهور السنة من اليمين إلى اليسار، والأعلى بلونه الكامل
    const mx = Math.max(...o.m), bw = 44, step = 70, x0 = W / 2 + 5.5 * step, y0 = 880;
    o.m.forEach((v, i) => { const h = v ? Math.max(12, (v / mx) * 130) : 5, x = x0 - i * step; c.fillStyle = v === mx && v ? gold : `rgba(${rgb},${v ? 0.45 : 0.2})`; c.beginPath(); c.roundRect(x - bw / 2, y0 - h, bw, h, [9, 9, 3, 3]); c.fill(); });
    if (mx) T1(`أكثر شهورك قراءة: ${(o.cal === "h" ? HM : GM)[o.m.indexOf(mx)]}`, 940, '500 32px "Tajawal"', ink);
    const L = o.books.slice(-3).reverse();
    if (L.length) {
      T1("ومما ختمته", 1008, '700 30px "Tajawal"', gold);
      c.font = '700 40px "Amiri"'; c.fillStyle = ink;
      L.forEach((b, i) => { let t = b.t; while (c.measureText(t).width > 820 && t.length > 8) t = t.slice(0, -2).trimEnd(); c.fillText(t === b.t ? t : `${t}…`, W / 2, 1062 + i * 54); });
    }
    await stamp(c, W, H, skin);
  }
  function openYear() {
    const M = byDay(), t = today();
    let cal = LS.get("yearCal", "h"), y = 0, skin = { sepia: "sepia", night: "night" }[document.documentElement.dataset.theme] || "night";
    const years = () => [...new Set(Object.keys(M).map((d) => ymOf(d, cal)[0]))].sort((a, b) => b - a);
    y = years()[0];
    canvasModal("حصيلة السنة", (cv) => drawYear(cv, yearOf(M, y, cal), skin), () => `حصيلة ${y}.png`, (redo) => {
      const ys = years(), i = ys.indexOf(y);
      return [`<div class="seg" style="width:100%;margin-top:12px"><button type="button" style="flex:1" data-cal="h" class="${cal === "h" ? "on" : ""}">هجري</button><button type="button" style="flex:1" data-cal="g" class="${cal === "g" ? "on" : ""}">ميلادي</button></div>${ys.length > 1 ? `<div class="seg" style="width:100%;margin-top:8px">${ys.slice(0, 4).map((v) => `<button type="button" style="flex:1" data-y="${v}" class="${v === y ? "on" : ""}">${v}</button>`).join("")}</div>` : ""}${ymOf(t, cal)[0] === y ? `<p class="muted tiny" style="margin:10px 0 0;text-align:center">السنة لم تنتهِ، وهذه حصيلتها حتى اليوم.</p>` : ""}`,
        (b) => { if (b.dataset.cal) { cal = b.dataset.cal; LS.set("yearCal", cal); y = years()[0]; redo(); } else if (b.dataset.y) { y = +b.dataset.y; redo(); } }];
    }, skin, (s) => (skin = s));
  }
  async function renderStats() {
    ym = today().slice(0, 7);
    pick = "";
    log = null;
    app.innerHTML = page("st", "حصيلتي", "ما قرأته في كتبك كلها، لا يراه غيرك.", wait);
    $("#st").onclick = (e) => {
      const b = e.target.closest("[data-x]"), k = b?.dataset.x;
      if (k === "mon") { ym = shift(ym, +b.dataset.n); pick = ""; paintStats(); $(`[data-x="mon"][data-n="${b.dataset.n}"]`)?.focus({ preventScroll: true }); }
      else if (k === "day") { pick = pick === b.dataset.d ? "" : b.dataset.d; paintStats(); $(`[data-d="${b.dataset.d}"]`)?.focus({ preventScroll: true }); }
      else if (k === "csv") csv();
      else if (k === "year") openYear();
      else if (k === "retry") renderStats();
    };
    try {
      const [r] = await Promise.all([api("log"), tracker.cfg.pull().catch(() => {})]);
      log = r.rooms;
      paintStats();
    } catch (e) {
      if ($("#st-b")) $("#st-b").innerHTML = failed(e.message);
    }
  }

  /* ============ دفتر الفوائد ============ */
  const STEPS = [1, 3, 7, 16, 35, 90], DAILY = 3; // أيام حتى المراجعة التالية، وثلاث فوائد في اليوم على الأكثر
  let list = null, find = "", book = "", max = 12, open = false;
  const cache = () => { const c = LS.get("mynotes"); return c?.u === state.user?.username ? c : null; };
  function flat(rooms) {
    const own = (T().nb || []).map((n) => ({ id: n.id, text: n.t, title: n.b || "", where: n.p ? `ص ${n.p}` : "", at: n.at, own: true }));
    const from = (rooms || []).flatMap((r) => r.items.map((n) => ({ id: n.id, text: n.text, title: r.title, where: n.from ? `ص ${n.from}–${n.to}` : "", at: n.createdAt, code: r.code })));
    return [...own, ...from].sort((a, b) => b.at - a.at);
  }
  async function fetchNotes() {
    const r = await api("mynotes"), rooms = r.rooms.filter((x) => x.items.length).map(({ code, title, items }) => ({ code, title, items }));
    LS.set("mynotes", { u: state.user.username, at: Date.now(), rooms });
    return rooms;
  }
  const day = (ms) => S.toISO(new Date(ms));
  const dueOn = (n, rv) => rv[n.id]?.d || S.addDays(day(n.at), 1);
  const reviewed = () => (T().rvd?.d === today() ? T().rvd.n : 0);
  // كل نداء لـT() يقرأ الوثيقة كلها من الجهاز، فتُقرأ مرة واحدة لا مرة لكل فائدة
  const queue = (l) => { const t = today(), rv = T().rv || {}; return l.map((n) => [dueOn(n, rv), n]).filter(([d]) => d <= t).sort((a, b) => a[0].localeCompare(b[0]) || a[1].at - b[1].at).slice(0, Math.max(0, DAILY - reviewed())).map(([, n]) => n); };
  function grade(id, ok) {
    // العدّاد يُقرأ أولاً: كل نداء لـT() يعيد التحميل، فلا يُنادى بين التعديل والحفظ
    const n = reviewed(), x = T(), was = x.rv?.[id]?.i ?? -1, i = ok ? Math.min(STEPS.length - 1, was + 1) : -1;
    // أول «ثبتت» تبعدها ثلاثة أيام، ثم أسبوعاً، ثم أكثر. و«أعدها» ترجعها إلى الغد
    (x.rv ||= {})[id] = { i, d: S.addDays(today(), ok ? STEPS[Math.min(STEPS.length - 1, i + 1)] : 1) };
    x.rvd = { d: today(), n: n + 1 };
    tracker.cfg.save();
  }
  const word = (n) => plural(n, "فائدة واحدة", "فائدتان", "فوائد", "فائدة");
  const srcOf = (n) => [n.title && `«${n.title}»`, n.where].filter(Boolean).join("، ");

  function reviewHTML() {
    const q = queue(list), n = reviewed();
    if (!q.length) return n ? `<section class="trk-card nb-rv ok"><b>${ic("circle-check", 20)} تمت مراجعة اليوم</b><small>راجعت ${word(n)}. القليل المتكرر أثبت.</small></section>` : "";
    const x = q[0];
    return `<section class="trk-card nb-rv"><div class="trk-title"><h3>${ic("rotate-ccw", 18)} مراجعة اليوم</h3><small class="muted">بقيت ${q.length === 1 ? "واحدة" : q.length === 2 ? "اثنتان" : q.length}</small></div>
      <p class="muted tiny" style="margin:-6px 0 8px">${srcOf(x) ? `فائدة من ${esc(srcOf(x))}` : `فائدة كتبتها في ${esc(fDayMonth.format(new Date(x.at)))}`}. تذكّرها قبل أن تكشفها.</p>
      ${open ? `<blockquote class="nb-t">${esc(x.text)}</blockquote><div class="grid-2"><button class="btn btn-primary" data-x="keep" data-id="${esc(x.id)}">${I.check} ما زلت أذكرها</button><button class="btn btn-ghost" data-x="again" data-id="${esc(x.id)}">أعدها غداً</button></div>` : `<button class="btn btn-gold btn-block" data-x="reveal">اكشفها</button>`}</section>`;
  }
  const plainAr = (s) => String(s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase();
  const rows = () => { const w = plainAr(find).split(/\s+/).filter(Boolean); return list.filter((n) => (!book || n.title === book) && w.every((x) => plainAr(`${n.text} ${n.title}`).includes(x))); };
  function outHTML() {
    const l = rows();
    if (!l.length) return `<div class="trk-card trk-empty"><p>لا فائدة تطابق بحثك.</p></div>`;
    return `<p class="muted tiny q-n">${word(l.length)}</p><div class="nb-l">${l.slice(0, max).map((n) => `<article class="trk-card"><p class="note-text">${esc(n.text)}</p><small class="muted">${esc([srcOf(n), fFull.format(new Date(n.at))].filter(Boolean).join("، "))}</small>
        <div class="q-acts"><button data-x="img" data-id="${esc(n.id)}">صورة للمشاركة</button><button data-x="copy" data-id="${esc(n.id)}">نسخ</button>${n.own ? `<button class="del" data-x="del" data-id="${esc(n.id)}">حذف</button>` : `<a href="#/room/${esc(n.code)}">الكتاب</a>`}</div></article>`).join("")}</div>
      ${l.length > max ? `<button class="btn btn-ghost btn-block" data-x="more">أكثر</button>` : ""}`;
  }
  function paintBook() {
    const b = $("#nb-b");
    if (!b) return;
    if (!list) return (b.innerHTML = wait);
    const add = `<button class="btn btn-primary btn-sm" data-x="add">${I.plus} فائدة</button>`;
    if (!list.length) return (b.innerHTML = `<div class="card empty">${pic("pen", 76, "round")}<h3>دفترك ينتظر أول فائدة</h3><p class="muted">تجتمع هنا فوائدك من كل كتبك وغرفك، وتعود إليك للمراجعة قبل أن تنساها.</p>${add}</div>`);
    const titles = [...new Set(list.map((n) => n.title).filter(Boolean))];
    b.innerHTML = `<div id="nb-rv">${reviewHTML()}</div>
      <section class="trk-card"><div class="trk-title"><h3>فوائدي</h3>${add}</div>
        <input class="input" id="nb-f" type="search" placeholder="ابحث في فوائدك" aria-label="بحث في الفوائد" value="${esc(find)}">
        ${titles.length > 1 ? `<select class="select" id="nb-k" aria-label="الكتاب" style="margin-top:8px"><option value="">كل الكتب</option>${titles.map((x) => `<option ${x === book ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>` : ""}</section>
      <div id="nb-o">${outHTML()}</div>
      <button class="link-btn tiny" data-x="txt" style="min-height:44px">نزّل الدفتر كله</button>`;
  }
  function addForm() {
    const titles = [...new Set([...(state.rooms || []).map((r) => r.book?.title || r.name), ...(list || []).map((n) => n.title)].filter(Boolean))];
    openModal(`<h2>فائدة جديدة</h2><form class="stack" id="nb-a"><label class="field"><span>الفائدة</span><textarea class="textarea" name="t" maxlength="800" required style="min-height:120px" placeholder="نص أعجبك، أو معنى كتبته بلفظك"></textarea></label>
        <label class="field"><span>الكتاب <small class="muted">(اختياري)</small></span><input class="input" name="b" maxlength="90" list="nb-bs" autocomplete="off"><datalist id="nb-bs">${titles.map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>
        <label class="field"><span>الصفحة <small class="muted">(اختياري)</small></span><input class="input" name="p" type="number" min="1" max="99999" inputmode="numeric" style="max-width:140px"></label>
        <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary">احفظها</button></div></form>`, (m, close) => {
      $("#nb-a", m).onsubmit = (e) => {
        e.preventDefault();
        const f = new FormData(e.target), t = String(f.get("t") || "").trim();
        if (t.length < 3) return toast("اكتب الفائدة أولاً", true);
        const x = T();
        if ((x.nb ||= []).length >= 300) return toast("امتلأ الدفتر. نزّله ثم احذف القديم", true);
        x.nb.unshift({ id: "nb" + Date.now().toString(36), t, b: String(f.get("b") || "").trim(), p: Math.round(+f.get("p")) || 0, at: Date.now() });
        tracker.cfg.save();
        close();
        list = flat(cache()?.rooms);
        find = book = "";
        paintBook();
        sfx.card();
        toast("حُفظت في دفترك، وتعود إليك غداً للمراجعة");
      };
    });
  }

  /* ---- صورة الفائدة ---- */
  const SKINS = { night: ["ليل", "#0c2a29", "#fff7e2", "#f0cf85", "240,207,133"], sepia: ["سِفر", "#efdcb4", "#3b2a17", "#8a5a14", "120,75,20"], day: ["نهار", "#fbf6ea", "#0c2a29", "#8a6420", "150,110,40"] };
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function wrap(c, text, w) {
    const out = [];
    for (const para of text.split(/\n+/)) { let line = ""; for (const x of para.trim().split(/\s+/)) { const t = line ? `${line} ${x}` : x; if (c.measureText(t).width > w && line) { out.push(line); line = x; } else line = t; } if (line) out.push(line); }
    return out;
  }
  // الإطار: خطان وزاوية نجمة. والختم: شعار الأنيس أسفل الصورة
  function frame(c, W, H, bg, gold, rgb) {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, 240, 20, W / 2, 240, 900); g.addColorStop(0, `rgba(${rgb},.20)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = `rgba(${rgb},.75)`; c.lineWidth = 3; c.strokeRect(64, 64, W - 128, H - 128); c.lineWidth = 1.2; c.strokeRect(80, 80, W - 160, H - 160);
    for (const [x, y] of [[64, 64], [W - 64, 64], [64, H - 64], [W - 64, H - 64]]) { c.fillStyle = bg; c.fillRect(x - 24, y - 24, 48, 48); c.strokeStyle = gold; c.lineWidth = 3; for (const r of [0, Math.PI / 4]) { c.save(); c.translate(x, y); c.rotate(r); c.strokeRect(-14, -14, 28, 28); c.restore(); } }
  }
  async function stamp(c, W, H, skin) {
    try { const i = await img("brand/logo.svg"), h = 92, w = (i.width / i.height) * h || 120; if (skin === "night") c.drawImage(i, W / 2 - w / 2, H - 186, w, h); else { c.fillStyle = "#0c2a29"; c.beginPath(); c.roundRect(W / 2 - w / 2 - 24, H - 214, w + 48, h + 22, 24); c.fill(); c.drawImage(i, W / 2 - w / 2, H - 203, w, h); } } catch {}
  }
  // نافذة صورة: رسم، وألوان ثلاثة، ومشاركة وحفظ. extra: ضوابط إضافية ترجع [قالبها، ما يفعله زرها]
  function canvasModal(title, paint, name, extra, skin, onSkin) {
    openModal(`<h2>${title}</h2><canvas id="nb-c" class="fin-c" role="img" aria-label="${title}"></canvas><div id="nb-x"></div><div class="seg" style="width:100%;margin-top:8px">${Object.entries(SKINS).map(([k, v]) => `<button type="button" style="flex:1" data-k="${k}" class="${k === skin ? "on" : ""}">${v[0]}</button>`).join("")}</div>
        <div class="grid-2" style="margin-top:12px"><button class="btn btn-gold" id="nb-s">${I.share} مشاركة</button><button class="btn btn-ghost" id="nb-d">حفظ الصورة</button></div><button class="btn btn-ghost btn-block" style="margin-top:8px" data-close>إغلاق</button>`, (m) => {
      const cv = $("#nb-c", m), blob = () => new Promise((ok) => cv.toBlob(ok, "image/png")), down = async () => { save(await blob(), name()); toast("حُفظت الصورة"); };
      let last = Promise.resolve(); // رسمة بعد رسمة، فلا تتداخل اثنتان عند تبديل الألوان بسرعة
      const go = () => (last = last.then(() => paint(cv)).catch(() => {}));
      const redo = () => { go(); if (!extra) return; const [html, act] = extra(redo), x = $("#nb-x", m); x.innerHTML = html; x.onclick = (e) => { const b = e.target.closest("button"); if (b) act(b); }; };
      redo();
      m.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => { onSkin(b.dataset.k); $$("[data-k]", m).forEach((x) => x.classList.toggle("on", x === b)); go(); }));
      $("#nb-d", m).onclick = down;
      $("#nb-s", m).onclick = async () => {
        const f = new File([await blob()], name(), { type: "image/png" });
        if (!navigator.canShare?.({ files: [f] })) return down();
        try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== "AbortError") down(); }
      };
    });
  }
  /** بطاقة مشاركة لصفحة أخرى: عنوان، ورسم في وسطها، وأرقام. draw(c, مساحة الرسم) */
  function shareCard({ title, head, sub, cols, draw: paint, file }) {
    let skin = { sepia: "sepia", night: "night" }[document.documentElement.dataset.theme] || "day";
    canvasModal(title, async (cv) => {
      const [, bg, ink, gold, rgb] = SKINS[skin], W = (cv.width = 1080), H = (cv.height = 1350), c = cv.getContext("2d");
      await Promise.all(['700 60px "Amiri"', '500 34px "Tajawal"', '700 34px "Tajawal"'].map((f) => document.fonts.load(f, "بستان الأنيس 1448"))).catch(() => {});
      frame(c, W, H, bg, gold, rgb);
      await paint(c, { x: 110, y: 290, w: 860, h: 620 });
      c.direction = "rtl"; c.textAlign = "center"; c.textBaseline = "alphabetic";
      const line = (t, y, f, col) => { c.font = f; c.fillStyle = col; c.fillText(t, W / 2, y); };
      line(head, 204, '700 76px "Amiri"', ink);
      if (sub) line(wrap(c, sub, 820)[0], 262, '500 32px "Tajawal"', gold);
      const gap = 860 / cols.length;
      cols.forEach(([v, l], i) => { const x = W / 2 + ((cols.length - 1) / 2 - i) * gap; c.fillStyle = ink; c.font = '700 72px "Tajawal"'; c.fillText(num(v), x, 1010); c.fillStyle = gold; c.font = '500 32px "Tajawal"'; c.fillText(l, x, 1064); });
      await stamp(c, W, H, skin);
    }, () => file, null, skin, (s) => (skin = s));
  }
  async function draw(cv, n, skin) {
    const [, bg, ink, gold, rgb] = SKINS[skin], W = (cv.width = 1080), H = (cv.height = 1350), c = cv.getContext("2d");
    await Promise.all(['700 60px "Amiri"', '500 34px "Tajawal"', '700 34px "Tajawal"'].map((f) => document.fonts.load(f, "فائدة من دفتري"))).catch(() => {});
    c.direction = "rtl"; c.textAlign = "center";
    frame(c, W, H, bg, gold, rgb);
    let size = 92, L;
    do { c.font = `700 ${size}px "Amiri"`; L = wrap(c, n.text, 820); size -= 3; } while (L.length * size * 1.72 > 800 && size > 30);
    const lh = size * 1.72, src = srcOf(n), top = 600 - (L.length * lh) / 2;
    c.fillStyle = gold; c.save(); c.translate(W / 2, Math.max(150, top - 60)); c.rotate(Math.PI / 4); c.fillRect(-10, -10, 20, 20); c.restore();
    c.fillStyle = ink; let y = top + lh * 0.72;
    for (const l of L) { c.fillText(l, W / 2, y); y += lh; }
    c.strokeStyle = `rgba(${rgb},.6)`; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 110, 1056); c.lineTo(W / 2 + 110, 1056); c.stroke();
    c.fillStyle = gold; c.font = '700 34px "Tajawal"'; wrap(c, src || "من دفتر الفوائد", 800).slice(0, 2).forEach((l, i) => c.fillText(l, W / 2, 1112 + i * 46));
    await stamp(c, W, H, skin);
  }
  function imageOf(n) {
    let skin = { sepia: "sepia", night: "night" }[document.documentElement.dataset.theme] || "night";
    canvasModal("صورة الفائدة", (cv) => draw(cv, n, skin), () => "فائدة من الأنيس.png", null, skin, (s) => (skin = s));
  }

  async function onNb(e) {
    const b = e.target.closest("[data-x]"), k = b?.dataset.x, n = b?.dataset.id && list?.find((x) => x.id === b.dataset.id);
    if (k === "add") addForm();
    else if (k === "reveal") { open = true; $("#nb-rv").innerHTML = reviewHTML(); $('[data-x="keep"]')?.focus({ preventScroll: true }); }
    else if (k === "keep" || k === "again") { grade(b.dataset.id, k === "keep"); open = false; k === "keep" ? sfx.stamp() : sfx.slide(); $("#nb-rv").innerHTML = reviewHTML(); }
    else if (k === "more") { max += 24; $("#nb-o").innerHTML = outHTML(); }
    else if (k === "copy" && n) copyText(`${n.text}${srcOf(n) ? `\n— ${srcOf(n)}` : ""}`, "نُسخت الفائدة");
    else if (k === "img" && n) imageOf(n);
    else if (k === "del" && n) { if (!(await confirmBox("حذف الفائدة", "تُحذف من دفترك نهائياً.", "حذف", true))) return; const x = T(); x.nb = (x.nb || []).filter((y) => y.id !== n.id); if (x.rv) delete x.rv[n.id]; tracker.cfg.save(); list = list.filter((y) => y.id !== n.id); paintBook(); }
    else if (k === "txt") save(new Blob(["\ufeff" + list.map((y) => `${y.text}\r\n— ${[srcOf(y), fFull.format(new Date(y.at))].filter(Boolean).join("، ")}`).join("\r\n\r\n")], { type: "text/plain;charset=utf-8" }), `دفتر الفوائد ${today()}.txt`);
    else if (k === "retry") renderNotebook();
  }
  async function renderNotebook() {
    list = cache() ? flat(cache().rooms) : null;
    find = book = ""; max = 12; open = false;
    app.innerHTML = page("nb", "دفتر الفوائد", "فوائدك من كل كتبك وغرفك في مكان واحد. وما تضيفه هنا لا يراه غيرك.", wait);
    const root = $("#nb");
    root.onclick = onNb;
    root.oninput = (e) => { if (e.target.id === "nb-f") { find = e.target.value; max = 12; $("#nb-o").innerHTML = outHTML(); } };
    root.onchange = (e) => { if (e.target.id === "nb-k") { book = e.target.value; max = 12; $("#nb-o").innerHTML = outHTML(); } };
    paintBook();
    try {
      const [rooms] = await Promise.all([fetchNotes(), tracker.cfg.pull().catch(() => {}), state.rooms ? null : K.loadRooms().catch(() => {})]);
      list = flat(rooms);
      if (!open && document.activeElement?.id !== "nb-f") paintBook();
    } catch (e) {
      if (!list && $("#nb-b")) $("#nb-b").innerHTML = failed(e.message);
    }
  }
  // سطر واحد في الرئيسية حين تحين مراجعة، ولا يظهر في غير ذلك
  function homeLine() {
    if (!state.user || state.demo) return "";
    const c = cache();
    if (!c || Date.now() - c.at > 864e5) { if (!homeLine.busy) { homeLine.busy = true; fetchNotes().then(() => K.redrawHome(), () => {}).finally(() => setTimeout(() => (homeLine.busy = false), 6e4)); } }
    const n = queue(flat(c?.rooms)).length;
    return n ? `<a class="to-rooms" href="#/notebook">${ic("rotate-ccw", 20)}<span>${n === 1 ? "فائدة من دفترك حان وقت مراجعتها" : n === 2 ? "فائدتان من دفترك حان وقت مراجعتهما" : `${n} فوائد من دفترك حان وقت مراجعتها`}</span><b>راجع ${I.next}</b></a>` : "";
  }
  return { shareCard, redrawHome: () => K.redrawHome(), renderStats, renderNotebook, homeLine, stale: () => LS.set("mynotes", null) };
}
