"""Run against the development server with Playwright and Chromium."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"),args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
    p.goto('http://localhost:3000')
    p.wait_for_selector('main')
    for w,h in [(390,844),(844,390),(320,568),(568,320),(820,1180),(1180,820)]:
        p.set_viewport_size(dict(width=w,height=h))
        for page in ['home','garage','play']:
            p.evaluate('(page)=>{game.go(page); game.active=page==="play"}',page)
            p.wait_for_selector(dict(home='main',garage='section',play='.touch')[page])
            p.wait_for_timeout(200)
            if os.getenv('CAPTURE'):
                p.screenshot(path=f'/tmp/{page}{w}.jpg')
            missing=p.evaluate("""()=>Array.from(document.querySelectorAll('main button,header button,.touch button,section .primary')).filter(b=>{
              let r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
              return r.width<44||r.height<44||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||!b.contains(document.elementFromPoint(x,y))
            }).map(b=>b.textContent||b.title)""")
            print(w,page,missing,flush=True)
            assert not missing
    session=p.context.new_cdp_session(p)
    points=[]
    for i,label in enumerate(["Accelerate","Steer left"]):
        r=p.get_by_role("button",name=label).bounding_box()
        points.append(dict(id=i,x=r["x"]+r["width"]/2,y=r["y"]+r["height"]/2))
        session.send("Input.dispatchTouchEvent",dict(type="touchStart",touchPoints=points))
    p.wait_for_function("game.keys.has('a') && game.keys.has('w') && game.session>0.5")
    session.send("Input.dispatchTouchEvent",dict(type="touchCancel",touchPoints=[]))
    p.wait_for_function("game.keys.size===0")
    print("Two-finger drive and cancellation passed")
    browser.close()
