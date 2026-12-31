import R from "@dimforge/rapier3d-compat";
import { vehicles } from "./data.ts";
import type { Land } from "./world";
import type { Race, Racer } from "./race.ts";

// Group 1 handles scenery. Group 2 uses oriented vehicle footprints, so a
// motorcycle can pass beside a truck without the truck driving through it.
// Compress the 140–4000 kg range only for racing contacts.
export const raceMass = (car: number) =>
  Math.max(800, Math.min(2000, vehicles[car].mass));
const trafficGroup = 0x00020002;
function hull(car: number) {
  const width = [1.05, 0.36, 0.69, 1.13, 1.12, 0.45, 1.47, 1.25][car];
  const length = [2.08, 1.08, 1.09, 2.69, 1.88, 1.16, 2.17, 2.38][car];
  return R.ColliderDesc.roundCuboid(width - 0.12, 0.35, length - 0.12, 0.12)
    .setCollisionGroups(trafficGroup)
    .setFriction(0.18)
    .setRestitution(0.08);
}

export class Traffic {
  player: R.Collider;
  bots = new Map<Racer, R.RigidBody>();
  constructor(world: R.World, body: R.RigidBody, race: Race) {
    body.collider(0).setMass(raceMass(race.player.car));
    this.player = world.createCollider(hull(race.player.car).setMass(0), body);
    for (const rival of race.racers.slice(1)) {
      const other = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .enabledTranslations(true, false, true)
          .lockRotations()
          .setCcdEnabled(true),
      );
      world.createCollider(hull(rival.car).setMass(raceMass(rival.car)), other);
      this.bots.set(rival, other);
    }
  }
  prepare(t: Land, yaw: number, airborne: boolean) {
    this.player.setEnabled(!airborne);
    this.player.setRotationWrtParent({
      x: 0,
      y: -Math.sin(yaw / 2),
      z: 0,
      w: Math.cos(yaw / 2),
    });
    for (const [r, body] of this.bots) {
      body.setEnabled(!r.place && !r.out);
      if (r.place || r.out) continue;
      body.setTranslation({ x: r.fromX - t.ox, y: 0, z: r.fromZ - t.oz }, true);
      body.setRotation(
        { x: 0, y: -Math.sin(r.yaw / 2), z: 0, w: Math.cos(r.yaw / 2) },
        true,
      );
      body.setLinvel(
        { x: (r.x - r.fromX) * 60, y: 0, z: (r.z - r.fromZ) * 60 },
        true,
      );
    }
  }
  finish(t: Land) {
    for (const [r, body] of this.bots) {
      if (r.place || r.out) continue;
      const pos = body.translation();
      const x = pos.x + t.ox,
        z = pos.z + t.oz;
      if (Math.hypot(x - r.x, z - r.z) < 0.0005) continue;
      const velocity = body.linvel();
      r.speed = Math.max(
        0,
        Math.min(
          r.pace,
          velocity.x * Math.sin(r.yaw) - velocity.z * Math.cos(r.yaw),
        ),
      );
      r.x = x;
      r.z = z;
      r.lane = x - t.road(z);
    }
  }
}
