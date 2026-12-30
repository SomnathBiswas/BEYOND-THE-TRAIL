import type { Terrain } from "./terrain.ts";
type Place = (
  type: number,
  color: number,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  length?: number,
  angle?: number,
  lean?: number,
) => void;
type Block = { x: number; z: number; r: number };
export function landmarks(
  t: Terrain,
  X: number,
  Z: number,
  place: Place,
  blocks: Block[],
) {
  const owns = (x: number, z: number) =>
    x >= X && x < X + 128 && z >= Z && z < Z + 128;
  const j = Math.round((Z + 64 + 48) / 512);
  const river = j * 512 - 48;
  if (river >= Z && river < Z + 128) {
    for (let dx = 1; dx < 128; dx += 2) {
      const x = X + dx,
        z = river - t.channel(x, river);
      place(9, 0xffffff, x, 5, z, 2, 1, 14);
      // Keep the ford open and break up the waterline with low, embedded stones.
      for (const bank of [-1, 1]) {
        const f = t.rand(x + bank * 31, river + bank);
        const shore = z + bank * (5.65 + f * 0.73);
        if (t.path(x, shore) < 5 || f < 0.28) continue;
        const y = t.ground(x, shore);
        if (f > 0.54)
          place(
            5,
            f > 0.8 ? 0xada995 : 0x807f75,
            x,
            y - 0.09,
            shore,
            1.36 * f,
            0.68 * f,
            1.5 * f,
            f * 7,
          );
        const edge = shore + bank * 0.68;
        place(
          7,
          f > 0.6 ? 0xa9bb40 : 0x709132,
          x + 0.42,
          t.ground(x + 0.42, edge),
          edge,
          0.85,
          0.65 + f * 0.61,
          1,
          f * 5,
        );
      }
      if (dx % 4 !== 1) continue;
      const side = (dx - 1) % 8 === 0 ? 1 : -1;
      const center = z + side * (3.45 + t.rand(x + 1, river) * 1.05);
      for (let k = 0; k < 6; k++) {
        const a = k * 2.4 + t.rand(x, river) * 6,
          r = 0.45 * Math.sqrt(k);
        const px = x + Math.cos(a) * r,
          pz = center + Math.sin(a) * r;
        if (t.deck(px, pz) || t.ground(px, pz) > 4.88) continue;
        const size = 0.32 + 0.32 * t.rand(x, k);
        place(
          10,
          [0x94bc38, 0xb7ce43, 0x639d39, 0x87ae29][k % 4],
          px,
          5.034 + 0.002 * k,
          pz,
          size,
          1,
          size * 0.89,
          a,
        );
      }
    }
  }
  for (let i = Math.round(X / 256) - 1; i <= Math.round(X / 256) + 1; i++) {
    const { x, z } = t.crossing(i, j);
    if (owns(x, z)) {
      for (let n = 0; n < 36; n++)
        place(
          0,
          n % 3 ? 0x99582c : 0xb57741,
          x,
          5.51,
          z - 8.75 + n * 0.5,
          7.4,
          0.24,
          0.48,
        );
      for (const side of [-1, 1]) {
        const edge = x + side * 3.5;
        place(0, 0x653521, edge, 6.51, z, 0.19, 0.17, 18);
        place(0, 0x693920, edge, 5.23, z, 0.36, 0.39, 18);
        for (let n = -8; n <= 8; n += 4) {
          place(0, 0x673c27, edge, 5.38, z + n, 0.34, 2.61, 0.34);
          place(0, 0xfad293, edge, 6.69, z + n, 0.36, 0.12, 0.36);
          blocks.push({ x: edge, z: z + n, r: 0.2 });
          if (n < 8)
            for (let k = 1; k < 4; k++)
              blocks.push({ x: edge, z: z + n + k, r: 0.15 });
        }
      }
      const falls = x + 25,
        bank = z - t.channel(falls, z);
      for (let n = -3; n <= 3; n++) {
        const h = 12 + 4 * t.rand(n + i, j);
        place(
          5,
          0x64645c,
          falls + n * 2,
          5,
          bank - 10,
          7,
          h * 1.65,
          9,
          n * 0.43,
        );
        blocks.push({ x: falls + n * 2, z: bank - 10, r: 3.3 });
      }
      for (let n = -3; n <= 3; n++) {
        place(
          4,
          n % 2 ? 0x89e4ef : 0x4ac6df,
          falls + n,
          9.21,
          bank - 5.67,
          1.05,
          9,
          0.59,
        );
        place(2, 0xd7ffff, falls + n, 5.07, bank - 5, 1.9, 1.1, 2);
      }
      place(4, 0x6ddae6, falls, 13.6, bank - 7, 7, 0.21, 2.9);
    }
    const grotto = t.grotto(i, j);
    if (owns(grotto.x, grotto.z)) {
      const { x, z } = grotto;
      for (let n = 0; n < 4; n++) {
        const cz = z + 4 - n * 3;
        for (const side of [-1, 1]) {
          place(5, 0x545255, x + side * 6, 5.5, cz, 6, 12, 6, n * 0.67);
          blocks.push({ x: x + side * 6, z: cz, r: 2.9 });
          place(1, 0xb6ac95, x + side * 2.75, 6.2, cz, 0.9, 2.6);
        }
        place(5, 0x777366, x, 12, cz, 16, 5, 7, n * 0.08);
      }
      place(5, 0x464141, x, 6, z - 7, 13, 13, 5);
      for (let k = -1; k <= 1; k++) {
        blocks.push({ x: x + k * 3, z: z - 7, r: 2.4 });
        place(1, 0x76dfcd, x + k, 6.25, z - 3, 0.8, 2.8, 1, 0, 0.26 * k);
      }
    }
    const cave = t.tunnel(i, j);
    if (owns(cave.x, cave.z)) {
      for (let n = -4; n <= 4; n++) {
        const cz = cave.z + n * 2.6,
          cx = i * 256 + t.road(cz),
          cy = t.ground(cx, cz);
        const rock = t.biome(cx, cz) === 2 ? 0xab5534 : 0x706b62;
        for (const side of [-1, 1]) {
          const wall = cx + side * 7.5;
          place(5, rock, wall, cy + 1, cz, 7.6, 14, 7, n * 0.52);
          blocks.push({ x: wall, z: cz, r: 3.55 });
          if (n % 2 === 0)
            place(0, 0xffbb55, cx + side * 3.96, cy + 1.8, cz, 0.23, 0.52, 0.3);
        }
        place(5, rock, cx, cy + 7.8, cz, 16, 6.5, 7, 0, n * 0.015);
      }
    }
  }
}
