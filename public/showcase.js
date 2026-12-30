// الأنِيس — ما يراه الضيف: غرف ومتابعة توضيحية بصفحات الموقع نفسها
// كل ما هنا في ذاكرة الصفحة: لا يُقرأ من الخادم ولا يُكتب فيه، والأسماء للمثال
export const SHOW = { group: "MITHAL", lead: "MAJLIS", solo: "FARDI" };

export function createShowcase({ S, roomSummary }) {
  const ME = "zair", NAME = "ضيف الأنِيس";
  const day = (n) => S.addDays(S.todayISO(), n);
  const at = (n, h = 20) => { const d = S.fromISO(day(n)); d.setHours(h, 10, 0, 0); return d.getTime(); };
  const user = { username: ME, displayName: NAME };
  let built = "", rooms = {}, notes = {}, members = {}, track = null, books = null;

  // عناوين الفصول وربط الصفحات من ملفات الكتب الثابتة. إن تعذّرت بقيت الأوراد بأرقام صفحاتها
  const loadBooks = () => (books ||= Promise.all([12836, 9820, 31457].map((id) => fetch(`books/sh${id}.json`).then((r) => r.json()).catch(() => null))).then((l) => {
    for (const b of l.filter(Boolean)) for (const r of Object.values(rooms)) {
      if (r.book.shamela.id !== b.id) continue;
      Object.assign(r.book.shamela, { pageMode: b.pageMode, map: b.map });
      const top = b.toc.filter((c) => (c[2] || 1) === 1);
      for (const d of r.schedule) d.label = top.find((c) => c[1] >= d.from && c[1] <= d.to)?.[0] || top.filter((c) => c[1] < d.from).pop()?.[0] || "";
    }
  }));

  const plan = (start, first, last, per) => { const out = []; for (let p = first, i = start; p <= last; p += per, i++) out.push({ date: day(i), from: p, to: Math.min(last, p + per - 1), label: "" }); return out; };
  const room = (code, x) => ({ code, admins: [], banned: [], locked: false, cover: null, createdAt: at(-12), updatedAt: at(-1), description: "", plan: { weekdays: [0, 1, 2, 3, 4, 5, 6], holidays: [] }, ...x });
  const member = (username, displayName, sched, done, x = {}) => ({ username, displayName, joinedAt: S.fromISO(sched[0].date).getTime() - 864e5, done: done.map((i) => sched[i]?.date).filter(Boolean).sort(), updatedAt: at(-1), finishedAt: null, notesCount: 0, ...x });
  const upto = (n, ...skip) => Array.from({ length: n }, (_, i) => i).filter((i) => !skip.includes(i));

  function build() {
    if (built === S.todayISO()) return;
    built = S.todayISO();
    books = null;
    /* غرفة يقرأ فيها مع رفقته: أتمّ ورد اليوم فظهرت له وقفة الورد */
    const meet = at(((4 - S.fromISO(day(0)).getDay() + 7) % 7) || 7) - 6e5; // الخميس القادم مساءً
    const g = plan(-8, 46, 115, 4), T0 = 8;
    rooms[SHOW.group] = room(SHOW.group, { name: "حلقة الأربعين", owner: "abu-omar", description: "نقرأ أربع صفحات كل يوم، ونتدارس ما قرأنا مساء كل خميس.", book: { title: "الأربعون النووية", author: "النووي", shamela: { id: 12836 } }, schedule: g });
    members[SHOW.group] = [
      member("abu-omar", "أبو عمر", g, upto(T0 + 1), { notesCount: 1 }),
      member(ME, NAME, g, upto(T0 + 1), { notesCount: 1 }),
      member("khalid", "خالد", g, upto(T0 + 1), { notesCount: 2 }),
      member("yousef", "يوسف", g, upto(T0 + 1, 5), { notesCount: 1 }),
      member("majed", "ماجد", g, upto(T0)),
      member("rayan", "ريان", g, upto(T0 - 1), { notesCount: 1 }),
    ];
    const N = (code, list) => list.map(([id, u, i, text, x = {}]) => { const d = rooms[code].schedule[i], m = members[code].find((y) => y.username === u); return { id, username: u, displayName: m.displayName, date: d.date, from: d.from, to: d.to, text, createdAt: S.fromISO(d.date).getTime() + (x.h || 20) * 36e5, shared: false, likes: [], ...x }; }).sort((a, b) => b.createdAt - a.createdAt);
    notes[SHOW.group] = N(SHOW.group, [
      ["s1", "abu-omar", T0, "ما المعنى الذي تودّ أن تعمل به من هذا الورد؟", { kind: "q", h: 6 }],
      ["s2", "khalid", T0, "سأختار أدبًا واحدًا من ورد اليوم وأعمل به هذا الأسبوع.", { re: "s1", h: 7, likes: ["yousef", "abu-omar"] }],
      ["s3", "yousef", T0, "كتبت الورد بخطي بعد القراءة، فثبت معي أكثر.", { re: "s1", h: 8, likes: ["khalid"] }],
      ["s4", ME, 6, "القراءة بعد الفجر أهدأ لي من آخر الليل.", { likes: ["khalid", "rayan"] }],
      ["s5", "khalid", 5, "القليل كل يوم أثبت معي من جلسة طويلة ثم انقطاع.", { likes: ["majed", "yousef", "abu-omar"] }],
      ["s6", "rayan", 4, "أعجبني أن أوراد الأسبوع قصيرة، فلحقت بها رغم الاختبارات."],
      ["s7", "abu-omar", T0, "مدارسة ورد الأسبوع", { kind: "meet", at: meet, mins: 60, place: "مجلس أبي عمر", link: "" }],
      ...["abu-omar", "khalid", "yousef"].map((u, i) => [`s8${i}`, u, T0, "", { kind: "rsvp", re: "s7", v: 1 }]),
    ]);
    /* غرفة يشرف عليها: ما يراه المشرف من حال غرفته */
    const l = plan(-11, 1, 180, 6), T1 = 11, ws = day(-S.fromISO(day(0)).getDay());
    rooms[SHOW.lead] = room(SHOW.lead, { name: "مجلس السيرة", owner: ME, description: "ست صفحات كل يوم، ولقاء أسبوعي نلخّص فيه ما قرأنا.", book: { title: "الرحيق المختوم", author: "صفي الرحمن المباركفوري", shamela: { id: 9820 } }, schedule: l, duties: { roles: ["إدارة اللقاء", "القراءة", "التلخيص"], weeks: { [ws]: { "إدارة اللقاء": ME, "القراءة": "salman", "التلخيص": "anas" } } } });
    members[SHOW.lead] = [
      member(ME, NAME, l, upto(T1)), member("salman", "سلمان", l, upto(T1 + 1), { notesCount: 1 }), member("anas", "أنس", l, upto(T1 + 1), { notesCount: 1 }),
      member("hamad", "حمد", l, upto(T1)), member("fahd", "فهد", l, upto(T1 - 2)), member("badr", "بدر", l, upto(T1, 4, 5, 9)),
    ];
    notes[SHOW.lead] = N(SHOW.lead, [
      ["m1", ME, T1, "لو لخّصت ورد اليوم في سطر واحد، ماذا تكتب؟", { kind: "q", h: 6 }],
      ["m2", "salman", T1, "رسمت خريطة صغيرة للأماكن، فصار الترتيب أوضح.", { re: "m1", h: 8, likes: ["anas"] }],
      ["m4", ME, T1, "ماذا نقرأ بعد هذا الكتاب؟", { kind: "poll", opts: ["مختصر زاد المعاد", "الأربعون النووية", "صيد الخاطر"], until: day(3) }],
      ...[["salman", 0], ["anas", 2], ["hamad", 0], ["fahd", 0], [ME, 0]].map(([u, v], i) => [`m5${i}`, u, T1, "", { kind: "vote", re: "m4", v }]),
      ["m3", "anas", 9, "ملخص اللقاء الماضي عندي، أقرؤه عليكم في أول المجلس.", { likes: ["salman", "hamad"] }],
    ]);
    /* قراءة لنفسه، وورد اليوم فيها ينتظره */
    const z = plan(-6, 6, 125, 5);
    rooms[SHOW.solo] = room(SHOW.solo, { name: "مختصر زاد المعاد", owner: ME, private: true, book: { title: "مختصر زاد المعاد", author: "محمد بن عبدالوهاب", shamela: { id: 31457 } }, schedule: z });
    members[SHOW.solo] = [member(ME, NAME, z, upto(6))];
    notes[SHOW.solo] = [];
    track = buildTrack();
  }

  // ستة أسابيع من العادات، وأهداف بأنواعها، وتحدي التسعين في مرحلته الثانية
  function buildTrack() {
    const D0 = -44, all = Array.from({ length: -D0 }, (_, i) => i), log = (skip, half = []) => Object.fromEntries(all.filter((i) => !skip(i)).map((i) => [day(D0 + i), half.includes(i) ? 0.5 : 1]));
    const base = { created: day(D0), freq: "daily", wdays: [0, 1, 2, 3, 4, 5, 6], times: 1, mini: "", slot: "day", qty: null, goalId: null, remind: "" };
    const P = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
    const part = all.filter((i) => i % 13 === 6);
    const habits = [
      { ...base, id: "h1", tpl: "adhkar-am", name: "أذكار الصباح", icon: "dhikram", slot: "am", mini: "آية الكرسي والمعوذات", log: { ...log((i) => i % 12 === 5), [day(0)]: 1 } },
      { ...base, id: "h2", tpl: "hifz", name: "حفظ وجه", icon: "hifz", slot: "am", mini: "خمس آيات", goalId: "g1", log: { ...log((i) => i % 7 === 3, [8, 22, 36]), [day(0)]: 1 } },
      { ...base, id: "h3", tpl: "salah", name: "الصلاة في وقتها", icon: "salah", parts: P, all: true, pt: { ...Object.fromEntries(part.map((i) => [day(D0 + i), 30])), [day(0)]: 3 }, log: log((i) => part.includes(i)) },
      { ...base, id: "h4", tpl: "water", name: "شرب الماء", icon: "water", qty: { n: 8, unit: "أكواب" }, cnt: { [day(0)]: 5 }, log: { ...log((i) => i % 5 === 1), [day(0)]: 0.5 } },
      { ...base, id: "h5", tpl: "walk", name: "المشي", icon: "shoe", qty: { n: 20, unit: "دقيقة" }, mini: "عشر دقائق", log: log((i) => i % 4 === 2) },
      { ...base, id: "h6", tpl: "witr", name: "صلاة الوتر", icon: "witr", slot: "pm", mini: "ركعة واحدة", remind: "21:30", log: log((i) => i % 10 === 4) },
      { ...base, id: "h7", tpl: "rahim", name: "صلة رحم", icon: "rahim", freq: "weekly", times: 2, log: Object.fromEntries([-1, -5, -9, -12, -17, -24, -31].map((n) => [day(n), 1])) },
    ];
    const goals = [
      { id: "g1", created: day(-40), done: false, title: "حفظ أربعين وجهاً", why: "أن أراجع حفظي في الصلاة", term: "short", due: "", steps: [], link: { type: "habit", id: "h2", n: 40 } },
      { id: "g2", created: day(-8), done: false, title: "ختم الأربعين النووية", why: "أن أعمل بحديث منها كل أسبوع", term: "short", due: "", steps: [], link: { type: "room", code: SHOW.group, pct: 0, book: "الأربعون النووية" } },
      { id: "g3", created: day(-30), done: false, title: "سماع شرح كتاب", why: "", term: "mid", due: "", steps: [], link: { type: "num", n: 24, unit: "درساً", v: 15 } },
      { id: "g4", created: day(-20), done: false, title: "مكتبة صغيرة في البيت", why: "ركن يجمع الأسرة على القراءة", term: "mid", due: "", link: null, steps: [{ id: "s1", t: "اختيار الركن", done: true }, { id: "s2", t: "رف وإضاءة هادئة", done: true }, { id: "s3", t: "عشرة كتب للبداية", done: false }] },
    ];
    const days = { [day(-19)]: { rest: true }, [day(0)]: { top: "مراجعة وجه الأمس قبل العشاء", tasks: [{ id: "k1", t: "ترتيب المكتب", done: true }, { id: "k2", t: "الاتصال بالجد", done: false }] } };
    // جلسات تركيز متفرقة، ينبت منها اللوز في بستانه
    for (const [n, m, t] of [[-26, 25, "مذاكرة"], [-20, 45, "تلخيص درس"], [-15, 25, "مذاكرة"], [-9, 15, "ترتيب المكتبة"], [-6, 45, "مذاكرة"], [-3, 25, "كتابة بحث"], [-1, 25, "مذاكرة"], [0, 25, "تلخيص درس"]]) (days[day(n)] ||= {}).foc = [{ id: `f${-n}`, m, n: t }];
    const sess = { [SHOW.solo]: [-6, -5, -4, -3, -2, -1].map((n) => ({ d: day(n), s: 540 + ((n * n) % 5) * 45, p: 5 })) };
    return { v: 1, rev: 1, created: day(D0), settings: { grace: 2, minRatio: 0.5, linkReading: true, readKeeps: true }, days, habits, goals, challenge: { title: "تحدي التسعين يوماً", start: day(-38), habitIds: ["h3"] }, quotes: [], fav: [], hideQ: [], seen: { msM: 999, lastCur: 0 }, sess };
  }

  const summaries = () => (build(), [SHOW.group, SHOW.lead, SHOW.solo].map((c) => roomSummary(rooms[c], members[c].find((m) => m.username === ME), members[c].length)));
  const copy = (v) => JSON.parse(JSON.stringify(v));

  // يجيب عن طلبات القراءة بشكل الخادم نفسه، ويردّ كل كتابة
  async function call(path, method = "GET") {
    build();
    if (method !== "GET") throw Object.assign(new Error("سجّل حسابك ليُحفظ ما تفعله"), { status: 0 });
    await loadBooks();
    const [a, b, c] = path.split("?")[0].split("/");
    if (a === "me") return { user, rooms: summaries(), mustChange: false, isSiteAdmin: false };
    if (a === "rooms" && rooms[b]) {
      if (c === "notes") return { notes: copy(notes[b]) };
      const r = copy(rooms[b]), own = r.owner === ME;
      return { room: { ...r, coverV: null }, me: { username: ME, isOwner: own, isAdmin: own, isSiteAdmin: false, isMember: true, isCreator: own }, members: copy(members[b]) };
    }
    if (a === "push") return { exists: false, enabled: false, readOn: false, hour: 20, devices: 0, available: false };
    throw Object.assign(new Error("سجّل حسابك لتكمل"), { status: 404 });
  }
  return { user, call, summaries, has: (code) => Object.values(SHOW).includes(String(code || "").toUpperCase()), get track() { build(); return track; } };
}
