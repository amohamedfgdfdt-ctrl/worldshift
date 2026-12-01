import threading,functools,http.server,socketserver,time,sys
from playwright.sync_api import sync_playwright
ROOT=sys.argv[1];TAG=sys.argv[2];PORT=int(sys.argv[3]);WS=[tuple(map(int,x.split('x'))) for x in sys.argv[4].split(',')]
class S(socketserver.TCPServer): allow_reuse_address=True
threading.Thread(target=lambda:S(("127.0.0.1",PORT),functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT)).serve_forever(),daemon=True).start();time.sleep(.4)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for w,h in WS:
      for l in ('en','ar'):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True);pg=c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:120]))
        pg.add_init_script(f"localStorage.setItem('worldshift.terra.tutorial','done');localStorage.setItem('worldshift.terra.lang','{l}')")
        pg.goto(f'http://127.0.0.1:{PORT}/index.html?sandbox=1&noassets=1&gfx=low&hour=11');pg.wait_for_timeout(3500)
        def shot(n):
            pg.wait_for_timeout(900);pg.screenshot(path=f'/tmp/shots/ui/{TAG}-{w}x{h}-{l}-{n}.png')
        pg.evaluate("TERRA.gameMode.showModeScreen&&TERRA.gameMode.showModeScreen()");shot('mode')
        pg.evaluate("(()=>{const g=TERRA.gameMode;g.enterCampaign();})()");pg.wait_for_timeout(600)
        pg.evaluate("TERRA.gameMode.showStages&&TERRA.gameMode.showStages('s4')");shot('stages')
        pg.evaluate("TERRA.gameMode.showBriefing&&TERRA.gameMode.showBriefing('s4')");shot('brief')
        print(w,h,l,errs[:2]);c.close()
    b.close()
