# NCR Simulator: notes for Claude

A real-scale, GTA-style browser game set in Faridabad. three.js, plain ES modules, no build step, served by GitHub Pages from `main`.

**Start here: `ROADMAP.md`.** It defines the v1 end goal and the task list. Do the first unchecked task whose inputs are ready, one task per session, and end with the check-in described there. To build any place, follow `.claude/skills/build-place/SKILL.md`.

## Rules
- **Real scale, real position.** Everything uses the shared frame (`tools/geo/frame.py`, `src/engine/geo.js`). Never move a place to make it fit.
- **Light.** `tools/test/budget.json` limits only go down. Run `node tools/test/place.mjs <id>` before every push.
- **Check-in before pushing.** Read your own screenshots, send them to the user, and wait for an OK.
- **Never commit** `_cache/`, `_refs/`, `_test/`, satellite imagery, or the user's photos. They are references only.
- **No real logos or brand artwork.** Place names on boards are fine. All people in the game are fictional.
- **Privacy.** Never put the user's name, email or other personal details in requests to outside services. Use the User-Agent `ncr-sim-dev/0.1` for map APIs, and keep Nominatim to one request per second.
- **Network.** Overture via S3 (`*.amazonaws.com`), Esri imagery (`server.arcgisonline.com`), `nominatim.openstreetmap.org` and `api.openstreetmap.org` work. `overpass-api.de` doesn't.
- **Testing.** Headless Chromium uses SwiftShader, so game time runs slowly. Wait with `waitForFunction`, not fixed sleeps.
- **Docs.** Log every place in `PLACES.md`, and keep `tools/geo/targets.json` up to date.

## Map of the code
- `src/main.js`: boot, loop, quality, spawn and teleport (`travelTo`), `window.game` for tests
- `src/engine/`: `world.js` (merged geometry, colliders, zones, per-place groups), `places.js` (streaming), `geo.js`, `look.js` (materials)
- `src/kit/`: building blocks for places (buildings, roads and areas, walls and gates, rooms, trees, backdrop)
- `src/places/<id>/`: `place.json`, generated `data.js`, optional `build.js`; `src/places/index.js` is the generated registry
- `src/map/`: the legacy hand-built MVN (`mvn.js`, `rooms.js`) and Sector 43 (`surroundings.js`)
- `src/game/`: `player.js`, `npcs.js` (people), `life.js` (fights, discipline, timetable), `traffic.js`, `ui.js` (HUD and map), `touch.js`, `audio.js`
- `src/models/`: characters (`humans.js`, `people.js`) and props
- `tools/geo/`: data tools; `tools/test/`: the place test harness
