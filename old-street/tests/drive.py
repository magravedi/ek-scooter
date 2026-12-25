"""Automatic drivers: how many simulated runs finish each delivery on time. Run: python3 tests/drive.py
Add delivery numbers to test only those, for example: python3 tests/drive.py 1 2"""
import functools, http.server, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright

ONLY = [int(a) for a in sys.argv[1:]] or list(range(1, 9))
ROOT = pathlib.Path(__file__).resolve().parent.parent
BOT='''(o)=>{const {n,skill,gas,seed}=o; const E=EK;E.next=n;E.go();let lastv=0;
const G0=()=>E.G; let k=0, react=0, plan=0;
while(E.G.mode=='ride'&&k<60*100){k++;const G=E.G,off=G.x-E.cx(G.s);
 if(skill!='none' && k%o.lag==0){ // choose lane
  let bestc=1e9; for(let L=-4.4;L<=4.4;L+=.4){let c=Math.abs(L)*.12+Math.abs(L-off)*.25;
   for(const q of E.obs){const d=q.s-G.s;if(d<-1.5||d>32||q.k=='breaker'||q.gone)continue;
    const w=(E.SIZE[q.k]||[.6])[0]+.36+.45;let qo=q.off; const tt=d/Math.max(3,G.v-(q.v||0)); if(q.k=='goat')qo+=q.vx*tt*(q.scared?3:1);
    if(Math.abs(qo-L)<w)c+=(q.k=='pothole'?2:12)*(1.3-d/32);}
   if(c<bestc){bestc=c;plan=L}}
  let u=(plan-off)*.55-(G.h-E.tangent(G.s))*2.6; u=Math.max(-1,Math.min(1,u));
  if(skill=='good'&&Math.abs(G.tilt)>.2)u=Math.max(-1,Math.min(1,u*.4+G.tilt*3.2+G.tv*1.2));
  E.input.steer=u; const nb=E.obs.some(q=>q.k=='breaker'&&q.s-G.s>0&&q.s-G.s<12);
  E.input.gas=gas&&G.v<gas; E.input.brake=(nb&&G.v>9)||(Math.abs(G.tilt)>.4&&G.v>8);
  if(k%90<o.lag)E.honk();
 } else if(skill=='none'){E.input.steer=0;E.input.gas=!!gas}
 E.step();}
E.input.steer=0;E.input.gas=E.input.brake=false;const G=E.G;return [G.mode=='crash'?G.cause:G.mode+(G.s>=G.len?'':'-late'),Math.round(G.s),Math.round(G.clock),G.cash]}'''

class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}  # Windows can get this wrong
    def log_message(self, *a): pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 390, 'height': 800}); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if os.environ.get('THREE_LOCAL'):  # optional offline copy of three.module.min.js
        page.route('**/three.module.min.js', lambda r: r.fulfill(path=os.environ['THREE_LOCAL'], content_type='text/javascript'))
        page.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
    page.wait_for_function('window.EK && !document.getElementById("play").disabled')
    page.evaluate('EK.manual = true')
    def drive(n, skill, gas, lag): return page.evaluate(BOT, {'n': n, 'skill': skill, 'gas': gas, 'lag': lag})
    for n in [n for n in ONLY if n < 7]: print(f'Hands-off on delivery {n} (should not be done):', drive(n, 'none', 0, 1)[:2])
    for n in ONLY:
        careful = [drive(n, 'good', g, l) for g in (9, 10.5, 12, 13.5) for l in (4, 8, 12)]
        novice = [drive(n, 'lane', g, l) for g in (8.5, 10, 11.5) for l in (14, 18, 24)]  # slow reactions, ignores the fridge
        won = lambda rs: sum(r[0] == 'done' for r in rs)
        fails = [r[0] for r in careful + novice if r[0] != 'done']; wins = [r[2] for r in careful + novice if r[0] == 'done']
        print(f'Delivery {n}: careful {won(careful)}/12, novice {won(novice)}/9, winning run about {round(sum(wins) / max(1, len(wins)))} s, fails', {k: fails.count(k) for k in sorted(set(fails))})
    print('Page errors:', errors or 'none'); b.close()
