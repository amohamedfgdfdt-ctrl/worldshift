import threading,functools,http.server,socketserver,time,sys,json
from playwright.sync_api import sync_playwright
ROOT=sys.argv[1];PORT=int(sys.argv[2]);UIONLY=sys.argv[3]=='ui'
class S(socketserver.TCPServer): allow_reuse_address=True
h=functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT)
threading.Thread(target=lambda:S(("127.0.0.1",PORT),h).serve_forever(),daemon=True).start();time.sleep(.4)
INIT="""window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push(e.duration)}).observe({entryTypes:['longtask']})}catch(e){};window.__mut=0;window.__ins=0"""
SETUP="""(()=>{const T=window.TERRA,g=T.gameMode,c=g.campaign;
 if(!c.progress.stages.s1) c.progress.stages.s1={stars:3,bestDays:1,plays:1,bestStability:95};
 g.enterCampaign(); g.closeScreen(); const ok=c.start('s2'); g._syncHud();
 if(T.sim.setSpeed)T.sim.setSpeed(4);
 const row=document.querySelector('#res-row');new MutationObserver(l=>{for(const m of l){window.__mut++;window.__ins+=m.addedNodes.length}}).observe(row,{childList:true,subtree:true,characterData:true,attributes:true});
 return ok})()"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=c.new_page();pg.add_init_script(INIT);pg.add_init_script("localStorage.setItem('worldshift.terra.tutorial','done')")
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?sandbox=1&noassets=1&gfx=low&hour=11');pg.wait_for_timeout(4000)
    pg.evaluate(SETUP)
    if UIONLY: pg.evaluate("TERRA.world.frame=()=>{}")
    pg.wait_for_timeout(2000)
    pg.evaluate("window.__lt=[];window.__mut=0;window.__ins=0")
    cdp=c.new_cdp_session(pg);cdp.send('Performance.enable');m0={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
    for i in range(4):
        pg.query_selector_all('#rail button')[i].tap();pg.wait_for_timeout(1500)
    pg.wait_for_timeout(4000)
    m1={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
    lt=pg.evaluate("window.__lt");mut=pg.evaluate("[window.__mut,window.__ins]")
    d=lambda k:round((m1[k]-m0[k])*1000)
    print(sys.argv[3],ROOT.split('/')[2],'longtasks',len(lt),'TBT',round(sum(max(0,x-50) for x in lt)),'ms | layout',d('LayoutDuration'),'ms recalc',d('RecalcStyleDuration'),'ms layoutcount',int(m1['LayoutCount']-m0['LayoutCount']),'| HUD mutations',mut[0],'nodes added',mut[1])
    b.close()
