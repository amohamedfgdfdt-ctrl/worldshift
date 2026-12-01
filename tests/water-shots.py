import asyncio, threading, functools, http.server, socketserver, time, base64, sys, json
from playwright.async_api import async_playwright
ROOT=sys.argv[1]; TAG=sys.argv[2]; PORT=8931
def serve():
    h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class S(socketserver.TCPServer): allow_reuse_address=True
    with S(("127.0.0.1",PORT),h) as s: s.serve_forever()
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.4)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for lang in ['ar']:
            ctx=await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1.5, is_mobile=True, has_touch=True)
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.add_init_script(f"localStorage.setItem('worldshift.terra.tutorial','done');localStorage.setItem('worldshift.terra.lang','{lang}')")
            await pg.goto(f'http://127.0.0.1:{PORT}/index.html?sandbox=1&noassets=1&gfx=low&hour=11', wait_until='load', timeout=60000)
            await pg.wait_for_function('window.__terraReady===true', timeout=60000); await pg.wait_for_timeout(2000)
            r=await pg.evaluate("""()=>{const T=TERRA,W=T.world,bs=W.buildings;let ok=null;
              for(let j=40;j<90&&!ok;j+=3)for(let i=40;i<90&&!ok;i+=3){const r=bs.placeSource(i,j,8);if(r.ok)ok=[i,j]}
              const x=ok[0]*3-192,z=ok[1]*3-192;const c=W.rig;c.goal.target.set(x,W.field.heightAt(x,z),z);c.goal.dist=70;c.goal.pitch=0.55;c._snap();
              T.sim.setSpeed(2);T.sim.setRunning(true);return ok}""")
            print(lang,'source',r)
            async def snap(n):
                await pg.screenshot(path=f'/tmp/shots/water/{TAG}-{lang}-{n}.png')
            async def run(sec):
                await pg.wait_for_timeout(sec*1000)
            await run(6); await snap('marker')
            for ev,secs in [('rain',9),('flood',14),('drought',8)]:
                await pg.evaluate(f"TERRA.sim.events.start('{ev}',6,'manual')")
                await run(secs); await snap(ev)
                await pg.evaluate("TERRA.sim.events.stop(false)"); await run(2)
            print(lang,'errors',errs)
            await ctx.close()
        await b.close()
asyncio.run(main())
