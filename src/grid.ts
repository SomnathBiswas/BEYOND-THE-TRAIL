import * as T from "three";
import { clamp, mod } from "./data.ts";
import type { Terrain } from "./terrain.ts";
const greens = [0xa6bb50, 0xe6b743, 0xe69c5e, 0xe4f6ff, 0x68ae49, 0x988865].map(
  (c) => new T.Color(c),
);
export function buildGrid(terrain: Terrain, X: number, Z: number) {
  const pos = new Float32Array(65 * 65 * 3),
    colors = new Float32Array(pos.length);
  const c = new T.Color(),
    rock = new T.Color(0x85745b),
    trail = new T.Color(0xc1854a);
  for (let j = 0; j <= 64; j++)
    for (let i = 0; i <= 64; i++) {
      let x = X + i * 2,
        z = Z + j * 2,
        n = j * 65 + i,
        d = terrain.path(x, z),
        zone = terrain.zone(x, z),
        b = Math.floor(zone);
      c.copy(greens[mod(b, 6)]).lerp(
        greens[mod(b + 1, 6)],
        clamp((zone - b - 0.32) * 2.8),
      );
      c.lerp(rock, clamp((d - 13) / 32) * 0.7)
        .lerp(trail, clamp(4.8 - d))
        .multiplyScalar(0.72 + terrain.rand(x, z) * 0.45);
      const surface = terrain.surface(x, z);
      if (surface === "mud") c.lerp(rock, 0.55).multiplyScalar(0.46);
      if (surface === "sand") c.set(0xeeb768);
      if (Math.abs(terrain.channel(x, z)) < 8) c.lerp(rock, 0.49);
      pos.set([i * 2, terrain.height(x, z), j * 2], n * 3);
      c.toArray(colors, n * 3);
    }
  return { pos, colors };
}
