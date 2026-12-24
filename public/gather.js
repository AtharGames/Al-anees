// لقاء الغرفة والتصويت: يكتبهما المشرف، ويجيب كل عضو عن نفسه. لا يُعرض اسم من لم يجب ولا من اعتذر
import { ic } from "./art.js?v=31";
const KINDS = new Set(["meet", "poll", "rsvp", "vote"]);
export const isGather = (n) => KINDS.has(n.kind);
export function createGather(K) {
  const { LS, $, $$, esc, S, I, state, api, toast, openModal, confirmBox, copyText, setBusy, sfx, hijri, D, plural, daysWord, fWeekday, fFull, redraw, redrawHome } = K;
  const fTime = new Intl.DateTimeFormat("ar-u-nu-latn", { hour: "numeric", minute: "2-digit" });
  const all = () => state.gather || [], me = () => state.user.username, admin = () => state.me.isAdmin && !state.room.private;
  const lead = (n) => n.username === state.room.owner || (state.room.admins || []).includes(n.username);
  const replies = (id) => all().filter((n) => n.re === id), mine = (id) => replies(id).find((n) => n.username === me())?.v;
  const people = (n) => plural(n, "واحد", "اثنان", "أشخاص", "شخصاً");
  const nameOf = (n) => (n.username === me() ? "أنت" : n.displayName);
  const linkOf = (n) => (/^https:\/\/[^\s"'<>]+$/.test(n.link || "") ? n.link : ""); // لا يُفتح غير رابط ويب آمن
  const canReply = () => state.me.isMember !== false;

  /* ============ اللقاء ============ */
  const meets = () => all().filter((n) => n.kind === "meet" && lead(n) && n.at + n.mins * 6e4 > Date.now()).sort((a, b) => a.at - b.at).slice(0, 2);
  const whenOf = (n) => { const d = new Date(n.at), iso = S.toISO(d), k = S.daysBetween(S.todayISO(), iso); return { iso, day: `${fWeekday.format(d)} ${hijri(iso)}`, time: fTime.format(d), left: n.at <= Date.now() ? "بدأ الآن" : k === 0 ? "اليوم" : k === 1 ? "غداً" : `بعد ${daysWord(k).replace("يومان", "يومين")}` }; };
  function meetHTML(n) {
    const w = whenOf(n), v = mine(n.id), yes = replies(n.id).filter((x) => x.v === 1), no = replies(n.id).filter((x) => x.v === 0).length, soon = n.at - Date.now() < 36e5;
    const names = [...yes].sort((a, b) => (b.username === me()) - (a.username === me())).slice(0, 4).map(nameOf), more = yes.length - names.length;
    const h = hijri(w.iso).split(" ");
    return `<section class="card meet" style="margin-top:16px"><div class="mt-h"><div class="mt-d" aria-hidden="true"><b>${esc(h[0])}</b><small>${esc(h.slice(1).join(" "))}</small></div>
        <div><small class="mt-l">${esc(w.left)}</small><h3>${esc(n.text)}</h3><p>${esc(w.day)}، ${esc(w.time)}</p>${n.place ? `<p class="muted">${esc(n.place)}</p>` : ""}</div></div>
      ${canReply() ? `<div class="mt-a" role="group" aria-label="حضورك"><button class="${v === 1 ? "on" : ""}" data-act="rsvp" data-id="${esc(n.id)}" data-v="1" aria-pressed="${v === 1}">${v === 1 ? I.check : ""} سأحضر</button><button class="${v === 0 ? "on no" : ""}" data-act="rsvp" data-id="${esc(n.id)}" data-v="0" aria-pressed="${v === 0}">لا أستطيع</button></div>` : ""}
      ${yes.length ? `<p class="mt-w">${ic("users", 16)}<span>يحضر: ${esc(names.join("، "))}${more ? ` و${people(more)}` : ""}</span></p>` : ""}
      <div class="mt-f">${linkOf(n) ? `<a class="btn ${soon ? "btn-gold" : "btn-soft"} btn-sm" href="${esc(linkOf(n))}" target="_blank" rel="noopener noreferrer">${ic("external-link", 16)} رابط اللقاء</a>` : ""}<button class="btn btn-soft btn-sm" data-act="meetics" data-id="${esc(n.id)}">${ic("calendar-plus", 16)} إلى تقويمي</button>${admin() ? `<button class="link-btn tiny" data-act="meettell" data-id="${esc(n.id)}">شارك الموعد</button><button class="link-btn tiny" data-act="gdel" data-id="${esc(n.id)}">إلغاء اللقاء</button>${no ? `<small class="muted">اعتذر ${no}</small>` : ""}` : ""}</div></section>`;
  }
  const icsText = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const fold = (l) => l.match(/[^]{1,34}/g).join("\r\n "); // السطر في التقويم لا يتجاوز 75 بايت
  function ics(n) {
    const z = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Al-Anees//AR", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${n.id}@al-anees`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(n.at)}`, `DTEND:${z(n.at + n.mins * 6e4)}`,
      `SUMMARY:${icsText(`${n.text}: ${state.room.name}`)}`, ...(n.place ? [`LOCATION:${icsText(n.place)}`] : []), `DESCRIPTION:${icsText(`«${state.room.book.title}»${linkOf(n) ? `\n${linkOf(n)}` : ""}`)}`, ...(linkOf(n) ? [`URL:${linkOf(n)}`] : []),
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:لقاء الغرفة", "TRIGGER:-PT30M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([L.map(fold).join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }));
    a.download = "anees-meeting.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  async function tell(n) {
    const w = whenOf(n), text = [`${n.text}، ${state.room.name}`, `${w.day}، ${w.time}`, n.place, linkOf(n), `نقرأ «${state.room.book.title}»`].filter(Boolean).join("\n");
    if (navigator.share) try { return await navigator.share({ text }); } catch (e) { if (e.name === "AbortError") return; }
    copyText(text, "نُسخ الموعد");
  }
  function openMeet() {
    const t = S.todayISO(), next = S.addDays(t, (4 - S.fromISO(t).getDay() + 7) % 7 || 7); // أقرب خميس
    openModal(`<h2>لقاء الغرفة</h2><p class="muted" style="margin-top:-4px">يظهر في «ورد اليوم» لكل الأعضاء، ويجيب كلٌّ عن حضوره.</p><form class="stack" id="mtF">
        <label class="field"><span>العنوان</span><input class="input" name="text" maxlength="80" value="لقاء الغرفة" required></label>
        <div class="grid-2"><label class="field"><span>اليوم</span><input class="input" type="date" name="d" min="${t}" value="${next}" required></label><label class="field"><span>الوقت</span><input class="input" type="time" name="h" value="20:00" required></label></div>
        <label class="field"><span>المدة</span><select class="select" name="mins">${[[30, "نصف ساعة"], [45, "45 دقيقة"], [60, "ساعة"], [90, "ساعة ونصف"], [120, "ساعتان"]].map(([v, l]) => `<option value="${v}" ${v === 60 ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span>المكان <small class="muted">(اختياري)</small></span><input class="input" name="place" maxlength="80" placeholder="مثال: مجلس أبي عمر"></label>
        <label class="field"><span>رابط اللقاء <small class="muted">(إن كان عن بعد)</small></span><input class="input" name="link" type="url" maxlength="300" placeholder="https://" dir="ltr"></label>
        <button class="btn btn-gold btn-block">أعلن اللقاء</button><button type="button" class="btn btn-ghost btn-block" data-close>إلغاء</button></form>`, (m, close) => {
      $("#mtF", m).onsubmit = async (e) => {
        e.preventDefault();
        const f = new FormData(e.target), at = new Date(`${f.get("d")}T${f.get("h")}`).getTime();
        if (!(at > Date.now())) return toast("اختر موعداً لم يمضِ", true);
        await send({ kind: "meet", text: f.get("text"), at, mins: +f.get("mins"), place: f.get("place"), link: String(f.get("link") || "").trim() }, e.submitter, () => { close(); toast("أُعلن اللقاء، ويراه الأعضاء في ورد اليوم"); });
      };
    });
  }

  /* ============ التصويت ============ */
  let again = ""; // تصويت يعيد القارئ اختياره فيه
  const ended = (n) => !!n.closed || n.until < S.todayISO();
  const polls = () => all().filter((n) => n.kind === "poll" && lead(n) && (!ended(n) || S.daysBetween(n.closed || n.until, S.todayISO()) <= 7)).slice(0, 2);
  function pollHTML(n) {
    const end = ended(n), V = replies(n.id).filter((x) => x.v < n.opts.length), v = mine(n.id), c = n.opts.map((_, i) => V.filter((x) => x.v === i).length), top = Math.max(...c);
    const show = end || (v !== undefined && again !== n.id) || !canReply(), win = n.opts.filter((_, i) => c[i] === top && top > 0);
    return `<section class="card poll" style="margin-top:16px"><div class="row between" style="flex-wrap:nowrap;align-items:flex-start"><h3>${esc(n.text)}</h3><small class="muted" style="white-space:nowrap">${end ? "أُغلق" : n.until === S.todayISO() ? "يُغلق الليلة" : `يُغلق ${esc(fWeekday.format(D(n.until)))}`}</small></div>
      ${show ? `<div class="pl-o">${n.opts.map((o, i) => `<div class="pl-r ${end && c[i] === top && top ? "win" : ""}"><span>${esc(o)}${v === i ? ` <em>${I.check} صوتك</em>` : ""}</span><b>${c[i]}</b><i style="width:${V.length ? Math.round((c[i] / V.length) * 100) : 0}%"></i></div>`).join("")}</div>`
        : `<div class="pl-o" role="group" aria-label="${esc(n.text)}">${n.opts.map((o, i) => `<button data-act="vote" data-id="${esc(n.id)}" data-v="${i}" aria-pressed="${v === i}">${esc(o)}</button>`).join("")}</div><p class="muted tiny" style="margin:8px 0 0">تظهر النتيجة بعد صوتك، بلا أسماء.</p>`}
      ${end && win.length ? `<p class="pl-w">${win.length === 1 ? `الأكثر أصواتاً: <b>${esc(win[0])}</b>` : `تعادل: <b>${esc(win.join("، "))}</b>`}</p>` : ""}
      <div class="mt-f">${show && V.length ? `<small class="muted">${V.length === 1 ? "صوت واحد" : V.length === 2 ? "صوتان" : `${V.length} ${V.length <= 10 ? "أصوات" : "صوتاً"}`}</small>` : ""}${show && !end && canReply() && v !== undefined ? `<button class="link-btn tiny" data-act="revote" data-id="${esc(n.id)}">غيّر صوتك</button>` : ""}${admin() ? `${end && win.length === 1 ? `<a class="btn btn-soft btn-sm" href="#/new?from=${esc(state.room.code)}&title=${encodeURIComponent(win[0])}">أنشئ غرفته</a>` : ""}${end ? "" : `<button class="link-btn tiny" data-act="pollend" data-id="${esc(n.id)}">أغلقه الآن</button>`}<button class="link-btn tiny" data-act="gdel" data-id="${esc(n.id)}">حذف</button>` : ""}</div></section>`;
  }
  function openPoll() {
    const row = (i) => `<input class="input" name="o" maxlength="90" placeholder="الخيار ${["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس"][i]}" aria-label="الخيار ${i + 1}">`;
    openModal(`<h2>تصويت للغرفة</h2><p class="muted" style="margin-top:-4px">لاختيار الكتاب القادم، أو وقت اللقاء، أو غيرهما. لا تظهر النتيجة للعضو إلا بعد أن يصوّت.</p><form class="stack" id="plF">
        <label class="field"><span>السؤال</span><input class="input" name="text" maxlength="140" value="ماذا نقرأ بعد هذا الكتاب؟" required></label>
        <div class="field"><span>الخيارات</span><div class="stack" id="plO" style="gap:8px">${[0, 1, 2].map(row).join("")}</div></div><button type="button" class="link-btn" id="plA" style="min-height:40px">خيار آخر</button>
        <label class="field"><span>آخر يوم للتصويت</span><input class="input" type="date" name="until" min="${S.todayISO()}" value="${S.addDays(S.todayISO(), 3)}" required></label>
        <button class="btn btn-gold btn-block">ابدأ التصويت</button><button type="button" class="btn btn-ghost btn-block" data-close>إلغاء</button></form>`, (m, close) => {
      $("#plA", m).onclick = (e) => { const b = $("#plO", m); b.insertAdjacentHTML("beforeend", row(b.children.length)); b.lastElementChild.focus(); if (b.children.length >= 6) e.target.hidden = true; };
      $("#plF", m).onsubmit = async (e) => {
        e.preventDefault();
        const f = new FormData(e.target), opts = [...new Set(f.getAll("o").map((x) => String(x).trim()).filter(Boolean))];
        if (opts.length < 2) return toast("اكتب خيارين على الأقل", true);
        await send({ kind: "poll", text: f.get("text"), opts, until: f.get("until") }, e.submitter, () => { close(); toast("بدأ التصويت، ويراه الأعضاء في ورد اليوم"); });
      };
    });
  }

  /* ============ أقرب لقاء في صفحة «اليوم» ============ */
  // نسخة محفوظة على الجهاز تتجدد كل عشرين دقيقة، فلا يُقرأ من الخادم عند كل فتح
  const saved = () => { const c = LS.get("meets"); return c?.u === state.user?.username ? c : null; };
  let busy = false;
  function refresh() {
    if (busy) return;
    busy = true;
    const u = me();
    api("meets").then((r) => { if (state.user?.username !== u) return; const old = JSON.stringify(saved()?.list || []); LS.set("meets", { u, at: Date.now(), list: r.meets }); if (JSON.stringify(r.meets) !== old) redrawHome(); }, () => {}).finally(() => setTimeout(() => (busy = false), 6e4));
  }
  const stale = () => LS.set("meets", null);
  function homeHTML() {
    if (!state.user || state.demo || !(state.rooms || []).some((r) => !r.private)) return "";
    const c = saved();
    if (!c || Date.now() - c.at > 12e5) refresh();
    const n = (c?.list || []).filter((x) => x.at + x.mins * 6e4 > Date.now() && x.at - Date.now() < 3 * 864e5 && x.v !== 0)[0]; // من اعتذر لا يُذكَّر
    if (!n) return "";
    const w = whenOf(n), h = hijri(w.iso).split(" "), soon = n.at - Date.now() < 36e5;
    return `<section class="card meet mt-home"><a class="mt-h" href="#/room/${esc(n.code)}"><div class="mt-d" aria-hidden="true"><b>${esc(h[0])}</b><small>${esc(h.slice(1).join(" "))}</small></div>
        <div><small class="mt-l">${esc(w.left)}، ${esc(w.time)}</small><h3>${esc(n.text)}</h3><p class="muted">${esc([n.room, n.place].filter(Boolean).join("، "))}</p></div></a>
      ${soon && linkOf(n) ? `<a class="btn btn-gold btn-block" style="margin-top:12px" href="${esc(linkOf(n))}" target="_blank" rel="noopener noreferrer">${ic("external-link", 17)} ادخل اللقاء</a>` : ""}
      ${n.v === null ? `<div class="mt-a" role="group" aria-label="حضورك"><button data-act="hrsvp" data-id="${esc(n.id)}" data-v="1">سأحضر</button><button data-act="hrsvp" data-id="${esc(n.id)}" data-v="0">لا أستطيع</button></div>` : ""}</section>`;
  }
  async function homeReply(id, v, draw) {
    const c = saved(), n = c?.list.find((x) => x.id === id);
    if (!n) return;
    const put = (x) => { n.v = x; LS.set("meets", c); draw(); };
    put(v);
    sfx.tick();
    toast(v ? "سُجّل حضورك" : "سُجّل اعتذارك");
    try { await api(`rooms/${n.code}/notes`, { method: "POST", body: { kind: "rsvp", re: id, v } }); }
    catch (e) { put(null); toast(e.message, true); }
  }

  /* ============ الإرسال ============ */
  async function send(body, btn, ok) {
    if (btn) setBusy(btn, true);
    try {
      const { note } = await api(`rooms/${state.room.code}/notes`, { method: "POST", body });
      state.gather = [note, ...all().filter((n) => !(n.re && n.re === note.re && n.username === note.username))];
      stale();
      ok?.();
      redraw();
    } catch (e) {
      toast(e.message, true);
      if (btn) setBusy(btn, false);
    }
  }
  // الجواب يظهر فوراً، ويرجع إن تعذّر حفظه
  async function reply(kind, id, v) {
    const before = state.gather;
    state.gather = [{ id: "…", kind, re: id, v, username: me(), displayName: state.user.displayName }, ...all().filter((n) => !(n.re === id && n.username === me()))];
    again = "";
    if (kind === "rsvp") stale();
    sfx.tick();
    redraw();
    try { const { note } = await api(`rooms/${state.room.code}/notes`, { method: "POST", body: { kind, re: id, v } }); state.gather = state.gather.map((n) => (n.id === "…" && n.re === id ? note : n)); }
    catch (e) { state.gather = before; redraw(); toast(e.message, true); }
  }
  const find = (el) => all().find((n) => n.id === el.dataset.id);
  const actions = {
    meet: () => openMeet(),
    poll: () => openPoll(),
    rsvp: (el) => mine(el.dataset.id) !== +el.dataset.v && reply("rsvp", el.dataset.id, +el.dataset.v),
    vote: (el) => reply("vote", el.dataset.id, +el.dataset.v),
    revote: (el) => { again = el.dataset.id; redraw(); },
    meetics: (el) => ics(find(el)),
    meettell: (el) => tell(find(el)),
    pollend: async (el) => { const n = find(el); if (!(await confirmBox("إغلاق التصويت", "لن يستطيع أحد التصويت بعده، وتظهر النتيجة للجميع.", "أغلقه"))) return; try { n.closed = (await api(`rooms/${state.room.code}/notes/${encodeURIComponent(n.id)}/close`, { method: "POST" })).closed; redraw(); } catch (e) { toast(e.message, true); } },
    gdel: async (el) => { const n = find(el), mt = n.kind === "meet"; if (!(await confirmBox(mt ? "إلغاء اللقاء" : "حذف التصويت", mt ? "يختفي الموعد من صفحة كل الأعضاء. أخبرهم إن كانوا أضافوه إلى تقاويمهم." : "يُحذف التصويت ونتيجته.", mt ? "ألغِ اللقاء" : "حذف", true))) return; try { await api(`rooms/${state.room.code}/notes/${encodeURIComponent(n.id)}`, { method: "DELETE" }); state.gather = all().filter((x) => x.id !== n.id); stale(); redraw(); toast(mt ? "أُلغي اللقاء" : "حُذف التصويت"); } catch (e) { toast(e.message, true); } },
  };
  const html = () => (state.room.private ? "" : [...meets().map(meetHTML), ...polls().map(pollHTML)].join(""));
  const tools = () => `<button class="tool" data-act="meet"><b>${ic("calendar-plus", 24)}</b><span>لقاء الغرفة</span></button><button class="tool" data-act="poll"><b>${ic("circle-check", 24)}</b><span>تصويت</span></button>`;
  return { html, tools, actions, homeHTML, homeReply };
}
