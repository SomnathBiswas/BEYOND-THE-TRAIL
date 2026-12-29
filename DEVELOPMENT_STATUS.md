# Development status

Playable MVP. The larger simulation specification remains partially implemented.

## Implemented

- Live title screen, vehicle preview, journey setup, pause, guide, settings and achievements.
- Six connected regions using seeded noise, blended ground colors, recurring winding roads and side tracks, instanced vegetation, rocks, lodges and lookouts. Absolute coordinates with local rendering and physics origins.
- Seven vehicles with speed, acceleration, mass, grip and steering differences. Riders, tire rotation, chassis lean, body colors, luggage and spare tires where supported.
- 60 Hz arcade controller with sampled terrain, airborne motion and Rapier planar obstacle collisions. Recovery returns to a nearby primary road.
- Nine weather presets, automatic weather, 24-hour lighting, fog, precipitation, headlights, dust, synthesized engine, impact, wind, rain and horn audio.
- Four views, photo capture, compass, map pins, optional 5 km challenge, XP, credits, levels, vehicle unlocks, ten achievement conditions, local saves and independent sandbox.

## Partial or deferred

- Ground sampling and cosmetic wheel travel approximate suspension. Full rigid-body rollover, wheel raycasts, independent spring dynamics, tire upgrades, detailed cockpit interiors and comprehensive camera collision remain future work.
- Biomes use broad diagonal regions. Road geometry repeats. Bridges, water systems, authentic hairpins, detailed region-specific structures, more discovery types, wildlife and moving foliage remain outstanding.
- Weather blends lighting and fog. Particles and traction switch immediately. No local-clock synchronization, spatial wildlife audio, music, UI mixer or advanced drivetrain audio.
- Credits are tracked without a store. The challenge is a single session goal. Expanded cosmetics, randomized objectives, navigation routes and photo elevation controls beyond orbit are deferred.
- Basic distance culling, shared batches and limited particles are in place. Chunk generation remains synchronous. No worker-based terrain, full mesh LOD hierarchy or postprocessing. Changing vegetation density also alters obstacle placement.
- Touch testing used browser emulation. Physical devices, controllers, audio quality and long-duration hardware performance require further testing. See TESTING.md.

## Next priorities

Profile real GPUs and mobile devices, then optimize terrain generation and draw cost. Improve camera obstruction handling, suspension and audio before expanding waterways, landmarks and challenges.
