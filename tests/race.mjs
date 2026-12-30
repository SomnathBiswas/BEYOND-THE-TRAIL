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
