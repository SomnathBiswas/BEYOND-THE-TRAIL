# RallyGon

An endless single-player off-road game for WebGL2 browsers. Open Game modes and choose Free Roam to start or continue a journey. Choose a seed, region, vehicle and weather, then press Drive. All vehicles are free from the start. Sandbox keeps separate local progress. Motion blur is optional in Settings and disabled in battery saver.

## Game modes

- Free Roam lets you explore, change vehicles and adjust world settings.
- Trophy Race puts you against five bots. Clear 10, 15 or 20 gates in order, including the finish. The first three earn podium places.
- Time Trial gives you 60 seconds per kilometre of road to reach a random finish 1–3 km away. Entering water or running out of time ends the trial.
- Race Against Time gives each racer 15 seconds per gate. Missing a deadline eliminates that racer. Finish first or be the only racer left before anyone finishes.

Easy, Medium and Hard bots use 65%, 80% and 95% of their vehicle’s speed and acceleration respectively. Choose your vehicle and five bots draw distinct models from the remaining fleet. Multiplayer is marked Coming soon. Follow the arrow and minimap toward the current yellow gate or red finish. Courses follow roads in your chosen starting region. Recovery returns you to the last cleared gate without extending the timer. The fainter column and hollow map marker show the following gate. Each gate has an 8 m trigger and a 5 m visible radius. Retry keeps the course, time limit and field. Choosing a rival’s model swaps the two vehicles. Race settings stay separate from Free Roam. Completing a trial earns 40 XP. Podium finishes earn 100, 60 or 30 XP, plus half as many credits. Repeating a result on a saved course only pays the difference for a higher placing. The last 20 local course records include a purple minimap ghost for retries with the same vehicle. Records stay local. Race awards are capped at 600 XP per rolling ten minutes across vehicles. Pausing, entering photo mode, losing focus or stalling for over a second during a live race converts it to practice without records or race prizes. Retry restores eligibility. Repairs take two seconds while the race continues. Cross gates within 1.5 metres of the ground.

Wait for GO. Holding throttle through the countdown costs half a second. In all races, straying more than 14 metres sideways starts a warning. Return within 8 metres before 1.5 seconds elapse or you travel 25 metres outside the boundary. Otherwise you return to the previous gate without resetting the clock. Racers use mass-dependent rigid bodies with rounded footprints. High jumps clear other racers. Impossible position jumps disqualify the run. Local checks cannot prevent modifications by someone who controls the browser.

Hard hits reduce acceleration and speed. Recover with R or ↺ to repair. Inverted landings can overturn the vehicle. Deep water slows vehicles beyond their wading depth. Time Trial still ends on contact with water.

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
| Left Shift / Left Ctrl | Stoppie / wheelie on bikes, ATV and Monster Truck. Lean to 45° in 1 second and release to level in 0.8 seconds. Bikes and ATV can flip freely in flight. |
| Release tilt | Match the ground slope or level out horizontally in flight. Throttle and braking do not tilt the vehicle. |
| C / drag | Cycle views / orbit |
| R / B / H or L | Recover on trail / horn / headlights |
| M | Expand or close map. Tap the expanded map to add or clear a pin |
| P / Esc | Photo mode / pause or return |

Off-road, forward acceleration and top speed drop to 80% of road values. Excess speed tapers off over up to two seconds. Bridges retain road performance.

Touch controls appear on coarse pointers and narrow screens. Hold the arrows to drive, P to brake and ↶ or ↷ for a wheelie or stoppie on supported vehicles. Landscape is required on phones and tablets. Turning upright pauses gameplay. Rotate back and tap Resume. In photo mode drag the scenery and choose Capture photo for a PNG without the interface.

## Progress

Every 100 m of grounded travel earns 12 XP and four credits. A new region earns 40 XP and a new lodge or lookout earns 100 XP. Each 200 XP gains one level. New journeys preserve earned rewards. Saves use signed IndexedDB snapshots with a backup where supported. Legacy localStorage saves migrate on startup. Browsers without secure storage use localStorage. Clearing site data removes them. Settings can reset the selected profile.

## Production

```sh
npm run build
npm run preview
```

Deploy dist/ as the site root. Netlify configuration is provided. On Vercel choose Vite with npm run build and dist. No backend or environment variables are needed.

## Structure

The engine owns animation and simulation. React reads it for menus and HUD. Terrain sampling is shared between the mesh, navigation and driving code. Vehicle meshes are generated in src/car.ts with customizable materials. Run npm run models to regenerate the eight standalone GLB exports. See DEVELOPMENT_STATUS.md, TESTING.md and ASSETS.md for scope, measurements and attribution.

### Optional menu music

The repository ships without Tobu - Faster. Obtain written game-use and web distribution clearance for the instrumental before adding it. With clearance, place the authorized MP3 at `src/licensed/faster.mp3` before starting Vite or building. This path is ignored by Git. **A build made with the file present will publish the audio.** Without it, the menu stays silent and Settings reports that music is unavailable.

The home speaker and Settings control menu music independently of game sounds. Preferences use `rallygon.menuMusic` in localStorage. Music Credits are in Settings.

To run the Chromium playback test in a clean checkout, create a temporary silent fixture with `mkdir -p src/licensed` and `ffmpeg -n -f lavfi -i anullsrc -t 1 src/licensed/faster.mp3`. Start Vite on port 3037 and run `python3 tests/music.py` with Python Playwright installed. Remove the silent fixture before building.
