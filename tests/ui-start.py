import asyncio, threading, functools, http.server, socketserver, time, base64, sys
from playwright.async_api import async_playwright
PORT=8970
def serve(root,port):
    h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
    class S(socketserver.TCPServer): allow_reuse_address=True
    s=S(("127.0.0.1",port),h); threading.Thread(target=s.serve_forever,daemon=True).start()
serve('/tmp/final/worldshift-terra-v3',PORT); serve('/tmp/v4',PORT+1); time.sleep(.4)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for tag,port in (('before',PORT),('after',PORT+1)):
          for lang in ('en','ar'):
            ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
            pg=await ctx.new_page(); cdp=await ctx.new_cdp_session(pg)
            await pg.add_init_script(f"localStorage.setItem('worldshift.terra.tutorial','done');localStorage.setItem('worldshift.terra.lang','{lang}');localStorage.removeItem('worldshift.terra.mode')")
            await pg.goto(f'http://127.0.0.1:{port}/index.html?noassets=1&gfx=low&hour=11',wait_until='load'); await pg.wait_for_timeout(4500)
            await pg.evaluate("window.TERRA.gameMode.showModeScreen()"); await pg.wait_for_timeout(1500)
            r=await cdp.send('Page.captureScreenshot',{'format':'png'}); open(f'/tmp/shots/ui/start-{tag}-{lang}.png','wb').write(base64.b64decode(r['data']))
            await ctx.close()
        await b.close()
asyncio.run(main())
