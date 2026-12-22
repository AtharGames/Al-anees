// يضع الأبيات والأقوال القصيرة بمصادرها في Code.gs. شغّله بعد كل تعديل على النصوص: node reminders/apps-script/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { TQ } from "../../public/track-content.js";
const here = new URL("./", import.meta.url);
const q = TQ.filter((x) => x.ctx?.includes("start") && (x.v ? x.v.length === 1 : x.t.length <= 110)).map((x) => `${x.t || x.v[0].join(" … ")}${x.by ? ` (${x.by})` : ""}`);
writeFileSync(new URL("Code.gs", here), readFileSync(new URL("Code.template.gs", here), "utf8").replace("/*QUOTES*/[]", () => JSON.stringify(q, null, 2)));
console.log(`${q.length} نصاً`);
