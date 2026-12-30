from playwright.sync_api import sync_playwright
with sync_playwright() as a:
 b=a.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':640,'height':400})
 p.on("pageerror",lambda err: print(err,flush=True))
 p.on("console",lambda msg:print(msg.text[:600],flush=True) if msg.type=='error' else None)
 p.goto('http://localhost:3000')
 p.wait_for_selector('main',timeout=20000)
 p.get_by_text('Start Journey').click()
 p.get_by_text('Drive',exact=True).click()
 p.keyboard.down('w')
 p.wait_for_timeout(2000)
 p.screenshot(path='/tmp/trail-play.jpg')
 p.keyboard.up('w')
 samples=p.evaluate("""async()=>{
 let g=game,p=g.p,t=g.land,out=[],f=0,start=performance.now(),end=start;
 let old=g.tick.bind(g);g.tick=()=>{let delta=t.road(p.z-10)-p.x,err=Math.atan2(delta,10)-p.yaw;
 g.keys.clear();
 const tight=Math.abs(t.riverOffset(p.z)+134)<46;
 if(!tight||g.drive.speed<15)g.keys.add('w');if(Math.abs(err)>.04)g.keys.add(err>0?'d':'a');old()}
 while(performance.now()-start<65000){await new Promise(requestAnimationFrame);f++;let now=performance.now()
 if(now-end>10000){out.push([Math.round(g.session),p.x,p.z,f*1000/(now-end),performance.memory.usedJSHeapSize,g.renderer.info.memory.geometries,t.chunks.size,p.xp]);f=0;end=now}}
 g.save();return out}""")
 print(samples,flush=True)
 assert len(samples)>=6 and samples[-1][0]>950, "Drive did not cross enough terrain"
 assert all(b[0]>a[0]+30 for a,b in zip(samples,samples[1:])), "Vehicle stalled"
 p.keyboard.press('Escape')
 p.screenshot(path='/tmp/trail-pause.jpg')
 b.close()
