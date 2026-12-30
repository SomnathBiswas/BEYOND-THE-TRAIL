import { useEffect, useRef, useReducer } from "react";
import { createRoot } from "react-dom/client";
import R from "@dimforge/rapier3d-compat";
import { Engine } from "./engine";
import {
  level,
  regions,
  weather,
  vehicles,
  paintColors,
  mod,
  awards,
  type Save,
} from "./data";
import {
  MountainSnow,
  ArrowRight,
  CarFront,
  Settings2,
  Volume2,
  VolumeX,
  MapPin,
  BookOpen,
  Trophy,
  ChevronLeft,
  ChevronRight,
  Pause,
  Camera,
  RotateCcw,
  Sun,
  Cloud,
  Shuffle,
  SlidersHorizontal,
  Check,
  Play,
  Lightbulb,
} from "lucide-react";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/800.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "./style.css";
let g: Engine;
const clock = (h: number) =>
  [Math.floor(h), Math.floor((h % 1) * 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
function Mini() {
  let ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let c = ref.current!.getContext("2d")!,
      p = g.p,
      t = g.land,
      s = g.map ? 0.6 : 1.6;
    c.setTransform(s, 0, 0, s, 150, 150);
    c.fillStyle = "#193131dd";
    c.fillRect(-300, -300, 600, 600);
    c.strokeStyle = "#52b9cb";
    c.lineWidth = 11;
    const river = Math.round((p.z + 48) / 512) * 512 - 48;
    for (const z of [river - 512, river, river + 512]) {
      if (Math.abs(z - p.z) > 270) continue;
      c.beginPath();
      for (let x = -260; x <= 260; x += 5)
        c.lineTo(x, z - p.z - t.channel(p.x + x, z));
      c.stroke();
    }
    c.lineWidth = 6;
    c.strokeStyle = "#edcf94";
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      for (let z = -260; z <= 260; z += 5)
        c.lineTo((Math.round(p.x / 256) + i) * 256 + t.road(p.z + z) - p.x, z);
      c.stroke();
      c.beginPath();
      for (let x = -260; x <= 260; x += 5)
        c.lineTo(x, (Math.round(p.z / 384) + i) * 384 + t.cross(p.x + x) - p.z);
      c.stroke();
      for (let j = -2; j <= 2; j++) {
        let l = t.site(Math.round(p.x / 256) + i, Math.round(p.z / 256) + j);
        if (p.seen[l.id]) {
          c.fillStyle = "white";
          c.fillRect(l.x - p.x - 5, l.z - p.z - 5, 10, 10);
        }
      }
    }
    if (g.point) {
      c.fillStyle = "#ff6042";
      c.beginPath();
      c.arc(g.point[0] - p.x, g.point[1] - p.z, 10 / s, 0, 7);
      c.fill();
    }
    c.setTransform(1, 0, 0, 1, 150, 150);
    c.rotate(p.yaw);
    c.fillStyle = "#ffbd44";
    c.beginPath();
    c.moveTo(0, -20);
    c.lineTo(15, 15);
    c.lineTo(0, 10);
    c.lineTo(-15, 15);
    c.fill();
  });
  return (
    <canvas
      ref={ref}
      width="300"
      height="300"
      className={g.map ? "big map" : "map"}
      onClick={(e) => {
        if (!g.map) {
          g.map = true;
          return;
        }
        let r = e.currentTarget.getBoundingClientRect();
        g.point = g.point
          ? undefined
          : [
              g.p.x + 500 * ((e.clientX - r.left) / r.width - 0.5),
              g.p.z + 500 * ((e.clientY - r.top) / r.height - 0.5),
            ];
      }}
    />
  );
}
function App() {
  const [, update] = useReducer((n) => n + 1, 0);
  g.refresh = update;
  let p = g.p,
    page = g.page,
    v = vehicles[p.car],
    home = page === "home",
    play = page === "play",
    garage = page === "garage",
    photo = page === "photo";
  let go = (s: string) => () => g.go(s);
  function toggle(k: keyof Save, label: string) {
    return (
      <button
        className="row"
        onClick={() => {
          Object.assign(p, { [k]: !p[k] });
          if (k === "rack" || k === "spare") g.change();
          update();
        }}
      >
        {label}
        <b>{p[k] ? "On" : "Off"}</b>
      </button>
    );
  }
  function slider(k: keyof Save, label: string, min = 0, max = 1, step = 0.01) {
    return (
      <label>
        {label} <b>{k === "hour" ? clock(p.hour) : String(p[k])}</b>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={Number(p[k])}
          onChange={(e) => {
            Object.assign(p, { [k]: +e.target.value });
            if (k === "hour") p.cycle = false;
            update();
          }}
        />
      </label>
    );
  }
  function select(
    label: string,
    items: string[],
    value: number,
    set: (n: number) => void,
  ) {
    return (
      <label>
        {label}
        <select
          value={value}
          onChange={(e) => {
            set(+e.target.value);
            update();
          }}
        >
          {items.map((item, i) => (
            <option key={i} value={i}>
              {item}
            </option>
          ))}
        </select>
      </label>
    );
  }
  let world = (
    <>
      {select("Weather", weather, p.sky, (n) => {
        p.sky = n;
        p.auto = false;
      })}
      {slider("hour", "Time", 0, 23.983, 1 / 60)}
      {!photo && (
        <>
          {toggle("cycle", "Day / night cycle")}
          {slider("rate", "Clock speed", 0.5, 10, 0.5)}
          {toggle("auto", "Automatic weather")}
          {slider("intensity", "Intensity", 0, 1.5)}
          {slider("wind", "Wind", 0, 2)}
          {slider("fog", "Fog", 0.7, 2)}
          {toggle("flash", "Lightning")}
        </>
      )}
    </>
  );
  let icon = (name: string, I: typeof Sun, fn: () => void) => (
    <button title={name} aria-label={name} className="icon" onClick={fn}>
      <I size={21} />
    </button>
  );
  let name = regions[g.region],
    speed = Math.round(Math.abs(g.drive.speed) * 3.6);
  let touch = (k: string, s: string, label: string) => (
    <button
      aria-label={label}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        g.keys.add(k);
        g.haptics.pulse("control");
      }}
      onPointerUp={() => g.keys.delete(k)}
      onPointerCancel={() => g.keys.delete(k)}
      onLostPointerCapture={() => g.keys.delete(k)}
    >
      {s}
    </button>
  );
  return (
    <>
      {home && (
        <>
          <div className="shade" />
          <header>
            <div className="logo">
              <MountainSnow size={36} strokeWidth={2.4} />
              <span>BEYOND THE TRAIL</span>
            </div>
            <div>
              {icon("Toggle audio", p.mute ? VolumeX : Volume2, () => {
                p.mute = !p.mute;
                g.sound.start();
              })}
              {icon("Settings", Settings2, go("settings"))}
            </div>
          </header>
          <main>
            <div className="eyebrow">
              <i /> OFF-ROAD ADVENTURE
            </div>
            <h1>
              BEYOND
              <br />
              <em>THE TRAIL</em>
            </h1>
            <button
              className="primary"
              onClick={() => (p.started ? g.begin() : g.go("journey"))}
            >
              {p.started ? "Continue Journey" : "Start Journey"}
              <ArrowRight />
            </button>
            <div className="pair">
              <button onClick={go("garage")}>
                <CarFront /> Garage
              </button>
              <button onClick={go("world")}>
                <SlidersHorizontal /> World
              </button>
            </div>
            <nav>
              <button onClick={go("achievements")}>
                <Trophy />
                Achievements
              </button>
              <button onClick={go("guide")}>
                <BookOpen />
                How to play
              </button>
            </nav>
            {p.started && (
              <button className="plain" onClick={go("journey")}>
                Start new journey →
              </button>
            )}
          </main>
          <footer>
            <MapPin size={19} />
            {name}
            <span /> {clock(p.hour)}{" "}
            {p.sky ? <Cloud size={18} /> : <Sun size={18} />}
          </footer>
        </>
      )}
      {play && (
        <>
          <header>
            <div className="chip">
              {p.sky ? <Cloud /> : <Sun />}
              {clock(p.hour)} · {name}
            </div>
            <div>
              {icon("Lights", Lightbulb, () => g.action("l"))}
              {icon("Camera", Camera, () => g.action("c"))}
              {icon("Recover", RotateCcw, () => g.action("r"))}
              {icon("Pause", Pause, go("pause"))}
            </div>
          </header>
          <div className="compass">
            {
              ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
                mod(Math.round((p.yaw * 4) / Math.PI), 8)
              ]
            }
            　{Math.floor(mod((p.yaw * 180) / Math.PI, 360))}°
          </div>
          {g.mode === 1 && <div className="dash">{speed} km/h</div>}
          <Mini />
          {g.map && (
            <button
              className="close"
              onClick={() => {
                g.map = false;
                update();
              }}
            >
              Tap map to {g.point ? "clear" : "pin"} · Close ×
            </button>
          )}
          <div className="speed">
            <strong>{speed}</strong> km/h　
            {g.drive.speed < 0 ? "R" : 1 + Math.floor(speed / 32)}
            <br />
            {(g.session / 1000).toFixed(2)} km ·{" "}
            {g.box ? "Sandbox" : "Lv " + level(p)}
          </div>
          <div className="hint">
            {g.drive.tipped || g.stuck > 100
              ? navigator.maxTouchPoints
                ? "Stuck? Tap ↺ to recover"
                : "Stuck? Press R to recover"
              : performance.now() < g.until
                ? g.toast
                : g.session < 25
                  ? matchMedia("(pointer:coarse)").matches
                    ? "Hold ▲ to drive"
                    : "WASD to drive　 C camera　 Esc pause"
                  : p.challenge && g.session < 5000
                    ? "Trek · " + (g.session / 1000).toFixed(1) + " / 5 km"
                    : ""}
          </div>
          <div className="touch">
            <div>
              {touch("a", "◀", "Steer left")}
              {touch("d", "▶", "Steer right")}
            </div>
            <div>
              {touch(" ", "P", "Handbrake")}
              {touch("s", "▼", "Brake or reverse")}
              {touch("w", "▲", "Accelerate")}
            </div>
          </div>
        </>
      )}
      {!home && !play && (
        <section
          key={page}
          className={
            photo ? "photo" : garage || page === "journey" ? "preview" : ""
          }
        >
          <div className="heading">
            {icon(
              "Back",
              ChevronLeft,
              go(
                g.active
                  ? photo || page === "pause"
                    ? "play"
                    : "pause"
                  : "home",
              ),
            )}
            <h2>
              {page === "guide"
                ? "How to play"
                : page === "journey"
                  ? "New journey"
                  : page === "pause"
                    ? "Paused"
                    : page}
            </h2>
          </div>
          {page === "pause" && (
            <>
              <button className="primary" onClick={go("play")}>
                Resume <Play />
              </button>
              {[
                "photo",
                "garage",
                "world",
                "settings",
                "achievements",
                "guide",
              ].map((k) => (
                <button key={k} onClick={go(k)}>
                  {k === "guide" ? "How to play" : k}
                </button>
              ))}
              <button onClick={() => g.recover()}>Recover vehicle</button>
              <button
                onClick={() => {
                  g.save();
                  g.active = false;
                  g.go("home");
                }}
              >
                Save and exit
              </button>
            </>
          )}
          {(page === "journey" || garage) && (
            <>
              {!g.active && (
                <button className="row" onClick={() => g.switchBox()}>
                  Sandbox · all vehicles <b>{g.box ? "On" : "Off"}</b>
                </button>
              )}
              <div className="row">
                {icon("Previous vehicle", ChevronLeft, () => {
                  p.car = mod(p.car - 1, vehicles.length);
                  g.change();
                })}
                <strong>{v.name}</strong>
                {icon("Next vehicle", ChevronRight, () => {
                  p.car = (p.car + 1) % vehicles.length;
                  g.change();
                })}
              </div>
              {garage && (
                <>
                  <p>
                    {Math.round(v.speed * 3.6)} km/h · {v.clearance} cm
                    clearance
                  </p>
                  {["Speed", "Acceleration", "Handling", "Traction"].map(
                    (s, i) => (
                      <label key={s}>
                        {s}
                        <progress
                          max={1}
                          value={
                            [
                              v.speed / 42,
                              v.accel / 13,
                              v.turn / 3,
                              v.traction / 100,
                            ][i]
                          }
                        />
                      </label>
                    ),
                  )}
                  {select(
                    "Livery",
                    ["Factory", "Expedition", "Rally", "Rescue"],
                    p.livery,
                    (n) => {
                      p.livery = n;
                      g.change();
                    },
                  )}
                  <div className="colors">
                    {v.paints.map((name) => {
                      const c = paintColors[name];
                      return (
                        <button
                          key={name}
                          aria-label={name}
                          title={name}
                          aria-pressed={p.color === c}
                          style={{
                            background: c,
                            color: [
                              "White",
                              "Yellow",
                              "Green",
                              "Mint",
                              "Pink",
                            ].includes(name)
                              ? "#15191d"
                              : "white",
                          }}
                          onClick={() => {
                            p.color = c;
                            g.change();
                          }}
                        >
                          {p.color === c && <Check />}
                        </button>
                      );
                    })}
                  </div>
                  {[0, 3, 6].includes(p.car) &&
                    toggle(
                      "rack",
                      p.car === 0 ? "Overhead bars" : "Roof luggage",
                    )}
                  {[0, 4, 6].includes(p.car) && toggle("spare", "Spare tire")}
                </>
              )}
              {!garage && (
                <>
                  {select(
                    "Starting region",
                    regions,
                    g.start,
                    (n) => (g.start = n),
                  )}
                  <label>
                    Seed
                    <input
                      type="number"
                      value={p.seed}
                      onChange={(e) => {
                        p.seed = +e.target.value;
                        update();
                      }}
                    />
                  </label>
                  <button
                    onClick={() => {
                      p.seed = Math.floor(Math.random() * 99999);
                      g.start = Math.floor(Math.random() * 6);
                      p.hour = 7 + Math.random() * 10;
                      p.sky = Math.floor(Math.random() * 9);
                      update();
                    }}
                  >
                    <Shuffle />
                    Random adventure
                  </button>
                  {select("Weather", weather, p.sky, (n) => (p.sky = n))}
                  {slider("hour", "Time", 0, 23.983, 1 / 60)}
                  {toggle("cycle", "Day / night cycle")}
                </>
              )}
              <button
                className="primary"
                disabled={!g.allowed}
                onClick={() => {
                  if (garage) {
                    g.save();
                    g.go(g.active ? "play" : "home");
                  } else g.begin(true);
                }}
              >
                {!g.allowed
                  ? "Unlock at level " + v.level
                  : garage
                    ? "Select vehicle"
                    : "Drive"}
                <ArrowRight />
              </button>
            </>
          )}
          {page === "world" && world}
          {photo && (
            <>
              {slider("dof", "Depth of field", 0, 1.5, 0.05)}
              {slider("zoom", "Distance", 3, 22)}
              {slider("fov", "Field of view", 32, 90, 1)}
              {world}
              <button
                onClick={() => {
                  let a = document.createElement("a");
                  a.download = "trail.png";
                  a.href = g.renderer.domElement.toDataURL();
                  a.click();
                }}
              >
                Capture photo <Camera />
              </button>
            </>
          )}
          {page === "settings" && (
            <>
              {select(
                "Graphics",
                ["Low", "Medium", "High", "Ultra"],
                p.quality,
                (n) => (p.quality = n),
              )}
              <p>
                {g.fps} FPS ·{" "}
                {g.fps < 28 ? "Low recommended" : "Current preset suitable"}
              </p>
              {toggle("ao", "Ambient occlusion")}
              {toggle("rays", "Sun rays & lens flare")}
              {slider("dof", "Depth of field", 0, 1.5, 0.05)}
              {slider("fov", "Field of view", 35, 92, 1)}
              {slider("zoom", "Chase distance", 4, 13)}
              {slider("sensitivity", "Sensitivity", 0.25, 2)}
              {toggle("mute", "Mute")}
              {g.haptics.supported && (
                <button
                  className="row"
                  onClick={() => {
                    g.haptics.toggle();
                    update();
                  }}
                >
                  Haptics<b>{g.haptics.enabled ? "On" : "Off"}</b>
                </button>
              )}
              {slider("master", "Master")}
              {slider("motor", "Engine")}
              {slider("ambient", "Environment")}
              <button
                className="row"
                onClick={() => {
                  g.toggleBattery();
                  update();
                }}
              >
                Battery saver · 30 FPS<b>{g.battery ? "On" : "Off"}</b>
              </button>
              {![1, 5].includes(p.car) && (
                <>
                  <button
                    className="row"
                    onClick={() => {
                      g.drive.fourWheel = !g.drive.fourWheel;
                      update();
                    }}
                  >
                    Drive<b>{g.drive.fourWheel ? "4WD" : "Rear wheels"}</b>
                  </button>
                  {g.drive.fourWheel && (
                    <button
                      className="row"
                      onClick={() => {
                        g.drive.locked = !g.drive.locked;
                        update();
                      }}
                    >
                      Differential<b>{g.drive.locked ? "Locked" : "Open"}</b>
                    </button>
                  )}
                </>
              )}
              {g.session < 5000 ? (
                toggle("challenge", "5 km challenge")
              ) : (
                <p>5 km trek finished</p>
              )}
              <button
                onClick={() => {
                  if (confirm("Reset this profile permanently?")) g.wipe();
                }}
              >
                Reset profile
              </button>
            </>
          )}
          {page === "achievements" && (
            <>
              <p>
                Level {level(p)} · {p.xp} XP · {p.cash} credits
                <br />
                {(p.dist / 1000).toFixed(2)} km explored
              </p>
              {Object.keys(awards(p)).map((k) => (
                <div className="row" key={k}>
                  {k}
                  {p.badges.includes(k) ? <Check /> : "—"}
                </div>
              ))}
            </>
          )}
          {page === "guide" && (
            <>
              <p>
                Follow the dirt tracks or head into the hills. Find lodges and
                lookouts to earn XP. Each 200 XP unlocks another level.
              </p>
              <p>
                WASD / arrows　Drive
                <br />
                In air　W / S to pitch up / down on bikes, ATV and Monster Truck
                <br />
                Space　Handbrake
                <br />
                Drag　Orbit camera
                <br />
                C　Switch camera
                <br />
                H / L　Headlights
                <br />
                B　Horn
                <br />
                R　Return to trail
                <br />
                M　Map · tap to pin
                <br />
                P　Photo mode
                <br />
                Esc　Pause or return
              </p>
              <p>
                On touchscreens, hold the arrows to drive and P to brake. Use
                landscape orientation to play.
              </p>
            </>
          )}
        </section>
      )}
    </>
  );
}
R.init()
  .then(() => {
    g = new Engine();
    if (import.meta.env.DEV) Object.assign(window, { game: g });
    createRoot(document.getElementById("root")!).render(<App />);
  })
  .catch((error) => {
    console.error(error);
    document.getElementById("loading")!.textContent =
      "Could not start. Check WebGL2 and reload.";
  });
