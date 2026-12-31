import { profileText } from "./storage.ts";
export const regions = [
  "Alpine Forest",
  "Golden Countryside",
  "Desert Canyon",
  "Snowy Peaks",
  "Tropical Wilds",
  "Rocky Highlands",
];
export const weather = [
  "Sunny",
  "Partly cloudy",
  "Overcast",
  "Light rain",
  "Heavy rain",
  "Thunderstorm",
  "Fog",
  "Snowfall",
  "Sandstorm",
];
export const paintColors = {
  Orange: "#f36521",
  Yellow: "#e8bc32",
  Mint: "#b9d6be",
  Blue: "#2365d8",
  Green: "#86c837",
  Red: "#d52634",
  White: "#eee9db",
  Grey: "#65696e",
  Black: "#141519",
  Pink: "#fa74ad",
  Violet: "#8646d7",
};
type Paint = keyof typeof paintColors;
const standard: Paint[] = [
  "Orange",
  "Yellow",
  "Mint",
  "Blue",
  "Green",
  "Red",
  "White",
  "Grey",
  "Black",
];
const palettes: Paint[][] = [
  [...standard, "Pink"],
  ["Orange", "Yellow", "Mint", "Green", "Red", "Grey"],
  ["Green", "Red", "White", "Black", "Mint"],
  [...standard, "Violet"],
  standard,
  standard,
  standard,
  ["Black", "Grey", "Red"],
];
export const vehicles = [
  "Off-Road SUV(4x4)",
  "Dirt Bike",
  "ATV",
  "Off-Road Pickup Truck(6x6)",
  "Buggy UTV",
  "Adventure Bike",
  "Monster Truck",
  "Land Crawler(Concept)",
].map((name, i) => ({
  name,
  paints: palettes[i],

  speed: [27, 36, 29, 31, 42, 38, 30, 24][i],
  accel: [8, 12, 10, 7, 13, 10, 9, 9][i],
  turn: [2, 3, 2.6, 1.7, 2.3, 2.7, 1.6, 2.95][i],
  grip: [9, 6, 7, 8, 6, 7, 8, 11][i],
  clearance: [34, 30, 25, 28, 24, 32, 70, 52][i],
  traction: [95, 78, 81, 85, 83, 76, 99, 100][i],
  mass: [1600, 140, 380, 2200, 800, 220, 4000, 3100][i],
  wading: [0.7, 0.34, 0.48, 0.63, 0.32, 0.4, 0.9, 1][i],
  spring: [19, 26, 22, 16, 21, 24, 14, 18][i],
}));
export function normalizePaint(p: Save) {
  const options = vehicles[p.car].paints;
  const legacy: Record<string, Paint> = {
    "#257181": "Blue",
    "#b32a35": "Red",
    "#3f4247": "Grey",
  };
  const old = legacy[p.color];
  if (old) p.color = paintColors[old];
  if (!options.some((name) => paintColors[name] === p.color))
    p.color = paintColors[options[0]];
}
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mod = (v: number, n: number) => ((v % n) + n) % n;
export function fresh() {
  return {
    version: 1,
    started: false,
    seed: 42,
    x: 0,
    z: 0,
    yaw: 0,
    car: 0,
    color: "#f36521",
    rack: true,
    spare: true,
    hour: 16.8,
    cycle: false,
    ao: true,
    rays: true,
    dof: 0.72,
    motionBlur: false,
    livery: 1,
    rate: 1,
    sky: 0,
    intensity: 1,
    wind: 1,
    fog: 1,
    auto: false,
    flash: false,
    quality:
      innerWidth < 800 ||
      globalThis.navigator?.maxTouchPoints > 0 ||
      globalThis.navigator?.hardwareConcurrency <= 4
        ? 0
        : 1,
    fov: 62,
    sensitivity: 1,
    zoom: 7,
    master: 0.45,
    motor: 0.6,
    ambient: 0.6,
    mute: false,
    dist: 0,
    mud: 0,
    wild: 0,
    racePayments: [] as { time: number; amount: number }[],
    xp: 0,
    cash: 0,
    seen: {} as Record<string, string>,
    badges: [] as string[],
    challenge: true,
  };
}
export type Save = ReturnType<typeof fresh>;
export function read(box: boolean) {
  let p = fresh();
  try {
    let q = JSON.parse(profileText(box) || "null");
    if (q?.version === 1) {
      q.racePayments ??= [];
      q.ao ??= true;
      q.rays ??= true;
      q.motionBlur ??= false;
      q.dof ??= 0.72;
      q.livery ??= 0;
    }
    if (
      q?.version === 1 &&
      Object.keys(p).every(
        (k) =>
          typeof q[k] === typeof p[k as keyof Save] &&
          (typeof q[k] !== "number" || Number.isFinite(q[k])),
      ) &&
      Array.isArray(q.racePayments) &&
      q.racePayments.length <= 60 &&
      q.racePayments.every(
        (entry: { time: number; amount: number }) =>
          entry &&
          Number.isSafeInteger(entry.time) &&
          entry.time > 0 &&
          Number.isInteger(entry.amount) &&
          entry.amount >= 10 &&
          entry.amount <= 100,
      ) &&
      Number.isSafeInteger(q.xp) &&
      q.xp >= 0 &&
      Number.isSafeInteger(q.cash) &&
      q.cash >= 0 &&
      q.dist >= 0 &&
      q.mud >= 0 &&
      q.wild >= 0 &&
      Math.abs(q.x) < 1e12 &&
      Math.abs(q.z) < 1e12 &&
      q.hour >= 0 &&
      q.hour < 24 &&
      q.fov >= 30 &&
      q.fov <= 100 &&
      vehicles[q.car] &&
      weather[q.sky] &&
      Array.isArray(q.badges) &&
      q.seen &&
      !Array.isArray(q.seen) &&
      Object.values(q.seen).every((value) => typeof value === "string") &&
      q.badges.every((value: unknown) => typeof value === "string") &&
      Number.isSafeInteger(q.seed) &&
      [0, 1, 2, 3].includes(q.livery) &&
      q.zoom >= 3 &&
      q.zoom <= 22 &&
      q.sensitivity >= 0.25 &&
      q.sensitivity <= 2 &&
      q.rate >= 0.5 &&
      q.rate <= 10 &&
      q.wind >= 0 &&
      q.wind <= 2 &&
      q.fog >= 0.7 &&
      q.fog <= 2 &&
      q.intensity >= 0 &&
      q.intensity <= 1.5 &&
      q.dof >= 0 &&
      q.dof <= 1.5 &&
      [q.master, q.motor, q.ambient].every((n) => n >= 0 && n <= 1) &&
      [0, 1, 2, 3].includes(q.quality)
    ) {
      normalizePaint(q);
      return q as Save;
    }
  } catch {}
  return p;
}
export const level = (p: Save) => Math.floor(p.xp / 200) + 1;
export function awards(p: Save) {
  let ids = Object.keys(p.seen),
    places = ids.filter((i) => i.includes(":"));
  return {
    "First Mile": p.dist >= 1000,
    "Into the Wild": places.length >= 5,
    "Mountain Goat": p.seen.high,
    "Mud Master": p.mud >= 2000,
    "Night Rider": p.hour < 5,
    "Desert Explorer": places.filter((i) => p.seen[i] === "2").length >= 3,
    "Road Less Traveled": p.wild >= 10000,
    "Storm Chaser": p.sky === 5,
    "Long Haul": p.dist >= 100000,
    "World Wanderer": regions.every((_, i) => p.seen["b" + i]),
  };
}
