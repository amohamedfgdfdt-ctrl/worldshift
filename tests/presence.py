import asyncio, threading, functools, http.server, socketserver, time, base64, sys, json
from playwright.async_api import async_playwright
ROOT=sys.argv[1]; TAG=sys.argv[2]; PORT=8941
def serve():
    h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class S(socketserver.TCPServer): allow_reuse_address=True
    with S(("127.0.0.1",PORT),h) as s: s.serve_forever()
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.4)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=await b.new_context(viewport={'width':576,'height':1134}, device_scale_factor=1, is_mobile=True, has_touch=True)
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("localStorage.setItem('worldshift.terra.tutorial','done');localStorage.setItem('worldshift.terra.lang','ar')")
        await pg.goto(f'http://127.0.0.1:{PORT}/index.html?sandbox=1&noassets=1&gfx=low&hour=10', wait_until='load', timeout=60000)
        await pg.wait_for_function('window.__terraReady===true', timeout=60000); await pg.wait_for_timeout(2000)
        await pg.add_script_tag(path=f'{ROOT}/tests/autoplay.js')
        r=await pg.evaluate("(a)=>window.AUTOPLAY('s2',a)",{'maxSteps':1500,'budgetMs':120000})
        print('stage',{k:r.get(k) for k in ('ok','hours','stars')} if isinstance(r,dict) else r)
        info=await pg.evaluate("""()=>{const T=TERRA,W=T.world;T.sim.setRunning(true);T.sim.setSpeed(1);
          W.rig.reset(true);return {people:W.life.peopleMesh.count,cars:W.traffic.cars.length,homes:W.life.homes?.length,hour:T.sim.hour,dist:W.rig.cur.dist,pop:T.sim.economy.s.pop}}""")
        print('state',info)
        await pg.add_style_tag(content='.result,.modal,.modal-back,.overlay,.scrim{display:none!important}')
        await pg.wait_for_timeout(6000)
        await pg.screenshot(path=f'/tmp/shots/water/{TAG}-default.png')
        await pg.evaluate("TERRA.world.renderer.info.autoReset=false;TERRA.world.renderer.info.reset()")
        await pg.wait_for_timeout(1500)
        r2=await pg.evaluate("""()=>{const W=TERRA.world;const i=W.renderer.info;return {calls:i.render.calls,tris:i.render.triangles,geo:i.memory.geometries,pb:W.life._pb,people:W.life.peopleMesh.count}}""")
        print('render',r2, 'errors',errs)
        await b.close()
asyncio.run(main())
