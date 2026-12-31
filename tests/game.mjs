import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import R from "@dimforge/rapier3d-compat";
import { Drive } from "../src/drive.ts";
import { Land } from "../src/world.ts";
import {
  fresh,
  read,
  vehicles,
  normalizePaint,
  paintColors,
} from "../src/data.ts";
globalThis.innerWidth = 700;
await R.init();
test("all vehicle exports load with articulated wheels", async () => {
  for (let v of vehicles) {
    let data = await readFile("assets/" + v.name.replaceAll(" ", "-") + ".glb");
    let model = await new GLTFLoader().parseAsync(
      Uint8Array.from(data).buffer,
      "",
    );
    assert.ok(model.scene.getObjectByName("Wheel1"));
    assert.ok(model.scene.getObjectByName("Body"));
    if (
      ["Off-Road SUV(4x4)", "Buggy UTV", "Land Crawler(Concept)"].includes(
        v.name,
      )
    )
      assert.ok(
        model.scene.getObjectByName("Driver")?.getObjectByName("Helmet"),
      );
    if (v.name === "Off-Road Pickup Truck(6x6)")
      assert.ok(model.scene.getObjectByName("Wheel5"));
    if (v.name === "Land Crawler(Concept)")
      assert.ok(model.scene.getObjectByName("Tracks")?.count > 100);
    if (["Dirt Bike", "Adventure Bike", "ATV"].includes(v.name)) {
      assert.ok(model.scene.getObjectByName("Rider")?.children[0].isMesh);
      assert.equal(model.scene.getObjectByName("Helmet")?.parent.name, "Rider");
      if (v.name === "Adventure Bike") {
        assert.ok(
          model.scene.getObjectByName("Windscreen")?.material.transparent,
        );
      }
      if (v.name === "ATV") {
        assert.ok(model.scene.getObjectByName("Wheel2"));
        assert.ok(model.scene.getObjectByName("Wheel3"));
        continue;
      }
      const front = model.scene.getObjectByName("Wheel0");
      const rear = model.scene.getObjectByName("Wheel1");
      assert.ok(front.position.z < rear.position.z);
      assert.notEqual(front.children[0].geometry, rear.children[0].geometry);
    }
  }
});
test("seed repeatability, chunk edges and all six spawn biomes", () => {
  let t = new Land(42),
    u = new Land(42);
  for (let i = 0; i < 6; i++) {
    let z = -i * 820;
    assert.equal(t.biome(t.road(z), z), i);
  }
  for (let i = -128; i < 128; i += 2) {
    assert.equal(t.height(-128, i), u.ground(-128, i));
    assert.equal(t.ground(i, 0), u.height(i, 0));
  }
  assert.notEqual(t.height(23, 99), new Land(45).height(23, 99));
});
test("all classes accelerate, brake and reverse", () => {
  let t = new Land(42),
    d = new Drive();
  for (let i = 0; i < vehicles.length; i++) {
    let p = fresh();
    p.car = i;
    d.reset(p, t);
    for (let n = 0; n < 60; n++) d.step(p, t, new Set(["w"]));
    assert.ok(d.speed > 3);
    for (let n = 0; n < 120; n++) d.step(p, t, new Set(["s"]));
    assert.ok(d.speed < 0);
  }
  d.world.free();
});
test("Rapier obstacle prevents crossing", () => {
  let t = new Land(42),
    d = new Drive(),
    p = fresh();
  t.chunks.set("test", { blocks: [{ x: 0, z: -6, r: 1 }] });
  d.reset(p, t);
  for (let n = 0; n < 180; n++) d.step(p, t, new Set(["w"]));
  assert.ok(p.z < -3 && p.z > -5);
  d.world.free();
});
test("corrupt and legacy saves fall back", () => {
  for (let s of ["{", "null", '{"version":0}']) {
    globalThis.localStorage = { getItem: () => s };
    assert.deepEqual(read(false), fresh());
  }
});
test("graphics presets preserve colliders and recycling stays bounded", () => {
  const land = new Land(42);
  land.stream(0, 0, 0);
  const blocks = land.chunks.get("0,0").blocks;
  assert.ok(blocks.length > 0);
  for (const quality of [1, 2, 3, 0]) {
    land.stream(0, 0, quality);
    assert.deepEqual(land.chunks.get("0,0").blocks, blocks);
  }
  for (let i = 1; i <= 12; i++) land.stream(i * 128, 0, 0);
  assert.equal(land.chunks.size, 9);
  assert.ok(land.pool.length <= 9);
});
test("suspension reacts independently and recovery clears a rollover", () => {
  const land = new Land(42),
    drive = new Drive(),
    p = fresh();
  land.ground = (x, z) => (x < 0 && z < 0 ? 0.16 : 0);
  drive.reset(p, land);
  drive.step(p, land, new Set());
  assert.ok(drive.travel[0] > drive.travel[1]);
  drive.roll = 1.25;
  drive.body.setLinvel({ x: 0, y: 0, z: -8 }, true);
  drive.step(p, land, new Set());
  assert.ok(drive.tipped);
  assert.equal(drive.step(p, land, new Set(["w"])), 0);
  drive.reset(p, land);
  assert.equal(drive.tipped, false);
  assert.equal(drive.roll, 0);
  drive.world.free();
});
test("drivetrain changes traction on wet grass and airtime earns no distance", () => {
  const land = new Land(42),
    drive = new Drive(),
    p = fresh();
  land.ground = (x) => (x > 0 ? 0.065 : 0);
  land.path = () => 10;
  land.biome = () => 0;
  p.sky = 4;
  function run(awd, locked) {
    drive.reset(p, land);
    drive.fourWheel = awd;
    drive.locked = locked;
    for (let i = 0; i < 60; i++) drive.step(p, land, new Set(["w"]));
    return drive.speed;
  }
  const rear = run(false, false),
    four = run(true, false),
    locked = run(true, true);
  assert.ok(rear < four && four < locked);
  drive.y = 3;
  assert.equal(drive.step(p, land, new Set(["w"])), 0);
  drive.world.free();
});
test("bridges follow the road, clear the water and keep their approaches open", () => {
  const t = new Land(42);
  for (let i = -2; i <= 2; i++)
    for (let j = -3; j <= 3; j++) {
      const { x, z } = t.crossing(i, j);
      for (let n = -9; n <= 9; n++) {
        assert.ok(t.path(x, z + n) < 0.01);
        assert.equal(t.surface(x, z + n), "wood");
        assert.equal(t.ground(x, z + n), 5.63);
      }
      assert.equal(t.surface(x + 7, z), "water");
      assert.ok(t.ground(x + 7, z) < 5);
      assert.ok(Math.abs(t.ground(x, z + 9.01) - 5.63) < 0.3);
    }
});
test("river landmarks have only low stones and bridge barriers", async () => {
  const { landmarks } = await import("../src/landmarks.ts");
  const land = new Land(42);
  for (const j of [-1, 0, 1]) {
    const bridge = land.crossing(0, j);
    assert.deepEqual(bridge, new Land(42).crossing(0, j));
    const blocks = [];
    for (const x of [-128, 0])
      landmarks(
        land,
        x,
        j * 512 - 128,
        (kind, color, x, y, z, w, h, l) => {
          if (kind === 5) assert.ok(Math.max(w, h, l) <= 1.5);
          if (kind === 4) assert.ok(y < 5.1);
        },
        blocks,
      );
    assert.ok(blocks.length > 0);
    for (const b of blocks)
      assert.ok(
        Math.abs(b.x - bridge.x) <= 3.51 && Math.abs(b.z - bridge.z) <= 9,
      );
  }
});
test("a shallow ford slows the Off-Road SUV(4x4) and remains traversable", () => {
  const land = new Land(42);
  const drive = new Drive();
  const bridge = land.crossing(0, 0);
  function cross(offset) {
    const p = fresh();
    p.x = bridge.x + offset;
    p.z = bridge.z + 8;
    drive.reset(p, land);
    const throttle = new Set(["w"]);
    for (let tick = 1; tick <= 600; tick++) {
      drive.step(p, land, throttle);
      if (p.z < bridge.z - 8) return tick;
    }
    assert.fail("vehicle could not reach the opposite bank");
  }
  try {
    assert.ok(cross(7) > cross(0));
  } finally {
    drive.world.free();
  }
});

test("river clock advances at one fifth speed and pads stay off the bridge", async () => {
  const { flow } = await import("../src/river.ts");
  const { landmarks } = await import("../src/landmarks.ts");
  const land = new Land(42);
  const start = flow.value;
  for (let frame = 0; frame < 60; frame++) land.animate(1 / 60, 1, 0);
  assert.ok(Math.abs(flow.value - start - 0.2) < 1e-8);
  let count = 0;
  for (const x0 of [-128, 0])
    landmarks(
      land,
      x0,
      -128,
      (kind, color, x, y, z) => {
        if (kind !== 4) return;
        count++;
        assert.equal(land.surface(x, z), "water");
        assert.ok(land.ground(x, z) < 5 && y > 5);
      },
      [],
    );
  assert.ok(count > 0);
});
test("crawler belts advance independently and reverse", async () => {
  const { car } = await import("../src/car.ts");
  const model = car({ ...fresh(), car: 7 });
  const belt = model.root.getObjectByName("Tracks");
  const z = (i) => belt.instanceMatrix.array[i * 16 + 14];
  const right = belt.count / 2;
  const start = z(0);
  model.tracks(0.5, 0.7);
  assert.ok(z(0) < start && z(right) < start && z(0) !== z(right));
  model.tracks(-0.5, 0.7);
  assert.equal(z(0), start);
  assert.equal(z(right), start);
});

test("all vehicles retain road momentum through 40 degrees and slow above it", () => {
  const land = new Land(42),
    drive = new Drive();
  land.path = () => 0;
  for (const [car, v] of vehicles.entries()) {
    const p = { ...fresh(), car };
    for (const angle of [0, 40, 41, -45]) {
      land.ground = (_, z) => -z * Math.tan((angle * Math.PI) / 180);
      for (const surface of ["sand", "water", "mud", "grass"]) {
        land.surface = () => surface;
        drive.reset(p, land);
        drive.body.setLinvel({ x: 0, y: 0, z: -v.speed }, true);
        drive.step(p, land, new Set(["w"]));
        if (angle > 40) assert.ok(drive.speed < v.speed, v.name);
        else assert.equal(drive.speed, v.speed, v.name);
      }
    }
  }
  drive.world.free();
});
test("coasting across the road edge gradually sheds speed and Space applies 40% of old damping", () => {
  const land = new Land(42),
    drive = new Drive(),
    p = fresh();
  land.ground = () => 0;
  land.path = (_, z) => -z;
  land.surface = (_, z) => (z < -4 ? "mud" : "road");
  drive.reset(p, land);
  drive.body.setLinvel({ x: 0, y: 0, z: -25 }, true);
  for (let frame = 0; frame < 60; frame++) drive.step(p, land, new Set());
  assert.ok(p.z < -4);
  assert.ok(drive.speed < 25 && drive.speed > vehicles[0].speed * 0.8);
  const before = drive.speed;
  drive.step(p, land, new Set([" "]));
  assert.ok(
    Math.abs(
      drive.speed - (before - (vehicles[0].speed * 0.1) / 60) * (1 - 2 / 60),
    ) < 1e-5,
  );
  assert.equal(drive.spin, drive.speed);
  drive.world.free();
});

test("garage enforces restricted paints and migrates existing selections", () => {
  assert.deepEqual(vehicles[7].paints, ["Black", "Grey", "Red"]);
  for (const [car, removed] of [
    [1, ["Black", "White", "Blue"]],
    [2, ["Orange", "Yellow", "Grey", "Blue"]],
    [7, ["Green"]],
  ]) {
    for (const name of removed) {
      const p = { ...fresh(), car, color: paintColors[name] };
      normalizePaint(p);
      assert.notEqual(p.color, paintColors[name]);
      assert.ok(vehicles[car].paints.some((n) => paintColors[n] === p.color));
    }
  }
});
test("forward performance drops to 80% off-road and returns on road", () => {
  const land = new Land(42),
    d = new Drive(),
    gas = new Set(["w"]);
  land.ground = () => 0;
  land.biome = () => 0;
  land.surface = () => "dry";
  let off = true;
  land.path = () => (off ? 8 : 0);
  for (const [car, v] of vehicles.entries()) {
    const p = { ...fresh(), car };
    off = true;
    d.reset(p, land);
    d.step(p, land, gas);
    assert.ok(d.speed > 0 && d.speed <= (v.accel * 0.8) / 60 + 1e-6);
    d.body.setLinvel({ x: 0, y: 0, z: -v.speed }, true);
    for (let i = 0; i < 130; i++) d.step(p, land, gas);
    assert.ok(Math.abs(d.speed - v.speed * 0.8) < 1e-4);
    off = false;
    d.step(p, land, gas);
    assert.ok(d.speed > v.speed * 0.8);
  }
  d.world.free();
});
test("throttle and braking leave every vehicle level in flight", () => {
  const land = new Land(42),
    d = new Drive();
  land.ground = () => 0;
  for (const car of vehicles.keys()) {
    const p = { ...fresh(), car };
    for (const key of ["w", "s", " "]) {
      d.reset(p, land);
      d.y = 5;
      d.body.setLinvel({ x: 0, y: 0, z: -10 }, true);
      for (let i = 0; i < 12; i++) d.step(p, land, new Set([key]));
      assert.equal(d.pitch, 0);
      assert.equal(d.speed, 10);
    }
  }
  d.world.free();
});
test("all vehicles load at zero XP with legacy or new motion blur settings", () => {
  for (const car of vehicles.keys()) {
    const save = { ...fresh(), car, xp: 0, started: true };
    globalThis.localStorage = { getItem: () => JSON.stringify(save) };
    delete save.motionBlur;
    assert.equal(read(false).car, car);
    assert.equal(read(false).motionBlur, false);
    save.motionBlur = true;
    assert.equal(read(false).motionBlur, true);
  }
});
test("midair steering rotates the bike without redirecting momentum", () => {
  const d = new Drive(),
    p = { ...fresh(), car: 1 },
    land = new Land(42);
  land.ground = () => 0;
  d.reset(p, land);
  d.y = 5;
  d.body.setLinvel({ x: 0, y: 0, z: -10 }, true);
  for (let i = 0; i < 12; i++) d.step(p, land, new Set(["d", "w"]));
  assert.ok(p.yaw > 0 && d.pitch === 0);
  assert.ok(Math.abs(p.x) < 1e-5);
  d.world.free();
});
test("Bot races draw five different models excluding the player", async () => {
  const { Race } = await import("../src/race.ts"),
    { RaceView } = await import("../src/raceView.ts"),
    { Scene } = await import("three");
  const land = new Land(42);
  for (const [car, v] of vehicles.entries()) {
    const race = new Race(
      1,
      [{ x: 0, z: -50 }],
      60,
      1,
      { x: 0, z: 0 },
      v.speed,
      Math.random,
      car,
    );
    const view = new RaceView(new Scene(), { ...fresh(), car }, race);
    assert.equal(view.bots.length, 5);
    view.update(race, land);
    assert.equal(new Set(race.racers.map((r) => r.car)).size, 6);
    for (const [i, bot] of view.bots.entries()) {
      const car = race.racers[i + 1].car;
      assert.equal(bot.name, vehicles[car].name);
      assert.equal(view.models[i].wheels.length, [4, 2, 4, 6, 4, 2, 4, 4][car]);
      assert.equal(!!bot.getObjectByName("Tracks"), car === 7);
    }
    view.dispose();
  }
});
test("tilt is capped on ground and free in flight for bikes and ATV", () => {
  const land = new Land(42),
    d = new Drive();
  land.ground = () => 0;
  for (const car of [1, 2, 5, 6]) {
    for (const sign of [-1, 1]) {
      const p = { ...fresh(), car };
      const keys = new Set([sign > 0 ? "controlleft" : "shiftleft"]);
      d.reset(p, land);
      d.body.setLinvel({ x: 0, y: 0, z: -10 }, true);
      for (const air of [false, true]) {
        d.y = air ? 100 : 0;
        for (let i = 1; i <= 60; i++) {
          d.step(p, land, keys);
          assert.ok(Math.abs(sign * d.pitch - ((Math.PI / 4) * i) / 60) < 1e-8);
        }
        for (let i = 1; i <= 48; i++) {
          d.step(p, land, new Set(["w"]));
          assert.ok(
            Math.abs(sign * d.pitch - (Math.PI / 4) * (1 - i / 48)) < 1e-8,
          );
        }
        assert.equal(d.stuntLift, 0);
      }
      d.y = 100;
      d.vy = 0;
      for (let i = 0; i < 120; i++) d.step(p, land, keys);
      assert.equal(sign * d.pitch, car === 6 ? Math.PI / 4 : Math.PI / 2);
    }
  }
  d.world.free();
});
test("steeper grades progressively slow every model and block cliffs", () => {
  const land = new Land(42),
    d = new Drive();
  land.path = () => 0;
  for (const car of vehicles.keys()) {
    let last = Infinity;
    for (const grade of [40, 45, 60, 75, 81]) {
      const p = { ...fresh(), car };
      land.ground = (_, z) => -z * Math.tan((grade * Math.PI) / 180);
      d.reset(p, land);
      d.body.setLinvel({ x: 0, y: 0, z: -15 }, true);
      d.step(p, land, new Set());
      assert.ok(d.speed < last);
      last = d.speed;
    }
    assert.equal(last, 0);
  }
  d.world.free();
});

test("home parking fits sloped terrain except for motorcycles", async () => {
  const { car, parkOnTerrain } = await import("../src/car.ts");
  const land = { ground: (x, z) => 4 + x * 0.25 - z * 0.3 };
  for (const id of vehicles.keys()) {
    const p = { ...fresh(), car: id, x: 5, z: 2, yaw: 0.65 };
    const m = car(p);
    parkOnTerrain(m, p, land);
    if ([1, 5].includes(id)) {
      assert.equal(m.root.rotation.x, 0);
      assert.equal(m.root.position.y, 0);
      continue;
    }
    for (const w of m.wheels) {
      const foot = w.position.clone();
      foot.y = m.tracks ? 0 : foot.y - m.r;
      foot.applyQuaternion(m.root.quaternion);
      assert.ok(
        Math.abs(
          foot.y + m.root.position.y - land.ground(p.x + foot.x, p.z + foot.z),
        ) < 1e-6,
      );
    }
  }
});

test("releasing tilt restores the incline after 48 ticks", () => {
  const land = new Land(42),
    d = new Drive();
  land.ground = (_, z) => -z * 0.25;
  for (const car of [1, 2, 5, 6]) {
    const p = { ...fresh(), car };
    d.reset(p, land);
    d.body.setLinvel({ x: 0, y: 0, z: -8 }, true);
    for (let i = 0; i < 60; i++) d.step(p, land, new Set(["shiftleft"]));
    for (let i = 0; i < 48; i++) d.step(p, land, new Set(["w"]));
    assert.ok(Math.abs(d.pitch - Math.atan(0.25)) < 1e-6);
  }
  d.world.free();
});
test("inverted landings crash and recovery repairs the damage", () => {
  const d = new Drive(),
    p = { ...fresh(), car: 1 },
    land = new Land(42);
  land.ground = () => 0;
  d.reset(p, land);
  d.y = 160;
  for (let i = 0; i < 270 && !d.tipped; i++)
    d.step(p, land, new Set(["controlleft"]));
  assert.equal(d.tipped, true);
  assert.equal(d.damage, 1);
  d.reset(p, land);
  assert.equal(d.damage, 0);
  assert.equal(d.tipped, false);
  d.world.free();
});
test("deep water slows low vehicles while a high vehicle can ford", () => {
  const d = new Drive(),
    land = new Land(42);
  land.ground = () => 4.42;
  land.surface = () => "water";
  land.channel = () => 0;
  for (const car of [4, 6]) {
    const p = { ...fresh(), car };
    d.reset(p, land);
    d.step(p, land, new Set(["w"]));
    assert.equal(d.flooded, car === 4);
  }
  d.world.free();
});
test("invalid stored settings cannot poison rendering or audio", () => {
  for (const invalid of [
    { fog: -1 },
    { livery: 99 },
    { zoom: 0 },
    { master: 50 },
    { seen: [] },
    { badges: [5] },
  ]) {
    globalThis.localStorage = {
      getItem: () => JSON.stringify({ ...fresh(), started: true, ...invalid }),
    };
    assert.equal(read(false).started, false);
  }
});

test("race bodies block a rear pass, allow a clear lane and a high jump", async () => {
  const { Race } = await import("../src/race.ts");
  const t = new Land(42);
  t.ground = () => 0;
  t.road = () => 0;
  t.surface = () => "dry";
  const d = new Drive();
  for (const [lane, height, pass] of [
    [0, 0, false],
    [3, 0, true],
    [0, 6, true],
  ]) {
    const p = { ...fresh(), x: lane };
    const race = new Race(
      1,
      [{ x: 0, z: -100 }],
      60,
      1,
      { x: lane, z: 0 },
      27,
      () => 0,
      0,
    );
    race.countdown = 0;
    const bot = race.racers[1];
    for (const b of race.racers.slice(2)) b.out = true;
    bot.x = bot.lane = 0;
    bot.z = -6;
    bot.speed = bot.accel = 0;
    d.reset(p, t);
    d.y = height;
    d.body.setLinvel({ x: 0, y: 0, z: -25 }, true);
    for (let i = 0; i < 24; i++) {
      bot.fromX = bot.x;
      bot.fromZ = bot.z;
      d.step(p, t, new Set(), race);
      assert.ok(Number.isFinite(p.z));
    }
    assert.equal(p.z < bot.z, pass);
    if (!pass) assert.ok(bot.z < -6);
  }
  d.world.free();
});
