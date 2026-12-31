import { vehicles } from "../src/data.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { Terrain } from "../src/terrain.ts";
import { Race, course, trialCourse } from "../src/race.ts";
const t = new Terrain(42),
  start = { x: t.road(0), z: 0 };
function make(mode, difficulty = 1) {
  const race = new Race(
    mode,
    mode === 2 ? trialCourse(t, 0, () => 0).gates : course(t, 0, 10, () => 0.5),
    60,
    difficulty,
    start,
    27,
    () => 0.5,
  );
  race.countdown = 0;
  return race;
}
test("all course sizes include a dry road finish and vary by draw", () => {
  for (let region = 0; region < 6; region++)
    for (const count of [10, 15, 20]) {
      const gates = course(t, region, count, () => 0.9);
      assert.equal(gates.length, count);
      assert.notDeepEqual(
        gates,
        course(t, region, count, () => 0.2),
      );
      for (const [i, g] of gates.entries()) {
        assert.equal(t.path(g.x, g.z), 0);
        assert.notEqual(t.surface(g.x, g.z), "water");
        if (i) assert.ok(g.z < gates[i - 1].z - 35);
      }
    }
});
test("trophy gates cannot be skipped or counted twice, podium follows finish order", () => {
  const race = make(1);
  for (const r of race.racers.slice(1, 4)) r.pace *= 0.8;
  assert.equal(race.racers.length, 6);
  race.tick(t, race.gates.at(-1), false);
  assert.equal(race.player.next, 0);
  race.tick(t, race.target, false);
  race.tick(t, race.gates[0], false);
  assert.equal(race.player.next, 1);
  for (let i = 0; i < 20000 && race.finishers < 2; i++)
    race.tick(t, start, false);
  assert.equal(race.finishers, 2);
  for (const g of race.gates.slice(1)) race.tick(t, g, false);
  assert.equal(race.result, "3rd place");
  assert.deepEqual(
    race.standings.map((r) => r.place),
    [1, 2, 3, 4, 5, 6],
  );
});
test("trial countdown, finish on deadline, expiry and water failure", () => {
  const race = make(2);
  race.countdown = 180;
  assert.equal(race.racers.length, 1);
  for (let i = 0; i < 180; i++) race.tick(t, start, false);
  assert.equal(race.elapsed, 0);
  for (let i = 0; i < 3599; i++) race.tick(t, start, false);
  assert.equal(race.result, "");
  race.tick(t, race.target, false);
  assert.equal(race.result, "Trial complete");
  const late = make(2);
  late.player.left = 1;
  late.tick(t, start, false);
  assert.match(late.result, /expired/);
  const wet = make(2);
  wet.tick(t, wet.target, true);
  assert.match(wet.result, /Water/);
});
test("timed race resets only the qualifying clock, disqualifies and awards last standing", () => {
  const race = make(3);
  race.player.left = 1;
  race.tick(t, race.target, false);
  assert.equal(race.player.left, 900);
  assert.equal(race.racers[1].left, 899);
  for (const r of race.racers.slice(1)) r.left = 1;
  race.tick(t, start, false);
  assert.equal(race.result, "Last racer standing");
  assert.equal(race.player.place, 1);
  const lost = make(3);
  lost.player.left = 1;
  lost.tick(t, start, false);
  assert.equal(lost.result, "Disqualified");
  const placed = make(3);
  placed.racers[1].place = ++placed.finishers;
  for (const r of placed.racers.slice(2)) r.left = 1;
  placed.tick(t, start, false);
  assert.equal(placed.result, "");
  for (const g of placed.gates) placed.tick(t, g, false);
  assert.equal(placed.result, "2nd place");
});
test("higher difficulties produce faster bots", () => {
  const speeds = [0, 1, 2].map((d) => make(1, d).racers[1].pace);
  assert.ok(speeds[0] < speeds[1] && speeds[1] < speeds[2]);
});
test("8m triggers only advance the active gate and preview ends at finish", () => {
  for (const mode of [1, 3]) {
    const race = make(mode);
    const g = race.target;
    assert.equal(race.upcoming, race.gates[1]);
    race.tick(t, { ...g, z: g.z + 8.1 }, false);
    assert.equal(race.target, g);
    race.tick(t, { ...g, z: g.z + 8 }, false);
    assert.equal(race.target, race.gates[1]);
    for (const gate of race.gates.slice(1, -1)) race.tick(t, gate, false);
    assert.equal(race.upcoming, undefined);
  }
});
test("bot speed and acceleration scale with each vehicle", () => {
  for (const [d, factor] of [0.65, 0.8, 0.95].entries()) {
    const race = make(1, d);
    race.tick(t, start, false);
    for (const bot of race.racers.slice(1)) {
      assert.equal(bot.pace, vehicles[bot.car].speed * factor);
      assert.equal(bot.speed, (vehicles[bot.car].accel * factor) / 60);
    }
  }
});
test("trial time tracks the road, including bends and dry finish adjustment", () => {
  const flat = { road: () => 0, riverOffset: () => 100 };
  for (const draw of [0, 0.5, 1])
    assert.equal(trialCourse(flat, 0, () => draw).seconds, 60 + 120 * draw);
  for (let region = 0; region < 6; region++)
    for (const draw of [0, 0.5, 0.999]) {
      const {
        seconds,
        gates: [g],
      } = trialCourse(t, region, () => draw);
      assert.ok(seconds >= 60 && seconds <= 180);
      assert.notEqual(t.surface(g.x, g.z), "water");
      let metres = 0;
      for (let z = -820 * region; z > g.z; z--)
        metres += Math.hypot(1, t.road(z) - t.road(z - 1));
      assert.ok(Math.abs(seconds - metres * 0.06) <= 1 / 120 + 1e-8);
    }
});
test("grid starts level or behind, race detects wrong direction and sustained cuts", () => {
  const r = make(1);
  assert.ok(r.racers.slice(1).every((bot) => bot.z >= start.z));
  for (let n = 1; n <= 35; n++) r.tick(t, { x: start.x, z: n / 5 }, false);
  assert.equal(r.wrongWay, 35);
  for (let n = 0; n < 90; n++)
    r.tick(t, { x: start.x + 40, z: start.z }, false);
  assert.equal(r.offCourse, 90);
  r.tick(t, start, false);
  assert.equal(r.offCourse, 0);
});
test("records pay once and load a matching ghost only for the same course", async () => {
  const { Records } = await import("../src/records.ts");
  const book = new Records(false);
  const p = { seed: 42, xp: 0, cash: 0 };
  const r = make(1);
  for (const bot of r.racers.slice(1)) bot.pace = 3;
  for (let i = 1; !r.result && i < 10000; i++) {
    const z = -i * 0.3;
    r.tick(t, { x: t.road(z), z }, false);
  }
  book.finish(r, p);
  book.finish(r, p);
  assert.equal(p.xp, 100);
  assert.equal(p.cash, 50);
  const retry = make(1);
  book.load(retry, p.seed);
  assert.equal(retry.best, r.elapsed);
  assert.deepEqual(retry.ghostPoint, start);
  const other = make(1);
  other.gates[0].z -= 1;
  book.load(other, p.seed);
  assert.equal(other.best, 0);
});
test("a teleport cannot win a live race, but legitimate recovery keeps the clock", () => {
  const r = new Race(2, [{ x: 0, z: -1000 }], 60, 1, start, 27, Math.random, 0);
  r.countdown = 0;
  r.tick(t, r.target, false);
  assert.equal(r.player.place, 0);
  assert.equal(r.player.out, true);
  const race = make(3);
  race.tick(t, { x: 1, z: 0 }, false);
  const left = race.player.left;
  race.tick(t, race.recover(), false);
  assert.equal(race.player.left, left - 1);
  assert.equal(race.eligible, true);
});
test("retries keep the same field and swap an opponent when changing vehicle", () => {
  const first = new Race(1, [{ x: 0, z: -100 }], 60, 1, start, 27, () => 0, 0);
  const next = new Race(1, first.gates, 60, 1, start, 36, () => 0.99, 1, first);
  assert.deepEqual(
    next.racers.map((r) => r.car),
    [1, 0, 2, 3, 4, 5],
  );
});

test("the first crossing wins even when two racers finish on the same tick", () => {
  const r = new Race(
    1,
    [{ x: 0, z: -10 }],
    60,
    1,
    { x: 0, z: -1.7 },
    27,
    () => 0,
    0,
  );
  r.countdown = 0;
  const bot = r.racers[1];
  for (const b of r.racers.slice(2)) b.out = true;
  r.moveBots(t);
  bot.fromX = bot.x = 0;
  bot.fromZ = -1.95;
  bot.z = -2.1;
  r.tick(t, { x: 0, z: -2.05 }, false);
  assert.equal(bot.place, 1);
  assert.equal(r.player.place, 2);
});
test("unrealistic scores from local storage are ignored", async () => {
  const { Records } = await import("../src/records.ts");
  const book = new Records(false),
    r = make(2);
  book.entries.push({
    key: book.key(r, 42),
    ticks: 1,
    trace: [0, 0],
    award: 40,
  });
  book.load(r, 42);
  assert.equal(r.best, 0);
  assert.equal(book.entries.length, 0);
});

test("ranked race clock retains long frames and flags interruptions", () => {
  for (const fps of [5, 24, 30, 60, 120, 144]) {
    const r = make(2);
    let acc = 0;
    for (let frame = 0; frame < fps * 10; frame++) {
      acc += r.frameTime(1 / fps);
      while (acc + 1e-10 >= 1 / 60) {
        r.tick(t, start, false);
        acc -= 1 / 60;
      }
    }
    assert.equal(r.elapsed, 600);
    assert.equal(r.player.left, 3000);
    assert.ok(r.eligible);
    r.frameTime(2);
    assert.equal(r.eligible, false);
  }
});
test("a high jump cannot collect a gate or a finish", () => {
  for (const mode of [1, 2, 3]) {
    const r = make(mode);
    r.tick(t, r.target, false, 2);
    assert.equal(r.player.next, 0);
    r.tick(t, r.target, false, 0);
    assert.equal(r.player.next, 1);
  }
});
test("trial shortcuts consume the same grace distance as races", () => {
  const r = make(2);
  for (let i = 0; i < 50; i++) r.tick(t, { x: i * 0.9, z: 0 }, false, 3);
  assert.equal(r.mustRecover, true);
  r.recover();
  assert.equal(r.repairTicks, 120);
  assert.equal(r.mustRecover, false);
});
test("rewards cannot be duplicated across cars, paused or farmed past the limit", async () => {
  const { Records } = await import("../src/records.ts");
  const book = new Records(false);
  const p = { seed: 42, xp: 0, cash: 0 };
  const r = make(2);
  for (let i = 1; !r.result && i <= 3600; i++) {
    const z = -i * 0.4;
    r.tick(t, { x: t.road(z), z }, false);
  }
  assert.equal(r.result, "Trial complete");
  book.finish(r, p);
  assert.equal(p.xp, 40);
  r.player.car = 4;
  book.finish(r, p);
  assert.equal(p.xp, 40);
  p.racePayments = Array.from({ length: 6 }, () => ({
    amount: 100,
    time: Date.now(),
  }));
  p.seed = 7;
  book.finish(r, p);
  assert.ok(r.rewardLimited);
  assert.equal(p.xp, 40);
  r.unrank("Paused");
  p.racePayments = [];
  book.finish(r, p);
  assert.equal(p.xp, 40);
});
test("collision mass range is bounded, braking still uses the vehicle spec", async () => {
  const { raceMass } = await import("../src/traffic.ts");
  const masses = vehicles.map((_, i) => raceMass(i));
  assert.ok(Math.max(...masses) / Math.min(...masses) <= 2.5);
  assert.equal(vehicles[6].mass, 4000);
});
