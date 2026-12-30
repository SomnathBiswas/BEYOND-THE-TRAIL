import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { writeFile } from "node:fs/promises";
import { car } from "../src/car.ts";
import { vehicles, paintColors } from "../src/data.ts";
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
for (let [i, v] of vehicles.entries()) {
  let { root, wheels, body, rider } = car({
    car: i,
    color: paintColors[v.paints[0]],
    rack: true,
    spare: true,
  });
  body.name = "Body";
  if (rider.parent)
    rider.traverse((mesh) => {
      if (mesh.isMesh) mesh.geometry = mergeVertices(mesh.geometry);
    });
  let tire = mergeVertices(wheels[0].children[0].geometry);
  wheels.forEach((w, j) => {
    w.name = "Wheel" + j;
    w.children[0].geometry =
      wheels.length === 2 && j === 1
        ? mergeVertices(w.children[0].geometry)
        : tire;
    w.children[0].material = wheels[0].children[0].material;
  });
  body.children[0].geometry = mergeVertices(body.children[0].geometry);
  let data = await new GLTFExporter().parseAsync(root, { binary: true });
  await writeFile(
    "assets/" + v.name.replaceAll(" ", "-") + ".glb",
    new Uint8Array(data),
  );
}
