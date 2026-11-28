import asyncio, threading, functools, http.server, socketserver, time, sys, json, os
from playwright.async_api import async_playwright
ROOT=sys.argv[1]; PORT=int(os.environ.get('P','8980'))
def serve():
    h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class S(socketserver.TCPServer): allow_reuse_address=True
    s=S(("127.0.0.1",PORT),h); threading.Thread(target=s.serve_forever,daemon=True).start()
serve(); time.sleep(.3)
JS="""async()=>{const cats=['buildings','nature','infra','water','world'];const btns=[...document.querySelectorAll('.rail-btn')];
 const d=[];let last=performance.now();let run=true;const loop=(t)=>{d.push(t-last);last=t;if(run)requestAnimationFrame(loop)};requestAnimationFrame(loop);
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 for(let k=0;k<14;k++){btns[k%btns.length].click();await sleep(450);} document.querySelector('#btn-map')?.click();await sleep(500);document.querySelector('#btn-map')?.click();await sleep(500);
 run=false;await sleep(50);d.shift();d.sort((a,b)=>a-b);const n=d.length;const q=p=>Math.round(d[Math.min(n-1,Math.floor(n*p))]*10)/10;
 return {frames:n,p50:q(.5),p95:q(.95),p99:q(.99),max:Math.round(d[n-1]),over50:d.filter(x=>x>50).length,avg:Math.round(d.reduce((a,b)=>a+b,0)/n*10)/10}}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for run in range(2):
            ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True); pg=await ctx.new_page()
            await pg.add_init_script("localStorage.setItem('worldshift.terra.tutorial','done')")
            await pg.goto(f'http://127.0.0.1:{PORT}/index.html?sandbox=1&noassets=1&gfx=low&hour=11',wait_until='load'); await pg.wait_for_timeout(4000)
            await pg.evaluate("document.querySelectorAll('.toast').forEach(e=>e.remove())")
            cdp=await ctx.new_cdp_session(pg); await cdp.send('Performance.enable')
            m0={x['name']:x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
            r=await pg.evaluate(JS)
            m1={x['name']:x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
            dd={k:round((m1[k]-m0[k])*1000) for k in ('LayoutDuration','RecalcStyleDuration','ScriptDuration','TaskDuration')}
            dd['layouts']=int(m1['LayoutCount']-m0['LayoutCount']); dd['recalcs']=int(m1['RecalcStyleCount']-m0['RecalcStyleCount'])
            print(ROOT.split('/')[-1],'run',run,'frames',r['frames'],'ms-in-browser',json.dumps(dd),flush=True); await ctx.close()
        await b.close()
asyncio.run(main())
