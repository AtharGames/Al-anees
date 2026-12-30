// حساب البستان: المراحل، والمواضع، وحلقات الغابة، ووجود صورة لكل نبتة
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
const strip = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8");
const mod = (s) => import("data:text/javascript;base64," + Buffer.from(s).toString("base64"));
const { MAP } = await mod(strip("garden-map.js"));
const G = await mod(strip("garden.js").replace(/^import .*art\.js.*$/m, "const ic = () => '';").replace(/^import .*garden-map.*$/m, "const MAP = {};"));
const { HABIT_TEMPLATES } = await mod(strip("track-content.js").replace(/^import .*$/m, "const BANK = [], TOPICS = {};"));

test("لكل نبتة ومرحلة وحوض ومعلم صورة في اللوحين", () => {
  const need = ["seed", "sprout", "t_sand", "t_soil", "t_grass", "t_green", "t_rest", ...G.MARKS.map((m) => m.k), ...Object.keys(G.SPECIES).flatMap((s) => [2, 3, 4].map((n) => `${s}-${n}`))];
  for (const k of ["big", "small"]) for (const n of need) {
    const s = MAP[k].s[n];
    assert.ok(s, `${k}: ${n}`);
    assert.ok(s[0] >= 0 && s[1] >= 0 && s[0] + s[2] <= MAP[k].w && s[1] + s[3] <= MAP[k].h, `${k}: ${n} داخل اللوح`);
  }
  assert.ok(statSync(new URL("../public/garden/small.webp", import.meta.url)).size < 260e3 && statSync(new URL("../public/garden/big.webp", import.meta.url)).size < 900e3, "حجم اللوحين");
});
test("كل عادة جاهزة لها نبتة، والصلاة نخلة والأذكار ياسمينة", () => {
  for (const h of HABIT_TEMPLATES) assert.ok(G.SPECIES[G.speciesOf(h.icon)], h.name);
  const sp = (k) => G.speciesOf(HABIT_TEMPLATES.find((h) => h.key === k).icon);
  assert.deepEqual(["salah", "masjid", "witr", "wird", "adhkar-am", "read", "parents", "water"].map(sp), ["nakhla", "nakhla", "nakhla", "zaytun", "yasmin", "sidr", "rumman", "laymun"]);
  assert.equal(G.speciesOf(undefined), "talh");
});
test("المرحلة لا تنقص بزيادة الإنجاز، ولا تثمر إلا في يوم مكتمل", () => {
  for (const full of [false, true]) { let last = -1; for (let p = 0; p <= 1.0001; p += 0.05) { const s = G.stageOf(Math.min(1, p), full); assert.ok(s >= last); last = s; } }
  assert.equal(G.stageOf(1), 3); assert.equal(G.stageOf(1, true), 4); assert.equal(G.stageOf(0.5), 2); assert.equal(G.stageOf(0, true), 0);
  let last = -1; for (let f = 0; f <= 1; f += 0.01) { const [s, z] = G.growth(f); assert.ok(s >= last && z > 0.8 && z <= 1); last = s; }
  assert.equal(G.growth(0.999)[0], 3); assert.equal(G.growth(1)[0], 4);
});
test("مواضع الحوض: داخله، بلا تطابق، ومن الخلف إلى الأمام", () => {
  for (let n = 0; n <= 20; n++) {
    const items = Array.from({ length: n }, (_, i) => ({ k: "k" + i, sp: Object.keys(G.SPECIES)[i % 9], p: (i % 5) / 4 })), l = G.arrange(items);
    assert.equal(l.length, Math.min(n, G.PLOT_MAX));
    assert.equal(new Set(l.map((x) => `${x.x},${x.y}`)).size, l.length);
    for (const [i, x] of l.entries()) { assert.ok(Math.abs(x.x) <= 1.2 && Math.abs(x.y) <= 1.2); if (i) assert.ok(x.x - x.y >= l[i - 1].x - l[i - 1].y - 0.21, `${n}: ترتيب العمق عند ${i}`); }
  }
});
test("ترتيب الحوض ثابت مهما نما نباته", () => {
  const mk = (ps) => ps.map((p, i) => ({ k: "h" + i, sp: ["nakhla", "yasmin", "sidr", "laymun", "nakhla", "zaytun"][i], p }));
  const pos = (l) => Object.fromEntries(G.arrange(l).map((x) => [x.k, [x.x, x.y]]));
  assert.deepEqual(pos(mk([0, 0, 0, 0, 0, 0])), pos(mk([1, 0.5, 0, 1, 0.2, 1])));
});
test("حلقات الغابة لا تتكرر، ومتراصة حول المركز", () => {
  const s = G.spiral(400);
  assert.equal(new Set(s.map(String)).size, 400);
  assert.ok(s.every(([x, y]) => Math.abs(x) <= 11 && Math.abs(y) <= 11));
  assert.deepEqual(G.spiral(0), []); assert.deepEqual(G.spiral(1), [[0, 0]]);
});
test("العدد مع المعدود", () => {
  const w = G.SPECIES.nakhla.n;
  assert.deepEqual([1, 2, 3, 10, 11, 100, 103].map((n) => G.count(n, w).replace("\u00a0", " ")), ["نخلة", "نخلتان", "3 نخلات", "10 نخلات", "11 نخلة", "100 نخلة", "103 نخلات"]);
});
