"""Run against Vite with a one-second silent MP3 fixture (see README)."""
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
          const source = AudioContext.prototype.createMediaElementSource;
          AudioContext.prototype.createMediaElementSource = function(audio) {
            const node = source.call(this,audio);
            const connect = node.connect.bind(node);
            node.connect = gain => {
              window.tracks.push({audio,gain:gain.gain});
              audio.onseeking = () => window.looped = true;
              return connect(gain);
            };
            return node;
          };
        """)
        page.goto(os.getenv("GAME_URL","http://localhost:3037"))
        speaker = page.locator('[aria-label="Menu music"]')
        speaker.wait_for()
        assert page.evaluate("tracks.length===0")
        settings = page.locator('[aria-label="Settings"]')
        settings.tap() if touch else settings.click()
        def wait(condition):
            page.wait_for_function(condition,timeout=30000)
        wait("tracks.length===1 && tracks[0].gain.value>0 && tracks[0].gain.value<.24")
        wait("tracks[0].gain.value===.25 && window.looped && !tracks[0].audio.paused")
        slider = page.get_by_label("Music volume")
        slider.press("ArrowRight")
        wait("Math.abs(tracks[0].gain.value-.26)<.001")
        page.get_by_text("Music Credits").click()
        assert page.locator(".musicCredits a").get_attribute("target") == "_blank"
        page.evaluate("game.begin()")
        wait("tracks[0].gain.value<.25 && tracks[0].gain.value>0")
        wait("tracks[0].audio.paused && tracks[0].gain.value===0")
        page.evaluate("game.active=false;game.go('home')")
        wait("tracks.length===1 && !tracks[0].audio.paused && tracks[0].gain.value>0")
        speaker.click()
        wait("tracks[0].audio.paused")
        page.reload()
        speaker.wait_for()
        assert speaker.get_attribute("aria-pressed") == "false"
        settings.click()
        assert slider.input_value() == "26" and page.evaluate("!tracks.length")
        page.evaluate("game.go('home')")
        page.route("**/faster.mp3",lambda route:route.abort())
        speaker.click()
        wait("""document.querySelector('[aria-label="Menu music"]').title.includes("unavailable")""")
        assert not errors, errors
        print("Passed", "touch" if touch else "desktop", flush=True)
        page.close()
    browser.close()
