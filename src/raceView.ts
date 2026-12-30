import * as T from "three";
import { car } from "./car.ts";
import { vehicles, type Save } from "./data.ts";
import type { Land } from "./world";
import { Race, radius } from "./race.ts";

export class RaceView {
  group = new T.Group();
  marker = new T.Group();
  glow = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
  });
  rim = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
  });
  bots: T.Group[] = [];
  models: ReturnType<typeof car>[] = [];
  preview = new T.Group();
  previewGlow = this.glow.clone();
  previewRim = this.rim.clone();
  lastZ: number[] = [];

  constructor(scene: T.Scene, p: Save, race: Race) {
    const beam = new T.Mesh(
      new T.CylinderGeometry(radius, radius, 32, 24, 1, true),
      this.glow,
    );
    beam.position.y = 15;
    const ring = new T.Mesh(
      new T.CylinderGeometry(radius + 0.04, radius + 0.04, 1.6, 24, 1, true),
      this.rim,
    );
    this.marker.add(beam, ring);
    this.group.add(this.marker);
    this.previewGlow.opacity = 0.14;
    this.previewRim.opacity = 0.48;
    const nextBeam = new T.Mesh(beam.geometry, this.previewGlow);
    nextBeam.position.copy(beam.position);
    this.preview.add(nextBeam, new T.Mesh(ring.geometry, this.previewRim));
    this.group.add(this.preview);
    race.racers.slice(1).forEach((r, i) => {
      const model = car({
        ...p,
        car: r.car,
        rack: false,
        spare: false,
        livery: 0,
        color: ["#ff6760", "#48b8ff", "#e89bff", "#77ed99", "#ffcd54"][i],
      });
      model.root.name = vehicles[r.car].name;
      this.models.push(model);
      this.bots.push(model.root);
      this.group.add(model.root);
    });
    scene.add(this.group);
  }
  update(race: Race, t: Land) {
    for (const [gate, marker, glow, rim] of [
      [race.target, this.marker, this.glow, this.rim],
      [race.upcoming, this.preview, this.previewGlow, this.previewRim],
    ] as const) {
      marker.visible = !!gate;
      if (!gate) continue;
      marker.position.set(
        gate.x - t.ox,
        t.ground(gate.x, gate.z) - 0.15,
        gate.z - t.oz,
      );
      glow.color.setHex(gate === race.gates.at(-1) ? 0xff231b : 0xffe600);
      rim.color.copy(glow.color);
    }
    this.bots.forEach((bot, i) => {
      const r = race.racers[i + 1];
      bot.visible = !r.out && !r.place && Math.abs(r.z - race.player.z) < 240;
      if (!bot.visible) return;
      const y = t.ground(r.x, r.z);
      bot.position.set(r.x - t.ox, y, r.z - t.oz);
      bot.rotation.set(
        Math.atan2(t.ground(r.x, r.z - 1) - t.ground(r.x, r.z + 1), 2),
        -r.yaw,
        0,
        "YXZ",
      );
      const travel = (this.lastZ[i] ?? r.z) - r.z;
      this.lastZ[i] = r.z;
      const model = this.models[i];
      for (const wheel of model.wheels) wheel.rotation.x -= travel / model.r;
      model.tracks?.(travel, 0);
    });
  }
  dispose() {
    this.group.removeFromParent();
    const resources = new Set<T.BufferGeometry | T.Material>();
    this.group.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.Mesh) {
        resources.add(o.geometry);
        resources.add(o.material);
      }
    });
    resources.forEach((r) => r.dispose());
  }
}
