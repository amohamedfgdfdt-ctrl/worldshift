import asyncio, threading, functools, http.server, socketserver, time, base64, sys, json
from playwright.async_api import async_playwright
ROOT=sys.argv[1]; TAG=sys.argv[2]; WS=[tuple(int(v) for v in (x+'x844').split('x')[:2]) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else [(360,844),(390,844),(412,844)]; import os; PORT=int(os.environ.get('P','8950'))
def serve():
    h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class S(socketserver.TCPServer): allow_reuse_address=True
    with S(("127.0.0.1",PORT),h) as s: s.serve_forever()
threading.Thread(target=serve,daemon=True).start(); time.sleep(0.4)
MEASURE="""(()=>{const vw=innerWidth,vh=innerHeight;const out=[];
for(const el of document.querySelectorAll('#topbar button, #topbar .chip, #topbar .brand')){const r=el.getBoundingClientRect();if(!r.width||getComputedStyle(el).display==='none')continue;out.push([el.id||el.className.toString().slice(0,18)||el.tagName,r.left<-1||r.right>vw+1]);}
const hud=document.querySelector('#cmp-hud'),h=hud&&!hud.hidden?hud.getBoundingClientRect():null;
const tb=document.querySelector('#topbar');
return {clipped:out.filter(x=>x[1]).map(x=>x[0]),ctl:out.length,topScroll:tb.scrollWidth>tb.clientWidth+1,hudH:h?Math.round(h.height):null,hudBottom:h?Math.round(h.bottom):null,hudMin:hud?hud.classList.contains('res-min'):null}})()"""
SETUP="""(()=>{const T=window.TERRA,g=T.gameMode,c=g.campaign;
 for(const id of ['s1']) if(!c.progress.stages[id]) c.progress.stages[id]={stars:3,bestDays:1,plays:1,bestStability:95};
 g.enterCampaign(); g.closeScreen(); const ok=c.start('s2'); g._syncHud();
 const bs=T.world.buildings; for(const [i,j] of [[56,60],[60,60],[64,60]]) bs.place('house_small',i,j,0,{force:true,silent:true,residents:4});
 for(const t of document.querySelectorAll('.toast,#toasts>*')) t.remove(); return ok})()"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for w,hh in WS:
          for lang in ('en','ar'):
            ctx=await b.new_context(viewport={'width':w,'height':hh},device_scale_factor=2 if w<700 else 1,is_mobile=w<700,has_touch=w<700)
            pg=await ctx.new_page(); cdp=await ctx.new_cdp_session(pg); errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.add_init_script(f"localStorage.setItem('worldshift.terra.tutorial','done');localStorage.setItem('worldshift.terra.lang','{lang}')")
            await pg.goto(f'http://127.0.0.1:{PORT}/index.html?sandbox=1&noassets=1&gfx=low&hour=11',wait_until='load'); await pg.wait_for_timeout(3500)
            ok=await pg.evaluate(SETUP); await pg.wait_for_timeout(1500)
            async def shot(n):
                r=await cdp.send('Page.captureScreenshot',{'format':'png'}); open(f'/tmp/shots/ui/{TAG}-{w}x{hh}-{lang}-{n}.png','wb').write(base64.b64decode(r['data']))
            await pg.evaluate("document.querySelectorAll('.toast').forEach(e=>e.remove())")
            m1=await pg.evaluate(MEASURE); await shot('a-default')
            await pg.evaluate("(()=>{const p=document.querySelector('#panel');if(p.classList.contains('closed')||!document.querySelector('.rail-btn[data-cat=water].active'))document.querySelector('.rail-btn[data-cat=water]').click()})()")
            await pg.wait_for_timeout(2500); await shot('b-water')
            tog=await pg.query_selector('.res-tog')
            if tog: await pg.evaluate("document.querySelector('.res-tog').click()"); await pg.wait_for_timeout(700)
            m2=await pg.evaluate(MEASURE); await shot('c-toggled')
            print(w,hh,lang,'start',ok,json.dumps(m1),json.dumps(m2),errs[:2],flush=True)
            await ctx.close()
        await b.close()
asyncio.run(main())
