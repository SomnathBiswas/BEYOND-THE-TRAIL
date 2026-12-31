"""Run against the Vite development server with a temporary browser profile."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"),
                                  args=["--enable-unsafe-swiftshader","--no-sandbox"])
    page=browser.new_page(viewport={"width":740,"height":390},has_touch=True,is_mobile=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(os.getenv("GAME_URL","http://localhost:3000"))
    page.wait_for_function("!!window.game")
    session = page.context.new_cdp_session(page)
    for width,height in [(568,320),(640,360),(844,390),(1024,768),(1366,1024)]:
        page.set_viewport_size({"width":width,"height":height})
        page.evaluate("game.event=3;game.eventCar=1;game.startRace()")
        page.wait_for_selector(".stunts")
        assert page.evaluate("""()=>{let buttons=[...document.querySelectorAll('.touch button')];
          return buttons.length===7 && buttons.every(b=>{const r=b.getBoundingClientRect();
            return r.width>=44 && r.height>=44 && b===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)})}""")
        controls = page.evaluate("""()=>Object.fromEntries([...document.querySelectorAll('.touch button')].map(b=>{
          const r=b.getBoundingClientRect();
          return [b.ariaLabel,{x:r.x+r.width/2,y:r.y+r.height/2}];
        }))""")
        assert controls["Stoppie"]["x"] < controls["Wheelie"]["x"] < controls["Accelerate"]["x"]
        assert controls["Accelerate"]["y"] < controls["Brake or reverse"]["y"]
        assert controls["Accelerate"]["x"] == controls["Brake or reverse"]["x"]
        assert controls["Handbrake"]["y"] == controls["Steer left"]["y"]
        assert page.evaluate("""()=>document.querySelector('.speed').getBoundingClientRect().bottom <=
            document.querySelector('.pedals').getBoundingClientRect().top""")
        for stunt,key in [("Wheelie","controlleft"),("Stoppie","shiftleft"),("Handbrake"," ")]:
            points = [dict(controls[name],id=i) for i,name in enumerate(["Steer left","Accelerate",stunt])]
            session.send("Input.dispatchTouchEvent",dict(type="touchStart",touchPoints=points))
            assert page.evaluate("k=>['a','w',k].every(x=>game.keys.has(x))",key)
            session.send("Input.dispatchTouchEvent",dict(type="touchEnd",touchPoints=[]))
            assert page.evaluate("()=>game.keys.size===0")
        print("Touch hit targets",width,height,flush=True)
    checks=page.evaluate("""()=>{
      const g=game;
      g.startRace(true);
      const r=g.race;r.countdown=0;
      g.drive.damage=.5;
      g.recover();
      const expected=r.player.left;
      const x=g.p.x,z=g.p.z;
      g.keys.add('w');
      for(let n=0;n<120;n++)g.tick();
      const held=g.p.x===x && g.p.z===z && r.player.left===expected-120 && r.repairTicks===0 && r.racers[1].speed>0;
      g.go('photo');g.go('play');
      const practice=!r.eligible;
      g.startRace(true);
      const fresh=g.race.eligible;
      g.race.countdown=0;
      g.race.player.left=25;g.recover();
      for(let n=0;n<25;n++)g.tick();
      const expired=g.page==='results' && g.race.player.out;
      g.leaveRace();
      return {held,practice,fresh,expired}
    }""")
    print(checks,flush=True)
    assert all(checks.values())
    # Use a separate browser origin slot from the active game's standard profile.
    check=page.evaluate("""async()=>{
      const store=await import('/src/storage.ts');
      const req=indexedDB.open('rallygon-v1');
      const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=reject});
      const read=()=>new Promise(resolve=>{
        const r=db.transaction('profiles').objectStore('profiles').get('true');
        r.onsuccess=()=>resolve(r.result);
      });
      store.saveProfile(true,'{"xp":123}',"[]");
      store.saveProfile(true,'{"xp":456}',"[]");
      let list;
      for(let i=0;i<60;i++){
        list=await read(); if(list?.length===2)break;
        await new Promise(r=>setTimeout(r,50))
      }
      if(list?.length!==2) throw new Error("missing backup");
      list[0].text=list[0].text.replace('456','999');
      await new Promise(resolve=>{
        const tx=db.transaction("profiles","readwrite");
        tx.objectStore("profiles").put(list,'true');tx.oncomplete=resolve
      });
      localStorage.setItem('trail1true','{"xp":888}');
      const reloaded=await import('/src/storage.ts?integrity-check');
      await reloaded.openProfiles();
      return [JSON.parse(reloaded.profileText(true)).xp,reloaded.storageWarning];
    }""")
    print("Save recovery",check,flush=True)
    assert check[0]==123 and check[1]
    assert not errors,errors
    browser.close()
