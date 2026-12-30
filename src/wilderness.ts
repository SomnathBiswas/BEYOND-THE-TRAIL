import { campfire } from "./fire.ts";
import * as T from "three";
import type { Land } from "./world";
import type { Save } from "./data";

// A fixed pool keeps wildlife and fires independent of the streamed scenery.
export class Wilderness {
  mesh = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    320,
  );
  flames = campfire();
  fire = new T.PointLight(0xff8033, 0, 10);
  obj = new T.Object3D();
  color = new T.Color();
  time = 0;
  constructor(scene: T.Scene) {
    scene.add(this.mesh, this.fire, this.flames);
    this.mesh.frustumCulled = false;
  }
  update(t: Land, p: Save, dt: number) {
    const time = (this.time += dt);
    let count = 0;
    const draw = (
      color: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l: number,
      lean = 0,
      yaw = 0,
    ) => {
      this.obj.position.set(x - t.ox, y, z - t.oz);
      this.obj.rotation.set(0, yaw, lean);
      this.obj.scale.set(w, h, l);
      this.obj.updateMatrix();
      this.mesh.setMatrixAt(count, this.obj.matrix);
      this.mesh.setColorAt(count++, this.color.set(color));
    };
    const night = p.hour < 6 || p.hour > 19;
    const region = t.biome(p.x, p.z);
    const centerX = Math.round(p.x / 64),
      centerZ = Math.round(p.z / 64);
    this.flames.visible = false;
    this.fire.intensity = 0;
    for (let i = centerX - 1; i <= centerX + 1; i++)
      for (let j = centerZ - 1; j <= centerZ + 1; j++) {
        const phase = t.rand(i, j) * 7;
        const x = i * 64 + 15 * Math.sin(phase),
          z = j * 64 + 14 * Math.cos(phase);
        if (Math.abs(t.channel(x, z)) < 12 || t.path(x, z) < 7) continue;
        if (region !== 2 && region !== 3 && !night) {
          for (let n = 0; n < 3; n++) {
            const bx = x + Math.cos(time + n) * 2,
              bz = z + Math.sin(time * 0.65 + n) * 2;
            const y = t.ground(bx, bz) + 1.2 + 0.4 * Math.sin(time * 2 + n);
            for (const a of [-1, 1])
              draw(
                n === 1 ? 0x5defff : 0xffa126,
                bx + a * 0.093,
                y,
                bz,
                0.19,
                0.03,
                0.17,
                a * Math.sin(time * 14 + n),
              );
          }
        }
        if (phase > 3.7) continue;
        const dx = x + 4 * Math.sin(time * 0.23 + phase),
          y = t.ground(dx, z);
        const fur = region === 3 ? 0xe5d7be : 0xb76d39;
        const facing = Math.cos(time * 0.23 + phase) > 0 ? 1 : -1;
        draw(fur, dx, y + 1, z, 1.28, 0.59, 0.46);
        draw(
          fur,
          dx + 0.59 * facing,
          y + 1.36,
          z,
          0.36,
          0.84,
          0.36,
          -0.39 * facing,
        );
        draw(fur, dx + 0.87 * facing, y + 1.74, z, 0.55, 0.34, 0.35);
        draw(0x31221c, dx + 1.15 * facing, y + 1.68, z, 0.11, 0.15, 0.29);
        for (const a of [-1, 1]) {
          draw(
            fur,
            dx + 0.76 * facing,
            y + 1.97,
            z + a * 0.14,
            0.105,
            0.24,
            0.084,
          );
          draw(
            0x241911,
            dx + 0.94 * facing,
            y + 1.8,
            z + a * 0.18,
            0.063,
            0.07,
            0.032,
          );
          for (const b of [-1, 1])
            draw(
              0x603822,
              dx + a * 0.44,
              y + 0.45,
              z + b * 0.16,
              0.115,
              0.94,
              0.11,
              a * b * 0.26 * Math.sin(time * 4),
            );
        }
      }
    if (!night)
      for (let n = 0; n < 7; n++) {
        const angle = time * 0.12 + n * 0.073;
        for (const a of [-1, 1])
          draw(
            0x243038,
            p.x + 39 * Math.sin(angle) + a * 0.48,
            31 + Math.sin(n * 3) * 2,
            p.z - 46 * Math.cos(angle) - n,
            0.99,
            0.085,
            0.27,
            a * 0.48 * Math.sin(time * 4 + n),
          );
      }
    const site = t.site(Math.round(p.x / 256), Math.round((p.z + 86) / 256));
    const x = site.x - 5,
      z = site.z + 5,
      y = t.ground(x, z);
    if (Math.hypot(p.x - x, p.z - z) < 96) {
      for (let n = 0; n < 7; n++) {
        const a = (n * Math.PI * 2) / 7;
        draw(
          n % 2 ? 0x401e12 : 0x2b1916,
          x + 0.3 * Math.cos(a),
          y + 0.32,
          z - 0.3 * Math.sin(a),
          0.89,
          0.16,
          0.17,
          -0.65,
          a,
        );
      }
      this.flames.visible = true;
      this.flames.position.set(x - t.ox, y + 0.21, z - t.oz);
      this.flames.material.uniforms.clock.value = time;
      this.flames.material.uniforms.wind.value = p.wind;
      this.fire.position.set(
        x - t.ox + 0.08 * Math.sin(time * 5),
        y + 1,
        z - t.oz,
      );
      this.fire.intensity =
        (night ? 34 : 12) *
        (1 +
          0.1 * Math.sin(time * 9) +
          0.07 * Math.sin(time * 16.7) +
          0.05 * Math.sin(time * 23));
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
