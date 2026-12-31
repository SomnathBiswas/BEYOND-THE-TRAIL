// Headless physics stress run. Invoke with node --expose-gc tests/soak.mjs.
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Land } from "../src/world.ts";
import { Drive } from "../src/drive.ts";
import { fresh, vehicles } from "../src/data.ts";
import { Race, course } from "../src/race.ts";
globalThis.innerWidth = 740;
await R.init();
const land = new Land(42),
  drive = new Drive(),
  keys = new Set([" "]);
const samples = [];
let ticks = 0;
for (let n = 0; n < 24; n++) {
  const region = n % 6,
    car = n % 8;
  const z = -820 * region,
    x = land.road(z) + 1.55;
  const p = {
    ...fresh(),
    car,
    x,
    z,
    yaw: Math.atan2(land.road(z - 3) - land.road(z), 3),
  };
  const r = new Race(
    1,
    course(land, region, 10, () => 0.5),
    15,
    (n + Math.floor(n / 6)) % 3,
    { x, z },
    vehicles[car].speed,
    () => 0.4,
    car,
  );
  r.countdown = 0;
  drive.reset(p, land);
  for (const bot of r.racers.slice(1)) bot.x = land.road(bot.z) + bot.lane;
  for (let i = 0; i < 12000 && r.finishers < 5 && !r.result; i++) {
    r.moveBots(land);
    drive.step(p, land, keys, r);
    r.tick(land, p, false);
    ticks++;
  }
  assert.equal(r.finishers, 5, "stalled field " + n);
  assert.equal(drive.world.bodies.len(), 6);
  assert.equal(drive.world.colliders.len(), 7);
  if (n % 6 === 5) {
    globalThis.gc?.();
    samples.push((process.memoryUsage().heapUsed / 1048576).toFixed(1));
  }
}
drive.world.free();
console.log({ ticks, seconds: ticks / 60, heapMiB: samples });
