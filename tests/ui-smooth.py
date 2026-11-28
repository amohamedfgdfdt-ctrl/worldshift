import threading,functools,http.server,socketserver,time,sys,json
from playwright.sync_api import sync_playwright
ROOT=sys.argv[1];PORT=int(sys.argv[2]);Q=sys.argv[3] if len(sys.argv)>3 else 'sandbox=1&noassets=1&gfx=low&hour=11'
class S(socketserver.TCPServer): allow_reuse_address=True
h=functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT)
threading.Thread(target=lambda:S(("127.0.0.1",PORT),h).serve_forever(),daemon=True).start();time.sleep(.4)
INIT="""window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({entryTypes:['longtask']})}catch(e){}"""
AUDIT="""(()=>{const bf=[];for(const el of document.querySelectorAll('*')){const cs=getComputedStyle(el);const b=cs.backdropFilter||cs.webkitBackdropFilter;if(b&&b!=='none'&&cs.display!=='none')bf.push((el.id||el.className||el.tagName).toString().slice(0,30)+':'+b);}
const wc=[];for(const el of document.querySelectorAll('*')){const w=getComputedStyle(el).willChange;if(w&&w!=='auto')wc.push((el.id||el.className).toString().slice(0,25)+':'+w);}
const anim=document.getAnimations().map(a=>{const e=a.effect;const k=e&&e.getKeyframes?e.getKeyframes():[];const props=new Set();k.forEach(f=>Object.keys(f).forEach(p=>{if(!['offset','easing','composite','computedOffset'].includes(p))props.add(p)}));return (a.animationName||a.transitionProperty||'?')+':'+[...props].join('|')});
return {backdrop:bf,willchange:wc,running:anim}})()"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=c.new_page();pg.add_init_script(INIT);pg.add_init_script("localStorage.setItem('worldshift.terra.tutorial','done')")
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?{Q}');pg.wait_for_timeout(4000)
    print('AUDIT',json.dumps(pg.evaluate(AUDIT))[:1500])
    pg.evaluate("window.__lt=[]");t0=pg.evaluate("performance.now()")
    pg.wait_for_timeout(8000)
    idle=pg.evaluate("window.__lt")
    pg.evaluate("window.__lt=[]")
    for i in range(4):
        bt=pg.query_selector_all('#rail button')
        if len(bt)>i: bt[i].tap()
        pg.wait_for_timeout(1500)
    for _ in range(2):
        if pg.query_selector('.res-tog'): pg.tap('.res-tog');pg.wait_for_timeout(1200)
    inter=pg.evaluate("window.__lt")
    def s(a):return {'n':len(a),'tbt':sum(max(0,d-50) for _,d in a),'max':max([d for _,d in a],default=0)}
    print('IDLE8s',s(idle),'INTERACT',s(inter))
    b.close()
