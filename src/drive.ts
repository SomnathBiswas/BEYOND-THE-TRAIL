import R from "@dimforge/rapier3d-compat";
import { clamp, vehicles, type Save } from "./data.ts";
import type { Land } from "./world";
export class Drive {
  world = new R.World({ x: 0, y: 0, z: 0 });
  body = this.world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .enabledTranslations(true, false, true)
      .lockRotations()
      .setCcdEnabled(true),
  );
  obstacles: R.Collider[] = [];
  speed = 0;
  y = 0;
  vy = 0;
  pitch = 0;
  roll = 0;
  steer = 0;
  hit = false;
  lastX = Infinity;
  lastZ = Infinity;
  reset(p: Save, t: Land) {
    this.world.free();
    this.world = new R.World({ x: 0, y: 0, z: 0 });
    this.body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .enabledTranslations(true, false, true)
        .lockRotations()
        .setCcdEnabled(true),
    );
    this.world.createCollider(
      R.ColliderDesc.ball([1, 5].includes(p.car) ? 0.42 : 1.05).setMass(
        vehicles[p.car].mass,
      ),
      this.body,
    );
    this.obstacles = [];
    this.lastX = Infinity;
    t.ox = Math.round(p.x / 128) * 128;
    t.oz = Math.round(p.z / 128) * 128;
    this.body.setTranslation({ x: p.x - t.ox, y: 0, z: p.z - t.oz }, true);
    this.speed = this.vy = this.pitch = this.roll = this.steer = 0;
    this.y = t.ground(p.x, p.z);
  }
  step(p: Save, t: Land, keys: Set<string>) {
    const dt = 1 / 60,
      v = vehicles[p.car],
      { x, z } = p;
    if (Math.hypot(x - t.ox, z - t.oz) > 450) {
      t.ox = Math.round(x / 128) * 128;
      t.oz = Math.round(z / 128) * 128;
      this.body.setTranslation({ x: x - t.ox, y: 0, z: z - t.oz }, true);
      this.lastX = Infinity;
    }
    if (Math.hypot(x - this.lastX, z - this.lastZ) > 18) {
      this.obstacles.forEach((o) => this.world.removeCollider(o, true));
      this.obstacles = [];
      for (let c of t.chunks.values())
        for (let b of c.blocks)
          if (Math.hypot(b.x - x, b.z - z) < 50)
            this.obstacles.push(
              this.world.createCollider(
                R.ColliderDesc.ball(b.r).setTranslation(
                  b.x - t.ox,
                  0,
                  b.z - t.oz,
                ),
              ),
            );
      this.lastX = x;
      this.lastZ = z;
    }
    let down = (k: string) => +keys.has(k),
      pad = navigator.getGamepads?.()[0],
      gas =
        down("w") -
        down("s") +
        (pad ? pad.buttons[7]?.value - pad.buttons[6]?.value || 0 : 0),
      brake = down(" ");
    let turn =
      down("d") -
      down("a") +
      (pad && Math.abs(pad.axes[0]) > 0.15 ? pad.axes[0] : 0);
    let b = t.biome(x, z),
      off = t.path(x, z) > 4,
      rain = p.sky >= 3 && p.sky <= 5;
    let grip =
      v.grip *
      (off ? v.traction / 110 : 1) *
      (rain || p.sky === 7 ? 0.64 : 1) *
      (b === 3 ? 0.52 : 1) *
      (brake ? 0.22 : 1);
    let floor = t.ground(x, z),
      contact = this.y <= floor + 0.14;
    this.steer += (turn - this.steer) * 0.13;
    if (contact)
      p.yaw +=
        (this.steer * v.turn * dt * clamp(this.speed / 4, -1, 1)) /
        (1 + Math.abs(this.speed) * 0.057);
    let a = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      velocity = this.body.linvel(),
      s = velocity.x * a - velocity.z * c,
      lat = velocity.x * c + velocity.z * a;
    const sample = (f: number, l: number) =>
      t.ground(x + a * f + c * l, z - c * f + a * l);
    let slope = (sample(1.4, 0) - sample(-1.4, 0)) / 2.8;
    if (contact) {
      s +=
        (gas * (gas * s < 0 ? 16 : v.accel * (off ? v.traction / 100 : 1)) -
          slope * 8) *
        dt;
      s *=
        1 -
        dt *
          (0.14 +
            (b === 2 ? 0.15 : 0) +
            (off ? 0.1 : 0) +
            (gas ? 0 : 0.48) +
            brake * 6);
      s = clamp(s, -8, v.speed);
      lat *= 1 - grip * dt;
      if (!gas && Math.abs(s) < 0.12) s = 0;
    }
    this.body.setLinvel(
      { x: a * s + c * lat, y: 0, z: -c * s + a * lat },
      true,
    );
    this.world.step();
    let q = this.body.translation();
    p.x = q.x + t.ox;
    p.z = q.z + t.oz;
    let distance = Math.hypot(p.x - x, p.z - z);
    this.hit = Math.abs(s) > 2 && distance < Math.abs(s) * dt * 0.45;
    this.speed = this.hit ? 0 : s;
    this.vy -= 19 * dt;
    this.y += this.vy * dt;
    let g = t.ground(p.x, p.z);
    if (this.y <= g) {
      this.y = g;
      this.vy = clamp(slope * s, -6, 7);
    }
    this.pitch += (Math.atan(slope) - this.pitch) * 0.14;
    this.roll +=
      (Math.atan((sample(0, 1) - sample(0, -1)) * 0.5) +
        this.steer * s * (v.mass < 300 ? -0.029 : 0.006) -
        this.roll) *
      0.13;
    return contact && distance < 0.9 && Math.abs(s) > 0.15 ? distance : 0;
  }
}
