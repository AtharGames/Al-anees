// صفحة «التذكيرات والرسائل»: كل ما يصل القارئ في مكان واحد. تُحفظ في settings.notify داخل وثيقة المتابعة، فهي خاصة بصاحبها
import { notifyPrefs, notifyPaused, notifyOff, habitTimes, quotePool, quoteOf, quoteLine, readDue, trackDue, finishPayload } from "./notify-rules.js?v=34";
import { ic, habitPic } from "./art.js?v=34";
import { BANK, TOPICS } from "./content.js?v=34";

const RKINDS = { start: "بداية اليوم", left: "ما بقي من اليوم", review: "مراجعة المساء", custom: "رسالة خاصة" };
const RPRESETS = [["start", "06:00"], ["left", "21:00"], ["review", "22:30"]];
const PAUSES = [["1", "حتى صباح الغد"], ["3", "ثلاثة أيام"], ["7", "أسبوعاً"], ["-1", "حتى أعيدها بنفسي"]];
const SOUNDS = { tick: "جرّة قلم", flip: "قلب صفحة", card: "وضع بطاقة", slide: "انزلاق ورقة", none: "بلا صوت" };
const KINDS = { v: "شعر", t: "أقوال", nass: "آيات وأحاديث" };
const GUESS = { الفجر: "05:30", الظهر: "12:30", العصر: "16:00", المغرب: "18:15", العشاء: "20:00", "قبل الفجر": "05:15", "قبل الظهر": "12:00", "بعد الظهر": "13:00", "بعد المغرب": "18:30", "بعد العشاء": "20:15" };
export const fmtTime = (hm) => { const [h, m] = String(hm).split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "ص" : "م"}`; };
export const alertsWord = (n) => (n === 0 ? "بلا تنبيه" : n === 1 ? "تنبيه واحد" : n === 2 ? "تنبيهان" : n <= 10 ? `${n} تنبيهات` : `${n} تنبيهاً`);

export function createNotify(K) {
  const { $, $$, esc, toast, topbar, navBar, footer, I, S, state, LS, sfx, app, WEEKDAYS, cfg, push, downloadICS } = K;
  let dev = null, rec = {}, N = null, T = null;
  const open = new Set(["read"]);
  const read = () => { T = cfg.get(); N = notifyPrefs(T.settings.notify, rec); return N; };
  const save = (patch) => { read(); T.settings.notify = { ...(T.settings.notify || {}), ...patch }; cfg.save(); read(); };
  const setIn = (k, o) => { read(); save({ [k]: { ...N[k], ...o } }); };

  /* ---------- حال الجهاز ---------- */
  async function check() {
    let st = {};
    try { st = await push.status(); } catch {}
    rec = st.exists ? { hour: st.hour, readOn: st.readOn } : {};
    if (!push.supported()) dev = push.iosNeedsInstall() ? "ios" : "unsupported";
    else if (Notification.permission === "denied") dev = "denied";
    else if (st.available === false) dev = "server";
    else dev = st.enabled && (await push.localSub()) ? "on" : "off";
  }
  const deviceHTML = () => ({
    ios: `<div class="alert info" style="margin:0">على الآيفون: ثبّت الأنِيس على الشاشة الرئيسية (زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية»)، وافتحه من أيقونته، ثم فعّل الإشعارات من هنا.</div>`,
    unsupported: `<div class="alert calm" style="margin:0">هذا المتصفح لا يدعم الإشعارات. تظهر لك التذكيرات داخل الموقع وهو مفتوح.</div>`,
    denied: `<div class="alert" style="margin:0">الإشعارات محظورة لهذا الموقع. اسمح بها من إعدادات المتصفح ثم عد إلى هنا.</div>`,
    server: `<div class="alert calm" style="margin:0">تعذّر الوصول إلى خادم التذكيرات الآن. ما تضبطه هنا يُحفظ.</div>`,
    off: `<div class="rem-off"><span>فعّل الإشعارات على هذا الجهاز لتصلك التذكيرات والموقع مغلق</span><button class="btn btn-gold btn-sm" data-t="on">${ic("bell", 16)} تفعيل</button></div>`,
    on: `<div class="rem-on"><span>${ic("circle-check", 17)} الإشعارات مفعّلة على هذا الجهاز<small class="muted" style="display:block">تصل غالباً خلال عشر دقائق من وقتها</small></span><button class="btn btn-ghost btn-sm" data-t="test">تجربة</button></div>`,
  })[dev] || `<div class="muted tiny">جارٍ التحقق من الإشعارات…</div>`;

  /* ---------- أجزاء الصفحة ---------- */
  const sw = (n, on, label, hint = "") => `<label class="pref"><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ""}</span><span class="switch"><input type="checkbox" data-n="${n}" ${on ? "checked" : ""}><i></i></span></label>`;
  const time = (n, v, label, x = "") => `<input class="input nt-time" type="time" data-n="${n}" value="${esc(v || "")}" aria-label="${esc(label)}" ${x}>`;
  const line = (label, hint, ctl) => `<div class="pref nt-line"><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ""}</span>${ctl}</div>`;
  const sel = (n, v, opts, label) => `<select class="input nt-sel" data-n="${n}" aria-label="${esc(label)}">${opts.map(([k, l]) => `<option value="${k}" ${String(v) === String(k) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const chips = (n, opts, on) => `<div class="hab-pick">${opts.map(([k, l]) => `<label><input type="checkbox" data-n="${n}" value="${k}" ${on.includes(k) ? "checked" : ""}><span>${esc(l)}</span></label>`).join("")}</div>`;
  const box = (k, title, state_, body) => `<details class="trk-card nt-box" data-k="${k}" ${open.has(k) ? "open" : ""}><summary><b>${title}</b><span>${state_}</span></summary><div class="nt-in">${body}</div></details>`;

  const pauseText = () => (N.pause === -1 ? "موقوفة حتى تعيدها" : `موقوفة حتى ${WEEKDAYS[new Date(N.pause).getDay()]}، ${fmtTime(`${new Date(N.pause).getHours()}:${String(new Date(N.pause).getMinutes()).padStart(2, "0")}`)}`);
  function general() {
    const off = notifyPaused(N, Date.now());
    return box("gen", "عام", off ? "موقوفة" : N.days.length === 7 ? "كل يوم" : N.days.length ? `${N.days.length === 1 ? "يوم واحد" : N.days.length === 2 ? "يومان" : `${N.days.length} أيام`} في الأسبوع` : "بلا أيام", `
      ${off ? `<div class="rem-off"><span>${pauseText()}</span><button class="btn btn-gold btn-sm" data-t="resume">أعِد التشغيل</button></div>` : line("إيقاف كل التذكيرات مؤقتاً", "للسفر أو الاختبارات أو الراحة", sel("pause", "0", [["0", "تعمل"], ...PAUSES], "إيقاف التذكيرات"))}
      <div class="pref nt-col"><span><b>أيام التذكير</b><small>لا يصلك شيء في الأيام غير المحددة</small></span><div class="wd-pick">${WEEKDAYS.map((d, i) => `<label><input type="checkbox" data-n="days" value="${i}" ${N.days.includes(i) ? "checked" : ""}><span>${esc(d.replace("ال", ""))}</span></label>`).join("")}</div></div>
      ${sw("silent", N.silent, "تنبيه صامت", "يظهر الإشعار بلا صوت ولا اهتزاز")}
      ${sw("hide", N.hide, "إخفاء التفاصيل", "لا يظهر اسم الكتاب ولا العادة على شاشة القفل")}
      ${sw("withQ", N.withQ, "بيت أو قول مع التذكير", "سطر قصير بعد تذكير الورد وبداية اليوم")}`);
  }
  function reading() {
    const R = N.read, rooms = state.rooms || [];
    return box("read", "ورد القراءة", R.on ? [R.time, R.again].filter(Boolean).map(fmtTime).join(" و") : "موقوف", `
      ${sw("read.on", R.on, "ذكّرني إن لم أسجّل الورد", "لا يصل إن سجّلته قبل وقته")}
      ${R.on ? `${line("الوقت", "", time("read.time", R.time, "وقت تذكير الورد"))}
      ${line("تذكير ثانٍ", R.again ? "يصل إن بقي الورد" : "اختياري، إن بقي الورد", R.again ? `<span class="nt-pair">${time("read.again", R.again, "وقت التذكير الثاني")}<button class="x" data-t="noagain" aria-label="حذف التذكير الثاني">×</button></span>` : `<button class="btn btn-soft btn-sm" data-t="again">${I.plus} إضافة</button>`)}
      ${sw("ease.on", N.ease.on, "تخفيف عند الانقطاع", "إن فاتتك أوراد متتالية يصلك تذكير لطيف مرة في الأسبوع بدل كل يوم")}
      ${N.ease.on ? line("يبدأ بعد", "", sel("ease.after", N.ease.after, [[2, "وردين"], [3, "ثلاثة أوراد"], [5, "خمسة أوراد"], [7, "سبعة أوراد"]], "متى يبدأ التخفيف")) : ""}
      ${rooms.length > 1 ? `<div class="pref nt-col"><span><b>من أي الغرف؟</b><small>الغرفة غير المحددة لا تذكّرك</small></span><div class="nt-rooms">${rooms.map((r) => `<label class="pref"><span><b>${esc(r.name)}</b><small>${esc(r.book?.title || "")}</small></span><span class="switch"><input type="checkbox" data-n="room" value="${esc(r.code)}" ${R.off.includes(r.code) ? "" : "checked"}><i></i></span></label>`).join("")}</div></div>` : ""}` : ""}
      ${sw("week.on", N.week.on, "حصاد الأسبوع", "رسالة واحدة: كم صفحة قرأت وكم مرة أنجزت عاداتك")}
      ${N.week.on ? line("موعده", "", `<span class="nt-pair">${sel("week.day", N.week.day, WEEKDAYS.map((d, i) => [i, d]), "يوم الحصاد")}${time("week.time", N.week.time, "وقت الحصاد")}</span>`) : ""}
      <button class="btn btn-ghost btn-sm" data-t="ics">${ic("calendar-plus", 17)} أضف تذكير الورد إلى تقويم جوالك</button>`);
  }
  function habits() {
    const act = T.habits.filter((h) => !h.archivedAt), n = act.reduce((s, h) => s + habitTimes(h).length, 0);
    return box("hab", "العادات", N.habits ? alertsWord(n) : "موقوفة", `
      ${sw("habits", N.habits, "تذكير العادات في أوقاتها", "لا يصل عن عادة أنجزتها، ولا في يوم الراحة")}
      ${!N.habits ? "" : act.length ? act.map((h) => {
        const ts = habitTimes(h), key = "h-" + h.id;
        return `<details class="nt-hab" data-k="${key}" ${open.has(key) ? "open" : ""}><summary><span class="nt-hn">${habitPic(h, 34)}${esc(h.name)}</span><small>${ts.length === 1 ? fmtTime(ts[0].t) : alertsWord(ts.length)}</small></summary>
          ${h.parts?.length ? `${h.parts.map((p, i) => { const x = ts.find((y) => y.p === i); return `<div class="nt-part"><span>${esc(p)}</span>${x ? `<span class="nt-pair">${`<input class="input nt-time" type="time" data-ht="${h.id}" data-p="${i}" value="${esc(x.t)}" aria-label="وقت ${esc(p)}">`}<button class="x" data-t="hdel" data-id="${h.id}" data-p="${i}" aria-label="حذف تنبيه ${esc(p)}">×</button></span>` : `<button class="btn btn-ghost btn-sm" data-t="hadd" data-id="${h.id}" data-p="${i}">${I.plus} تنبيه</button>`}</div>`; }).join("")}
            ${ts.length < h.parts.length ? `<button class="btn btn-soft btn-sm" data-t="hall" data-id="${h.id}">نبّهني للخانات كلها</button>` : ""}<small class="muted nt-note">الأوقات تقريبية فعدّلها حسب مدينتك، وهي ثابتة لا تتبع تغيّر الأذان.</small>`
            : `${ts.map((x, i) => `<div class="nt-part"><span>${ts.length > 1 ? `التنبيه ${i + 1}` : "الوقت"}</span><span class="nt-pair"><input class="input nt-time" type="time" data-ht="${h.id}" data-i="${i}" value="${esc(x.t)}" aria-label="وقت تنبيه ${esc(h.name)}"><button class="x" data-t="hdel" data-id="${h.id}" data-i="${i}" aria-label="حذف التنبيه">×</button></span></div>`).join("")}
            ${ts.length < 6 ? `<button class="btn btn-soft btn-sm" data-t="hadd" data-id="${h.id}" data-p="-1">${I.plus} تنبيه</button>` : ""}`}</details>`;
      }).join("") : `<p class="muted tiny">لا عادات عندك بعد. <a href="#/track/habits">أضف عادة</a> ثم اضبط وقتها من هنا.</p>`}`);
  }
  function daily() {
    const rs = T.settings.reminders || [], on = rs.filter((r) => r.on !== false).length;
    return box("day", "رسائل يومية", alertsWord(on), `
      ${rs.map((r) => `<div class="rem-row ${r.on === false ? "off" : ""}">
        <select class="input" data-r="kind" data-id="${r.id}" aria-label="نوع الرسالة">${Object.entries(RKINDS).map(([k, l]) => `<option value="${k}" ${r.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <input class="input" type="time" data-r="time" data-id="${r.id}" value="${esc(r.time)}" aria-label="وقت الرسالة">
        <span class="switch"><input type="checkbox" data-r="on" data-id="${r.id}" ${r.on === false ? "" : "checked"} aria-label="تشغيل الرسالة"><i></i></span>
        <button class="x" data-t="rdel" data-id="${r.id}" aria-label="حذف">×</button>
        ${r.kind === "custom" ? `<input class="input rem-text" data-r="text" data-id="${r.id}" maxlength="160" placeholder="نص الرسالة، مثال: لا تنسَ ورد المساء" value="${esc(r.text || "")}">` : ""}</div>`).join("")}
      ${rs.length < 8 ? `<div class="rem-add">${RPRESETS.filter(([k]) => !rs.some((r) => r.kind === k)).map(([k, t]) => `<button class="btn btn-soft btn-sm" data-t="radd" data-kind="${k}" data-time="${t}">${I.plus} ${RKINDS[k]} ${fmtTime(t)}</button>`).join("")}<button class="btn btn-soft btn-sm" data-t="radd" data-kind="custom" data-time="17:00">${I.plus} رسالة خاصة</button></div>` : ""}
      <small class="muted nt-note">«ما بقي من اليوم» لا تصل إن أنجزت كل شيء، و«مراجعة المساء» لا تصل إن قيّمت يومك.</small>`);
  }
  function quotes() {
    const Q = N.quote, pool = quotePool(N, BANK, T), next = pool.length && quoteOf(N, BANK, T, S.addDays(S.todayISO(), 1), 0, Math.max(1, Q.times.length));
    return box("quote", "فائدة اليوم", Q.on ? Q.times.map(fmtTime).join(" و") : "موقوفة", `
      ${sw("quote.on", Q.on, "أرسل لي أبياتاً وأقوالاً", "من مختارات الهمة بمصادرها، ولا يتكرر نص حتى تنتهي كلها")}
      ${Q.on ? `${Q.times.map((t, i) => line(Q.times.length > 1 ? `الموعد ${["الأول", "الثاني", "الثالث"][i]}` : "الموعد", "", `<span class="nt-pair"><input class="input nt-time" type="time" data-qt="${i}" value="${esc(t)}" aria-label="موعد الفائدة">${Q.times.length > 1 ? `<button class="x" data-t="qdel" data-i="${i}" aria-label="حذف الموعد">×</button>` : ""}</span>`)).join("")}
      ${Q.times.length < 3 ? `<button class="btn btn-soft btn-sm" data-t="qadd">${I.plus} موعد آخر</button>` : ""}
      ${sw("quote.fav", Q.fav, "من مفضلتي وإضافاتي فقط", "")}
      ${Q.fav ? "" : `<div class="pref nt-col"><span><b>الموضوعات</b></span>${chips("quote.topics", Object.entries(TOPICS), Q.topics)}</div><div class="pref nt-col"><span><b>النوع</b></span>${chips("quote.kinds", Object.entries(KINDS), Q.kinds)}</div>`}
      ${next ? `<div class="nt-next"><small>فائدة الغد</small><p>${esc(quoteLine(next)).replace(/\n/g, "<br>")}</p><small>${pool.length > 10 ? `${pool.length} نصاً في اختيارك` : pool.length > 2 ? `${pool.length} نصوص في اختيارك` : pool.length === 2 ? "نصّان في اختيارك" : "نص واحد في اختيارك"}</small></div>` : `<div class="alert calm" style="margin:8px 0 0">${Q.fav ? "لا شيء في مفضلتك بعد. اضغط النجمة على ما يعجبك في مختارات الهمة." : "لا نص يطابق اختيارك. حدّد موضوعاً ونوعاً على الأقل."}</div>`}` : ""}
      <a class="btn btn-ghost btn-sm" href="#/track/quotes">افتح مختارات الهمة</a>`);
  }
  const goals = () => box("goal", "الأهداف", N.goals.on ? fmtTime(N.goals.time) : "موقوفة", `
      ${sw("goals.on", N.goals.on, "ذكّرني قبل موعد الهدف", "مرة قبله، ومرة في يومه")}
      ${N.goals.on ? line("متى؟", "", `<span class="nt-pair">${sel("goals.before", N.goals.before, [[1, "قبله بيوم"], [3, "قبله بثلاثة أيام"], [7, "قبله بأسبوع"], [14, "قبله بأسبوعين"]], "قبل الهدف بكم")}${time("goals.time", N.goals.time, "وقت تذكير الأهداف")}</span>`) : ""}`);
  const site = () => box("site", "داخل الموقع", N.site.due || N.site.pop ? "تعمل" : "موقوفة", `
      ${sw("site.pop", N.site.pop, "رسالة عند الإنجاز", "بيت أو قول يظهر أسفل الشاشة حين تنجز عادة")}
      ${sw("site.due", N.site.due, "التذكير وأنا في الموقع", "يظهر هنا في وقته إن لم تكن إشعارات هذا الجهاز مفعّلة")}
      ${N.site.due ? line("صوته", "", `<span class="nt-pair">${sel("site.sound", N.site.sound, Object.entries(SOUNDS), "صوت التذكير")}<button class="btn btn-ghost btn-sm" data-t="snd">تجربة</button></span>`) : ""}
      <label class="pref"><span><b>المؤثرات الصوتية</b><small>كل أصوات الموقع، وإشعارات الجوال بصوت النظام</small></span><span class="switch"><input type="checkbox" data-ls="sound" ${LS.get("sound", true) ? "checked" : ""}><i></i></span></label>`);

  /* ---------- الصفحة ---------- */
  async function render() {
    app.innerHTML = `${topbar()}<main class="wrap view with-nav trk nt" id="nt">
      <a class="nt-back" href="#/track/habits">${I.next} المتابعة</a>
      <div class="trk-head"><h1>التذكيرات والرسائل</h1><span id="trk-sync" class="trk-sync" data-s="ok" title="محفوظ"></span></div>
      <p class="muted" style="margin:4px 0 14px">كل ما يصلك من الأنِيس تضبطه من هنا، ويُحفظ مباشرة.</p>
      <div id="nt-panel" class="trk-panel"><div class="muted tiny">جارٍ التحميل…</div></div></main>${footer()}${navBar("track")}`;
    const root = $("#nt");
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    await Promise.all([check(), cfg.pull(), state.rooms ? null : K.loadRooms().catch(() => {})]);
    paint();
  }
  function paint() {
    const p = $("#nt-panel");
    if (!p) return;
    read();
    $$("details[data-k]", p).forEach((d) => (d.open ? open.add(d.dataset.k) : open.delete(d.dataset.k))); // يبقى المفتوح مفتوحاً
    p.innerHTML = `<section class="trk-card">${deviceHTML()}</section>${general()}${reading()}${habits()}${daily()}${quotes()}${goals()}${site()}`;
  }

  /* ---------- الأحداث ---------- */
  const habit = (id) => T.habits.find((h) => h.id === id);
  function setTimes(h, l) {
    h.reminds = l.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : a.p - b.p));
    h.remind = h.reminds[0]?.t || "";
    cfg.save();
  }
  const guess = (h, p) => GUESS[h.parts?.[p]] || (h.slot === "am" ? "07:00" : h.slot === "pm" ? "19:00" : "17:00");
  function onClick(e) {
    const b = e.target.closest("[data-t]");
    if (!b) return;
    read();
    const id = b.dataset.id, h = id && habit(id), p = Number(b.dataset.p ?? -1);
    switch (b.dataset.t) {
      case "on": b.disabled = true; return push.enable().then(() => { dev = "on"; toast("فُعّلت الإشعارات على هذا الجهاز"); sfx.tick(); }).catch((er) => toast(er.message, true, 4500)).finally(paint);
      case "test": return push.test().then(() => toast("أُرسل إشعار تجريبي")).catch((er) => toast(er.message, true));
      case "resume": save({ pause: 0 }); toast("عادت التذكيرات"); break;
      case "again": setIn("read", { again: N.read.time < "21:30" ? "22:00" : "23:30" }); break;
      case "noagain": setIn("read", { again: "" }); break;
      case "ics": return downloadICS(N.read.time);
      case "hadd": { const l = habitTimes(h), used = l.map((x) => x.t); let t = guess(h, p); while (p < 0 && used.includes(t)) { const m = (Number(t.slice(0, 2)) + 3) % 24; t = `${String(m).padStart(2, "0")}:00`; } setTimes(h, [...l, { t, p }]); sfx.tick(); break; }
      case "hall": { const l = habitTimes(h).filter((x) => x.p >= 0); setTimes(h, h.parts.map((_, i) => l.find((x) => x.p === i) || { t: guess(h, i), p: i })); sfx.tick(); break; }
      case "hdel": { const l = habitTimes(h); setTimes(h, b.dataset.i != null ? l.filter((_, i) => i !== Number(b.dataset.i)) : l.filter((x) => x.p !== p)); break; }
      case "radd": (T.settings.reminders ||= []).push({ id: Math.random().toString(36).slice(2, 9), kind: b.dataset.kind, time: b.dataset.time, on: true }); cfg.save(); sfx.card(); break;
      case "rdel": T.settings.reminders = (T.settings.reminders || []).filter((r) => r.id !== id); cfg.save(); break;
      case "qadd": { const l = [...N.quote.times]; l.push(["17:30", "12:30", "21:00"].find((t) => !l.includes(t))); setIn("quote", { times: l.sort() }); break; }
      case "qdel": setIn("quote", { times: N.quote.times.filter((_, i) => i !== Number(b.dataset.i)) }); break;
      case "snd": return beep();
      default: return;
    }
    paint();
    if (dev === "off" && ["hadd", "hall", "radd"].includes(b.dataset.t)) toast("فعّل إشعارات هذا الجهاز لتصلك والموقع مغلق");
  }
  function onChange(e) {
    const el = e.target, d = el.dataset;
    read();
    if (d.ls) { LS.set(d.ls, el.checked); if (el.checked) sfx.flip(); return; }
    if (d.ht) {
      const h = habit(d.ht), l = habitTimes(h).map((x) => ({ ...x }));
      if (!el.value) return paint();
      const x = d.i != null ? l[Number(d.i)] : l.find((y) => y.p === Number(d.p));
      if (l.some((y) => y !== x && y.t === el.value && y.p === x.p)) { toast("هذا الوقت مضبوط من قبل", true); return paint(); }
      x.t = el.value;
      setTimes(h, l);
      return paint();
    }
    if (d.r) {
      const r = (T.settings.reminders || []).find((y) => y.id === d.id);
      if (!r) return;
      if (d.r === "on") r.on = el.checked;
      else if (d.r === "time") { if (!el.value) return paint(); r.time = el.value; }
      else r[d.r] = el.value.trim();
      cfg.save();
      return d.r === "text" ? toast("حُفظ النص") : paint();
    }
    if (d.qt != null) {
      if (!el.value || N.quote.times.some((t, i) => t === el.value && i !== Number(d.qt))) { if (el.value) toast("هذا الموعد مضبوط من قبل", true); return paint(); }
      setIn("quote", { times: N.quote.times.map((t, i) => (i === Number(d.qt) ? el.value : t)).sort() });
      return paint();
    }
    const n = d.n;
    if (!n) return;
    const [k, f] = n.split(".");
    if (n === "pause") {
      const v = Number(el.value);
      if (!v) return;
      const t = new Date(); t.setDate(t.getDate() + v); t.setHours(4, 0, 0, 0); // «حتى صباح الغد»: يعود قبل الفجر
      save({ pause: v === -1 ? -1 : t.getTime() });
      toast("أُوقفت التذكيرات");
    } else if (n === "days") save({ days: $$('[data-n="days"]:checked').map((x) => Number(x.value)) });
    else if (n === "room") setIn("read", { off: el.checked ? N.read.off.filter((c) => c !== el.value) : [...N.read.off, el.value] });
    else if (n === "quote.topics" || n === "quote.kinds") setIn("quote", { [f]: $$(`[data-n="${n}"]:checked`).map((x) => x.value) });
    else {
      let v = el.type === "checkbox" ? el.checked : el.value;
      if (el.type === "time" && !v) return paint();
      if (n === "read.time" && v === N.read.again || n === "read.again" && v === N.read.time) { toast("اختر وقتاً مختلفاً عن الآخر", true); return paint(); }
      if (["ease.after", "week.day", "goals.before"].includes(n)) v = Number(v);
      f ? setIn(k, { [f]: v }) : save({ [k]: v });
      if (n === "site.sound") beep();
    }
    const y = document.activeElement?.dataset?.n;
    paint();
    if (y) $(`[data-n="${y}"]`)?.focus({ preventScroll: true });
  }
  function beep() { read(); const s = N.site.sound; if (s === "none") return; if (!LS.get("sound", true)) return toast("المؤثرات الصوتية مكتومة"); sfx[s]?.(); }

  /* ---------- التذكير داخل الموقع ---------- */
  async function tickDue() {
    if (document.hidden || !state.user || !state.token) return;
    read();
    if (!N.site.due) return;
    if (push.supported() && Notification.permission === "granted" && (await push.localSub())) return; // يصله إشعار النظام
    const d = new Date(), L = { date: S.todayISO(), min: d.getHours() * 60 + d.getMinutes(), wd: d.getDay(), ms: d.getTime() };
    if (notifyOff(N, L)) return;
    const k = "nsent." + state.user.username, old = LS.get(k), sent = old?.date === L.date ? [...old.sent] : [], n0 = sent.length;
    const rooms = (state.rooms || []).filter((r) => r.recent).map((r) => ({
      code: r.code, name: r.name, done: Object.keys(r.recent).filter((x) => r.recent[x] === 1),
      schedule: Object.keys(r.recent).filter((x) => x !== L.date || r.wird?.entry?.date === x).map((x) => (x === L.date ? r.wird.entry : { date: x, from: 0, to: 0 })),
    }));
    const out = [...(state.rooms ? readDue(N, rooms, L, sent, BANK) : []), ...trackDue(T, N, L, sent, BANK)];
    if (sent.length === n0) return;
    LS.set(k, { date: L.date, sent });
    out.slice(0, 2).forEach((p, i) => setTimeout(() => banner(p), i * 7000));
  }
  function banner(p0) {
    const p = finishPayload({ ...N, hide: false }, p0);
    $("#nt-pop")?.remove();
    const el = document.createElement("div");
    el.id = "nt-pop"; el.className = "tq-pop nt-pop"; el.setAttribute("role", "status");
    el.innerHTML = `<div class="tq-pop-h">${esc(p.title)}<button aria-label="إغلاق">×</button></div><p>${esc(p.body).replace(/\n/g, "<br>")}</p><a class="btn btn-gold btn-sm" href="${esc(p.url)}">افتح</a>`;
    document.body.appendChild(el);
    if (!N.silent) beep();
    const kill = () => { el.classList.add("out"); setTimeout(() => el.remove(), 300); };
    el.querySelector("button").onclick = el.querySelector("a").onclick = kill;
    setTimeout(kill, 15000);
  }
  function start() { setInterval(tickDue, 30_000); setTimeout(tickDue, 6000); document.addEventListener("visibilitychange", () => document.hidden || tickDue()); }
  // سطر واحد لبطاقات الصفحات الأخرى
  function summary() {
    read();
    if (notifyPaused(N, Date.now())) return pauseText();
    const n = (N.habits ? T.habits.filter((h) => !h.archivedAt).reduce((s, h) => s + habitTimes(h).length, 0) : 0) + (T.settings.reminders || []).filter((r) => r.on !== false).length + (N.quote.on ? N.quote.times.length : 0);
    return [N.read.on ? `الورد ${fmtTime(N.read.time)}` : "", n ? `و${alertsWord(n)} للعادات والرسائل` : ""].filter(Boolean).join("، ").replace(/^و/, "") || "لا تذكيرات مضبوطة";
  }
  return { render, start, summary, tickDue };
}
