import * as T from "three";
import type { Save } from "./data";
import type { Land } from "./world";

export class Tracks {
  private marks = Array.from({ length: 180 }, () => ({
    x: 0,
    z: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
    width: 0,
    age: 12,
  }));
  private cursor = 0;
  private lastX = Infinity;
  private lastZ = Infinity;
  private stamp = new T.Object3D();
  private mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      color: 0x422d1e,
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetUnits: -2,
      polygonOffsetFactor: -2,
    }),
    180,
  );
  constructor(scene: T.Scene) {
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  clear() {
    for (const mark of this.marks) mark.age = 12;
    this.lastX = Infinity;
  }
  update(t: Land, p: Save, y: number, width: number, dt: number) {
    const distance = Math.hypot(this.lastX - p.x, this.lastZ - p.z);
    if (dt > 0 && distance > 0.46) {
      const a = Math.sin(p.yaw),
        c = Math.cos(p.yaw);
      this.lastX = p.x;
      this.lastZ = p.z;
      if (
        t.surface(p.x, p.z) !== "water" &&
        Math.abs(y - t.ground(p.x, p.z)) < 0.16
      ) {
        for (const side of width ? [-width, width] : [0]) {
          const x = p.x + c * side,
            z = p.z + a * side;
          const pitch = Math.atan2(
            t.ground(x + a * 0.4, z - c * 0.4) -
              t.ground(x - a * 0.4, z + c * 0.4),
            0.8,
          );
          Object.assign(this.marks[this.cursor++ % this.marks.length], {
            x,
            z,
            y: t.ground(x, z) + 0.034,
            pitch,
            yaw: p.yaw,
            width: width ? 0.32 : 0.15,
            age: 0,
          });
        }
      }
    }
    let count = 0;
    for (const m of this.marks) {
      if (m.age >= 12) continue;
      m.age += dt;
      this.stamp.position.set(m.x - t.ox, m.y, m.z - t.oz);
      this.stamp.rotation.set(m.pitch - Math.PI / 2, -m.yaw, 0, "YXZ");
      this.stamp.scale.set(m.width * Math.max(0, 1 - m.age / 12), 0.86, 1);
      this.stamp.updateMatrix();
      this.mesh.setMatrixAt(count++, this.stamp.matrix);
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
