import threading,functools,http.server,socketserver,time,sys,os
from playwright.sync_api import sync_playwright
lang=sys.argv[1];PORT=9035
class S(socketserver.TCPServer): allow_reuse_address=True
h=functools.partial(http.server.SimpleHTTPRequestHandler,directory='/tmp/v4')
threading.Thread(target=lambda:S(("127.0.0.1",PORT),h).serve_forever(),daemon=True).start();time.sleep(.4)
d=f'/tmp/vid/f-{lang}';os.makedirs(d,exist_ok=True)
n=[0]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
    pg=c.new_page()
    pg.add_init_script(f"localStorage.setItem('worldshift.terra.tutorial','done');localStorage.setItem('worldshift.terra.lang','{lang}')")
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?sandbox=1&noassets=1&gfx=low&hour=11');pg.wait_for_timeout(3000)
    def f(k=3):
        for _ in range(k):
            pg.screenshot(path=f'{d}/{n[0]:04d}.png');n[0]+=1
    f(2)
    for i in range(4):
        pg.query_selector_all('#rail button')[i].tap();f(4)
    for _ in range(2):
        if pg.query_selector('.res-tog'):pg.tap('.res-tog');f(4)
    for t in pg.query_selector_all('#simbar button')[:4]:
        try:t.tap();f(2)
        except Exception:pass
    b.close()
print(n[0])
