# NCR Simulator

An open-world, third-person browser game set in Faridabad. It starts with the MVN Aravali Hills school campus (Sector 43) and the real streets around it, built to scale from map data.

**Play:** https://godfather245.github.io/faridabad-city-game/ (laptop with a mouse is best)

## What's in it
- The campus at true size: the senior wing's real outline (about 70 m by 50 m around its courtyard), the reception block, the junior wing, and the real plot boundary, sports grounds, pool and parking
- The neighbourhood around it from OpenStreetMap and Overture: Surajkund Road with traffic in the correct lanes, the side roads, about 140 real buildings with their heights, and some 10,000 trees placed where satellite imagery shows them
- Palm-lined main gate, guard cabin, bus parking and flag
- Reception lobby with the Principal's and VP's offices (doors open with E)
- The senior wing: four floors around a courtyard with badminton courts, stairs on two corners, a roof you can walk on
- Classrooms with pink walls, desks, whiteboards, fans and classes in session; physics, chemistry and biology labs, computer and laptop labs, library, canteen, music, art, medical and staff rooms
- Assembly ground, football and cricket field, basketball and volleyball courts, swimming pool (you can swim), junior play area
- The junior wing (closed, modelled from outside)
- Main road with cars, autos, e-rickshaws, bikes and buses that stop and honk; shops, chai stall, auto stand, housing societies and the Aravalli hills
- About 300 rigged, animated people (students in uniform with ties, ID cards, skirts and backpacks; teachers in sarees and kurtas; staff and locals) who walk, jog, sit, swim and talk in Hinglish, plus full classes in session
- School life: a real XI-B timetable (attend a period by sitting in class, or bunk it), fights with punches, hit reactions and knockouts, crowds that gather round to watch, teachers, the VP and the guard who act like cops (trouble stars, chases, getting caught and sent to the Principal), asking someone out, dancing, waving and kicking the football
- Day and night cycle, school bells, procedural sound, minimap and full map

## Controls
`WASD` move · `Shift` run · `Space` jump · `E` talk, sit, open, read · `F` or left click punch · `R` ask out · `G` dance · `H` wave · `T` skip to the bell (seated in class) · `V` first or third person · `M` map · `Esc` menu · mouse wheel zoom (laptop)

On a phone or tablet (hold it sideways): drag on the left half to walk (push past the ring, or tap 🏃, to sprint), swipe on the right half to look, and use the on-screen buttons for talk/use ✋, punch, jump, ask out, dance, wave, skip to the bell, camera, map and menu. Phones start on Low graphics.

## Run locally
Serve the folder with any static server, for example `python3 -m http.server`, then open http://localhost:8000. Debug options in the URL: `?at=x,y,z,yaw` to start at a spot, `?t=21` for the hour, `?q=low|medium|high` for graphics.

## Disclaimer
Unofficial fan project, not affiliated with Modern Vidya Niketan. The layout is built from map data, photos and memory; room layouts inside are approximate. All people, shops and brands in the game are fictional.

## Map data
Roads, building footprints and land use © OpenStreetMap contributors (ODbL) and Overture Maps Foundation (CDLA Permissive 2.0 / ODbL), with footprints from Google Open Buildings (CC BY 4.0) and Microsoft Building Footprints (ODbL), all through Overture. They are converted to game coordinates in `src/map/data/area.js` and `src/places/*/data.js`. Satellite imagery (Esri World Imagery) was used only as a tracing reference for outlines and tree positions; none ships with the game.

three.js is MIT licensed (see `vendor/three/LICENSE`). Character bodies, hair and animations are by Quaternius, CC0 (see `assets/chars/CREDITS.txt`).

## Adding places
Each place on the map (a school, a society, a market) is a folder in `src/places/` built from real map data at its true position, so every place joins up into one map. Places near the player stream in and far ones unload, which keeps the game light. The step-by-step pipeline is in `.claude/skills/build-place/SKILL.md`, the tools are in `tools/geo/` (Python: `pyarrow shapely numpy pillow`) and `tools/test/place.mjs` checks every place against the performance budget. `PLACES.md` logs what each place is built from and what is still approximate.

Extra debug options: `?place=<id>&spawn=<name>` starts at a place's spawn.
