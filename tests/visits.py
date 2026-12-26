"""عدّاد الزيارات: ما الذي يخرج فعلًا إلى Google Analytics؟  python3 tests/visits.py  (يحتاج إنترنت)
يفتح ملفات public/ على أنها anees.athar-games.com، ويقرأ ما ترسله المكتبة ثم يوقفه، فلا تزيد أرقام الموقع.
الشرط: زيارة واحدة لكل فتح، وبلا رمز غرفة ولا رابط ودجت ولا نقرة."""
import mimetypes, os, pathlib, sys, urllib.parse as U
from playwright.sync_api import sync_playwright
PUB = pathlib.Path(__file__).resolve().parent.parent / 'public'; STUB = (PUB.parent / 'tests/firebase-stub.js').read_text(); HOST = 'https://anees.athar-games.com/'; hits, errs = [], []
def route(r):
    u = U.urlparse(r.request.url)
    if u.hostname == 'anees.athar-games.com':
        f = PUB / (u.path.strip('/') or 'index.html'); return r.fulfill(body=f.read_bytes(), content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream') if f.exists() else r.fulfill(status=404)
    if 'gstatic.com/firebasejs' in r.request.url: return r.fulfill(body=STUB, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'})
    if '/g/collect' in r.request.url: hits.append(U.unquote(r.request.url + ' ' + (r.request.post_data or ''))); return r.fulfill(status=204)
    return r.continue_() if 'googletagmanager' in u.hostname else r.abort()
with sync_playwright() as p:
    px = os.environ.get('HTTPS_PROXY'); b = p.chromium.launch(channel='chrome', args=['--no-sandbox', '--mute-audio'], proxy={'server': px} if px else None)
    c = b.new_context(ignore_https_errors=True, viewport={'width': 390, 'height': 844}, service_workers='block'); c.route('**/*', route); q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:160]))
    def step(name, n):
        q.wait_for_timeout(8000); ok = len(hits) == n; print('✓' if ok else '✗', name, f'(المرسل {len(hits)}، المتوقع {n})'); None if ok else errs.append(name)
    q.goto(HOST + '?keep=SECRETROOM#/room/MITHAL'); step('زيارة واحدة عند الفتح', 1)
    for h in ('#/rooms', '#/room/MAJLIS', '#/widget?k=TOKEN123', '#/library', '#/track'): q.evaluate('(h) => { location.hash = h }', h); q.wait_for_timeout(500)
    q.evaluate("() => { const a = document.createElement('a'); a.href = 'https://wa.me/?text=SECRETROOM'; a.target = '_blank'; document.body.append(a); a.onclick = (e) => e.preventDefault(); a.click(); }"); step('التنقل والنقر لا يُرسل', 1)
    q.evaluate("() => { const n = Date.now; Date.now = () => n() + 31 * 60000; document.dispatchEvent(new Event('visibilitychange')); }"); step('الرجوع بعد نصف ساعة زيارة', 2)
    q.reload(); step('التحديث زيارة', 3); b.close()
bad = [k for k in ('SECRETROOM', 'MITHAL', 'MAJLIS', 'TOKEN123', 'wa.me', '#/') if any(k in h for h in hits)]; print('✗ خرج ما لا يجوز: ' + ', '.join(bad) if bad else '✓ لا رمز غرفة ولا رابط ودجت في المرسل'); sys.exit(bool(bad or errs))
