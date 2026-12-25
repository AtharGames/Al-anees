// محرك التقسيم الذكي: يوزّع الصفحات على أيام القراءة مع مراعاة الإجازات وحدود الفصول

export const pad = (n) => String(n).padStart(2, "0");
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (s) => {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const todayISO = () => toISO(new Date());
export const addDays = (s, n) => {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const daysBetween = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 864e5);

function holidayFor(dateISO, holidays) {
  for (const h of holidays || []) {
    if (h.from && h.to && dateISO >= h.from && dateISO <= h.to) return h;
    if (h.from && !h.to && dateISO === h.from) return h;
  }
  return null;
}

/** هل هذا التاريخ يوم قراءة؟ */
export function isReadingDay(dateISO, plan) {
  const h = holidayFor(dateISO, plan.holidays);
  if (h) return !!h.read;
  return (plan.weekdays || []).includes(fromISO(dateISO).getDay());
}

/** يولّد تواريخ القراءة حسب طريقة التحديد */
export function readingDates(plan) {
  const total = Math.max(0, (+plan.endPage || 0) - (+plan.startPage || 0) + 1);
  const start = plan.startDate || todayISO();
  const dates = [];
  let target = Infinity;
  let endDate = null;
  if (plan.mode === "days") target = Math.max(1, Math.floor(+plan.days || 0));
  else if (plan.mode === "ppd") target = Math.max(1, Math.ceil(total / Math.max(1, +plan.ppd || 1)));
  else endDate = plan.endDate;

  if (plan.mode === "endDate" && (!endDate || endDate < start)) return [];
  let cur = start;
  for (let guard = 0; guard < 4000 && dates.length < 1500; guard++) {
    if (endDate && cur > endDate) break;
    if (dates.length >= target) break;
    if (isReadingDay(cur, plan)) dates.push(cur);
    cur = addDays(cur, 1);
  }
  return dates;
}

/** الفصول داخل نطاق القراءة مرتبة */
export function chaptersInRange(plan) {
  const s = +plan.startPage,
    e = +plan.endPage;
  const lvl = plan.chapterLevel === "all" ? 2 : 1;
  return (plan.chapters || [])
    .filter((c) => c && c.page >= s && c.page <= e && (c.level || 1) <= lvl)
    .sort((a, b) => a.page - b.page);
}

/**
 * يبني الجدول: [{date, from, to, label}]
 * returns { schedule, warnings[] }
 */
export function buildSchedule(plan) {
  const warnings = [];
  const s = Math.floor(+plan.startPage),
    e = Math.floor(+plan.endPage);
  if (!(s > 0 && e >= s)) return { schedule: [], warnings: ["حدّد أول صفحة وآخر صفحة بشكل صحيح"] };
  const total = e - s + 1;
  let dates = readingDates(plan);
  if (!dates.length) return { schedule: [], warnings: ["لا توجد أيام قراءة في المدة المحددة — راجع الأيام والإجازات"] };
  if (dates.length > total) {
    warnings.push(`عدد الأيام (${dates.length}) أكثر من عدد الصفحات، فجُعل لكل يوم صفحة واحدة على الأقل وانتهى الجدول مبكراً`);
    dates = dates.slice(0, total);
  }
  const N = dates.length;
  const chapters = plan.useChapters ? chaptersInRange(plan) : [];
  // نقاط القطع الممكنة عند نهاية الصفحة التي تسبق بداية كل فصل
  const cuts = [...new Set(chapters.map((c) => c.page - 1).filter((p) => p >= s && p < e))].sort((a, b) => a - b);
  const per = total / N;
  const tolerance = plan.chapterStrength === "strong" ? per * 0.8 : per * 0.4;

  const ends = [];
  let prev = s - 1;
  for (let i = 1; i < N; i++) {
    const ideal = s - 1 + Math.round((total * i) / N);
    const minEnd = prev + 1;
    const maxEnd = e - (N - i); // يترك صفحة على الأقل لكل يوم باقٍ
    let chosen = Math.min(Math.max(ideal, minEnd), maxEnd);
    if (cuts.length) {
      let best = null;
      for (const c of cuts) {
        if (c < minEnd || c > maxEnd) continue;
        const dist = Math.abs(c - ideal);
        if (dist <= tolerance && (best === null || dist < Math.abs(best - ideal))) best = c;
      }
      if (best !== null) chosen = best;
    }
    ends.push(chosen);
    prev = chosen;
  }
  ends.push(e);

  const schedule = [];
  let from = s;
  for (let i = 0; i < N; i++) {
    const to = ends[i];
    schedule.push({ date: dates[i], from, to, label: labelFor(from, to, chapters, plan) });
    from = to + 1;
  }
  return { schedule, warnings };
}

function labelFor(from, to, chapters, plan) {
  if (!chapters.length) return "";
  const starting = chapters.filter((c) => c.page >= from && c.page <= to);
  if (starting.length) {
    const names = starting.slice(0, 2).map((c) => c.title);
    const more = starting.length > 2 ? ` (+${starting.length - 2})` : "";
    // إن بدأ اليوم في منتصف فصل سابق
    const cont = starting[0].page > from ? chapters.filter((c) => c.page < from).pop() : null;
    return (cont ? `تتمة ${cont.title} • ` : "") + names.join(" • ") + more;
  }
  const current = chapters.filter((c) => c.page <= from).pop();
  return current ? `تتمة: ${current.title}` : "";
}

/** تحليل فهرس ملصوق نصاً: كل سطر "العنوان .... رقم الصفحة" */
export function parseTocText(text) {
  const toW = (x) => x.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0);
  const out = [];
  for (let line of String(text || "").split(/\r?\n/)) {
    line = toW(line).trim();
    if (!line) continue;
    let title, page;
    const tail = line.match(/^(.*?)[\s.\-–—_…:]*(\d{1,4})\s*$/);
    const head = line.match(/^(\d{1,4})[\s.\-–—_…:]+(.+)$/);
    if (tail && tail[1].trim()) {
      title = tail[1];
      page = +tail[2];
    } else if (head) {
      page = +head[1];
      title = head[2];
    } else continue;
    title = title.replace(/[.\-–—_…:\s]+$/g, "").replace(/^[.\-–—_…:\s]+/g, "").trim();
    if (title && page > 0) out.push({ title: title.slice(0, 160), page, level: 1 });
  }
  return out;
}

/** أول يوم يُطالَب فيه العضو: يوم انضمامه. وإن كان الجدول كله قبل انضمامه فلا شيء متأخر عليه */
export const sinceOf = (member) => (member?.joinedAt ? toISO(new Date(member.joinedAt)) : "");
/** الأوراد المتأخرة فعلاً (بعد الانضمام)، والأوراد السابقة للانضمام التي لم تُعلَّم */
export function overdue(schedule, done, since = "", today = todayISO()) {
  const set = new Set(done || []);
  const open = schedule.filter((d) => d.date < today && !set.has(d.date));
  return { late: open.filter((d) => d.date >= since), prior: open.filter((d) => d.date < since) };
}

/** إحصاءات عضو */
export function memberStats(schedule, done, today = todayISO(), since = "") {
  const doneSet = new Set(done || []);
  const total = schedule.reduce((a, d) => a + d.to - d.from + 1, 0);
  let donePages = 0,
    doneDays = 0,
    behind = 0,
    dueDays = 0;
  for (const d of schedule) {
    const isDone = doneSet.has(d.date);
    if (isDone) {
      donePages += d.to - d.from + 1;
      doneDays++;
    }
    if (d.date <= today && d.date >= since) dueDays++;
    if (d.date < today && d.date >= since && !isDone) behind++;
  }
  // سلسلة الإنجاز المتتالية حتى اليوم
  let streak = 0;
  const past = schedule.filter((d) => d.date <= today);
  for (let i = past.length - 1; i >= 0; i--) {
    if (doneSet.has(past[i].date)) streak++;
    else if (past[i].date === today) continue;
    else break;
  }
  // أطول سلسلة متتالية من الأوراد المنجزة
  let bestStreak = 0,
    run = 0;
  for (const d of schedule) {
    if (doneSet.has(d.date)) bestStreak = Math.max(bestStreak, ++run);
    else run = 0;
  }
  return {
    bestStreak,
    total,
    donePages,
    doneDays,
    days: schedule.length,
    behind,
    dueDays,
    streak,
    percent: !total ? 0 : donePages >= total ? 100 : Math.min(99, Math.round((donePages / total) * 100)),
  };
}

/* ============ التأجيل ============ */
/** تواريخ n من الأوراد من يوم معيّن بأيام القراءة وإجازاتها، دون أيام سبق أن سُجّل فيها ورد */
export function resumeDates(n, plan, start, taken = new Set()) {
  const p = plan?.weekdays?.length ? plan : { ...plan, weekdays: [0, 1, 2, 3, 4, 5, 6] }, out = [];
  for (let d = start, i = 0; out.length < n && i < 9000; i++, d = addDays(d, 1)) if (isReadingDay(d, p) && !taken.has(d)) out.push(d);
  return out;
}

/* ============ خطة اللحاق ============ */
/** يوزّع الأوراد السابقة بالترتيب على n يوماً، والأيام الأولى أخف أو مساوية */
export function spread(list, n) {
  const k = list.length, m = Math.min(Math.max(1, n), k);
  return Array.from({ length: m }, (_, i) => list.slice(Math.floor((i * k) / m), Math.floor(((i + 1) * k) / m)));
}
/** نصيب اليوم من الخطة: يُحسب مرة في اليوم من الباقي فعلاً. ومن فاته يوم امتدت خطته ولم يثقل نصيبه */
export function planDay(plan, late, today = todayISO()) {
  if (plan.day?.d === today) return plan;
  const left = Math.max(1, daysBetween(today, plan.end) + 1, Math.ceil(late.length / (plan.per || 1)));
  const items = late.length ? spread(late, left)[0].map(({ date, from, to }) => ({ date, from, to })) : [];
  return { ...plan, end: addDays(today, left - 1), day: { d: today, items } };
}
