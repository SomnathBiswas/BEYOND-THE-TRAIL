import * as T from "three";
import type { Land } from "./world";
import type { Save } from "./data";

// Terrain-conforming contact shadow remains available with shadow maps disabled.
export class Effects {
  surface = new T.PlaneGeometry(1, 1, 10, 16);
  shadow = new T.Mesh(
    this.surface,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
    }),
    32,
  );
  trail = Array.from({ length: 32 }, () => ({ x: 0, y: 0, z: 0, age: 3 }));
  private spray = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      size: 0.046,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  private coords = new T.BufferAttribute(new Float32Array(96 * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  private bits = Array.from({ length: 96 }, () => ({
    pos: new T.Vector3(),
    vel: new T.Vector3(),
    life: 0,
  }));
  private next = 0;
  cursor = 0;
  timer = 0;
  dummy = new T.Object3D();
  constructor(scene: T.Scene) {
    let rgba: number[] = [];
    for (let j = 0; j <= 16; j++)
      for (let i = 0; i <= 10; i++) {
        let d = ((i - 5) / 5) ** 2 + ((j - 8) / 8) ** 2;
        rgba.push(0.013, 0.01, 0.025, 0.67 * Math.max(0, 1 - d));
      }
    this.surface.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
    this.shadow.frustumCulled = this.dust.frustumCulled = false;
    this.spray.geometry.setAttribute("position", this.coords);
    this.spray.frustumCulled = false;
    scene.add(this.shadow, this.dust, this.spray);
  }
  update(p: Save, t: Land, y: number, speed: number, dt: number) {
    const a = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      v = this.surface.attributes.position,
      small = p.car === 1 || p.car === 5;
    for (let j = 0; j <= 16; j++)
      for (let i = 0; i <= 10; i++) {
        let u = (i - 5) * (small ? 0.17 : 0.37),
          w = (j - 8) * (small ? 0.23 : 0.4),
          x = p.x + c * u - a * w,
          z = p.z + c * w + a * u;
        v.setXYZ(j * 11 + i, x - t.ox, t.ground(x, z) + 0.034, z - t.oz);
      }
    v.needsUpdate = true;
    this.shadow.material.opacity = Math.max(
      0,
      1 - (y - t.ground(p.x, p.z)) * 0.6,
    );
    const surface = t.surface(p.x, p.z),
      water = surface === "water";
    this.timer += dt;
    if (
      this.timer > 0.046 &&
      Math.abs(speed) > 4 &&
      this.shadow.material.opacity > 0.75
    ) {
      let u = small ? 0 : this.cursor % 2 ? 1 : -1;
      this.trail[this.cursor++ % 32] = {
        x: p.x + c * u - a * 1.55,
        y: water ? 5.04 : y + 0.22,
        z: p.z + c * 1.55 + a * u,
        age: 0,
      };
      const start = this.trail[(this.cursor - 1) % 32];
      for (let i = 0; i < 2 + p.quality * 2; i++) {
        const b = this.bits[this.next++ % 96],
          side = (Math.random() - 0.5) * 3,
          back = Math.min(7, speed * 0.35) * Math.random();
        b.pos.set(start.x, start.y, start.z);
        b.vel.set(
          c * side - a * back,
          Math.random() * (water ? 5 : 3),
          a * side + c * back,
        );
        b.life = 0.28 + Math.random() * 0.31;
      }
      this.timer = 0;
    }
    let count = 0;
    this.dust.material.color.set(
      water
        ? 0xc4faff
        : surface === "mud" || (p.sky >= 3 && p.sky <= 5)
          ? 0x775441
          : p.sky === 7
            ? 0xfafafa
            : 0xf4ce90,
    );
    let live = 0;
    for (const b of this.bits) {
      if ((b.life -= dt) <= 0) continue;
      b.vel.y -= 10 * dt;
      b.pos.addScaledVector(b.vel, dt);
      this.coords.setXYZ(live++, b.pos.x - t.ox, b.pos.y, b.pos.z - t.oz);
    }
    this.spray.visible = live > 0;
    this.spray.material.color.copy(this.dust.material.color);
    this.spray.geometry.setDrawRange(0, live);
    this.coords.needsUpdate = live > 0;
    for (let q of this.trail) {
      q.age += dt;
      if (q.age > 1.35) continue;
      let o = this.dummy;
      o.position.set(q.x - t.ox + q.age * 0.45, q.y + q.age * 0.56, q.z - t.oz);
      o.scale.setScalar(
        (0.14 + 0.45 * Math.sin(q.age * 2.32)) * (1 - q.age / 1.35),
      );
      o.updateMatrix();
      this.dust.setMatrixAt(count++, o.matrix);
    }
    this.dust.count = count;
    this.dust.instanceMatrix.needsUpdate = true;
  }
}
