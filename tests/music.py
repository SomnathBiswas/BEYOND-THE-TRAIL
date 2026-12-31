"""Exercise the shipped MP3 in Chromium with a Vite dev or preview server."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"),
                                  args=["--enable-unsafe-swiftshader", "--no-sandbox"])
    for touch in [False, True]:
        page = browser.new_page(viewport={"width": 844, "height": 390},
                                has_touch=touch, is_mobile=touch)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("""
          window.tracks = [];
          const connect = AudioBufferSourceNode.prototype.connect;
          AudioBufferSourceNode.prototype.connect = function(node) {
            if(this.loop && this.loopEnd) {
              const meter = this.context.createAnalyser();
              node.connect(meter);
              tracks.push({source:this,gain:node.gain,ctx:this.context,meter});
            }
            return connect.call(this,node);
          };
          window.hideTab = value => {
            Object.defineProperty(document,'hidden',{configurable:true,value});
            document.dispatchEvent(new Event('visibilitychange'));
          }
        """)
        pattern = "**/audio/magic-space.mp3"
        page.goto(os.getenv("GAME_URL","http://localhost:3045"))
        speaker = page.locator('[aria-label="Menu music"]')
        speaker.wait_for()
        assert page.evaluate("tracks.length===0")
        settings = page.locator('[aria-label="Settings"]')
        assert speaker.get_attribute("aria-pressed") == "false"
        speaker.tap() if touch else speaker.click()
        wait = page.wait_for_function
        wait("tracks.length===1 && tracks[0].gain.value>0 && tracks[0].gain.value<.24")
        wait("tracks[0].gain.value===.25 && tracks[0].ctx.currentTime>3")
        assert page.evaluate("""()=>{
          const {loopStart,loopEnd,buffer}=tracks[0].source;
          const data=buffer.getChannelData(0);
          return Math.abs(loopEnd-loopStart-128*60/140)<.006 && buffer.numberOfChannels===2 &&
            Math.abs(data[Math.round(loopEnd*buffer.sampleRate)-1]-data[Math.round(loopStart*buffer.sampleRate)])<.1;
        }""")
        audible = """() => {
          if(tracks.length !== 1) return false;
          const samples = new Float32Array(2048);
          tracks[0].meter.getFloatTimeDomainData(samples);
          return samples.some(x => Math.abs(x) > .001);
        }"""
        wait(audible)
        settings.tap() if touch else settings.click()
        slider = page.get_by_label("Music Volume")
        slider.press("ArrowRight")
        wait("Math.abs(tracks[0].gain.value-.26)<.001")
        page.get_by_text("Music Credits").click()
        link = page.locator(".musicCredits a")
        assert link.get_attribute("target") == "_blank"
        assert link.get_attribute("href") == "https://opengameart.org/content/magic-space"
        assert "CC0 1.0" in page.locator(".musicCredits").inner_text()
        page.evaluate("hideTab(true)")
        wait("tracks[0].ctx.state==='suspended'")
        page.evaluate("hideTab(false)")
        wait("tracks[0].ctx.state==='running' && tracks[0].gain.value>.25")
        back = page.get_by_label("Back",exact=True)
        back.click()
        page.get_by_text("Garage",exact=True).click()
        back.click()
        page.get_by_text("Game modes",exact=True).click()
        page.locator('section button').filter(has_text="Explore, change vehicles").click()
        page.get_by_text("Start journey",exact=True).click()
        page.get_by_text("Drive",exact=True).click()
        wait("tracks[0].gain.value<.25 && tracks[0].gain.value>0")
        wait("tracks[0].ctx.state==='suspended' && tracks[0].gain.value<.01")
        page.get_by_label("Pause",exact=True).click()
        page.get_by_text("Save and exit").click()
        wait("tracks.length===1 && tracks[0].ctx.state==='running' && tracks[0].gain.value>0")
        speaker.click()
        wait("tracks[0].ctx.state==='suspended'")
        speaker.click()
        wait("tracks.length===1 && tracks[0].ctx.state==='running'")
        speaker.click()
        page.reload()
        speaker.wait_for()
        assert speaker.get_attribute("aria-pressed") == "false"
        settings.click()
        assert slider.input_value() == "26" and page.evaluate("!tracks.length")
        back.click()
        page.route(pattern,lambda route:route.abort())
        speaker.click()
        wait("""document.querySelector('[aria-label="Menu music"]').title.includes("unavailable")""")
        page.unroute(pattern)
        speaker.click()
        wait(audible)
        assert not errors, errors
        print("Passed", "touch" if touch else "desktop", flush=True)
        page.close()
    browser.close()
