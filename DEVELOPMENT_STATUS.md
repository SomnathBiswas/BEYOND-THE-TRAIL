# Development status

Playable MVP. The larger simulation specification remains partially implemented.

## Implemented

- Live title screen, vehicle preview, journey setup, pause, guide, settings and achievements.
- Six connected regions using seeded noise, blended ground colors, recurring winding roads and side tracks, instanced vegetation, rocks, lodges and lookouts. Absolute coordinates with local rendering and physics origins.
- Seven vehicles with speed, acceleration, mass, grip and steering differences. Riders, tire rotation, chassis lean, body colors, luggage and spare tires where supported.
- 60 Hz arcade controller with sampled terrain, airborne motion and Rapier planar obstacle collisions. Recovery returns to a nearby primary road.
- Nine weather presets, automatic weather, 24-hour lighting, fog, precipitation, headlights, dust, synthesized engine, impact, wind, rain and horn audio.
- Four views, photo capture, compass, map pins, optional 5 km challenge, XP, credits, levels, vehicle unlocks, ten achievement conditions, local saves and independent sandbox.

## Phase 2

- Wheel contact and loading affect acceleration. Rain, mud, sand, snow and handbraking affect grip. Riders lean into turns and react to vertical motion. Use recovery after a rollover.
- Settings offers rear-wheel drive or 4WD for four-wheel vehicles. The differential lock trades turning response for better traction across uneven ground.
- Driving resolution adapts to frame rate. Battery saver reduces resolution and caps rendering at 30 FPS. Graphics settings affect scenery detail while preserving obstacle positions.
- The optional trek pays once on crossing 5 km per session. Saves are checked for invalid ranges and locked vehicle selection. Local progress remains editable on the device.

## Phase 3

- Follow the first road north from the default spawn to reach Timber Crossing. Drive across the timber deck or take a shallow ford. Look upstream for the waterfall, explore Crystal Grotto on the opposite side, and continue north to Echo Pass. Each discovery earns 55 XP once per location and seed.
- Riverbeds, bridges and tunnels use shared world coordinates. Water, sand and mud change grip and resistance. Mud accumulates on bodywork and washes off in water and rain. Tire marks fade over 12 seconds.
- Animated deer, butterflies, birds, grass, trees, river highlights, waterfalls, campfires, moving clouds and screen droplets. Ambient calls change by region and time. River sound rises near water. Low quality skips the campfire point light.

## Partial or deferred

- Suspension uses independent damped springs and terrain samples. Rollover uses an arcade tilt threshold. Full rigid-body rollover, wheel raycasts, tire upgrades, detailed cockpit interiors and comprehensive camera collision remain future work.
- Biomes use broad diagonal regions. Road geometry repeats. The river and switchback pattern repeats every 512 m. Water uses animated shading and shallow wading physics. Wildlife is decorative. Caves are rock shelters with surface entrances.
- Weather blends lighting and fog. Particles and traction switch immediately. No local-clock synchronization, directional wildlife audio, music, UI mixer or advanced drivetrain audio.
- Credits are tracked without a store. The challenge is a single session goal. Expanded cosmetics, randomized objectives, navigation routes and photo elevation controls beyond orbit are deferred.
- A worker prepares height and color grids around the loaded region. Startup, cache misses and prop assembly still run on the main thread. Distant terrain uses a coarser mesh. Geometry reuse is capped at nine spare buffers.
- Touch testing used browser emulation. Physical devices, controllers, audio quality and long-duration hardware performance require further testing. See TESTING.md.

## Next priorities

Profile real GPUs and mobile devices, then optimize terrain generation and draw cost. Improve camera obstruction handling, suspension and audio before expanding waterways, landmarks and challenges.
