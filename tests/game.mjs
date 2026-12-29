import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import R from "@dimforge/rapier3d-compat";
import { Drive } from "../src/drive.ts";
import { Land } from "../src/world.ts";
import { fresh, read, vehicles } from "../src/data.ts";
globalThis.innerWidth = 700;
await R.init();
test("all vehicle exports load with articulated wheels", async () => {
  for (let v of vehicles) {
    let data = await readFile("assets/" + v.name.replaceAll(" ", "-") + ".glb");
    let model = await new GLTFLoader().parseAsync(
      Uint8Array.from(data).buffer,
      "",
    );
    assert.ok(model.scene.getObjectByName("Wheel1"));
    assert.ok(model.scene.getObjectByName("Body"));
  }
});
test("seed repeatability, chunk edges and all six spawn biomes", () => {
  let t = new Land(42),
    u = new Land(42);
  for (let i = 0; i < 6; i++) {
    let z = -i * 820;
    assert.equal(t.biome(t.road(z), z), i);
  }
  for (let i = -128; i < 128; i += 2) {
    assert.equal(t.height(-128, i), u.ground(-128, i));
    assert.equal(t.ground(i, 0), u.height(i, 0));
  }
  assert.notEqual(t.height(23, 99), new Land(45).height(23, 99));
});
test("all classes accelerate, brake and reverse", () => {
  let t = new Land(42),
    d = new Drive();
  for (let i = 0; i < 7; i++) {
    let p = fresh();
    p.car = i;
    d.reset(p, t);
    for (let n = 0; n < 60; n++) d.step(p, t, new Set(["w"]));
    assert.ok(d.speed > 3);
    for (let n = 0; n < 120; n++) d.step(p, t, new Set(["s"]));
    assert.ok(d.speed < 0);
  }
  d.world.free();
});
test("Rapier obstacle prevents crossing", () => {
  let t = new Land(42),
    d = new Drive(),
    p = fresh();
  t.chunks.set("test", { blocks: [{ x: 0, z: -6, r: 1 }] });
  d.reset(p, t);
  for (let n = 0; n < 180; n++) d.step(p, t, new Set(["w"]));
  assert.ok(p.z < -3 && p.z > -5);
  d.world.free();
});
test("corrupt and legacy saves fall back", () => {
  for (let s of ["{", "null", '{"version":0}']) {
    globalThis.localStorage = { getItem: () => s };
    assert.deepEqual(read(false), fresh());
  }
});
