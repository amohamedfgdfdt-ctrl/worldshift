import asyncio, threading, functools, http.server, socketserver, time, sys
from playwright.async_api import async_playwright
ROOT=sys.argv[1]; TAG=sys.argv[2]; PORT=8951
def serve():
    h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class S(socketserver.TCPServer): allow_reuse_address=True
    with S(("127.0.0.1",PORT),h) as s: s.serve_forever()
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.4)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        ctx=await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1.5, is_mobile=True, has_touch=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: errs.append(m.text[:200]) if m.type in ('error','warning') else None)
        await pg.add_init_script("localStorage.setItem('worldshift.terra.tutorial','done')")
        await pg.goto(f'http://127.0.0.1:{PORT}/index.html?sandbox=1&noassets=1&gfx=low&hour=17.5', wait_until='load', timeout=60000)
        await pg.wait_for_function('window.__terraReady===true', timeout=60000); await pg.wait_for_timeout(3000)
        # find a wet node with water depth ~0.3-0.8 for a river view
        r=await pg.evaluate("""()=>{const W=TERRA.world,d=W.water.depth;let best=null,bd=1e9;for(let j=10;j<118;j++)for(let i=10;i<118;i++){const k=j*129+i,iw=W.field.initialWater;if(iw[k]>0&&iw[k+1]>0&&iw[k-1]<=0&&iw[k+129]>0&&W.field.h[k]<22){const q=Math.hypot(i-64,j-64);if(q<bd){bd=q;best=[i,j]}}}
          if(!best)return null;const x=best[0]*3-192,z=best[1]*3-192;const c=W.rig;c.goal.target.set(x,W.field.heightAt(x,z),z);c.goal.dist=45;c.goal.pitch=0.38;c._snap();return best}""")
        print('view',r)
        await pg.add_style_tag(content='#hud,.hud,.topbar,.dock,.panel,.bottom-bar,.ctrl,.controls,.toast{display:none!important}');await pg.evaluate("document.body.classList.add('hide-ui');document.querySelectorAll('header,nav,aside,.hud-top,.topbar,#ui>*').forEach(e=>e.style.display='none')")
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=f'/tmp/shots/water/{TAG}-river.png')
        print('errors',errs); await b.close()
asyncio.run(main())
