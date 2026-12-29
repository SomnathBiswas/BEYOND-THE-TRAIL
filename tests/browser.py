from playwright.sync_api import sync_playwright
import os
with sync_playwright() as a:
 b=a.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"),args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':700,'height':420},has_touch=True,is_mobile=True)
 errors=[]
 p.on("pageerror",lambda err: errors.append(str(err)))
 p.on("console",lambda m: errors.append(m.text) if m.type=="error" else None)
 p.goto('http://localhost:3000')
 p.get_by_text("Start Journey").tap()
 p.get_by_text("Drive",exact=True).tap()
 p.wait_for_selector('.speed')
 touch=p.get_by_text("▲",exact=True)
 rect=touch.bounding_box()
 session=p.context.new_cdp_session(p)
 session.send("Input.dispatchTouchEvent",dict(type="touchStart",touchPoints=[dict(x=rect['x']+10,y=rect['y']+10)]))
 p.wait_for_timeout(1600)
 session.send("Input.dispatchTouchEvent",dict(type="touchEnd",touchPoints=[]))
 assert p.evaluate("game.session>1")
 print("Touch acceleration OK")
 assert p.evaluate("""()=>{
 let g=game,p=g.p,t=g.land;
 g.go('pause')
 let l=t.site(0,0)
 function pass(){p.x=t.road(l.z);p.z=l.z;p.yaw=0;g.reset();g.keys.add("w");for(let i=0;i<30;i++)g.tick();g.keys.clear()}
 pass();let xp=p.xp;pass()
 if(!p.seen[l.id]||p.xp!==xp)return false
 let dist=p.dist;g.recover();g.go('pause');if(dist!==p.dist)return false
 g.save();g.switchBox();if(!g.box||p===g.p||g.p.xp!==0)return false
 for(let i=0;i<7;i++){g.p.car=i;g.change()}
 g.switchBox();return g.p.xp===xp&&g.p.dist===dist
 }""")
 print("Discovery, recovery and sandbox OK")
 p.reload()
 p.get_by_text('Continue Journey').tap()
 assert p.evaluate("game.p.seen['42:0:0']==='0'")
 p.keyboard.press("c")
 p.keyboard.press("l")
 p.keyboard.press("p")
 p.wait_for_selector('.photo')
 p.keyboard.press("Escape")
 p.keyboard.press("Escape")
 p.get_by_text('Save and exit').tap()
 assert not errors,errors
 print("Reload, cameras, photo, pause OK")
 b.close()
