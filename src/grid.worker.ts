import { buildGrid } from "./grid";
import { Terrain } from "./terrain";
self.onmessage = ({ data: { seed, x, z, key } }) => {
  const grid = buildGrid(new Terrain(seed), x, z);
  self.postMessage(
    { seed, key, grid },
    { transfer: [grid.pos.buffer, grid.colors.buffer] },
  );
};
