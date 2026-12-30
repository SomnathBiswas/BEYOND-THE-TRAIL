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
  wheelRadius = 0;
  animateBelts?: (
    distance: number,
    steer: number,
    target: T.InstancedMesh,
  ) => void;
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
    if (race.racers.length > 1) {
      // Share one set of meshes across the five ghost opponents.
      const template = car({
        ...p,
        car: race.mode === 1 ? p.car : 0,
        rack: false,
        spare: false,
        livery: 0,
        color: "#eeeeee",
      });
      this.wheelRadius = template.r;
      template.wheels.forEach((w) => (w.name = "Axle"));

      const animate = template.tracks;
      if (animate) this.animateBelts = animate;
      const paint = template.body.children[0] as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >;
      paint.material.onBeforeCompile = () => {};
      for (const color of [0xff6760, 0x48b8ff, 0xe89bff, 0x77ed99, 0xffcd54]) {
        const bot = template.root.clone();
        const shell = bot.getObjectByProperty(
          "geometry",
          paint.geometry,
        ) as T.Mesh;
        shell.material = paint.material.clone();
        (shell.material as T.MeshStandardMaterial).color.setHex(color);
        bot.name = vehicles[race.mode === 1 ? p.car : 0].name;
        this.bots.push(bot);
        this.group.add(bot);
      }
      paint.material.dispose();
    }
    scene.add(this.group);
  }
  update(race: Race, t: Land) {
    const gate = race.target;
    this.marker.visible = !!gate;
    if (gate) {
      this.marker.position.set(
        gate.x - t.ox,
        t.ground(gate.x, gate.z) - 0.15,
        gate.z - t.oz,
      );
      this.glow.color.setHex(gate === race.gates.at(-1) ? 0xff231b : 0xffe600);
      this.rim.color.copy(this.glow.color);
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
      for (const child of bot.children)
        if (child.name === "Axle")
          child.rotation.x -= travel / this.wheelRadius;
      if (this.animateBelts && travel)
        this.animateBelts(
          travel,
          0,
          bot.getObjectByName("Tracks") as T.InstancedMesh,
        );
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
