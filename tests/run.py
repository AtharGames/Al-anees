"""فحص الأنِيس قبل الدمج في main (كل دمج في main يُنشر للقراء مباشرة).
  python3 tests/run.py            كل شيء (نحو دقيقة)
  python3 tests/run.py --static   الملفات والحساب فقط، بلا متصفح
يحتاج: pip install playwright ومتصفح Chrome وNode. اللقطات في tests/shots/.
لا يتصل بقاعدة البيانات: Firebase مستبدل بـ tests/firebase-stub.js، فلا يغطي الدخول ولا الحفظ ولا الغرف الحقيقية."""
import functools, http.server, pathlib, re, subprocess, sys, threading
ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB, SHOTS = ROOT / 'public', ROOT / 'tests' / 'shots'
EMOJI = re.compile('[\U0001F000-\U0001FAFF\u2600-\u26FF\u2705\u270A-\u270D\u274C\u2753-\u2757\u2764\u2B50]')
fails = []
def out(name, bad):
    bad = list(dict.fromkeys(bad)); fails.extend(bad)
    print(('✗ ' if bad else '✓ ') + name + (': ' + ' | '.join(bad[:6]) if bad else ''), flush=True)

def static():
    js = sorted(PUB.glob('*.js')); src = {f.name: f.read_text() for f in js}; page = (PUB / 'index.html').read_text()
    out('صياغة الملفات', [f'{f.name}: {r.stderr.strip().splitlines()[-1][:120]}' for f in js
        if (r := subprocess.run(['node', '--check', str(f)], cwd=ROOT, capture_output=True, text=True)).returncode])
    # رقم الإصدار واحد في كل مكان، وإلا اختلطت نسختان عند من ثبّت التطبيق
    ver = re.search(r'VERSION = "anees-v(\d+)"', src['sw.js'])[1]; own = {f.name for f in [*js, *PUB.glob('*.css')]}
    refs = [(n, m[1], m[2]) for n, t in [*src.items(), ('index.html', page)] for m in re.finditer(r'["\'](?:\./)?([\w-]+\.(?:js|css))\?v=(\d+)', t)]
    out(f'رقم الإصدار v{ver}', [f'{n}: {f} على v{v}' for n, f, v in refs if v != ver] + [f'{n}: {f} غير موجود' for n, f, _ in refs if f not in own])
    shell = re.findall(r'"([^"]+)"', re.search(r'SHELL = \[(.*?)\]', src['sw.js'], re.S)[1])
    out('ملفات العمل دون اتصال', [f'{u} غير موجود' for u in shell if u != './' and not (PUB / u.split('?')[0]).exists()]
        + [f'{f} غير محفوظ في sw.js' for _, f, _ in refs if f not in {u.split('?')[0] for u in shell} and f != 'sw.js'])
    r = subprocess.run(['node', '--test', *map(str, (ROOT / 'tests').glob('*.test.mjs'))], cwd=ROOT, capture_output=True, text=True)
    out("حساب الأوراد والمزامنة بين جهازين ومرسل التذكيرات", re.findall(r'^\s*not ok \d+ - (.+)$', r.stdout, re.M) or re.findall(r'✖ (.+?) \(', r.stdout) or (['node --test فشل'] if r.returncode else []))

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def copyfile(self, a, b):
        try: super().copyfile(a, b)
        except OSError: pass  # المتصفح انتقل قبل اكتمال الملف

def browser():
    from playwright.sync_api import sync_playwright
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(PUB))); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{s.server_port}/'; SHOTS.mkdir(exist_ok=True); stub = (ROOT / 'tests' / 'firebase-stub.js').read_text()
    keys = re.findall(r'key: "(\w+)"', (PUB / 'intro.js').read_text())
    # الصفحة، ونص لا بد أن يظهر فيها
    guest = [('', 'تصفّح المكتبة', 'home'), ('#/rooms', 'حلقة الأربعين', 'rooms'), ('#/room/MITHAL', 'حلقة الأربعين', 'room'), ('#/room/MAJLIS', 'مجلس السيرة', 'room-lead'),
             ('#/track', '', 'track'), ('#/track/garden', 'حوض اليوم', 'garden'), ('#/library', '', 'library'), ('#/widget', '', 'widget')]
    def route(r):
        u = r.request.url
        if u.startswith(base): return r.continue_()
        if 'gstatic.com/firebasejs' in u: return r.fulfill(body=stub, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'})
        return r.abort()
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--no-sandbox', '--no-proxy-server', '--mute-audio'])
        for w, h, theme in ((390, 844, 'day'), (390, 844, 'night'), (1280, 800, 'sepia')):
            c = b.new_context(viewport={'width': w, 'height': h}, locale='ar', timezone_id='Asia/Riyadh', service_workers='block')
            c.route('**/*', route)
            c.add_init_script("const s=(k,v)=>localStorage.setItem('anees.'+k,JSON.stringify(v));s('splash',false);s('theme','%s');%s" % (theme, ''.join(f"s('{k}',1);" for k in keys)))
            t = c.new_page(); errs = []
            t.on('pageerror', lambda e: errs.append('خطأ: ' + str(e)[:160]))
            t.on('response', lambda r: errs.append(f'ملف ناقص: {r.url[len(base):]}') if r.status >= 400 and r.url.startswith(base) else None)
            def look(name, need):
                bad = []
                try: t.wait_for_function('(x) => document.body.innerText.trim().length > 60 && document.body.innerText.includes(x)', arg=need, timeout=9000)
                except Exception: bad.append('فارغة' if not need else f'لم يظهر «{need}»')
                t.wait_for_timeout(500); text = t.inner_text('body')
                if t.evaluate('document.documentElement.scrollWidth > innerWidth + 1'): bad.append('تمرير أفقي')
                if m := EMOJI.search(text): bad.append(f'رمز تعبيري {m[0]}')
                if m := re.search(r'undefined|NaN|\[object |\bnull\b', text): bad.append(f'نص مكسور: {m[0]}')
                t.screenshot(path=SHOTS / f'{name}-{w}-{theme}.png'); bad += errs; errs.clear()
                out(f'{name} {w} {theme}', [f'{name} {w} {theme}: {x}' for x in bad])
            t.goto(base); look('login', 'تصفّح كضيف')
            t.click('[data-act=guest]'); t.wait_for_timeout(400)
            for hash_, need, name in guest:
                t.goto(base + hash_); t.reload(); look(name, need)
            c.close()
        b.close()

static()
if '--static' not in sys.argv: browser()
print('\n' + (f'✗ {len(fails)} ملاحظات' if fails else '✓ سليم'))
sys.exit(bool(fails))
