# Validation

Node 24.22.3, npm, Linux and headless Chromium with software WebGL2 (SwiftShader).

- Clean npm ci using a separate directory and the project lockfile passed.
- npm test passed five tests covering all seven GLB exports, seed and grid consistency, all six spawn regions, forward/brake/reverse for seven vehicles, Rapier obstacle contact and fallback saves.
- npm run build passed TypeScript and Vite. Bundler warnings include the large JavaScript bundle and ignored React client directives.
- With the development server running on port 3000, python tests/browser.py used Python Playwright with mobile touch emulation at 700 × 420. Touch acceleration, one-time landmark XP, recovery distance, sandbox isolation, reload, camera and photo mode switching, pause and exit passed. No browser errors were recorded in this test.
- A separate production preview check at 960 × 600 drove above 12 km/h using W and verified the PNG signature of a photo download.

## Sustained driving

Run python tests/drive.py with Python Playwright and /usr/bin/chromium. The script drives the Jeep on seed 42 using an automatic steering input toward the road 10 m ahead. It runs a 65-second sampling loop after initial acceleration. Frame rates are measured via requestAnimationFrame. The viewport was 640 × 400 with Low graphics. Measurements preceded the final touch UI visibility fix and loading text.

| Approx. elapsed seconds | Session m | FPS over interval | JS heap MB | Renderer geometries | Loaded chunks |
|---|---|---|---|---|---|
|10|293|15.9|75.1|24|9|
|20|561|16.2|87.9|24|9|
|30|833|17.6|89.1|23|9|
|40|1104|17.1|82.6|24|9|
|50|1374|16.8|100.5|24|9|
|60|1637|16.5|98.7|23|9|

The drive passed z = −1562 m with 1032 XP, streaming across 12 full chunk lengths with multiple origin shifts. An earlier run measured 13.3–15.6 FPS at a higher Low resolution scale. The desktop menu at 1100 × 680 on Medium showed roughly 3 FPS. The cloud machine missed the 30 and 60 FPS targets. These figures do not predict hardware GPU results.

Resource counts stayed bounded over this interval, while sampled heap increased overall with intermittent declines. Chromium performance.memory is approximate and excludes GPU and other process memory. A longer run with retained-heap profiling is required to rule out leaks. Physical mobile, hardware GPU, controller and sound quality checks are outstanding.

## Touch layouts

Run python tests/screens.py against the development server. The Chromium touch emulation sweep passed at 320 × 568, 390 × 844 and 820 × 1180 and their landscape rotations. Portrait now requires a rotation prompt with input blocked. The test verifies that rotating during a drive pauses movement and returning to landscape allows Resume. In landscape it checks the main menu, garage action and driving buttons for minimum 44 CSS pixel dimensions, viewport bounds and hit testing. Simultaneous acceleration and steering followed by touch cancellation passed. The separate browser.py regression passed. These checks do not measure sustained performance on physical iPads, phones or Safari.

## Phase 2 retest

All eight Node tests passed. The production build and both browser scripts passed. An extra Chromium check verified that the worker populated 16 neighboring grids, toggling the challenge after 5 km gave no duplicate XP, and the drivetrain and battery controls updated the engine.

The same 640 × 400 Low SwiftShader driving script sampled 32.3, 37.4, 39.7, 38.9, 36.9 and 35.0 FPS over consecutive ten-second windows. At 60 seconds the Jeep had covered 1,559 m. Resolution adjusts during driving and small displays use reduced antialiasing. This comparison measures the overall preset, including those image quality changes.

Nine chunks and 28 renderer geometries stayed loaded throughout the drive. Sampled JS heap rose from 80.0 to 110.2 MB before forced collection. A separate stress check reset the vehicle across 50 successive 128 m chunk positions, forcing Chromium garbage collection every ten positions. Retained JS heap measured 33.6, 34.1, 33.6, 33.7 and 33.7 MB. These measurements exclude GPU memory. Physical device frame rates and long-duration stability remain unverified.

## Phase 3 wilderness

The production build and 11 Node tests passed. New coverage checks bridge alignment, traversable shallow water, and stable discovery IDs. Chromium checks confirmed one-time XP for all three new landmark types, shader compilation in sunny and rainy conditions, touch controls, save restoration and orientation handling.

An earlier automated drive stalled after striking a tree at a switchback. The revised terrain clears wider shoulders near tight bends. The test driver now eases off the throttle above 15 m/s on those bends and checks both distance and sustained progress. Route and driver changes limit direct comparison with Phase 2.

The 640 × 400 Low SwiftShader run reached 1,311 m at the 60-second sample. Consecutive 10-second windows measured 28.0, 32.5, 33.4, 38.0, 35.2 and 32.5 FPS. Nine chunks and 30–31 geometries remained active. Sampled JS heap grew from 77.4 to 97.7 MB. Physical phones, long-session memory and audio quality still need device testing.
