import { mod, clamp } from "./data.ts";
export class Terrain {
  seed: number;
  constructor(seed: number) {
    this.seed = seed;
  }
  rand(x: number, z: number) {
    let a =
      Math.imul(x, 374761393) ^
      Math.imul(z, 668265263) ^
      Math.imul(this.seed, 1597334677);
    a = Math.imul(a ^ (a >>> 13), 1274126177);
    return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
  }
  noise(x: number, z: number, d: number) {
    x /= d;
    z /= d;
    let i = Math.floor(x),
      j = Math.floor(z),
      u = x - i,
      v = z - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return (
      ((1 - u) * this.rand(i, j) + u * this.rand(i + 1, j)) * (1 - v) +
      ((1 - u) * this.rand(i, j + 1) + u * this.rand(i + 1, j + 1)) * v
    );
  }
  zone(x: number, z: number) {
    return (x - z + 260 * (this.noise(x, z, 420) - 0.5)) / 820;
  }
  biome(x: number, z: number) {
    return mod(Math.round(this.zone(x, z)), 6);
  }
  road(z: number) {
    const bend = mod(z + 192 + 256, 512) - 256;
    const switchback =
      Math.abs(bend) < 55 ? 37 * Math.cos((bend * Math.PI) / 110) ** 4 : 0;
    const approach = clamp((Math.abs(this.riverOffset(z)) - 9) / 18);
    const center = z - this.riverOffset(z);
    const base = (v: number) => 14 * Math.sin(v / 48) + 9 * Math.sin(v / 27);
    return (
      base(center) +
      (base(z) - base(center)) * approach * approach * (3 - 2 * approach) +
      switchback
    );
  }
  riverOffset(z: number) {
    return mod(z + 48 + 256, 512) - 256;
  }
  channel(x: number, z: number) {
    const distance = this.riverOffset(z);
    if (Math.abs(distance) > 26) return distance;
    const fromBridge = Math.abs(
      mod(x - this.road(z - distance) + 128, 256) - 128,
    );
    return distance - 4 * Math.sin(x / 22) * clamp((fromBridge - 8) / 17);
  }
  deck(x: number, z: number) {
    const dz = this.riverOffset(z);
    return (
      Math.abs(dz) <= 9 &&
      Math.abs(mod(x - this.road(z - dz) + 128, 256) - 128) < 3.65
    );
  }
  surface(x: number, z: number) {
    if (this.deck(x, z)) return "wood";
    if (Math.abs(this.channel(x, z)) < 5.6) return "water";
    const region = this.biome(x, z);
    const patch = this.noise(x, z, 16);
    if (region === 2 && patch > 0.59) return "sand";
    if (region !== 2 && region !== 3 && patch > 0.67 && this.path(x, z) > 2)
      return "mud";
    return "dry";
  }
  crossing(i: number, j: number) {
    const z = j * 512 - 48,
      x = i * 256 + this.road(z);
    return { x, z, id: this.seed + ":bridge:" + i + ":" + j };
  }
  grotto(i: number, j: number) {
    const bridge = this.crossing(i, j),
      x = bridge.x - 23;
    return {
      x,
      z: bridge.z - this.channel(x, bridge.z) - 10,
      id: this.seed + ":grotto:" + i + ":" + j,
    };
  }
  tunnel(i: number, j: number) {
    const z = j * 512 - 126;
    return {
      x: i * 256 + this.road(z),
      z,
      id: this.seed + ":cave:" + i + ":" + j,
    };
  }
  cross(x: number) {
    return 115 + 25 * Math.sin(x / 66);
  }
  path(x: number, z: number) {
    return Math.min(
      Math.abs(mod(x - this.road(z) + 128, 256) - 128),
      Math.abs(mod(z - this.cross(x) + 192, 384) - 192) * 1.4,
    );
  }
  height(x: number, z: number) {
    let d = this.path(x, z);
    let a = clamp((d - 5) / 60);
    const base =
      4 * Math.sin(z / 49) +
      3 * Math.sin(x / 39) +
      13 * this.noise(x, z, 85) +
      this.noise(x, z, 13) * 0.65 +
      a * a * (7 + 26 * this.noise(x, z, 57)) +
      clamp((d - 8) / 18) *
        1.8 *
        Math.abs(this.noise(x + z * 0.48, z, 8) - 0.5) +
      clamp((d - 4) / 10) * this.noise(x, z, 4) * 1.3;
    const bank = Math.abs(this.channel(x, z));
    if (bank >= 24) return base;
    const fade = clamp((bank - 9) / 15);
    const riverbed = 4.42 + 1.12 * clamp((bank - 4) / 4);
    return riverbed + (base - riverbed) * fade * fade * (3 - 2 * fade);
  }
  ground(x: number, z: number) {
    if (this.deck(x, z)) return 5.63;

    let i = Math.floor(x / 2) * 2,
      j = Math.floor(z / 2) * 2,
      u = (x - i) / 2,
      v = (z - j) / 2,
      a = this.height(i + 2, j),
      b = this.height(i, j + 2);
    return u + v <= 1
      ? a * u + b * v + (1 - u - v) * this.height(i, j)
      : a * (1 - v) + b * (1 - u) + (u + v - 1) * this.height(i + 2, j + 2);
  }
  site(i: number, j: number) {
    let z = j * 256 - 86,
      x = i * 256 + this.road(z) + 10,
      b = this.biome(x, z);
    return {
      x,
      z,
      b,
      id: this.seed + ":" + i + ":" + j,
      name:
        ["Pinewood", "Amber", "Red Mesa", "Glacier", "Fern", "Granite"][b] +
        (mod(j + i, 2) ? " Lookout" : " Lodge"),
    };
  }
}
