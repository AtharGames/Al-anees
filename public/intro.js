// الشرح المتحرك: مشاهد قصيرة مرسومة تشرح فكرة الموقع عند أول دخول، وفكرة المتابعة عند أول فتح لها
// تتقدم وحدها، وتقف بزر الإيقاف أو باللمس المطوّل، ويمكن تخطيها وإعادتها من الحساب
const T = (x, y, s, size = 15, cls = "", extra = "") => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="${cls}" ${extra}>${s}</text>`;
// مع الصوت يتمدد توقيت المشهد (stretch) ليوافق كلام الراوي: تظهر «من صفحة» حين ينطق بها
let stretch = 1;
const at = (d, more = "") => `style="--d:${+(d * stretch).toFixed(2)}s;${more}"`;
const CHECK = (x, y, r, d, fill = "#1f9d6b") => `<g class="pop" ${at(d)}><circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/><path d="M${x - r * 0.42} ${y + r * 0.02} l${r * 0.3} ${r * 0.32} l${r * 0.56} ${-r * 0.62}" fill="none" stroke="#fff" stroke-width="${r * 0.2}" stroke-linecap="round" stroke-linejoin="round" class="draw" ${at(d + 0.12)}/></g>`;
const spark = (x, y, d) => `<path class="spk" ${at(d)} d="M${x} ${y - 7} l1.8 5.2 l5.2 1.8 l-5.2 1.8 l-1.8 5.2 l-1.8 -5.2 l-5.2 -1.8 l5.2 -1.8 Z" fill="#f0cf85"/>`;
const TAP = (x, y, d) => `<g class="tap" ${at(d)}><circle cx="${x}" cy="${y}" r="17" fill="rgba(255,255,255,.28)" stroke="#fff" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="7" fill="#fff"/></g>`;
const book = (x, y, w, h, c, k = "") => `<g ${k}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${c}"/><rect x="${x + w - 7}" y="${y}" width="7" height="${h}" rx="3" fill="rgba(0,0,0,.22)"/><rect x="${x + 7}" y="${y + 9}" width="${w - 21}" height="${h - 18}" rx="3" fill="none" stroke="#f0cf85" stroke-opacity=".75" stroke-width="1.4"/><path d="M${x + w / 2 - 4} ${y + h / 2 - 7} l3.6 5.4 l-3.6 5.4 l-3.6 -5.4 Z" transform="translate(1 2)" fill="#f0cf85"/></g>`;
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

/* ---------- مشاهد فكرة الموقع ---------- */
const s1 = () => {
  const C = ["#7a2e2e", "#1d524d", "#8a6420", "#2d4a6e", "#55386b"];
  return `<g>${C.map((c, i) => (i === 2 ? "" : `<g class="sink" ${at(1.5)}>${book(26 + i * 60, 64, 48, 72, c, `class="up" ${at(0.1 + i * 0.09)}`)}</g>`)).join("")}
    <g class="lift" ${at(1.35)}>${book(146, 64, 48, 72, C[2], `class="up" ${at(0.28)}`)}</g>${TAP(170, 104, 0.95)}</g>
    <g>${DAYS.map((d, i) => { const x = 286 - i * 58; return `<g class="fly" ${at(2.5 + i * 0.17, `--fx:${170 - x}px;--fy:-108px`)}><rect x="${x - 26}" y="196" width="52" height="64" rx="10" fill="#fffaf0"/><rect x="${x - 26}" y="196" width="52" height="20" rx="10" fill="#f0cf85"/><rect x="${x - 26}" y="206" width="52" height="10" fill="#f0cf85"/>${T(x, 211, d, 10.5, "dk b")}${T(x, 238, `${i * 8 + 1}–${i * 8 + 8}`, 14, "dk b")}${T(x, 252, "صفحات", 9, "mut")}</g>`; }).join("")}</g>`;
};
const s2 = () => `<g class="up" ${at(0.1)}><rect x="46" y="26" width="248" height="238" rx="24" fill="#fffaf0"/>${T(170, 54, "وِرد اليوم", 14, "gold b")}
    <path d="M170 76 C146 66 104 64 74 71 V150 C104 143 146 145 170 156 Z" fill="#fff" stroke="#e7d9b6" stroke-width="1.5"/><path d="M170 76 C194 66 236 64 266 71 V150 C236 143 194 145 170 156 Z" fill="#fff" stroke="#e7d9b6" stroke-width="1.5"/>
    ${T(219, 94, "من صفحة", 9.5, "mut")}${T(121, 94, "إلى صفحة", 9.5, "mut")}<g class="pop" ${at(0.55)}>${T(219, 126, "45", 30, "dk num")}</g><g class="pop" ${at(0.72)}>${T(121, 126, "52", 30, "dk num")}</g>
    <path d="M163 66 H177 V104 L170 97 L163 104 Z" fill="#d9ad52"/><path class="rib" ${at(2.15)} d="M163 66 H177 V166 L170 159 L163 166 Z" fill="#1f9d6b"/>
    <g class="press" ${at(1.85)}><rect x="74" y="188" width="192" height="48" rx="15" fill="#d9ad52"/>${T(170, 218, "أتممتُ وِرد اليوم", 15.5, "dk b")}</g>
    <g class="pop" ${at(2.15)}><rect x="74" y="188" width="192" height="48" rx="15" fill="#1f9d6b"/>${T(160, 218, "تمّ بحمد الله", 15.5, "wh b")}<path class="draw" ${at(2.35)} d="M222 212 l6 6 l11 -12" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g></g>
    ${TAP(170, 214, 1.5)}${spark(60, 180, 2.4)}${spark(284, 176, 2.5)}${spark(292, 250, 2.62)}${spark(48, 246, 2.7)}`;
const s3 = () => {
  const P = [["م", "#1d524d"], ["ع", "#2d4a6e"], ["خ", "#8a6420"], ["ي", "#7a2e2e"], ["س", "#55386b"]];
  return `${P.map(([l, c], i) => { const x = 294 - i * 62, d = 0.15 + i * 0.12, t = 1.1 + i * 0.42; return `<g class="pop" ${at(d)}><circle cx="${x}" cy="86" r="24" fill="${c}" stroke="#f0cf85" stroke-width="2"/>${T(x, 93, l, 19, "gold2 b")}</g>${CHECK(x + 17, 104, 10, t)}<rect class="drop" ${at(t + 0.1, `--fx:${170 - x}px`)} x="${x - 8}" y="114" width="16" height="20" rx="3" fill="#fffaf0"/>`; }).join("")}
    <g class="up" ${at(0.7)}><rect x="30" y="204" width="280" height="20" rx="10" fill="rgba(255,255,255,.14)"/></g>
    <clipPath id="inBar"><rect x="30" y="204" width="280" height="20" rx="10"/></clipPath><g clip-path="url(#inBar)">${[0, 1, 2, 3, 4].map((i) => `<rect class="growx" ${at(1.6 + i * 0.42)} x="${264 - i * 46}" y="204" width="46.5" height="20" fill="#e3b95c"/>`).join("")}</g>
    ${[100, 170, 240].map((x) => `<circle cx="${x}" cy="214" r="3" fill="#0c2a29" opacity=".45"/>`).join("")}<g class="pop" ${at(3.7)}>${T(170, 254, "قرأتم معاً 320 صفحة", 16, "gold2 b")}</g>`;
};
const s4 = () => {
  const X = (i) => 302 - i * 44, D = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
  const move = [[1, 3, 0], [1, 4, 0.16], [2, 5, 0.32], [2, 6, 0.48]];
  return `${D.map((d, i) => `<g class="up" ${at(0.1 + i * 0.06)}><rect x="${X(i) - 19}" y="96" width="38" height="52" rx="11" fill="${i === 0 ? "#fffaf0" : "rgba(255,255,255,.1)"}" ${i === 1 || i === 2 ? 'stroke="#f0cf85" stroke-dasharray="4 4" stroke-width="1.6"' : ""}/>${T(X(i), 168, d, 10.5, "cream")}</g>`).join("")}
    ${CHECK(X(0), 122, 11, 0.8)}
    ${[1, 2].map((i) => `<g class="fadeout" ${at(1.7)}><rect class="pop" ${at(0.85 + i * 0.12)} x="${X(i) - 12}" y="108" width="24" height="28" rx="5" fill="#d9ad52"/></g>`).join("")}
    ${move.map(([a, b, dl]) => `<g class="hop" ${at(1.75 + dl, `--fx:${X(a) - X(b)}px`)}><rect x="${X(b) - 11}" y="114" width="22" height="15" rx="4" fill="#d9ad52"/></g>`).join("")}
    ${[3, 4, 5, 6].map((i, k) => CHECK(X(i), 122, 11, 3.1 + k * 0.16)).join("")}
    ${[1, 2].map((i, k) => CHECK(X(i), 122, 11, 3.7 + k * 0.14, "#b98a2e")).join("")}
    <path class="draw arc" ${at(1.7)} d="M${X(1)} 88 C${X(2)} 40 ${X(4)} 40 ${X(5)} 86" fill="none" stroke="#f0cf85" stroke-width="2" stroke-linecap="round"/>
    <g class="pop" ${at(3.9)}><rect x="98" y="198" width="144" height="36" rx="18" fill="#1f9d6b"/>${T(170, 221, "لحقت بالموعد", 14.5, "wh b")}</g>`;
};
// ودجت الآيفون: ضغطة مطوّلة، فتفسح الأيقونات المكان، وينزل الودجت ثم يمتلئ مع ذكر الورد والعادات
const sWidget = () => {
  const X = [246, 195.3, 144.7, 94], C = ["#2d4a6e", "#7a2e2e", "#3f6b4f", "#8a6420", "#55386b", "#1d6f78", "#6b5a3a"];
  const app = (n) => { const x = X[n % 4] - 18, y = 152 + (n >> 2) * 48; return n === 1 ? `<image href="icons/icon-192.png" x="${x}" y="${y}" width="36" height="36" clip-path="url(#inApp)"/>` : `<rect x="${x}" y="${y}" width="36" height="36" rx="10" fill="${C[n > 1 ? n - 1 : n]}" opacity=".8"/>`; };
  return `<defs><linearGradient id="inWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a6a61"/><stop offset="1" stop-color="#123c39"/></linearGradient><linearGradient id="inFadeG" gradientUnits="userSpaceOnUse" x1="0" y1="196" x2="0" y2="268"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="inPhone" maskUnits="userSpaceOnUse" x="30" y="-10" width="280" height="290"><rect x="30" y="-10" width="280" height="290" fill="url(#inFadeG)"/></mask><clipPath id="inApp"><rect x="${X[1] - 18}" y="152" width="36" height="36" rx="10"/></clipPath></defs>
    <g class="up" ${at(0.1)}><g mask="url(#inPhone)"><rect x="52" y="4" width="236" height="300" rx="38" fill="#0a2322" stroke="#d9ad52" stroke-opacity=".7" stroke-width="2"/><rect x="59" y="11" width="222" height="300" rx="32" fill="url(#inWall)"/><rect x="146" y="20" width="48" height="13" rx="6.5" fill="#0a2322"/>
      <g class="room" ${at(0.95)}>${[0, 1, 2, 3, 4, 5, 6, 7].map(app).join("")}</g></g></g>
    ${TAP(170, 178, 0.45)}
    <g class="pop" ${at(1.2)}><rect x="70" y="44" width="200" height="96" rx="20" fill="#fffaf0"/>
      <circle cx="101" cy="82" r="21" fill="none" stroke="#e8e0cd" stroke-width="6"/><rect x="138" y="53" width="123" height="38" rx="11" fill="#f3ead4"/><rect x="235" y="59" width="19" height="26" rx="3" fill="#8a6420"/><rect x="250.5" y="59" width="3.5" height="26" rx="1.5" fill="rgba(0,0,0,.22)"/><path d="M243 67.5 l3 4.5 l-3 4.5 l-3 -4.5 Z" fill="#f0cf85"/>
      ${["mihrab", "quran", "water"].map((n, i) => `<image href="widget/${n}.png?v=1" x="${231 - i * 46.5}" y="99" width="30" height="30"/>`).join("")}</g>
    <g class="up" ${at(2.4)}>${T(187, 67, "وِرد اليوم", 10.5, "gold b")}${T(187, 84, "45 – 52", 16, "dk b")}</g>
    ${[0, 1].map((i) => CHECK(234 - i * 46.5, 101, 7.5, 2.75 + i * 0.22)).join("")}
    <path class="draw" ${at(2.75, "stroke-dasharray:89;--len:89")} d="M101 61 A21 21 0 1 0 119.4 92.1" fill="none" stroke="#d9ad52" stroke-width="6"/><g class="pop" ${at(3)}>${T(101, 86.5, "67%", 12.5, "dk b")}${T(101, 126, "2 من 3", 10.5, "mut b")}</g>
    ${spark(284, 48, 3.1)}${spark(54, 134, 3.25)}
    <g class="up" ${at(4.3)}><rect x="78" y="232" width="184" height="42" rx="21" fill="#d9ad52"/>${T(158, 258, "صفحة المتابعة", 15, "dk b")}<g fill="none" stroke="#12302e" stroke-width="2.2"><circle cx="232" cy="253" r="9"/><circle cx="232" cy="253" r="4.2"/></g></g>${TAP(232, 253, 5)}`;
};
const s5 = () => `<g class="spin" ${at(0.2)}><rect class="draw" ${at(0.2)} x="102" y="62" width="136" height="136" rx="6" fill="none" stroke="#d9ad52" stroke-width="3"/><path class="draw" ${at(0.38)} d="M170 34 L266 130 L170 226 L74 130 Z" stroke-linejoin="round" fill="none" stroke="#d9ad52" stroke-width="3"/></g>
    <circle class="halo" ${at(1.1)} cx="170" cy="130" r="46" fill="#f0cf85"/><g class="pop" ${at(0.9)}>${book(142, 88, 56, 84, "#8a6420")}</g>${CHECK(198, 172, 15, 1.5)}
    ${[[56, 70], [284, 66], [48, 190], [292, 186], [170, 12]].map(([x, y], i) => spark(x, y, 1.6 + i * 0.12)).join("")}<g class="up" ${at(1.9)}>${T(170, 256, "ختمتَ كتابك", 19, "gold2 b")}</g>`;

/* ---------- مشاهد المتابعة ---------- */
const t1 = () => {
  const P = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
  return `<g class="up" ${at(0.1)}><rect x="20" y="40" width="300" height="112" rx="20" fill="#fffaf0"/>${T(170, 66, "الصلاة في وقتها", 14, "dk b")}${P.map((p, i) => { const x = 286 - i * 58; return `<rect x="${x - 25}" y="80" width="50" height="58" rx="12" fill="#fff" stroke="#e7e0cf"/><circle cx="${x}" cy="102" r="11" fill="none" stroke="#ddd5c1" stroke-width="2"/>${T(x, 129, p, 10.5, "dk b")}`; }).join("")}</g>
    ${P.map((_, i) => CHECK(286 - i * 58, 102, 11.5, 0.9 + i * 0.4)).join("")}
    <g class="up" ${at(0.3)}><rect x="20" y="168" width="300" height="86" rx="20" fill="#fffaf0"/>${T(170, 192, "شرب الماء", 14, "dk b")}${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${292 - i * 35 - 10} 206 h20 l-3 30 h-14 Z" fill="none" stroke="#9db8c9" stroke-width="2" stroke-linejoin="round"/>`).join("")}</g>
    ${[0, 1, 2, 3, 4].map((i) => `<path class="fill" ${at(2.7 + i * 0.2)} d="M${292 - i * 35 - 9} 212 h18 l-2.5 23 h-13 Z" fill="#5aa7d0"/>`).join("")}`;
};
const t2 = () => {
  const X = (i) => 296 - i * 42, D = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
  return `<g class="pop" ${at(0.1)}><path class="flame" d="M170 34 C184 58 206 70 202 98 C199 122 184 134 168 134 C150 134 136 121 136 101 C136 84 148 78 150 62 C158 68 162 74 163 82 C170 70 174 54 170 34 Z" fill="#e9a23b"/><path d="M170 84 C178 96 186 102 183 114 C181 124 175 128 168 128 C160 128 154 122 154 113 C154 103 164 100 170 84 Z" fill="#f7dc9a"/></g>
    ${[1, 2, 3, 4, 5, 6, 7].map((n, i) => `<g class="${i === 6 ? "pop" : "flash"}" ${at(0.7 + i * 0.36)}>${T(170, 170, n, 30, "gold2 num")}</g>`).join("")}
    <path class="draw slow" ${at(0.6)} d="M${X(0)} 208 H${X(6)}" stroke="#d9ad52" stroke-width="4" stroke-linecap="round" fill="none"/>
    ${D.map((d, i) => `<g class="up" ${at(0.1 + i * 0.05)}><rect x="${X(i) - 16}" y="192" width="32" height="32" rx="10" fill="#14403d" stroke="rgba(240,207,133,.35)"/>${T(X(i), 242, d, 10.5, "cream")}</g>`).join("")}
    ${D.map((_, i) => (i === 3 ? `<g class="pop" ${at(0.7 + i * 0.36)}><rect x="${X(i) - 16}" y="192" width="32" height="32" rx="10" fill="url(#inHatch)"/></g>` : `<g class="pop" ${at(0.7 + i * 0.36)}><rect x="${X(i) - 16}" y="192" width="32" height="32" rx="10" fill="#d9ad52"/><path d="M${X(i) - 6} 208 l4.5 4.5 l8 -9" fill="none" stroke="#0c2a29" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`)).join("")}
    <g class="up" ${at(2.2)}>${T(X(3), 270, "يوم سماح", 13, "gold2 b")}<path d="M${X(3)} 256 V248" stroke="#f0cf85" stroke-width="1.6"/></g>
    <defs><pattern id="inHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#7d6a3b"/><rect width="3" height="7" fill="#d9ad52"/></pattern></defs>`;
};
const t3 = () => `<g class="up" ${at(0.1)}><rect x="30" y="30" width="280" height="92" rx="20" fill="#fffaf0"/>${book(238, 44, 44, 62, "#8a6420")}${T(146, 68, "وِرد الأربعين النووية", 14, "dk b")}<circle cx="146" cy="94" r="12" fill="none" stroke="#ddd5c1" stroke-width="2"/></g>${TAP(146, 94, 0.8)}${CHECK(146, 94, 13, 1.35)}
    <path class="draw" ${at(1.7)} d="M170 126 V160" stroke="#f0cf85" stroke-width="3" stroke-linecap="round" fill="none"/><path class="pop" ${at(2)} d="M162 156 L170 166 L178 156" stroke="#f0cf85" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="up" ${at(0.3)}><rect x="30" y="172" width="280" height="92" rx="20" fill="#fffaf0"/>${T(170, 198, "هدفي: ختم الكتاب", 14, "dk b")}<rect x="52" y="212" width="236" height="12" rx="6" fill="#eee6d3"/><rect x="194" y="212" width="94" height="12" rx="6" fill="#d9ad52"/></g>
    <rect class="growx" ${at(2.15)} x="126" y="212" width="74" height="12" rx="6" fill="#1f9d6b"/><g class="up" ${at(2.7)}>${T(170, 248, "بمعدلك تبلغه نحو 28 رجب", 12.5, "mut b")}</g>`;
const t4 = () => {
  const P = [["بداية هادئة", ["وِرد", "أذكار", "قراءة"]], ["طالب علم", ["حفظ", "مراجعة", "درس"]], ["بدن ونفس", ["مشي", "ماء", "نوم"]]];
  return `${[2, 1, 0].map((i) => { const x = 170 - (i - 1) * 100; return `<g class="fan" ${at(0.15 + i * 0.14, `--fx:${170 - x}px;--r:${(1 - i) * -7}deg`)}><rect x="${x - 45}" y="70" width="90" height="140" rx="16" fill="#fffaf0"/>${T(x, 98, P[i][0], 12.5, "dk b")}${P[i][1].map((n, k) => `<rect x="${x - 34}" y="${112 + k * 30}" width="68" height="23" rx="11.5" fill="#f5ecd6"/>${T(x, 128 + k * 30, n, 11, "dk")}`).join("")}</g>`; }).join("")}
    <rect class="pop" ${at(1.7)} x="221" y="66" width="98" height="148" rx="20" fill="none" stroke="#1f9d6b" stroke-width="4"/>${TAP(270, 150, 1.2)}${CHECK(314, 70, 14, 1.85)}${spark(330, 110, 2)}${spark(214, 60, 2.1)}${spark(226, 228, 2.2)}`;
};

// كل مشهد: الرسم، العنوان، السطر، مدته صامتاً، مدة الصوت بالثواني، تمديد الحركة مع الصوت، اسم ملف الصوت إن خالف الترتيب
const STORIES = {
  site: {
    label: "فكرة الأنِيس", key: "introSeen", hello: "تعرّف على الأنِيس", time: "في أقل من دقيقة",
    scenes: [
      [s1, "اختر كتابك، ونقسّمه لك أوراداً", "آلاف الكتب بفهارسها، وكل كتاب موزّع على أيامك.", 6.2, 7.7, 1.95],
      [s2, "وِرد كل يوم أمامك", "تفتح فتجد صفحاتك، وتسجّلها بضغطة واحدة.", 5.2, 9.3, 3.7],
      [s3, "ومع صحبتك أقرب إلى الختم", "غرفة برمز خاص، تجمع صفحاتكم نحو هدف واحد.", 6, 7, 1.6],
      [s4, "فاتك يوم؟ العودة سهلة", "نوزّع ما فاتك على أيام خفيفة، بخطة خاصة بك.", 6, 7.8, 1.55],
      [sWidget, "وِردك على شاشة آيفونك", "أضف ودجت الأنِيس مرة واحدة من صفحة «المتابعة».", 6.6, 9.5, 1.65, "site-widget"],
      [s5, "وِرد بعد وِرد، حتى تختم", "ابدأ اليوم ولو بصفحات قليلة.", 0, 6.4, 1.6, "site-5"],
    ],
  },
  track: {
    label: "فكرة المتابعة", key: "trackIntro", hello: "تعرّف على المتابعة", time: "في نصف دقيقة",
    scenes: [
      [t1, "علّم ما أتممته، خانةً خانة", "الصلوات الخمس وأكواب الماء، لكل واحدة علامتها.", 6, 7.2, 1.8],
      [t2, "سلسلة ترحمك إن تعثّرت", "يوما سماح كل شهر، ومن عاد بعد انقطاع قصير عادت سلسلته.", 6, 7.7, 2.1],
      [t3, "أهداف تتحدث وحدها", "اربط الهدف بكتابك أو بعادتك، ويتقدم معك.", 5.4, 5.8, 1.5],
      [t4, "ابدأ بعادة واحدة صغيرة", "اختر باقة جاهزة، أو أضف عادتك.", 0, 6.7, 1.9],
    ],
  },
};

const COUNT = { 4: "أربعة", 5: "خمسة", 6: "ستة" };
// الودجت للآيفون والآيباد، فلا يُعرض مشهده على أندرويد
const scenesOf = (kind) => STORIES[kind].scenes.filter((s) => s[0] !== sWidget || !/Android/i.test(navigator.userAgent));

const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const SPEAKER = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><g class="v1"><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4"/></g><path class="v0" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`;

export function createIntro({ $, LS, sfx, reducedMotion }) {
  let open = null;
  /* ---------- التعليق الصوتي ---------- */
  // عنصر واحد يُعاد استعماله: المتصفح يسمح له بالكلام بعد أول لمسة، ثم يبقى مسموحاً
  const player = new Audio(), clips = {};
  player.preload = "auto";
  const voiceOn = () => LS.get("introVoice", LS.get("sound", true));
  const clip = (name) => (clips[name] ||= fetch(`audio/${name}.mp3?v=1`).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => URL.createObjectURL(b)).catch(() => { delete clips[name]; return null; }));
  const within = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms, null))]);
  const unlock = () => { player.src = SILENT; player.play().catch(() => {}); };
  const seen = (kind) => !!LS.get(STORIES[kind].key);
  /** يعرض الشرح، ويرجع حين يُغلق. cta نص زر النهاية */
  function show(kind, { cta = "ابدأ", onDone = () => {} } = {}) {
    if (open) return;
    const { label, key, hello, time } = STORIES[kind], scenes = scenesOf(kind), calm = reducedMotion();
    const sound = (k) => clip(scenes[k][6] || `${kind}-${k + 1}`);
    let voice = voiceOn(), seq = 0;
    if (voice) scenes.forEach((_, k) => sound(k));
    LS.set(key, true);
    const el = document.createElement("div"), back = document.activeElement;
    el.className = `intro${calm ? " calm" : ""}`;
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", label);
    el.innerHTML = `<div class="in-top"><div class="in-bars" aria-hidden="true">${scenes.map(() => "<i><b></b></i>").join("")}</div>
        <div class="in-row"><span>${label}</span><div><button type="button" class="in-btn in-voice" data-in="voice" aria-label="صوت الشرح"></button>${calm ? "" : `<button type="button" class="in-btn" data-in="pause" aria-label="إيقاف مؤقت" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path class="p1" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/><path class="p2" d="M8 5l11 7-11 7z"/></svg></button>`}<button type="button" class="in-btn" data-in="skip">تخطَّ</button></div></div></div>
      <div class="in-stage"></div>
      <div class="in-foot"><button type="button" class="btn btn-gold btn-block" data-in="next"></button><button type="button" class="in-btn" data-in="prev">السابق</button></div>`;
    document.body.appendChild(el);
    document.documentElement.classList.add("intro-on");
    let i = -1, timer = 0, left = 0, t0 = 0, paused = false;
    const bars = [...el.querySelectorAll(".in-bars i")], stage = $(".in-stage", el), next = $('[data-in="next"]', el), prev = $('[data-in="prev"]', el);
    const vb = $(".in-voice", el), paintVoice = () => { vb.innerHTML = SPEAKER; vb.classList.toggle("off", !voice); vb.setAttribute("aria-pressed", String(voice)); el.classList.toggle("with-voice", voice); };
    paintVoice();
    // المتصفح لا يسمح بالصوت قبل أول لمسة، فتُعرض بداية فيها زر التشغيل
    function poster() {
      clearTimeout(timer); seq++; i = -1; stretch = 1;
      el.classList.add("hello");
      stage.innerHTML = `<div class="in-scene"><img src="brand/logo.svg" alt="" class="in-mark"><h2>${hello}</h2><p style="--d:.2s">${COUNT[scenes.length]} مشاهد ${time}</p><div class="in-start"><button type="button" class="btn btn-gold btn-block" data-in="start">${SPEAKER} شغّل الشرح بالصوت</button><button type="button" class="in-btn" data-in="mute">بلا صوت</button></div></div>`;
      bars.forEach((b) => (b.className = ""));
    }
    async function speak(n) {
      const me = seq, url = await within(sound(n), 2500);
      if (me !== seq || !voice) return;
      if (!url) return; // تعذّر التحميل: يكمل المشهد صامتاً بمدته
      player.src = url;
      try {
        if (paused) return;
        await player.play();
        if (me !== seq) return;
        if (scenes[n][3]) run((scenes[n][4] - player.currentTime + 0.9) * 1000);
      } catch (e) { if (me === seq && e.name === "NotAllowedError") poster(); }
    }
    const run = (ms) => { clearTimeout(timer); left = ms; t0 = performance.now(); if (ms > 0 && !calm) timer = setTimeout(() => go(i + 1), ms); };
    function go(n) {
      if (n >= scenes.length) return end(true);
      if (n < 0) return;
      i = n;
      seq++;
      player.pause();
      el.classList.remove("hello");
      const [draw, title, sub, quiet, spoken, k] = scenes[i], dur = quiet && voice ? spoken + 0.9 : quiet;
      stretch = voice && !calm ? k : 1;
      el.style.setProperty("--k", stretch);
      const word = (d) => `style="--d:${d}s"`;
      let w = 0;
      stage.innerHTML = `<div class="in-scene"><svg viewBox="0 0 340 284" aria-hidden="true">${draw()}</svg><h2>${title.split(" ").map((x) => `<span ${word(0.12 + w++ * 0.09)}>${x}</span>`).join(" ")}</h2><p ${word(0.25 + w * 0.09)}>${sub}</p></div>`;
      bars.forEach((b, k) => { b.className = k < i ? "full" : k === i ? "now" : ""; b.style.setProperty("--t", `${dur || 0.6}s`); });
      const last = i === scenes.length - 1;
      next.textContent = last ? cta : "التالي";
      prev.hidden = !i;
      if (i && !voice) sfx.flip();
      setPause(false);
      run(dur * 1000);
      if (voice) speak(i);
    }
    function setPause(p) {
      if (calm || p === paused) return;
      paused = p;
      el.classList.toggle("paused", p);
      const b = $('[data-in="pause"]', el);
      b.setAttribute("aria-pressed", String(p)); b.setAttribute("aria-label", p ? "متابعة" : "إيقاف مؤقت");
      if (p) { clearTimeout(timer); left -= performance.now() - t0; player.pause(); }
      else { if (left > 0) run(left); if (voice && i >= 0 && player.src.startsWith("blob:") && !player.ended) player.play().catch(() => {}); }
    }
    // التطبيق في الخلفية: يسكت الراوي ويقف المشهد
    const onHide = () => { if (document.hidden && i >= 0) { player.pause(); setPause(true); } };
    document.addEventListener("visibilitychange", onHide);
    function setVoice(v) { voice = v; LS.set("introVoice", v); paintVoice(); if (!v) player.pause(); }
    function end(done) {
      clearTimeout(timer);
      seq++;
      player.pause();
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("intro-on");
      el.classList.add("out");
      setTimeout(() => el.remove(), calm ? 0 : 260);
      open = null;
      back?.focus?.({ preventScroll: true });
      if (done) onDone();
    }
    const onKey = (e) => {
      if (e.key === "Escape") end(false);
      else if (i < 0 && e.key.startsWith("Arrow")) return;
      else if (e.key === "ArrowLeft") go(i + 1);
      else if (e.key === "ArrowRight") go(i - 1);
      else if (e.key === "Tab") { // يبقى التركيز داخل الشرح
        const f = [...el.querySelectorAll("button:not([hidden])")].filter((x) => getComputedStyle(x).visibility !== "hidden"), a = f.indexOf(document.activeElement);
        e.preventDefault(); f[(a + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    document.addEventListener("keydown", onKey);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-in]")?.dataset.in;
      if (b === "start") { unlock(); setVoice(true); go(0); }
      else if (b === "mute") { setVoice(false); go(0); }
      else if (b === "voice") { const at0 = Math.max(0, i); if (!voice) unlock(); setVoice(!voice); if (i >= 0 || !voice) go(at0); }
      else if (b === "skip") end(false);
      else if (b === "next") go(i + 1);
      else if (b === "prev") go(i - 1);
      else if (b === "pause") setPause(!paused);
    });
    let held = false;
    stage.addEventListener("pointerdown", () => { held = !paused && i >= 0; if (held) setPause(true); });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) stage.addEventListener(ev, () => { if (held) { held = false; setPause(false); } });
    open = { end };
    const act = navigator.userActivation;
    if (voice && act?.isActive) unlock();
    if (voice && act && !act.hasBeenActive) poster(); else go(0);
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }
  return { show, seen, close: () => open?.end(false), isOpen: () => !!open };
}
