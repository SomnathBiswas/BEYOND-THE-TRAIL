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
  fourWheel = true;
  locked = false;
  slip = 0;
  spin = 0;
  tipped = false;
  loads = new Float32Array(6);
  travel = new Float32Array(6);
  rebound = new Float32Array(6);
  speed = 0;
  y = 0;
  vy = 0;
  pitch = 0;
  stuntLift = 0;
  roll = 0;
  steer = 0;
  hit = false;
  lastX = Infinity;
  lastZ = Infinity;
  reset(p: Save, t: Land) {
    this.stuntLift = 0;
    this.travel.fill(0);
    this.rebound.fill(0);
    this.tipped = false;
    this.slip = this.spin = 0;
    this.hit = false;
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
    if (this.tipped) {
      this.roll += (Math.sign(this.roll) * Math.PI - this.roll) * 0.095;
      this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.speed = this.spin = 0;
      return 0;
    }
    const bike = p.car === 1 || p.car === 5;
    const halfLength =
      bike || p.car === 2
        ? 0.78
        : p.car === 3
          ? 1.95
          : p.car === 7
            ? 1.4
            : 1.32;
    const halfWidth = bike ? 0 : p.car === 2 ? 0.58 : p.car === 6 ? 1.28 : 0.99;
    const wet = rain ? clamp(p.intensity) : 0;
    const patch = t.surface(x, z);
    const surface =
      patch === "water"
        ? 0.54
        : patch === "mud"
          ? 0.41
          : patch === "sand"
            ? 0.52
            : patch === "wood"
              ? 0.96 - 0.24 * wet
              : b === 3
                ? 0.48
                : b === 2
                  ? 0.68
                  : off
                    ? (b === 4 ? 0.55 : 0.8) - 0.31 * wet
                    : 1 - 0.23 * wet;
    const grip =
      v.grip * surface * (p.sky === 7 ? 0.72 : 1) * (brake ? 0.18 : 1);
    const contact = this.y <= t.ground(x, z) + 0.14;
    this.steer += (turn - this.steer) * (p.car === 7 ? 0.29 : 0.13);
    if (!contact && turn) {
      // Rotate the vehicle in flight without redirecting its momentum.
      p.yaw += clamp(turn, -1, 1) * dt * (bike ? 1.45 : 0.88);
    }
    if (contact)
      p.yaw +=
        (this.steer *
          v.turn *
          (this.locked && this.fourWheel && !bike ? 0.8 : 1) *
          dt *
          clamp(this.speed / 4, -1, 1)) /
        (1 + Math.abs(this.speed) * 0.057);
    let a = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      velocity = this.body.linvel(),
      s = velocity.x * a - velocity.z * c,
      lat = velocity.x * c + velocity.z * a;
    const sample = (f: number, l: number) =>
      t.ground(x + a * f + c * l, z - c * f + a * l);
    const front = sample(halfLength, 0),
      rear = sample(-halfLength, 0);
    const slope = (front - rear) / (2 * halfLength);
    const bank = (sample(0, 1) - sample(0, -1)) * 0.5;
    let contacts = 0;
    this.loads.fill(0);
    const wheels = bike ? 2 : p.car === 3 ? 6 : 4;
    const limit = v.clearance * 0.006;
    for (let i = 0; i < wheels; i++) {
      const forward =
        i >= 4 ? -0.84 : i < (bike ? 1 : 2) ? halfLength : -halfLength;
      const side = i % 2 ? halfWidth : -halfWidth;
      const gap =
        sample(forward, side) -
        this.y -
        forward * Math.sin(this.pitch) -
        side * Math.sin(this.roll);
      const target = clamp(gap, -limit, limit);
      const spring = v.spring;
      this.rebound[i] +=
        ((target - this.travel[i]) * spring * spring -
          1.6 * spring * this.rebound[i]) *
        dt;
      this.travel[i] = clamp(
        this.travel[i] + this.rebound[i] * dt,
        -limit,
        limit,
      );
      if (gap >= -limit) {
        contacts++;
        const load = clamp(1 + this.travel[i] / limit, 0.25, 1.4);
        this.loads[i] = load;
      }
    }
    const grounded = contacts > 0 && contact;
    const allDrive = this.fourWheel && !bike;
    // Open axles are limited by the lighter wheel. Locked axles share torque.
    const [fl, fr, rl, rr] = this.loads;
    const rearLoad = bike
      ? fr
      : wheels === 6
        ? (Math.min(rl, rr) + Math.min(this.loads[4], this.loads[5])) / 2
        : Math.min(rl, rr);
    const openLoad = allDrive ? (Math.min(fl, fr) + rearLoad) / 2 : rearLoad;
    const load =
      allDrive && this.locked
        ? this.loads.reduce((a, b) => a + b, 0) / wheels
        : openLoad;
    const traction =
      surface * (off ? v.traction / 100 : 1) * (allDrive ? 1.25 : 1);
    const angle = Math.atan(slope);
    const uphill = Math.sign(s || gas) * angle;
    const loss = clamp(((uphill * 180) / Math.PI - 40) / 40);
    const power = clamp(traction * load) * (1 - loss);
    const unlimited = bike || p.car === 2;
    const stunt = unlimited || p.car === 6;
    const tilt = down("controlleft") - down("shiftleft");
    this.stuntLift = 0;
    this.slip = Math.abs(lat) + Math.abs(gas) * (1 - power) * 6;
    if (grounded) {
      const factor = off && patch !== "wood" ? 0.8 : 1;
      const top = v.speed * factor;
      const braking = gas * s < 0;
      const force =
        gas * (braking ? 17 * Math.sqrt(surface) : v.accel * power * factor);
      // Preserve momentum at the start of a climb, progressively reducing
      // the sustainable speed and increasing uphill resistance.
      const ceiling = Math.max(top, s - v.speed * 0.1 * dt);
      s = clamp(s + force * dt, -8, ceiling);
      if (loss > 0 && s * slope > 0) {
        const cap = (s > 0 ? top : 8) * (1 - loss);
        const drag = loss * (6 + Math.max(0, Math.abs(s) - cap) * 4);
        s =
          loss === 1 ? 0 : Math.sign(s) * Math.max(0, Math.abs(s) - drag * dt);
      }
      // Retain 40% of the original 5/s handbrake damping.
      if (brake) s *= 1 - 2 * dt;
      lat *= 1 - grip * dt;
      if (brake && !gas && Math.abs(s) < 0.12) s = 0;
      const lateral = this.steer * s;
      const limitPitch = Math.PI / 4;
      const targetPitch =
        stunt && tilt ? tilt * limitPitch * clamp(Math.abs(s) / 4) : 0;
      // Settle onto the closest equivalent orientation after a full flip.
      const relative = this.pitch - angle;
      const current = Math.atan2(Math.sin(relative), Math.cos(relative));
      const offset =
        targetPitch === 0
          ? 0
          : clamp(
              current + (targetPitch - current) * 0.14,
              -limitPitch,
              limitPitch,
            );
      this.pitch = angle + offset;
      if (stunt) this.stuntLift = halfLength * Math.abs(Math.sin(offset));
      const lean = bike
        ? -clamp(lateral * 0.032, -0.61, 0.61)
        : lateral * 0.006;
      this.roll += (Math.atan(bank) + lean - this.roll) * 0.13;
      if (!bike && Math.abs(this.roll) > 0.95 && Math.abs(s) > 4)
        this.tipped = true;
    } else {
      this.roll = 0;
      if (stunt && tilt) {
        this.pitch += tilt * dt * (bike ? 2.6 : 1.85);
        if (!unlimited)
          this.pitch = clamp(this.pitch, -Math.PI / 4, Math.PI / 4);
      } else {
        this.pitch = 0;
      }
    }
    this.spin = s + (brake ? 0 : gas * (1 - power) * 9);
    this.body.setLinvel(
      { x: a * s + c * lat, y: 0, z: -c * s + a * lat },
      true,
    );
    this.world.step();
    let q = this.body.translation();
    p.x = q.x + t.ox;
    p.z = q.z + t.oz;
    let distance = Math.hypot(p.x - x, p.z - z);
    // Check actual travel too, including reverse, lateral slip and short cliffs.
    if (
      distance > 0 &&
      t.ground(p.x, p.z) - this.y >
        distance * Math.tan((80 * Math.PI) / 180) + 1e-6
    ) {
      p.x = x;
      p.z = z;
      distance = s = 0;
      this.body.setTranslation({ x: x - t.ox, y: 0, z: z - t.oz }, true);
      this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    this.hit = Math.abs(s) > 2 && distance < Math.abs(s) * dt * 0.45;
    this.speed = this.hit ? 0 : s;
    this.vy -= 19 * dt;
    this.y += this.vy * dt;
    let g = t.ground(p.x, p.z);
    if (this.y <= g) {
      if (this.vy < -4) {
        for (let i = 0; i < wheels; i++)
          this.rebound[i] += Math.min(4, -this.vy * 0.35);
      }
      this.y = g;
      this.vy = clamp(slope * s, -6, 7);
    }
    return grounded && !this.tipped && distance < 0.9 && Math.abs(s) > 0.15
      ? distance
      : 0;
  }
}
