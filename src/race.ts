import { surfaceGrip } from "./grip.ts";
import { vehicles } from "./data.ts";
import type { Terrain } from "./terrain.ts";
export const modes = [
  "Free Roam",
  "Trophy Race",
  "Time Trial",
  "Race Against Time",
];
export const difficulties = ["Easy", "Medium", "Hard"];
export type Point = { x: number; z: number };
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.z - b.z);
export const radius = 5;
export const triggerRadius = radius + 3;
// Fraction of the physics step at which the racer first entered the gate.
// This keeps same-frame finishes independent of the roster iteration order.
function entry(r: Racer, gate: Point) {
  const x = r.fromX - gate.x,
    z = r.fromZ - gate.z;
  const dx = r.x - r.fromX,
    dz = r.z - r.fromZ;
  const c = x * x + z * z - triggerRadius ** 2;
  if (c <= 0) return 0;
  const a = dx * dx + dz * dz,
    b = x * dx + z * dz;
  if (!a) return 1;
  return Math.max(
    0,
    Math.min(1, (-b - Math.sqrt(Math.max(0, b * b - a * c))) / a),
  );
}
const hz = 60;
export const gateSeconds = 15;
const performanceFactors = [0.65, 0.8, 0.95];

// Walk the designated road in one-metre sections. Only dry finish points
// within the original 60–180 second trial window are eligible.
export function trialCourse(t: Terrain, start: number, random = Math.random) {
  let z = -start * 820,
    x = t.road(z),
    metres = 0;
  const target = 1000 + random() * 2000;
  let finish: Point | undefined,
    seconds = 0;
  while (metres < 3000) {
    const nextX = t.road(--z);
    metres += Math.hypot(1, nextX - x);
    x = nextX;
    if (metres < 1000 || metres > 3000 || Math.abs(t.riverOffset(z)) < 16)
      continue;
    finish = { x, z };
    seconds = Math.round((metres * 60 * hz) / 1000) / hz;
    if (metres >= target) break;
  }
  if (!finish) throw new Error("No dry trial finish on road");
  return { gates: [finish], seconds };
}
export function course(
  t: Terrain,
  start: number,
  count: number,
  random = Math.random,
) {
  let z = -start * 820;
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    z -= 68 + random() * 66;
    // Keep each gate clear of riverbanks and bridge rails.
    if (Math.abs(t.riverOffset(z)) < 16) z -= 32;
    points.push({ x: t.road(z), z });
  }
  return points;
}
export class Racer {
  car = -1;
  next = 0;
  out = false;
  place = 0;
  speed = 0;
  time = 0;
  yaw = 0;
  name: string;
  x: number;
  z: number;
  left: number;
  pace: number;
  accel = 0;
  lane = 0;
  passingGap = 10;
  lineBias = 0;
  fromX = 0;
  fromZ = 0;
  constructor(name: string, x: number, z: number, left: number, pace: number) {
    this.name = name;
    this.x = x;
    this.z = z;
    this.left = left;
    this.pace = pace;
  }
}
export class Race {
  racers: Racer[] = [];
  eligible = true;
  launchDelay = 0;
  repairTicks = 0;
  practice = "";
  unrank(reason: string) {
    this.eligible = false;
    this.practice ||= reason;
  }
  frameTime(seconds: number) {
    // A suspended tab must never produce thousands of catch-up steps.
    if (seconds > 1) {
      if (!this.countdown) this.unrank("Interrupted");
      return 0.15;
    }
    return Math.max(0, seconds);
  }
  recover() {
    const point = this.gates[this.player.next - 1] ?? this.start;
    this.player.x = point.x;
    this.player.z = point.z;
    this.wrongWay = this.offCourse = this.cutMetres = 0;
    this.contactDelay = 90;
    this.repairTicks = 2 * hz;
    return point;
  }
  wrongWay = 0;
  offCourse = 0;
  cutMetres = 0;
  get mustRecover() {
    return this.offCourse >= 90 || this.cutMetres >= 25;
  }
  contactDelay = 0;
  rain = 0;
  reward = 0;
  rewardLimited = false;
  best = 0;
  trace: number[] = [];
  ghost: number[] = [];
  get ghostPoint() {
    const index = Math.floor(this.elapsed / 12) * 2;
    if (index >= this.ghost.length) return;
    const f = (this.elapsed % 12) / 12;
    const interpolate = (i: number) =>
      this.ghost[i] +
      ((this.ghost[i + 2] ?? this.ghost[i]) - this.ghost[i]) * f;
    return { x: interpolate(index), z: interpolate(index + 1) };
  }
  countdown = 3 * hz;
  elapsed = 0;
  finishers = 0;
  result = "";
  mode: number;
  gates: Point[];
  seconds: number;
  difficulty: number;
  start: Point;
  top: number;
  constructor(
    mode: number,
    gates: Point[],
    seconds: number,
    difficulty: number,
    start: Point,
    top: number,
    random = Math.random,
    playerCar = -1,
    previous?: Race,
  ) {
    this.mode = mode;
    this.gates = gates;
    this.seconds = seconds;
    this.difficulty = difficulty;
    this.start = start;
    this.top = top;

    const clock =
      mode === 2
        ? Math.round(seconds * hz)
        : mode === 3
          ? gateSeconds * hz
          : Infinity;
    this.racers.push(new Racer("You", start.x, start.z, clock, 0));
    this.player.car = playerCar;
    this.trace.push(start.x, start.z);
    const fleet = vehicles.map((_, i) => i).filter((i) => i !== playerCar);
    if (mode !== 2)
      for (let i = 0; i < 5; i++) {
        const z = start.z + 6 * Math.floor((i + 1) / 2);
        const oldCar = previous?.racers[i + 1]?.car;
        const preferred = oldCar === playerCar ? previous?.player.car : oldCar;
        const index = fleet.indexOf(preferred ?? -1);
        const [model] = fleet.splice(
          index >= 0 ? index : Math.floor(random() * fleet.length),
          1,
        );
        const factor = performanceFactors[difficulty];
        const pace = vehicles[model].speed * factor;
        this.racers.push(
          new Racer(
            ["Ari", "Kai", "Mira", "Dev", "Zoe"][i],
            start.x + (i % 2 ? 1.55 : -1.55),
            z,
            clock,
            pace,
          ),
        );
        this.racers[i + 1].lane = i % 2 ? 1.55 : -1.55;
        this.racers[i + 1].car = model;
        const bot = this.racers[i + 1],
          prior = previous?.racers[i + 1];
        bot.passingGap = prior?.passingGap ?? 8 + random() * 5;
        bot.lineBias = prior?.lineBias ?? (random() - 0.5) * 0.36;
        this.racers[i + 1].accel = vehicles[model].accel * factor;
      }
  }
  get upcoming() {
    return this.gates[this.player.next + 1];
  }
  get player() {
    return this.racers[0];
  }
  get target() {
    return this.gates[this.player.next];
  }
  get standings() {
    return [...this.racers].sort((a, b) => {
      if (a.place || b.place) return (a.place || 7) - (b.place || 7);
      return (
        Number(a.out) - Number(b.out) ||
        b.next - a.next ||
        distance(a, this.gates[a.next]) - distance(b, this.gates[b.next])
      );
    });
  }
  get rank() {
    return this.standings.indexOf(this.player) + 1;
  }
  tick(t: Terrain, p: Point, inWater: boolean, height = 0) {
    if (this.result) return;
    if (this.countdown) {
      this.countdown--;
      return;
    }
    // Recovery explicitly moves both poses. No valid 60 Hz step can traverse
    // several metres in a single tick, even under a racing impact.
    const travel = distance(p, this.player);
    if (!Number.isFinite(travel) || travel > 2) {
      this.eligible = false;
      if (this.player.car >= 0) {
        this.player.out = true;
        this.result = "Invalid run · position jump";
        return;
      }
    }
    const gate = this.target;
    const delta = distance(p, gate) - distance(this.player, gate);
    this.wrongWay = delta > 0.015 ? this.wrongWay + 1 : 0;
    // Measure distance as well as time so weaving across the boundary
    // or cutting a bend at high speed cannot reset the grace period.
    {
      const deviation = Math.abs(p.x - t.road(p.z));
      if (deviation > 14) {
        this.offCourse++;
        this.cutMetres += Math.min(travel, 1);
      } else if (deviation <= 8) {
        this.offCourse = 0;
        this.cutMetres = 0;
      } else if (this.offCourse) this.offCourse++;
    }
    if (this.contactDelay > 0) this.contactDelay--;
    this.advance(t, p, inWater, height <= 1.5);
    if (this.elapsed % 12 === 0 && this.trace.length < 9000)
      this.trace.push(p.x, p.z);
    if (this.target !== gate) this.wrongWay = 0;
    // Resolve unfinished opponents on the same course for the results table.
    if (this.player.place && this.mode !== 2) {
      const finish = this.elapsed;
      for (
        let i = 0;
        i < hz * 900 && this.racers.some((r) => !r.out && !r.place);
        i++
      )
        this.advance(t, p, false);
      this.elapsed = finish;
    }
  }
  private prepared = false;
  // Predict each bot once, then let the physics world resolve contacts before scoring.
  moveBots(t: Terrain) {
    if (this.prepared || this.countdown) return;
    this.prepared = true;
    for (const [i, r] of this.racers.entries()) {
      if (!i || r.place || r.out) continue;
      r.fromX = r.x;
      r.fromZ = r.z;
      // Follow the road tangent, limiting speed through tight bends.
      const preferred = i % 2 ? -1.55 : 1.55;
      // Give the lead racer room. Move laterally rather than stacking meshes.
      const ahead = this.racers.find(
        (other) =>
          other !== r &&
          !other.out &&
          !other.place &&
          r.z - other.z > 0 &&
          r.z - other.z < r.passingGap &&
          Math.abs(other.x - t.road(other.z) - preferred) < 1.7,
      );
      const clear = this.racers.every(
        (other) =>
          other === r ||
          other.out ||
          other.place ||
          Math.abs(r.z - other.z) > 6 ||
          Math.abs(other.x - t.road(other.z) + preferred) > 2.5,
      );
      const targetLane =
        (ahead && clear && r.speed > 3 ? -preferred : preferred) + r.lineBias;
      const dx = t.road(r.z - 1) - t.road(r.z);
      const bend = Math.abs(t.road(r.z - 8) - t.road(r.z) - dx * 8);
      const pace =
        r.pace *
        (1 - [0.32, 0.19, 0.08][this.difficulty] * Math.min(1, bend / 4));
      const patch = t.surface(r.x, r.z);
      const model = vehicles[r.car];
      const grip = surfaceGrip(
        patch,
        t.biome(r.x, r.z),
        false,
        this.rain > 0,
        this.rain,
      );
      const grade = Math.atan2(
        t.ground(r.x + dx, r.z - 1) - t.ground(r.x, r.z),
        Math.hypot(1, dx),
      );
      const loss = Math.max(
        0,
        Math.min(1, ((grade * 180) / Math.PI - 40) / 40),
      );
      const power =
        Math.min(1, grip * ([1, 5].includes(r.car) ? 1 : 1.25)) * (1 - loss);
      r.speed += Math.max(
        -0.18,
        Math.min((r.accel * power) / hz, pace * (1 - loss) - r.speed),
      );
      if (patch === "water" && 5 - t.ground(r.x, r.z) > model.wading)
        r.speed *= 0.92;
      for (const other of this.racers) {
        if (other === this.player || other === r || other.out || other.place)
          continue;
        if (
          other.z < r.z - 0.01 &&
          r.z - other.z < 4.5 &&
          Math.abs(other.lane - r.lane) < 2
        )
          r.speed = Math.min(r.speed, other.speed);
      }

      // Steering uses the same speed budget as forward motion. A contact
      // must not teleport a displaced rival back to its lane on the next tick.
      const steering =
        dx + Math.max(-0.6, Math.min(0.6, (targetLane - r.lane) * 0.45));
      const step = r.speed / hz / Math.hypot(steering, 1);
      r.z -= step;
      r.x += steering * step;
      r.lane = r.x - t.road(r.z);
      r.yaw = Math.atan2(steering, 1);
    }
  }
  private advance(t: Terrain, p: Point, inWater: boolean, canScore = true) {
    this.elapsed++;
    if (this.mode === 2 && inWater) {
      this.player.out = true;
      this.result = "Game over · Water";
      return;
    }
    if (!this.prepared) this.moveBots(t);
    this.prepared = false;
    const arrivals: { r: Racer; fraction: number }[] = [];
    for (const [i, r] of this.racers.entries()) {
      if (r.place || r.out) continue;
      if (!i) {
        r.fromX = r.x;
        r.fromZ = r.z;
        r.x = p.x;
        r.z = p.z;
      }
      r.left--;
      if (
        (i || (canScore && !this.mustRecover && !this.repairTicks)) &&
        distance(r, this.gates[r.next]) <= triggerRadius
      ) {
        r.next++;
        if (r.next === this.gates.length) {
          arrivals.push({ r, fraction: entry(r, this.gates[r.next - 1]) });
        } else if (this.mode === 3) r.left = gateSeconds * hz;
      } else if (r.left <= 0) r.out = true;
    }
    for (const { r } of arrivals.sort((a, b) => a.fraction - b.fraction)) {
      r.place = ++this.finishers;
      r.time = this.elapsed;
    }
    if (this.mode === 3 && !this.finishers) {
      const remaining = this.racers.filter((r) => !r.out);
      if (remaining.length === 1) {
        remaining[0].place = ++this.finishers;
        remaining[0].time = this.elapsed;
      }
    }
    if (this.player.out)
      this.result =
        this.mode === 2 ? "Game over · Time expired" : "Disqualified";
    else if (this.player.place)
      this.result =
        this.mode === 2
          ? "Trial complete"
          : this.player.next < this.gates.length
            ? "Last racer standing"
            : [
                "",
                "1st place",
                "2nd place",
                "3rd place",
                "4th place",
                "5th place",
                "6th place",
              ][this.player.place];
  }
}
