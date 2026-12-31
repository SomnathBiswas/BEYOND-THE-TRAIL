import { Traffic } from "./traffic.ts";
import type { Race } from "./race.ts";
import { surfaceGrip } from "./grip.ts";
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
  traffic?: Traffic;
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
  leanUnits = 0;
  damage = 0;
  airTicks = 0;
  flooded = false;

  impact(severity: number) {
    this.damage = clamp(this.damage + severity);
    const velocity = this.body.linvel();
    const retain = 1 - clamp(severity);
    this.body.setLinvel(
      { x: velocity.x * retain, y: 0, z: velocity.z * retain },
      true,
    );
    this.speed *= retain;
  }
  roll = 0;
  steer = 0;
  hit = false;
  lastX = Infinity;
  lastZ = Infinity;
  reset(p: Save, t: Land) {
    this.stuntLift = 0;
    this.leanUnits = this.damage = this.airTicks = 0;
    this.flooded = false;
    this.travel.fill(0);
    this.rebound.fill(0);
    this.tipped = false;
    this.slip = this.spin = 0;
    this.hit = false;
    this.traffic = undefined;
    this.world.free();
    this.world = new R.World({ x: 0, y: 0, z: 0 });
    this.body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .enabledTranslations(true, false, true)
        .lockRotations()
        .setCcdEnabled(true),
    );
    this.world.createCollider(
      R.ColliderDesc.ball([1, 5].includes(p.car) ? 0.42 : 1.05)
        .setCollisionGroups(0x00010001)
        .setMass(vehicles[p.car].mass),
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
  step(p: Save, t: Land, keys: Set<string>, race?: Race) {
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
                R.ColliderDesc.ball(b.r)
                  .setCollisionGroups(0x00010001)
                  .setTranslation(b.x - t.ox, 0, b.z - t.oz),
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
    gas = clamp(gas, -1, 1);
    turn = clamp(turn, -1, 1);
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
    const patch = t.surface(x, z);
    const surface = surfaceGrip(patch, b, off, rain, p.intensity);
    const grip =
      v.grip * surface * (p.sky === 7 ? 0.72 : 1) * (brake ? 0.18 : 1);
    const contact = this.y <= t.ground(x, z) + 0.14;
    this.steer += (turn - this.steer) * (p.car === 7 ? 0.29 : 0.13);
    if (!contact && turn) {
      // Rotate the vehicle in flight without redirecting its momentum.
      p.yaw += clamp(turn, -1, 1) * dt * (bike ? 0.85 : 0.55);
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
    // A sustained flight must end wheels down. Ignore tiny terrain hops.
    if (!contact) this.airTicks++;
    else {
      if (this.airTicks >= 12) {
        const landing = Math.abs(
          Math.atan2(
            Math.sin(this.pitch - Math.atan(slope)),
            Math.cos(this.pitch - Math.atan(slope)),
          ),
        );
        if (landing > Math.PI / 2) {
          this.tipped = true;
          this.roll = Math.PI;
          this.impact(1);
          this.y = t.ground(x, z);
          return 0;
        }
        if (landing > Math.PI / 3 || this.vy < -13) {
          this.impact(0.32);
          s *= 0.68;
          lat *= 0.68;
        }
        this.leanUnits = (((this.leanUnits % 1920) + 2880) % 1920) - 960;
      }
      this.airTicks = 0;
    }
    this.flooded =
      contact &&
      patch === "water" &&
      Math.abs(t.channel(x, z)) < 5.6 &&
      5 - this.y > v.wading;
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
    // 240 units per 45 degrees: 60 ticks to lean, 48 to recover.
    // Track the input separately so slopes and takeoff never change its rate.
    if (!stunt) this.leanUnits = 0;
    else if (tilt) this.leanUnits += tilt * 4;
    else this.leanUnits -= clamp(this.leanUnits, -5, 5);
    if (grounded || !unlimited)
      this.leanUnits = clamp(this.leanUnits, -240, 240);
    const offset = (this.leanUnits / 240) * (Math.PI / 4);
    this.pitch = (grounded ? angle : 0) + offset;
    this.stuntLift = grounded ? halfLength * Math.abs(Math.sin(offset)) : 0;
    if (grounded) {
      const factor = off && patch !== "wood" ? 0.8 : 1;
      // Carrying too much speed through a tight turn costs more on low-grip tyres.
      const corner = clamp((Math.abs(s) - 18) / 18) * Math.abs(this.steer);
      const cornerDrag = corner * corner * clamp(1 - grip / 12) * 0.28;
      const top =
        v.speed * factor * (1 - this.damage * 0.35) * (1 - cornerDrag);
      const grade = Math.sin(angle);
      const brakeForce = 17 * clamp(Math.sqrt(1600 / v.mass), 0.74, 1.22);
      const braking = gas * s < 0;
      const force =
        gas *
        (braking
          ? brakeForce * Math.sqrt(surface)
          : v.accel * power * factor * (1 - this.damage * 0.45));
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
      if (this.flooded) s *= 0.92;
      // Roll back when the climb stalls. Braking holds the vehicle.
      if (
        !brake &&
        Math.abs(this.speed) < 0.35 &&
        Math.hypot(velocity.x, velocity.z) < 0.35 &&
        Math.abs(s) < 0.35 &&
        Math.abs(angle) > (Math.PI * 56) / 180
      )
        s = -Math.sign(grade) * 0.4;
      if (
        !brake &&
        !gas &&
        s * grade < 0 &&
        Math.abs(s) < top &&
        Math.abs(grade) > 0.05
      )
        s = clamp(s - grade * 3 * dt, -8, top);
      // Retain 40% of the original 5/s handbrake damping.
      if (brake) s *= 1 - 2 * dt;
      lat *= 1 - grip * dt;
      if (brake && !gas && Math.abs(s) < 0.12) s = 0;
      const lateral = this.steer * s;
      const lean = bike
        ? -clamp(lateral * 0.032, -0.61, 0.61)
        : lateral * 0.006;
      this.roll += (Math.atan(bank) + lean - this.roll) * 0.13;
      if (!bike && Math.abs(this.roll) > 0.95 && Math.abs(s) > 4)
        this.tipped = true;
    } else {
      this.roll = 0;
    }
    this.spin = s + (brake ? 0 : gas * (1 - power) * 9);
    this.body.setLinvel(
      { x: a * s + c * lat, y: 0, z: -c * s + a * lat },
      true,
    );
    if (race && race.mode !== 2) {
      this.traffic ??= new Traffic(this.world, this.body, race);
      this.traffic.prepare(t, p.yaw, this.y > t.ground(x, z) + 1.5);
    }
    this.world.step();
    this.traffic?.finish(t);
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
    if (this.hit && Math.abs(s) > 10)
      this.impact(Math.min(0.4, Math.abs(s) / 100));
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
