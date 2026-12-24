// يضع الأبيات والأقوال وقواعد التذكير في Code.gs. شغّله بعد كل تعديل على النصوص أو القواعد: node --experimental-default-type=module reminders/apps-script/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { BANK } from "../../public/content.js";
const here = new URL("./", import.meta.url);
const q = BANK.map(({ id, topic, kind, ctx, t, v, by }) => ({ id, topic, kind, ctx, t, v, by }));
const rules = readFileSync(new URL("../../public/notify-rules.js", here), "utf8").replace(/^export /gm, "");
writeFileSync(new URL("Code.gs", here), readFileSync(new URL("Code.template.gs", here), "utf8").replace("/*QUOTES*/[]", () => "[\n" + q.map((x) => "  " + JSON.stringify(x)).join(",\n") + ",\n]").replace("/*RULES*/", () => rules));
console.log(`${q.length} نصاً`);
