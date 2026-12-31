import { openProfiles, storageWarning } from "./storage";
import { modes, difficulties, distance } from "./race";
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
  ArrowBigLeft,
  ArrowBigRight,
  ArrowBigUp,
  ArrowBigDown,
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
import { MenuMusic } from "./menuMusic";
import { useState } from "react";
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
      s = g.map ? 0.6 : 0.8;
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
    if (g.race) {
      for (const r of g.race.racers.slice(1))
        if (!r.place && !r.out) {
          c.fillStyle = "#77efff";
          c.beginPath();
          c.arc(r.x - p.x, r.z - p.z, 6 / s, 0, 7);
          c.fill();
        }
      const ghost = g.race.ghostPoint;
      if (ghost) {
        c.strokeStyle = "#e8b0ff";
        c.lineWidth = 4 / s;
        c.beginPath();
        c.arc(ghost.x - p.x, ghost.z - p.z, 10 / s, 0, 7);
        c.stroke();
      }
      const { target, upcoming, gates } = g.race;
      for (const gate of [upcoming, target]) {
        if (!gate) continue;
        const active = gate === target;
        const scale = Math.min(
          1,
          (active && upcoming ? 103 : 129) / (s * distance(gate, p)),
        );
        c.fillStyle = c.strokeStyle =
          gate === gates.at(-1) ? "#ff4636" : "#ffdf29";
        c.beginPath();
        c.arc(
          (gate.x - p.x) * scale,
          (gate.z - p.z) * scale,
          (active ? 11 : 9) / s,
          0,
          7,
        );
        c.lineWidth = 4 / s;
        if (active) c.fill();
        else c.stroke();
      }
    } else if (g.point) {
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
        if (g.race) {
          g.map = false;
          g.refresh();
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
function StuntIcon({ wheelie = false }: { wheelie?: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g transform={wheelie ? "rotate(32 32 34)" : "rotate(-32 32 34)"}>
        <circle cx="14" cy="42" r="9" />
        <circle cx="50" cy="42" r="9" />
        <path d="M14 42 21 21l-6-2M19 29l12 11h7l-6-10-11-4M50 42l-18-2M30 30l22-2-15 10" />
      </g>
      {wheelie ? (
        <>
          <circle cx="43" cy="12" r="6" />
          <path d="M18 18l11 5 10-3-7 13-10 4 8 10M38 20l-1 16-6 3" />
        </>
      ) : (
        <>
          <circle cx="20" cy="14" r="6" />
          <path d="M16 32l4-9 14-3 5 5-10 8 7 8M24 21l-2 8-6 3" />
        </>
      )}
    </svg>
  );
}

function BrakePedal() {
  return (
    <svg
      viewBox="0 0 48 36"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <rect x="2" y="2" width="44" height="32" rx="6" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle
          key={i}
          cx={10.5 + 9 * (i % 4)}
          cy={9 + 9 * Math.floor(i / 4)}
          r="2.3"
        />
      ))}
    </svg>
  );
}

function App() {
  const [, update] = useReducer((n) => n + 1, 0);
  g.refresh = update;
  const [music] = useState(() => new MenuMusic(update));
  const inMenu = !g.active;
  useEffect(() => music.listen(), [music]);
  useEffect(() => music.enter(inMenu), [music, inMenu]);
  let p = g.p,
    race = g.race,
    gate = race?.target,
    page = g.page,
    v = vehicles[p.car],
    home = page === "home",
    play = page === "play",
    garage = page === "garage",
    photo = page === "photo";
  const swatches = (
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
              color: ["White", "Yellow", "Green", "Mint", "Pink"].includes(name)
                ? "#15191d"
                : "white",
            }}
            onClick={() => {
              p.color = c;
              g.change();
              g.save();
            }}
          >
            {p.color === c && <Check />}
          </button>
        );
      })}
    </div>
  );
  let go = (s: string) => () => g.go(s);
  function toggle(k: keyof Save, label: string) {
    return (
      <button
        className="row"
        onClick={() => {
          Object.assign(p, { [k]: !p[k] });
          if (k === "motionBlur") g.save();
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
  const warning = race?.repairTicks
    ? "Repairing · " + (race.repairTicks / 60).toFixed(1) + " s"
    : race?.launchDelay
      ? "False start · 0.5 s hold"
      : race?.countdown && g.keys.has("w")
        ? "Release throttle before GO"
        : race && race.offCourse > 8
          ? "Off course · return to road"
          : race && race.wrongWay >= 30
            ? "Wrong way"
            : g.drive.flooded
              ? "Deep water · find a bridge"
              : g.drive.tipped
                ? "Overturned · recover ↺"
                : "";
  let touch = (k: string, s: React.ReactNode, label: string) => (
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
      {home && storageWarning && (
        <div className="driveWarning">{storageWarning}</div>
      )}
      {home && (
        <>
          <div className="shade rallyShade" />
          <header>
            <div className="logo">
              <MountainSnow size={36} strokeWidth={2.4} />
              <span>RALLYGON　/　OFF-ROAD</span>
            </div>
            <div>
              <button
                className="icon"
                aria-label="Menu music"
                data-menu-speaker=""
                aria-pressed={music.active}
                title={
                  music.unavailable
                    ? "Menu music unavailable · Tap to retry"
                    : music.active
                      ? "Mute menu music"
                      : "Enable menu music"
                }
                onClick={() => music.toggleSpeaker()}
              >
                {music.active ? <Volume2 size={21} /> : <VolumeX size={21} />}
              </button>
              {icon("Settings", Settings2, go("settings"))}
            </div>
          </header>
          <main className="paddock">
            <div className="stamp">
              <span className="checkers" /> 04 MODES　/　08 VEHICLES
            </div>
            <h1>
              Rally<em>Gon</em>
            </h1>
            <button className="primary" onClick={go("modes")}>
              Game modes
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
          </main>
          <div className="paintDock">
            <div className="paintHead">
              {icon("Previous vehicle", ChevronLeft, () => {
                p.car = mod(p.car - 1, vehicles.length);
                g.change();
                g.save();
              })}
              <span>{v.name}</span>
              {icon("Next vehicle", ChevronRight, () => {
                p.car = (p.car + 1) % vehicles.length;
                g.change();
                g.save();
              })}
            </div>
            {swatches}
          </div>
          <footer>
            <MapPin size={17} />
            {name}
            <span />
            {clock(p.hour)} {p.sky ? <Cloud size={16} /> : <Sun size={16} />}
          </footer>
        </>
      )}
      {play && (
        <>
          <header>
            {race && gate ? (
              <div className="raceHud">
                {race.mode !== 2 && <b>P{race.rank}/6</b>}
                {race.mode !== 2 && (
                  <span>
                    {race.player.next + 1}/{race.gates.length}
                  </span>
                )}
                <span
                  style={{
                    color: gate === race.gates.at(-1) ? "#ff8b7b" : "#ffdf32",
                  }}
                >
                  <i
                    style={{
                      transform:
                        "rotate(" +
                        (Math.atan2(gate.x - p.x, p.z - gate.z) - p.yaw) +
                        "rad)",
                    }}
                  >
                    ↑
                  </i>{" "}
                  {Math.ceil(distance(gate, p))} m
                </span>
                <b
                  style={{
                    color: race.player.left <= 300 ? "#ff8167" : "white",
                  }}
                >
                  {race.mode === 1
                    ? (race.elapsed / 60).toFixed(1)
                    : Math.ceil(race.player.left / 60)}{" "}
                  s
                </b>
              </div>
            ) : (
              <div className="chip">
                {p.sky ? <Cloud /> : <Sun />}
                {clock(p.hour)} · {name}
              </div>
            )}
            <div>
              {icon("Lights", Lightbulb, () => g.action("l"))}
              {icon("Camera", Camera, () => g.action("c"))}
              {icon("Recover", RotateCcw, () => g.action("r"))}
              {icon("Pause", Pause, go("pause"))}
            </div>
          </header>
          {warning && (
            <div className="driveWarning" role="status">
              {warning}
            </div>
          )}
          {race?.countdown ? (
            <div className="countIn">{Math.ceil(race.countdown / 60)}</div>
          ) : race && race.elapsed < 22 && !race.launchDelay ? (
            <div className="countIn">GO</div>
          ) : null}
          {!race && (
            <div className="compass">
              {
                ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
                  mod(Math.round((p.yaw * 4) / Math.PI), 8)
                ]
              }
              　{Math.floor(mod((p.yaw * 180) / Math.PI, 360))}°
            </div>
          )}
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
              {!race && "Tap map to " + (g.point ? "clear" : "pin") + " · "}
              Close ×
            </button>
          )}
          <div className="speed">
            {g.drive.damage > 0 && (
              <div className="damage">
                Damage {Math.round(g.drive.damage * 100)}% · ↺
              </div>
            )}
            <strong>{speed}</strong> km/h　
            {g.drive.speed < 0 ? "R" : 1 + Math.floor(speed / 32)}
            <br />
            {race?.practice
              ? "Practice"
              : race
                ? race.mode === 2
                  ? "Time Trial"
                  : race.racers.filter((r) => r.out).length + " out"
                : (g.session / 1000).toFixed(2) +
                  " km · " +
                  (g.box ? "Sandbox" : "Lv " + level(p))}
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
                  : !race && p.challenge && g.session < 5000
                    ? "Trek · " + (g.session / 1000).toFixed(1) + " / 5 km"
                    : ""}
          </div>
          <div className="touch">
            <div className="steering">
              {touch("a", <ArrowBigLeft />, "Steer left")}
              {touch("d", <ArrowBigRight />, "Steer right")}
            </div>
            <div className="pedals">
              {[1, 2, 5, 6].includes(p.car) && (
                <div className="stunts">
                  {touch("shiftleft", <StuntIcon />, "Stoppie")}
                  {touch("controlleft", <StuntIcon wheelie />, "Wheelie")}
                </div>
              )}
              {touch("w", <ArrowBigUp />, "Accelerate")}
              {touch(" ", <BrakePedal />, "Handbrake")}
              {touch("s", <ArrowBigDown />, "Brake or reverse")}
            </div>
          </div>
        </>
      )}
      {!home && !play && (
        <section
          data-page={page}
          key={page}
          className={
            photo ? "photo" : garage || page === "journey" ? "preview" : ""
          }
        >
          {page !== "results" && (
            <div className="heading">
              {icon(
                "Back",
                ChevronLeft,
                go(
                  page === "race setup" || page === "roam"
                    ? "modes"
                    : g.active
                      ? photo || page === "pause"
                        ? "play"
                        : "pause"
                      : "home",
                ),
              )}
              <h2>
                {page === "race setup"
                  ? modes[g.event]
                  : page === "roam"
                    ? "Free Roam"
                    : page === "modes"
                      ? "Game modes"
                      : page === "guide"
                        ? "How to play"
                        : page === "journey"
                          ? "New journey"
                          : page === "pause"
                            ? "Paused"
                            : page}
              </h2>
            </div>
          )}
          {page === "modes" && (
            <>
              {modes.map((title, i) => (
                <button
                  key={title}
                  className="modeCard"
                  onClick={() => {
                    if (i === 0) {
                      g.go("roam");
                      return;
                    }
                    g.event = i;
                    g.eventCar = p.car;
                    g.multiplayer = false;
                    g.go("race setup");
                  }}
                >
                  <b>0{i + 1}</b>
                  <span>
                    {title}
                    <small>
                      {
                        [
                          "Explore, change vehicles and shape your world",
                          "Six racers · three podium places",
                          "One finish · stay out of water",
                          "15 seconds per gate · survive elimination",
                        ][i]
                      }
                    </small>
                  </span>
                  <ArrowRight />
                </button>
              ))}
            </>
          )}
          {page === "roam" && (
            <>
              <button
                className="primary"
                onClick={() => (p.started ? g.begin() : g.go("journey"))}
              >
                {p.started ? "Continue journey" : "Start journey"}
                <ArrowRight />
              </button>
              {p.started && (
                <button onClick={go("journey")}>New journey</button>
              )}
              <button onClick={go("garage")}>Garage</button>
              <button onClick={go("world")}>World</button>
            </>
          )}
          {page === "race setup" && (
            <>
              {g.event !== 2 && (
                <div className="raceTabs">
                  {["Single player", "Multiplayer"].map((label, i) => (
                    <button
                      key={label}
                      aria-pressed={g.multiplayer === !!i}
                      onClick={() => {
                        g.multiplayer = !!i;
                        update();
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {g.multiplayer ? (
                <p className="coming">Multiplayer · Coming soon</p>
              ) : (
                <>
                  <p className="rules">
                    Pausing makes this a practice run.{" "}
                    {g.event === 2
                      ? "60 s per road kilometre. Stay dry and use bridges."
                      : g.event === 1
                        ? "Stay near the road and pass yellow gates in order. Finish in the top three."
                        : "Stay near the road. Get 15 s per gate. Finish first or be the last racer left."}
                  </p>
                  {g.event !== 2 && (
                    <>
                      {select(
                        "Bot difficulty",
                        difficulties,
                        g.difficulty,
                        (n) => (g.difficulty = n),
                      )}
                      {select(
                        "Gates incl. finish",
                        ["10", "15", "20"],
                        g.length,
                        (n) => (g.length = n),
                      )}
                    </>
                  )}
                  {select(
                    "Starting region",
                    regions,
                    g.start,
                    (n) => (g.start = n),
                  )}
                  {select(
                    "Vehicle",
                    vehicles.map((v) => v.name),
                    g.eventCar,
                    (n) => {
                      g.eventCar = n;
                    },
                  )}
                  <button className="primary" onClick={() => g.startRace()}>
                    {g.event === 2 ? "Start trial" : "Start race"}
                    <ArrowRight />
                  </button>
                </>
              )}
            </>
          )}
          {page === "results" && race && (
            <div className={"classification " + (race.player.out ? "dnf" : "")}>
              <div className="verdict">
                <div className="stamp">
                  <span className="checkers" /> RallyGon　/　{modes[race.mode]}
                </div>
                <div className="finishTitle">{race.result}</div>
                <div className="finishCar">
                  <CarFront size={18} />
                  {v.name}　/　{regions[g.start]}
                </div>
                {race.rewardLimited && (
                  <div className="personalBest">Reward limit · best saved</div>
                )}
                {race.practice && (
                  <div className="personalBest">
                    {race.practice} · Practice only
                  </div>
                )}
                {!race.practice && race.best > 0 && (
                  <div className="personalBest">
                    Local best {(race.best / 60).toFixed(2)} s
                    {race.reward > 0 &&
                      ` · +${race.reward} XP · +${race.reward / 2} credits`}
                  </div>
                )}
                <div className="raceStats">
                  <span>
                    Time<strong>{(race.elapsed / 60).toFixed(2)}s</strong>
                  </span>
                  <span>
                    Gates
                    <strong>
                      {race.player.next}/{race.gates.length}
                    </strong>
                  </span>
                  <span>
                    Distance<strong>{(g.session / 1000).toFixed(2)} km</strong>
                  </span>
                </div>
              </div>
              <div className="order">
                {race.mode === 2 ? (
                  <div
                    className="trialDial"
                    style={{
                      background:
                        "conic-gradient(var(--accent) " +
                        Math.min(
                          100,
                          (race.elapsed / (60 * race.seconds)) * 100,
                        ) +
                        "%,#ffffff20 0)",
                    }}
                  >
                    <span>
                      <Trophy />
                      Time limit
                      <strong>{Number(race.seconds.toFixed(2))}s</strong>
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="stamp">
                      {race.player.out ? "Standings" : "Final standings"}
                    </div>
                    {race.standings.map((r) => (
                      <div
                        className={"placing " + (r === race.player ? "me" : "")}
                        key={r.name}
                      >
                        <b>{r.place ? "0" + r.place : "—"}</b>
                        {r.name}
                        <span>
                          {r.out
                            ? "Out"
                            : r.place
                              ? (r.time / 60).toFixed(2) + " s"
                              : r.next + "/" + race.gates.length + " gates"}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
              <div className="finishActions">
                <button className="primary" onClick={() => g.startRace(true)}>
                  <RotateCcw />
                  Retry course
                </button>
                <label className="retryVehicle">
                  Retry with another vehicle
                  <select
                    aria-label="Retry with another vehicle"
                    value=""
                    onChange={(e) => {
                      g.eventCar = Number(e.target.value);
                      g.startRace(true);
                    }}
                  >
                    <option disabled value="">
                      Retry with another vehicle
                    </option>
                    {vehicles.map(
                      (model, i) =>
                        i !== p.car && (
                          <option key={i} value={i}>
                            {model.name}
                          </option>
                        ),
                    )}
                  </select>
                </label>
                <button onClick={() => g.leaveRace()}>
                  Game modes
                  <ArrowRight />
                </button>
              </div>
            </div>
          )}
          {page === "pause" && race && (
            <>
              <button className="primary" onClick={go("play")}>
                Resume
              </button>
              <p>Practice · Restart for rewards and records</p>
              <button
                disabled={
                  !!(race.countdown || race.launchDelay || race.repairTicks)
                }
                onClick={() => g.recover()}
              >
                Repair at last gate · 2 s
              </button>
              <button onClick={() => g.startRace(true)}>Restart race</button>
              <button onClick={() => g.leaveRace()}>Quit race</button>
            </>
          )}
          {page === "pause" && !race && (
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
                  Sandbox profile <b>{g.box ? "On" : "Off"}</b>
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
                  {swatches}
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
                        const seed = Number(e.target.value);
                        if (Number.isSafeInteger(seed)) p.seed = seed;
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

                onClick={() => {
                  if (garage) {
                    g.save();
                    g.go(g.active ? "play" : "home");
                  } else g.begin(true);
                }}
              >
                {garage ? "Select vehicle" : "Drive"}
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
              {!race && world}
              <button
                onClick={() => {
                  let a = document.createElement("a");
                  a.download = "RallyGon.png";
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
              {toggle("motionBlur", "Motion blur")}
              {toggle("ao", "Ambient occlusion")}
              {toggle("rays", "Sun rays & lens flare")}
              {slider("dof", "Depth of field", 0, 1.5, 0.05)}
              {slider("fov", "Field of view", 35, 92, 1)}
              {slider("zoom", "Chase distance", 4, 13)}
              {slider("sensitivity", "Sensitivity", 0.25, 2)}
              <button
                className="row"
                onClick={() => music.set(!music.enabled, music.volume)}
              >
                Background Music<b>{music.enabled ? "On" : "Off"}</b>
              </button>
              <label>
                Music Volume <b>{music.volume}%</b>
                <input
                  type="range"
                  aria-label="Music Volume"
                  min="0"
                  max="100"
                  value={music.volume}
                  onChange={(e) => music.set(music.enabled, +e.target.value)}
                />
              </label>
              {music.unavailable && <p>Menu music unavailable</p>}
              {toggle("mute", "Mute game sounds")}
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
              <details className="musicCredits">
                <summary>Music Credits</summary>
                <p>
                  <strong>Magic Space</strong>
                  <br />
                  Music by CodeManu
                  <br />
                  License: CC0 1.0 – Public Domain
                  <br />
                  Source:{" "}
                  <a
                    href="https://opengameart.org/content/magic-space"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    https://opengameart.org/content/magic-space
                  </a>
                </p>
              </details>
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
                lookouts to earn XP. All vehicles are available from the start.
              </p>
              <p>
                WASD / arrows　Drive
                <br />
                Left Shift · Stoppie　 Left Ctrl · Wheelie　 Ground and air on
                bikes, ATV and Monster Truck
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
                In landscape, steer with the left arrows. Hold ↑ to accelerate
                or ↓ to brake and reverse. The dotted pedal is the handbrake. On
                supported vehicles, hold the left rider for a stoppie or the
                right rider for a wheelie.
              </p>
            </>
          )}
        </section>
      )}
    </>
  );
}
Promise.all([R.init(), openProfiles()])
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
