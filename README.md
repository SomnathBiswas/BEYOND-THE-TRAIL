# Beyond the Trail

An endless single-player off-road game for WebGL2 browsers. Start Journey opens the expedition setup. Choose a seed, region, vehicle and weather, then press Drive. Turn on Sandbox to try the entire garage with separate local progress.

## Development

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
npm test
npm run dev -- --host 0.0.0.0 --port 3000
```

Open port 3000 in a browser with hardware acceleration. Start with Low graphics on integrated GPUs. For cloud work with a read-only home, add `--cache /workspace/npmcache` to npm ci.

## Controls

| Input | Action |
| --- | --- |
| WASD or arrow keys | Accelerate, brake, reverse and turn |
| Space | Handbrake |
| W / S in air | Nose up / down on Dirt Bike, Adventure Bike, ATV and Monster Truck |
| C / drag | Cycle views / orbit |
| R / B / H or L | Recover on trail / horn / headlights |
| M | Expand or close map. Tap the expanded map to add or clear a pin |
| P / Esc | Photo mode / pause or return |

Off-road, forward acceleration and top speed drop to 25% of road values. Excess speed tapers off over up to two seconds. Bridges retain road performance.

Touch controls appear on coarse pointers and narrow screens. Hold the arrows to drive and P to brake. Landscape is required on phones and tablets. Turning upright pauses gameplay. Rotate back and tap Resume. In photo mode drag the scenery and choose Capture photo for a PNG without the interface.

## Progress

Every 100 m of grounded travel earns 12 XP and four credits. A new region earns 40 XP and a new lodge or lookout earns 100 XP. Each 200 XP gains one level. New journeys preserve earned rewards. Saves use localStorage keys trail1false and trail1true on the current origin. Clearing site data removes them. Settings can reset the selected profile.

## Production

```sh
npm run build
npm run preview
```

Deploy dist/ as the site root. Netlify configuration is provided. On Vercel choose Vite with npm run build and dist. No backend or environment variables are needed.

## Structure

The engine owns animation and simulation. React reads it for menus and HUD. Terrain sampling is shared between the mesh, navigation and driving code. Vehicle meshes are generated in src/car.ts with customizable materials. Run npm run models to regenerate the eight standalone GLB exports. See DEVELOPMENT_STATUS.md, TESTING.md and ASSETS.md for scope, measurements and attribution.
