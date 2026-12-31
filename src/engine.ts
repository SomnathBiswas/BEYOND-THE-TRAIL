import { saveProfile } from "./storage";
import { Records } from "./records";
import { Chase } from "./chase";
import { Race, course, trialCourse, gateSeconds } from "./race";
import { RaceView } from "./raceView";
import { reflectRiver } from "./river.ts";
import { Optics } from "./optics";
import { Tracks } from "./tracks";
import { Wilderness } from "./wilderness";
import { Haptics } from "./haptics";
import { Effects } from "./effects";

import * as T from "three";
import { Land } from "./world";
import { car, parkOnTerrain } from "./car";
import { Sound } from "./audio";
import { Drive } from "./drive";
import { Sky } from "./sky";
import {
  normalizePaint,
  read,
  fresh,
  vehicles,
  regions,
  awards,
  clamp,
  mod,
} from "./data";
export class Engine {
  optics = new Optics();
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(60, 1, 0.05, 900);
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector("canvas")!,
    antialias: !navigator.maxTouchPoints && innerWidth >= 800,
    preserveDrawingBuffer: true,
  });
  tracks = new Tracks(this.scene);
  wildlife = new Wilderness(this.scene);
  effects = new Effects(this.scene);
  sky = new Sky(this.scene);
  p = read(false);
  box = false;
  land = new Land(this.p.seed);
  drive = new Drive();
  model = car(this.p);
  sound = new Sound();
  haptics = new Haptics();
  keys = new Set<string>();
  page = "home";
  active = false;
  start = 0;
  session = 0;
  mode = 0;
  orbit = 0;
  tilt = 0.29;
  lights: boolean | null = null;
  map = false;
  point?: number[];
  toast = "";
  until = 0;
  refresh = () => {};
  fps = 0;
  scale = 1;
  chase = new Chase();
  battery = false;
  nextFrame = 0;
  loadPreferences() {
    try {
      this.battery = localStorage.getItem("trail.battery") === "on";
    } catch {}
  }
  toggleBattery() {
    this.battery = !this.battery;
    try {
      localStorage.setItem("trail.battery", this.battery ? "on" : "off");
    } catch {}
  }
  frames = 0;
  stamp = 0;
  last = 0;
  acc = 0;
  timer = 0;
  stuck = 0;
  paint = 0;
  rainClock = 0;
  private portraitGate = matchMedia(
    "(orientation: portrait) and (any-pointer: coarse), (orientation: portrait) and (max-width: 720px)",
  );
  constructor() {
    this.loadPreferences();
    const gate = document.getElementById("rotate")!;
    const fullscreen = gate.querySelector("button")!;
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    fullscreen.hidden = !document.fullscreenEnabled || !orientation?.lock;
    fullscreen.onclick = async () => {
      try {
        await document.documentElement.requestFullscreen();
        await orientation.lock!("landscape");
      } catch {
        fullscreen.hidden = true;
        if (document.fullscreenElement) await document.exitFullscreen();
      }
    };
    const checkOrientation = () => {
      const blocked = this.portraitGate.matches;
      gate.hidden = !blocked;
      document.getElementById("root")!.inert = blocked;
      this.keys.clear();
      if (blocked && this.page === "play") {
        this.go("pause");
        this.sound.update(this.p, 0, false);
        this.save();
      }
    };
    this.portraitGate.addEventListener("change", checkOrientation);
    checkOrientation();
    this.scene.add(this.land.root, this.model.root);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.reset();
    let canvas = this.renderer.domElement;
    canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) {
        this.orbit -= e.movementX * 0.008 * this.p.sensitivity;
        this.tilt = clamp(this.tilt + e.movementY * 0.005, 0.04, 1.45);
      }
    };
    window.onkeydown = (e) => {
      if (this.portraitGate.matches) return;
      const key = this.key(e.key, e.code);
      if (
        this.page === "play" &&
        e.ctrlKey &&
        ["w", "a", "s", "d", " "].includes(key)
      )
        e.preventDefault();
      if (
        e.repeat ||
        (e.target instanceof HTMLInputElement && e.key !== "Escape")
      )
        return;
      if (key === "escape") {
        this.go(this.page === "play" ? "pause" : this.active ? "play" : "home");
        return;
      }
      if (this.page === "photo" && key === "p") this.go("play");
      if (this.page !== "play") return;
      this.action(key);
      if (this.page === "play") this.keys.add(key);
    };
    window.onkeyup = (e) => this.keys.delete(this.key(e.key, e.code));
    window.onblur = () => {
      this.keys.clear();
      if (this.page === "play") this.go("pause");
    };
    document.onvisibilitychange = () => {
      if (document.hidden) {
        if (this.page === "play") this.go("pause");
        this.save();
      }
    };
    window.onpagehide = () => this.save();
    requestAnimationFrame(this.loop);
  }
  key(k: string, code?: string) {
    if (code === "ShiftLeft" || code === "ControlLeft")
      return code.toLowerCase();
    return (
      (
        {
          ArrowUp: "w",
          ArrowDown: "s",
          ArrowLeft: "a",
          ArrowRight: "d",
        } as Record<string, string>
      )[k] || k.toLowerCase()
    );
  }
  action(key: string) {
    if (key === "c") {
      this.mode = (this.mode + 1) % 4;
      this.orbit = 0;
      this.tilt = 0.29;
    }
    if (key === "p") this.go("photo");
    if (key === "m") this.map = !this.map;
    if (key === "l" || key === "h") this.lights = !(this.lights ?? this.night);
    if (key === "b") this.sound.tone(this.p);
    if (key === "r") this.recover();
  }
  get night() {
    return this.p.hour < 6.6 || this.p.hour > 17.8;
  }
  get region() {
    return this.land.biome(this.p.x, this.p.z);
  }
  go(page: string) {
    if (this.race?.result) page = "results";
    else if (
      this.race &&
      this.page === "play" &&
      (page === "pause" || page === "photo")
    )
      this.race.unrank("Paused");
    this.keys.clear();
    this.orbit = 0;
    this.tilt = 0.29;
    if (page === "home" && this.land.seed !== this.p.seed)
      this.p.seed = this.land.seed;
    this.page = page;
    this.refresh();
  }
  reset() {
    this.chase = new Chase();
    this.drive.reset(this.p, this.land);
    this.land.stream(this.p.x, this.p.z, this.p.quality);
  }
  change() {
    normalizePaint(this.p);
    this.scene.remove(this.model.root);
    this.model.decal?.dispose();
    this.model.root.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.model = car(this.p);
    this.scene.add(this.model.root);
    this.reset();
    this.refresh();
  }
  switchBox() {
    this.save();
    this.box = !this.box;
    this.p = read(this.box);
    this.load();
  }
  load() {
    this.tracks.clear();
    this.land.clear();
    this.land.seed = this.p.seed;
    this.change();
    this.session = 0;
    this.point = undefined;
  }
  records?: Records;
  race?: Race;
  raceView?: RaceView;
  profile?: typeof this.p;
  event = 1;
  eventCar = 0;
  difficulty = 1;
  length = 0;
  multiplayer = false;
  startRace(retry = false) {
    const prior = retry ? this.race : undefined;

    if (!this.profile) {
      this.save();
      this.profile = this.p;
    }
    this.raceView?.dispose();
    this.p = structuredClone(this.profile);
    this.p.car = this.eventCar;
    const p = this.p,
      t = this.land;
    p.z = -this.start * 820;
    p.x = t.road(p.z);
    p.yaw = Math.atan2(t.road(p.z - 3) - p.x, 3);
    const { gates, seconds } =
      prior ??
      (this.event === 2
        ? trialCourse(t, this.start)
        : {
            gates: course(t, this.start, [10, 15, 20][this.length]),
            seconds: gateSeconds,
          });
    if (this.event !== 2) p.x += 1.55;
    const race = (this.race = new Race(
      this.event,
      gates,
      seconds,
      this.difficulty,
      { x: p.x, z: p.z },
      vehicles[p.car].speed,
      Math.random,
      p.car,
      prior,
    ));
    if (!prior || !this.records) this.records = new Records(this.box);
    this.records.load(race, p.seed);
    for (const [i, r] of race.racers.entries())
      if (i) {
        r.x = t.road(r.z) + (i % 2 ? -1.55 : 1.55);
        r.yaw = Math.atan2(t.road(r.z - 1) - t.road(r.z), 1);
      }
    this.load();
    this.raceView = new RaceView(this.scene, p, race);
    this.map = false;
    this.acc = 0;
    this.stuck = 0;
    this.until = 0;
    p.started = true;
    this.begin();
    this.last = performance.now();
  }
  leaveRace() {
    if (!this.profile) return;
    this.raceView?.dispose();
    this.raceView = undefined;
    this.race = undefined;
    this.p = this.profile;
    this.profile = undefined;
    this.active = false;
    this.map = false;
    this.until = 0;
    this.load();
    this.go("modes");
  }
  begin(newGame = false) {
    this.sound.start();
    if (newGame || !this.p.started) {
      let p = this.p;
      p.x = 0;
      p.z = -this.start * 820;
      p.x = this.land.road(p.z);
      p.yaw = -0.5;
      this.load();
    }
    this.mode = 0;
    this.lights = null;
    this.active = this.p.started = true;
    this.go("play");
    this.save();
  }
  wipe() {
    this.p = fresh();
    this.records = undefined;
    this.active = false;
    this.load();
    try {
      saveProfile(this.box, JSON.stringify(this.p), "[]", true);
    } catch {
      this.note("Could not reset profile");
    }
    this.go("home");
  }
  save() {
    if (this.race) return;
    try {
      saveProfile(
        this.box,
        JSON.stringify({ ...this.p, seed: this.land.seed }),
      );
    } catch {
      this.note("Local storage unavailable");
    }
  }
  note(s: string) {
    this.toast = s;
    this.until = performance.now() + 3200;
  }
  recover() {
    if (
      this.race &&
      (this.race.countdown ||
        this.race.launchDelay ||
        this.race.repairTicks ||
        this.race.result)
    )
      return;
    this.haptics.pulse("recover");
    if (this.race) {
      const last = this.race.recover();
      this.p.z = last.z;
      this.p.x = last.x;
      this.p.yaw = Math.atan2(this.land.road(last.z - 3) - last.x, 3);
      this.reset();
      this.stuck = 0;
      this.go("play");
      return;
    }
    let p = this.p,
      r = this.land.road(p.z);
    p.x = r + 256 * Math.round((p.x - r) / 256);
    p.yaw = 0;
    this.reset();
    this.stuck = 0;
    this.go("play");
  }
  tick() {
    const race = this.race;
    if (race?.countdown) {
      if (
        race.countdown === 1 &&
        (this.keys.has("w") ||
          (navigator.getGamepads?.()[0]?.buttons[7]?.value ?? 0) > 0.2)
      )
        race.launchDelay = 30;
      race.tick(this.land, this.p, false);
      if (race.countdown % 60 === 0)
        this.sound.tone(this.p, race.countdown ? 400 : 800);
      return;
    }
    if (race)
      race.rain = this.p.sky >= 3 && this.p.sky <= 5 ? this.p.intensity : 0;
    const held = race && (race.launchDelay > 0 || race.repairTicks > 0);
    if (race && !held) race.moveBots(this.land);
    let p = this.p,
      b = this.region,
      fallSpeed = this.drive.vy,
      d = held ? 0 : this.drive.step(p, this.land, this.keys, race);
    if (race) {
      const next = race.player.next;

      const height = this.drive.y - this.land.ground(p.x, p.z);
      race.tick(
        this.land,
        p,
        this.land.surface(p.x, p.z) === "water" && height <= 0.15,
        height,
      );
      if (race.launchDelay) race.launchDelay--;
      if (race.repairTicks) race.repairTicks--;
      if (next !== race.player.next) this.sound.tone(p, 720);
      if (race.result) {
        this.session += d;
        if (this.profile && this.records) {
          this.records.finish(race, this.profile);
          if (race.eligible && race.player.place) {
            try {
              saveProfile(
                this.box,
                JSON.stringify(this.profile),
                JSON.stringify(this.records.entries),
              );
            } catch {
              this.note("Could not save result");
            }
          }
        }
        this.go("results");
        return;
      }
      if (race.mustRecover) {
        this.recover();
        this.note("Off course · returned to last gate");
        return;
      }
      if (
        !held &&
        !race.contactDelay &&
        this.drive.y <= this.land.ground(p.x, p.z) + 0.5
      ) {
        for (const rival of race.racers.slice(1)) {
          if (
            rival.place ||
            rival.out ||
            !this.drive.traffic ||
            !this.drive.traffic.player.contactCollider(
              this.drive.traffic.bots.get(rival)!.collider(0),
              0.03,
            )
          )
            continue;
          const closing = Math.abs(
            this.drive.speed * Math.cos(p.yaw - rival.yaw) - rival.speed,
          );
          if (closing < 3) continue;
          const impact = Math.min(0.35, closing / 100);
          this.drive.impact(impact);
          rival.speed *= 1 - impact;
          race.contactDelay = 45;
          this.haptics.pulse("collision");
          break;
        }
      }
    }
    if (this.drive.hit) this.haptics.pulse("collision");
    else if (fallSpeed < -6 && this.drive.vy - fallSpeed > 5)
      this.haptics.pulse("landing");
    this.stuck = this.keys.has("w") && d < 0.01 ? this.stuck + 1 : 0;
    if (p.cycle) p.hour = mod(p.hour + p.rate / 4500, 24);
    if (p.flash && p.sky === 5 && this.timer % 540 === 539) {
      this.sky.bolt = 0.22;
      this.sound.tone(p, 45);
    }
    if (p.auto && ++this.rainClock > 5400) {
      p.sky = [0, 1, 2, b === 2 ? 8 : b === 3 ? 7 : 3, 6][
        Math.floor(Math.random() * 5)
      ];
      this.rainClock = 0;
    }
    if (this.drive.hit && this.timer % 18 === 0) this.sound.tone(p, 61);
    this.timer++;
    if (this.timer % 600 === 0) this.save();
    if (!d) return;
    this.session += d;
    if (race) return;
    p.dist += d;
    if (this.land.path(p.x, p.z) > 4) {
      p.wild += d;
      if ((p.sky >= 3 && p.sky <= 5) || this.land.surface(p.x, p.z) === "mud")
        p.mud += d;
    }
    let reward = (n: number, msg: string) => {
      p.xp += n;
      p.cash += Math.ceil(n / 2);
      this.note(msg + "   +" + n + " XP");
      this.sound.tone(p, 630);
      this.haptics.pulse("discovery");
    };
    if (Math.floor(p.dist / 100) > Math.floor((p.dist - d) / 100)) {
      p.xp += 12;
      p.cash += 4;
    }
    if (!p.seen["b" + b]) {
      p.seen["b" + b] = "yes";
      reward(40, regions[b]);
    }
    let l = this.land.site(Math.round(p.x / 256), Math.round((p.z + 86) / 256));
    if (!p.seen[l.id] && Math.hypot(p.x - l.x, p.z - l.z) < 19) {
      p.seen[l.id] = String(l.b);
      if (l.b === 3 && l.name.endsWith("Lookout")) p.seen.high = "yes";
      reward(100, "Discovered · " + l.name);
    }
    const i = Math.round(p.x / 256),
      j = Math.round((p.z + 48) / 512);
    const bridge = this.land.crossing(i, j);
    if (!p.seen[bridge.id] && Math.hypot(p.x - bridge.x, p.z - bridge.z) < 7) {
      p.seen[bridge.id] = String(b);
      reward(55, "Timber Crossing");
    }
    if (p.challenge && this.session >= 5000 && this.session - d < 5000) {
      p.challenge = false;
      reward(150, "Five kilometre trek");
    }
    if (this.timer % 30 === 0)
      for (let [name, ok] of Object.entries(awards(p)))
        if (ok && !p.badges.includes(name)) {
          p.badges.push(name);
          reward(60, name);
        }
  }
  loop = (now: number) => {
    if (this.portraitGate.matches) {
      this.last = now;
      requestAnimationFrame(this.loop);
      return;
    }
    if (this.battery && now < this.nextFrame - 1) {
      requestAnimationFrame(this.loop);
      return;
    }
    this.nextFrame = now + 1000 / 30;
    const elapsed = Math.max(0, (now - this.last) / 1000);
    let dt = Math.min(0.15, elapsed);
    this.last = now;
    let p = this.p,
      t = this.land,
      d = this.drive,
      m = this.model,
      play = this.page === "play",
      photo = this.page === "photo",
      menu = !this.active || this.page === "garage" || this.page === "results";
    const oldX = t.ox,
      oldZ = t.oz;
    if (play) {
      this.acc += this.race ? this.race.frameTime(elapsed) : dt;
      while (this.acc + 1e-10 >= 1 / 60 && this.page === "play") {
        this.chase.capture(p.x, d.y, p.z, p.yaw);
        this.tick();
        this.acc -= 1 / 60;
      }
    }
    this.camera.position.x += oldX - t.ox;
    this.camera.position.z += oldZ - t.oz;
    m.rider.rotation.z = -d.steer * clamp(Math.abs(d.speed) / 85, 0, 0.14);
    m.rider.rotation.x = clamp(-d.spin * 0.003 + d.vy * 0.013, -0.16, 0.1);
    m.brake.color.set(
      this.keys.has("s") || this.keys.has(" ") ? 0xff705c : 0xb62010,
    );
    this.sound.update(
      p,
      Math.abs(d.speed),
      play,
      this.region,
      clamp(1 - Math.abs(t.channel(p.x, p.z)) / 32),
      t.surface(p.x, p.z),
    );
    t.animate(
      dt,
      p.wind,
      p.sky >= 3 && p.sky <= 5 ? p.intensity * (p.sky === 3 ? 0.55 : 1) : 0,
    );
    this.wildlife.update(t, p, dt);
    t.stream(p.x, p.z, p.quality);
    const follow = play && this.mode === 0 && !menu;
    if (!follow) {
      this.chase.height = undefined;
      this.chase.lift = 0;
      this.chase.previous = undefined;
    }
    const pose = follow
      ? this.chase.sample(p.x, d.y, p.z, p.yaw, clamp(this.acc * 60), dt)
      : { x: p.x, y: d.y, z: p.z, yaw: p.yaw, aimY: d.y };
    let pos = m.root.position.set(pose.x - t.ox, pose.y, pose.z - t.oz);
    pos.y += d.stuntLift;
    m.root.rotation.set(d.pitch, -pose.yaw, d.roll, "YXZ");
    m.body.position.y =
      Math.sin(now * 0.016) * 0.0015 - Math.abs(d.steer) * 0.025;
    if (d.tipped) pos.y += 1.9 * Math.abs(Math.sin(d.roll / 2));
    for (const [i, w] of m.wheels.entries()) {
      const f = -w.position.z;
      if (!m.tracks) w.position.y = m.r + d.travel[i];
      w.rotation.order = "YXZ";
      if (play) w.rotation.x -= (d.spin * dt) / m.r;
      w.rotation.y = !m.tracks && f > 0 ? -d.steer * 0.43 : 0;
    }
    if (this.page === "home") parkOnTerrain(m, p, t);
    if (play) m.tracks?.(d.spin * dt, d.steer);
    let cam = this.camera,
      width = innerWidth,
      height = innerHeight,
      ratio = Math.min(
        devicePixelRatio,
        [this.page === "garage" ? 1 : 0.62, 1, 1.5, 2][p.quality] *
          (this.battery ? 0.76 : play ? this.scale : 1),
      );
    if (
      this.renderer.getPixelRatio() !== ratio ||
      this.renderer.domElement.width !== Math.floor(width * ratio) ||
      this.renderer.domElement.height !== Math.floor(height * ratio)
    ) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height);
    }
    let mode = menu || photo ? 0 : this.mode;
    cam.aspect = width / height;
    cam.fov = menu ? 40 : p.fov;
    cam.clearViewOffset();
    const portrait = height >= width;
    const preview = ["home", "garage", "journey", "results"].includes(
      this.page,
    );
    if (menu)
      cam.setViewOffset(
        width,
        height,
        portrait ? 0 : -width * 0.19,
        portrait ? height * (preview ? 0.28 : 0.015) : 0,
        width,
        height,
      );
    cam.updateProjectionMatrix();
    let a =
        pose.yaw +
        this.orbit +
        (menu
          ? (preview ? -2.22 : -0.83) + 0.15 * Math.sin(now * 0.00032)
          : mode === 3
            ? now * 0.00023
            : 0),
      radius = menu
        ? portrait
          ? Math.max(13, (8.7 * height) / width)
          : Math.max(9.8, (13 * height) / width) *
            (p.car === 1 || p.car === 5 || p.car === 2
              ? 0.62
              : p.car === 3 || p.car === 7
                ? 1.16
                : p.car === 4
                  ? 0.84
                  : 1)
        : mode === 3
          ? 13
          : p.zoom *
            (portrait && !photo ? Math.max(1, (0.75 * height) / width) : 1),
      tilt = menu
        ? this.tilt - 0.22
        : this.tilt + (this.race && mode === 0 && !photo ? 0.14 : 0);
    let aim = pos.clone();
    if (follow) aim.y = pose.aimY;
    aim.y += menu
      ? p.car === 6
        ? 1.55
        : p.car === 0 || p.car === 3
          ? 1.17
          : 0.96
      : 1.25;
    let desired = aim
      .clone()
      .add(
        new T.Vector3(
          -Math.sin(a) * Math.cos(tilt),
          Math.sin(tilt),
          Math.cos(a) * Math.cos(tilt),
        ).multiplyScalar(radius),
      );
    desired.y = Math.max(
      desired.y,
      t.ground(desired.x + t.ox, desired.z + t.oz) + 0.55,
    );
    m.root.visible = mode !== 1;
    if (mode === 1 || mode === 2) {
      desired
        .copy(pos)
        .add(
          new T.Vector3(
            0,
            mode === 1 ? 1.7 : 1.45,
            mode === 1 ? 0 : -m.L - 0.75,
          ).applyQuaternion(m.root.quaternion),
        );
      aim
        .copy(desired)
        .add(
          new T.Vector3(Math.sin(a), Math.sin(d.pitch) - 0.065, -Math.cos(a)),
        );
    }
    cam.position.lerp(desired, play && mode === 0 ? 1 - Math.exp(-11 * dt) : 1);
    cam.lookAt(aim);
    this.sky.update(p, cam, pos, dt, this.lights ?? this.night, p.yaw);
    if (!menu && mode === 0 && !photo) {
      for (let i = 1; i < 10; i++) {
        let sample = aim.clone().lerp(cam.position, i / 10);
        let diff = t.ground(sample.x + t.ox, sample.z + t.oz) + 0.4 - sample.y;
        if (diff > 0) cam.position.y += (diff * 10) / i;
      }
      const dx = cam.position.x - aim.x,
        dz = cam.position.z - aim.z;
      const length = Math.hypot(dx, dz);
      let obstructed = false;
      if (length > 2)
        for (const obstacle of d.obstacles) {
          const q = obstacle.translation(),
            x = q.x - aim.x,
            z = q.z - aim.z;
          const along = (x * dx + z * dz) / length;
          if (
            along > 1 &&
            along < length &&
            Math.abs(x * dz - z * dx) / length < obstacle.radius() + 0.55
          ) {
            obstructed = true;
            break;
          }
        }
      const lift = this.chase.obstruction(obstructed, dt);
      const rise = Math.max(0, aim.y + length * 0.85 - desired.y);
      if (lift * rise > 0.001)
        cam.position.y = Math.max(cam.position.y, desired.y + rise * lift);
      cam.lookAt(aim);
    }
    this.tracks.update(t, p, d.y, m.W, play ? dt : 0);
    if (play) {
      const surface = t.surface(p.x, p.z);
      const change =
        surface === "water"
          ? -0.8
          : surface === "mud"
            ? Math.abs(d.speed) * 0.055
            : p.sky >= 3 && p.sky <= 5
              ? -0.045
              : 0;
      m.mud.value = clamp(m.mud.value + change * dt);
    }
    this.effects.update(p, t, d.y, Math.abs(d.speed) + d.slip, play ? dt : 0);
    if (this.race && this.raceView) {
      this.raceView.group.visible = !this.race.result;
      this.raceView.update(this.race, t);
    }
    this.sky.reflect(this.renderer, this.scene, p);
    reflectRiver(
      this.renderer,
      this.scene,
      cam,
      Math.abs(t.riverOffset(cam.position.z + t.oz)),
      p.quality,
      this.battery,
      this.sky.drops,
    );
    this.optics.render(
      this.renderer,
      this.scene,
      cam,
      this.sky,
      p,
      pos,
      photo,
      mode === 1 || mode === 2,
      this.battery,
      play ? d.speed : 0,
    );
    this.frames++;
    if (now - this.stamp > 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.stamp));
      if (play && !this.battery) {
        if (this.fps < 28) this.scale = Math.max(0.7, this.scale - 0.08);
        if (this.fps > 48) this.scale = Math.min(1, this.scale + 0.04);
      }
      this.frames = 0;
      this.stamp = now;
    }
    if (now - this.paint > 120) {
      this.refresh();
      this.paint = now;
    }
    requestAnimationFrame(this.loop);
  };
}
