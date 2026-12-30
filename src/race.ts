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
    const fleet = vehicles.map((_, i) => i).filter((i) => i !== playerCar);
    if (mode !== 2)
      for (let i = 0; i < 5; i++) {
        const z = start.z - 6 * (Math.floor(i / 2) + 1);
        const [model] = fleet.splice(Math.floor(random() * fleet.length), 1);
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
        this.racers[i + 1].car = model;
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
  tick(t: Terrain, p: Point, inWater: boolean) {
    if (this.result) return;
    if (this.countdown) {
      this.countdown--;
      return;
    }
    this.advance(t, p, inWater);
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
  private advance(t: Terrain, p: Point, inWater: boolean) {
    this.elapsed++;
    if (this.mode === 2 && inWater) {
      this.player.out = true;
      this.result = "Game over · Water";
      return;
    }
    for (const [i, r] of this.racers.entries()) {
      if (r.place || r.out) continue;
      if (!i) {
        r.x = p.x;
        r.z = p.z;
      } else {
        // Follow the road tangent, limiting speed through tight bends.
        const lane = i % 2 ? -1.55 : 1.55;
        const dx = t.road(r.z - 1) - t.road(r.z);
        const bend = Math.abs(t.road(r.z - 8) - t.road(r.z) - dx * 8);
        const pace =
          r.pace *
          (1 - [0.32, 0.19, 0.08][this.difficulty] * Math.min(1, bend / 4));
        r.speed += Math.max(-0.18, Math.min(r.accel / hz, pace - r.speed));
        const prevX = r.x,
          prevZ = r.z;
        r.z -= r.speed / hz / Math.hypot(dx, 1);
        r.x = t.road(r.z) + lane;
        r.yaw = Math.atan2(r.x - prevX, prevZ - r.z);
      }
      r.left--;
      if (distance(r, this.gates[r.next]) <= triggerRadius) {
        r.next++;
        if (r.next === this.gates.length) {
          r.place = ++this.finishers;
          r.time = this.elapsed;
        } else if (this.mode === 3) r.left = gateSeconds * hz;
      } else if (r.left <= 0) r.out = true;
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
