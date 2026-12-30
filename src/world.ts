import { crag, stone, plant } from "./nature.ts";
import * as T from "three";
import { Terrain } from "./terrain.ts";
import { clamp, mod } from "./data.ts";
import { groundMat, moisture } from "./surface.ts";
import { landmarks } from "./landmarks.ts";
import { flow, padShape, pads, river } from "./river.ts";
const gust = { value: 0 };
const water = new T.MeshLambertMaterial({ flatShading: true });
water.onBeforeCompile = (shader) => {
  shader.uniforms.flow = flow;
  shader.vertexShader =
    "varying vec3 streamPosition;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 streamPosition=(instanceMatrix*vec4(position,1.)).xyz;`,
    );
  shader.fragmentShader =
    "varying vec3 streamPosition;uniform float flow;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 vec3 wp=streamPosition;
 float streak=sin(wp.z*5.+sin(wp.x*1.6+flow*3.)+wp.y*5.+flow*4.);
 diffuseColor.rgb+=vec3(.18,.27,.29)*smoothstep(.85,1.,streak);`,
    );
};
const foliage = new T.MeshLambertMaterial({ flatShading: true });
foliage.onBeforeCompile = (shader) => {
  shader.uniforms.gust = gust;
  shader.vertexShader =
    "uniform float gust;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 transformed.x+=.044*(position.y+.5)*sin(gust+instanceMatrix[3].x*.8+instanceMatrix[3].z*.3);`,
    );
};
const needles = new T.MeshLambertMaterial({
  side: T.DoubleSide,
  vertexColors: true,
});
needles.onBeforeCompile = foliage.onBeforeCompile;
const shared = new T.MeshLambertMaterial({ flatShading: true });
const shapes = [
  new T.BoxGeometry(),
  new T.ConeGeometry(0.5, 1, 7),
  new T.DodecahedronGeometry(0.5),
  new T.CylinderGeometry(0.43, 0.5, 1, 7),
  new T.BoxGeometry(),
  crag,
  plant("pine"),
  plant("grass"),
  plant("crown"),
  new T.PlaneGeometry().rotateX(-Math.PI / 2),
  padShape,
];
import { buildGrid } from "./grid.ts";
const indices: number[] = [];
for (let j = 0; j < 64; j++)
  for (let i = 0; i < 64; i++) {
    const n = j * 65 + i;
    indices.push(n, n + 65, n + 1, n + 1, n + 65, n + 66);
  }
// Keep all boundary vertices so coarse chunks meet full resolution neighbors.
const distant: number[] = [];
for (let row = 0; row < 64; row += 4)
  for (let col = 0; col < 64; col += 4) {
    const origin = row * 65 + col,
      center = origin + 132;
    for (let step = 0; step < 4; step++) {
      const left = origin + step * 65,
        bottom = origin + 260 + step;
      const right = origin + 264 - step * 65,
        top = origin + 4 - step;
      distant.push(
        center,
        left,
        left + 65,
        center,
        bottom,
        bottom + 1,
        center,
        right,
        right - 65,
        center,
        top,
        top - 1,
      );
    }
  }
type Block = { x: number; z: number; r: number };
export class Land extends Terrain {
  chunks = new Map<string, { group: T.Group; blocks: Block[] }>();
  root = new T.Group();
  private meadow = new T.InstancedMesh(shapes[7], needles, 512);
  private patchKey = "";
  private grass(x: number, z: number, q: number) {
    const cx = Math.round(x / 6),
      cz = Math.round(z / 6);
    const key = [cx, cz, q, this.seed, this.ox, this.oz].join("/");
    if (key === this.patchKey) return;
    this.patchKey = key;
    const patch = this.meadow,
      obj = new T.Object3D(),
      color = new T.Color();
    let count = 0;
    const radius = Math.min(5, 3 + q);
    for (let i = cx - radius; i <= cx + radius; i++)
      for (let j = cz - radius; j <= cz + radius; j++) {
        const px = i * 6 + this.rand(i, j) * 5,
          pz = j * 6 + this.rand(j, i) * 5;
        const b = this.biome(px, pz);
        if (b === 2 || b === 3 || Math.abs(this.channel(px, pz)) < 9) continue;
        for (let k = 0; k < 4; k++) {
          const xx = px + 1.6 * Math.sin(i + k * 12.3 + j * 7),
            zz = pz + 1.2 * Math.cos(j + k * 7.4 + i * 2);
          if (this.path(xx, zz) < 3.45) continue;
          const r = this.rand(i * 4 + k, j);
          obj.position.set(
            xx - this.ox,
            this.ground(xx, zz) - 0.02,
            zz - this.oz,
          );
          obj.rotation.y = r * 13;
          obj.scale.set(1.2 + r, 0.34 + r * 0.49, 1.16 + r);
          obj.updateMatrix();
          patch.setMatrixAt(count, obj.matrix);
          patch.setColorAt(
            count++,
            color.set(b === 1 ? 0xdbad55 : r > 0.55 ? 0x93ab46 : 0x617d2d),
          );
        }
      }
    patch.count = count;
    patch.instanceMatrix.needsUpdate = true;
    if (patch.instanceColor) patch.instanceColor.needsUpdate = true;
    patch.frustumCulled = false;
    if (!patch.parent) this.root.add(patch);
  }
  ox = 0;
  oz = 0;
  quality = 1;
  private pool: T.BufferGeometry[] = [];
  private worker?: Worker;
  private grids = new Map<string, ReturnType<typeof buildGrid> | null>();
  private center = "";
  animate(dt: number, wind: number, rain: number) {
    moisture.value = T.MathUtils.damp(
      moisture.value,
      0.08 + 0.92 * clamp(rain),
      rain ? 0.95 : 0.22,
      dt,
    );
    flow.value += dt / 5;
    gust.value += dt * wind * 1.7;
  }
  constructor(seed: number) {
    super(seed);
    if (typeof Worker === "undefined") return;
    this.worker = new Worker(new URL("./grid.worker.ts", import.meta.url), {
      type: "module",
    });
    this.worker.onmessage = ({ data }) => {
      if (data.seed === this.seed && this.grids.has(data.key))
        this.grids.set(data.key, data.grid);
    };
    this.worker.onerror = () => {
      this.worker?.terminate();
      this.worker = undefined;
      this.grids.clear();
    };
  }
  private preload(i: number, j: number, radius: number) {
    if (!this.worker) return;
    const wanted = new Set<string>();
    for (let x = i - radius; x <= i + radius; x++)
      for (let z = j - radius; z <= j + radius; z++) {
        if (Math.max(Math.abs(x - i), Math.abs(z - j)) !== radius) continue;
        const key = x + "," + z;
        wanted.add(key);
        if (!this.grids.has(key)) {
          this.grids.set(key, null);
          this.worker.postMessage({
            seed: this.seed,
            key,
            x: x * 128,
            z: z * 128,
          });
        }
      }
    for (const key of this.grids.keys())
      if (!wanted.has(key)) this.grids.delete(key);
  }
  clear() {
    this.center = "";
    this.grids.clear();
    for (let key of this.chunks.keys()) this.drop(key);
  }
  drop(k: string) {
    let g = this.chunks.get(k)!.group;
    g.removeFromParent();
    g.children.forEach((m) => {
      if (m instanceof T.InstancedMesh) m.dispose();
      else if (m instanceof T.Mesh) {
        if (this.pool.length < 9) this.pool.push(m.geometry);
        else m.geometry.dispose();
      }
    });
    this.chunks.delete(k);
  }
  stream(x: number, z: number, q: number) {
    if (this.quality !== q) {
      this.clear();
      this.quality = q;
    }
    this.grass(x, z, q);
    let radius = [1, 2, 2, 3][q],
      i = Math.floor(x / 128),
      j = Math.floor(z / 128),
      keep = new Set<string>();
    const center = [i, j, this.ox, this.oz].join(",");
    const previous = this.center;
    if (previous === center) return;
    this.center = center;
    for (let a = i - radius; a <= i + radius; a++)
      for (let b = j - radius; b <= j + radius; b++) {
        let k = a + "," + b;
        keep.add(k);
        if (!this.chunks.has(k))
          this.chunks.set(k, this.make(a * 128, b * 128));
        let g = this.chunks.get(k)!.group;
        g.position.set(a * 128 - this.ox, 0, b * 128 - this.oz);
        const geometry = (g.children[0] as T.Mesh).geometry;
        const coarse = Math.max(Math.abs(a - i), Math.abs(b - j)) > 1;
        for (const child of g.children)
          if (child instanceof T.InstancedMesh && child.geometry === shapes[7])
            child.visible = !coarse;
        if (geometry.userData.coarse !== coarse) {
          const faces = coarse ? distant : indices;
          geometry.index!.array.set(faces);
          geometry.index!.needsUpdate = true;
          geometry.setDrawRange(0, faces.length);
          geometry.userData.coarse = coarse;
        }
        g.children.forEach((m, n) => {
          if (n) {
            let dist = Math.hypot(a * 128 + 64 - x, b * 128 + 64 - z);
            m.castShadow = dist < 125;
            if (n === 3) m.visible = dist < 240;
          }
        });
      }
    for (let k of this.chunks.keys()) if (!keep.has(k)) this.drop(k);
    this.preload(i, j, radius + 1);
  }
  make(X: number, Z: number) {
    let group = new T.Group(),
      blocks: Block[] = [];
    const { pos, colors } =
      this.grids.get(X / 128 + "," + Z / 128) ?? buildGrid(this, X, Z);
    const geo = this.pool.pop() ?? new T.BufferGeometry();
    if (!geo.index) {
      geo.setAttribute("position", new T.BufferAttribute(pos, 3));
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      geo.setIndex(indices);
    } else {
      geo.attributes.position.array.set(pos);
      geo.attributes.color.array.set(colors);
      geo.attributes.position.needsUpdate =
        geo.attributes.color.needsUpdate = true;
      geo.boundingSphere = null;
    }
    geo.index!.array.set(indices);
    geo.index!.needsUpdate = true;
    geo.userData.coarse = false;
    geo.setDrawRange(0, indices.length);
    geo.computeVertexNormals();
    let ground = new T.Mesh(geo, groundMat);
    ground.receiveShadow = true;
    group.add(ground);
    let batches = shapes.map(() => [] as [T.Matrix4, T.Color][]);
    let obj = new T.Object3D();
    function put(
      type: number,
      c: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l = w,
      angle = 0,
      lean = 0,
    ) {
      obj.position.set(x - X, y, z - Z);
      obj.scale.set(w, h, l);
      obj.rotation.set(0, angle, lean);
      obj.updateMatrix();
      batches[type].push([obj.matrix.clone(), new T.Color(c)]);
    }
    landmarks(this, X, Z, put, blocks);
    let count = [82, 170, 225, 275][this.quality];
    for (let i = 0; i < count * 4; i++) {
      let x = X + 128 * this.rand(X + i, Z + 24),
        z = Z + 128 * this.rand(X - 23, Z + i),
        d = this.path(x, z),
        y = this.ground(x, z),
        r = this.rand(X + i, Z - i),
        b = this.biome(x, z);
      if (
        Math.abs(this.channel(x, z)) < 9 ||
        (Math.abs(this.riverOffset(z) + 78) < 15 && d < 10)
      )
        continue;
      if (Math.abs(this.riverOffset(z) + 10) < 15) {
        const grotto = this.grotto(
          Math.round(x / 256),
          Math.round((z + 48) / 512),
        );
        if (Math.hypot(x - grotto.x, z - grotto.z) < 11) continue;
      }
      const shoulder = Math.abs(this.riverOffset(z) + 144) < 58 ? 14 : 5;
      if (Math.hypot(x, z) < 8 || d < shoulder || i >= 100) {
        if (i % 3 === 0 && d > 5 && b !== 2 && b !== 3)
          put(
            7,
            b === 1 ? 0xd5ac56 : r > 0.5 ? 0x849c3b : 0x638236,
            x,
            y,
            z,
            1.3 + r,
            0.35 + r * 0.47,
            1.2,
            r * 7,
          );
        else if (i % 2 === 0)
          put(
            2,
            d < 4 ? 0x96623f : 0xe8c74f,
            x,
            y,
            z,
            0.08 + r * 0.28,
            d < 4 ? 0.08 : 0.52 * r,
          );
        continue;
      }
      if (
        Math.hypot(
          x - this.road(z) - 256 * Math.round(x / 256) - 10,
          mod(z + 214, 256) - 128,
        ) < 6
      )
        continue;
      let h = 4 + r * 8;
      if (r < 0.22 || b === 5 || (b === 2 && r > 0.64)) {
        let s = 0.6 + r * 4;
        put(
          5,
          b === 2 ? 0xbc5730 : 0x797573,
          x,
          y,
          z,
          s,
          b === 2 ? s * 3 : s * 1.35,
          s,
          r * 12,
        );
        blocks.push({ x, z, r: s * 0.44 });
      } else if (b === 2) {
        put(3, 0x589055, x, y + 1, z, 0.55, 3);
        put(0, 0x589055, x + 0.4, y + 1, z, 0.8, 0.3, 0.3);
        put(3, 0x589055, x + 0.7, y + 1.4, z, 0.32, 1);
        blocks.push({ x, z, r: 0.3 });
      } else if (b === 1 && r < 0.85) {
        put(7, 0xd9b456, x, y, z, 1.8, 0.85, 1.5, r * 7);
      } else {
        blocks.push({ x, z, r: 0.42 });
        put(3, 0x644126, x, y + h * 0.19, z, 0.06 * h, h * 0.66);
        const broad = b === 4 || b === 1;
        const width = h * (broad ? 0.64 : 0.48);
        put(
          broad ? 8 : 6,
          b === 1
            ? 0xef9029
            : b === 3
              ? 0xd5e6e8
              : b === 4
                ? 0x519544
                : r > 0.84
                  ? 0xca892c
                  : r > 0.54
                    ? 0x397545
                    : 0x246449,
          x,
          y + (broad ? h * 0.23 : 0),
          z,
          width,
          broad ? h * 0.72 : h,
          width,
          r * 26,
        );
      }
    }
    for (let i = Math.round(X / 256) - 1; i <= Math.round(X / 256) + 1; i++)
      for (let j = Math.round(Z / 256) - 1; j <= Math.round(Z / 256) + 1; j++) {
        let { x, z, name } = this.site(i, j);
        if (x < X || x >= X + 128 || z < Z || z >= Z + 128) continue;
        let y = this.ground(x, z);
        blocks.push({ x, z, r: 3.5 });
        for (let n = 0; n < 14; n++) {
          const a = (n * Math.PI) / 7,
            xx = x - 5 + 0.82 * Math.sin(a),
            zz = z + 5 + 0.82 * Math.cos(a);
          put(
            5,
            n % 2 ? 0x70655e : 0x575458,
            xx,
            this.ground(xx, zz) + 0.1,
            zz,
            0.41,
            0.33 + 0.12 * this.rand(n, i),
            0.38,
            a,
          );
        }
        if (name.endsWith("Lodge")) {
          for (const side of [-1, 1]) {
            const xx = x + 9,
              zz = z + side * 8,
              yy = this.ground(xx, zz);
            put(0, 0xb87849, xx, yy + 0.72, zz, 4.6, 3.9, 4.5);
            put(1, 0x563531, xx, yy + 3.4, zz, 7.4, 2.2);
            put(0, 0xffcd72, xx, yy + 1.42, zz + 2.27, 1.3, 1, 0.07);
            blocks.push({ x: xx, z: zz, r: 2.8 });
          }
        } else {
          const xx = x + 9,
            yy = this.ground(xx, z);
          put(0, 0x985641, xx, yy + 1, z, 6, 4, 4);
          put(0, 0x414747, xx, yy + 3, z, 7, 0.36, 5);
          put(0, 0x261e19, xx, yy + 1.4, z + 2.1, 3.8, 2.9, 0.14);
          for (const side of [-1, 1])
            put(
              0,
              0x765439,
              xx,
              yy + 1.4,
              z + 2.21,
              4.2,
              0.23,
              0.1,
              0,
              side * 0.45,
            );
          blocks.push({ x: xx, z, r: 3.4 });
        }
        let s = name.endsWith("Lodge") ? 0 : 5;
        for (let a of [-2, 2])
          for (let b of [-2, 2])
            put(0, 0x503831, x + a, y + s / 2, z + b, 0.4, s + 5, 0.4);
        put(0, 0x96502e, x, y + s + 0.6, z, 5, 4, 5);
        for (let a of [-1, 1]) {
          put(
            0,
            0x432f30,
            x + 1.5 * a,
            y + s + 3.4,
            z,
            3.8,
            0.4,
            6,
            0,
            -0.5 * a,
          );
          put(0, 0xffd773, x - 2.52, y + s + 1, z + a, 0.1, 1, 1);
        }
      }
    batches.forEach((batch, i) => {
      if (!batch.length) return;
      let m = new T.InstancedMesh(
        shapes[i],
        i === 9
          ? river
          : i === 10
            ? pads
            : i === 4
              ? water
              : i === 5
                ? stone
                : i >= 6
                  ? needles
                  : shared,
        batch.length,
      );
      batch.forEach(([mat, c], j) => {
        m.setMatrixAt(j, mat);
        m.setColorAt(j, c);
      });
      m.receiveShadow = true;
      group.add(m);
    });
    this.root.add(group);
    return { group, blocks };
  }
}
