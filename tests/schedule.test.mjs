// اختبار حساب الأوراد: node --test tests/schedule.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../public/schedule.js";

const ALL = [0, 1, 2, 3, 4, 5, 6];
const base = { mode: "days", days: 10, startPage: 1, endPage: 100, startDate: "2026-12-01", weekdays: ALL, holidays: [] };
const pages = (sc) => sc.reduce((a, d) => a + d.to - d.from + 1, 0);
const joined = (sc) => sc.every((d, i) => d.to >= d.from && (!i || d.from === sc[i - 1].to + 1));

test("التقسيم يغطي كل الصفحات بلا فجوة ولا تكرار", () => {
  for (const [endPage, days] of [[100, 10], [101, 10], [7, 3], [612, 45], [1, 1]]) {
    const { schedule } = S.buildSchedule({ ...base, endPage, days });
    assert.equal(schedule.length, Math.min(days, endPage));
    assert.equal(schedule[0].from, 1);
    assert.equal(schedule.at(-1).to, endPage);
    assert.equal(pages(schedule), endPage);
    assert.ok(joined(schedule));
  }
});

test("لا ورد في الإجازة ولا في يوم خارج أيام القراءة", () => {
  const { schedule } = S.buildSchedule({ ...base, weekdays: [0, 1, 2, 3, 4], holidays: [{ from: "2026-12-06", to: "2026-12-08" }] });
  assert.equal(schedule.length, 10);
  for (const d of schedule) {
    assert.ok(![5, 6].includes(S.fromISO(d.date).getDay()), d.date);
    assert.ok(d.date < "2026-12-06" || d.date > "2026-12-08", d.date);
  }
});

test("أيام أكثر من الصفحات: صفحة لكل يوم مع تنبيه", () => {
  const { schedule, warnings } = S.buildSchedule({ ...base, endPage: 4, days: 10 });
  assert.equal(schedule.length, 4);
  assert.equal(warnings.length, 1);
});

test("مدخلات خاطئة لا تكسر الحساب", () => {
  for (const x of [{ startPage: 0 }, { startPage: 50, endPage: 10 }, { weekdays: [] }]) {
    const { schedule, warnings } = S.buildSchedule({ ...base, ...x });
    assert.equal(schedule.length, 0);
    assert.ok(warnings.length);
  }
});

test("التقسيم مع حدود الفصول يبقى متصلاً", () => {
  const chapters = [1, 13, 28, 41, 66, 90].map((page, i) => ({ title: `فصل ${i + 1}`, page, level: 1 }));
  const { schedule } = S.buildSchedule({ ...base, useChapters: true, chapters });
  assert.equal(pages(schedule), 100);
  assert.ok(joined(schedule));
  assert.ok(schedule.every((d) => d.label));
});

test("العضو الجديد لا يُحسب عليه ما قبل انضمامه", () => {
  const { schedule } = S.buildSchedule(base);
  const { late, prior } = S.overdue(schedule, ["2026-12-05"], "2026-12-04", "2026-12-07");
  assert.deepEqual(late.map((d) => d.date), ["2026-12-04", "2026-12-06"]);
  assert.equal(prior.length, 3);
});

test("السلسلة لا تنكسر بورد اليوم الذي لم يُقرأ بعد", () => {
  const { schedule } = S.buildSchedule(base);
  const done = ["2026-12-01", "2026-12-02", "2026-12-03"];
  assert.equal(S.memberStats(schedule, done, "2026-12-04").streak, 3);
  assert.equal(S.memberStats(schedule, done, "2026-12-05").streak, 0);
  assert.equal(S.memberStats(schedule, schedule.map((d) => d.date), "2026-12-10").percent, 100);
});

test("خطة اللحاق توزّع كل المتأخر ولا تُسقط منه شيئاً", () => {
  const list = Array.from({ length: 7 }, (_, i) => i);
  for (const n of [1, 2, 3, 7, 20]) assert.deepEqual(S.spread(list, n).flat(), list);
});

test("الاستئناف بعد التأجيل يحترم أيام الخطة والأيام المأخوذة", () => {
  const out = S.resumeDates(5, { ...base, weekdays: [0, 2, 4] }, "2026-12-20", new Set(["2026-12-22"]));
  assert.equal(new Set(out).size, 5);
  assert.ok(!out.includes("2026-12-22"));
  assert.ok(out.every((d) => [0, 2, 4].includes(S.fromISO(d).getDay())));
});

test("قراءة الفهرس الملصوق بالأرقام العربية وغيرها", () => {
  const t = S.parseTocText("المقدمة ........ ٥\nباب النية 12\n٣٠ - باب الصبر\nسطر بلا رقم");
  assert.deepEqual(t.map((x) => [x.title, x.page]), [["المقدمة", 5], ["باب النية", 12], ["باب الصبر", 30]]);
});
