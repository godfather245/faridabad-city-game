---
name: build-place
description: Build a real Faridabad place (a society, school, market, mall) into NCR Simulator from map data, so it sits at its true position on the one connected map. Use when the user names a place to add or rebuild ("do Omaxe Hills", "add Forespa", "rebuild MVN through the pipeline").
---

# build-place

One place per run. A place is a folder `src/places/<id>/` that the game streams in by distance. Everything sits in one shared frame, so a place built here lines up with every other place and the roads between them. Real footprints, real roads and real trees come from data; your job is to check them against reality, fix what the data gets wrong, give the place its look, and keep it light.

**Goal: someone from Faridabad walks in and says "that's exactly it".** Right size, right positions, right gate, right road in front. Simple graphics are fine. Wrong proportions are not.

**Two check-ins with the user. Stop and wait at each one.**
1. After the layout (stage 3): send `layout.png`.
2. Before pushing (stage 7): send screenshots.

Work from the repo root. Python tools need `pyarrow shapely numpy pillow` (already installed in the cloud setup; otherwise `pip install` them).

---

## Stage 0: get the inputs

You need from the user:
- **Where**: a Google Maps link or `lat, lon` (right-click the map in Google Maps, click the numbers to copy them). Names alone don't work: the geocoders don't know most Faridabad societies.
- **Reference photos**, pasted in chat: the gate, the road in front, the main buildings, any signature spot. **Never commit or save them in the repo** (keep them in the conversation, or in `_refs/`, which is gitignored).
- **What matters**: which spots should be enterable (key spots only: a lobby, a clubhouse, a shop, never every flat), the names on boards, the wall and gate colours.

If they only give a name, try `python3 tools/geo/find.py "name"` first (it searches every named place, building and water body in the v1 slice and prints game x/z). Treat results as **candidates** and confirm them with the user; if nothing close comes back, ask for a link.

If a link is a short `maps.app.goo.gl` link, fetch it to get the coordinates from the redirect. Convert with:
```
python3 tools/geo/frame.py 28.4290 77.3110        # prints game x, z
```

Pick an `id`: short, lowercase, dashes (`omaxe-hills`, `hills-1`, `forespa`).

## Stage 1: fetch the data

```
python3 tools/geo/fetch_place.py <id> --at <lat>,<lon> --radius 400
python3 tools/geo/sat_ref.py <id>                  # satellite tracing reference (never shipped)
python3 tools/geo/trees.py <id>                    # trees from the imagery
```
- `fetch_place` pulls Overture Maps (OSM + Google Open Buildings + Microsoft buildings, roads, land use, water, gates, named places) into `_cache/places/<id>/`. A big place needs a larger `--radius` (it must cover the whole site plus about 50 m).
- `trees.py` options if the result looks wrong on the overlay: `--dark 105` (fewer, only dark canopy), `--cover 0.35` (more), `--cell 6` (sparser).

## Stage 2: write `place.json`

Create `src/places/<id>/place.json`. Start minimal, then refine in stage 3.

```json
{
 "id": "omaxe-hills",
 "name": "Omaxe Hills",
 "sub": "Sector 43 · housing society",
 "kind": "society",
 "at": [28.4500, 77.2900],
 "builder": "generic",
 "site": [[x, z], [x, z], [x, z], [x, z]],
 "margin": 40,
 "load": 350,
 "spawns": { "gate": [x, 0, z, yaw], "centre": [x, 0, z, yaw] },
 "travel": [ { "label": "Omaxe Hills gate", "at": [x, 0, z, yaw] } ],
 "labels": [ ["Clubhouse", x, z] ],
 "style": { },
 "edits": { },
 "people": [ ],
 "checks": [ { "name": "road to gate", "from": [x, z], "to": [x, z] } ]
}
```

| field | meaning |
|---|---|
| `kind` | `society`, `school`, `market`, `mall`, `park`: map colour and HUD |
| `builder` | `generic` (default, data-driven) or `custom` when you add `build.js` (it is detected automatically) |
| `site` | the plot boundary polygon in game metres. Buildings whose centre is inside it belong to this place. Trace it from the overlay along the boundary wall |
| `margin` | metres around the site whose roads, areas and trees are kept too |
| `load` | streams in when the player is this close (m). 350 is right for most |
| `spawns` | named `[x, y, z, yaw]` spots. The test harness checks each one. Always have `gate` |
| `travel` | fast-travel targets for the map |
| `labels` | `[text, x, z]` names on the map |
| `people` | see below |
| `checks` | straight lines that must be walkable (no collider in the way): road to gate, gate to lobby |

**Yaw**: 0 faces +z (south on the map), `1.5708` faces +x (east). The frame is turned 7.3° from true north, so a road that looks straight north-south in Google Maps is close to the z axis.

### people
Keep the total under 40 (the budget). They are tagged to the place and removed when it unloads.
```json
{ "kind": "guard",    "at": [x, z, yaw], "name": "Guard bhaiya" },
{ "kind": "resident", "area": [x0, z0, x1, z1], "n": 8 },
{ "kind": "kid",      "area": [x0, z0, x1, z1], "n": 4 },
{ "kind": "walker",   "path": [[x, z], [x, z], [x, z]], "n": 3 },
{ "kind": "vendor",   "at": [x, z, yaw], "name": "Sabziwala", "lines": ["Taaza sabzi!", "Bhaiya 40 ka kilo"] }
```
Gates with a width get a guard automatically. Kinds: `resident`, `kid`, `maid`, `walker`, `guard`, `vendor`, and `student`. `lines` (optional) are Hinglish things they say.

Everyone except `student` is an adult or a kid in everyday clothes. **Use `student` (uniform plus a bag) only for schools and school gates**, never in societies or markets: `{ "kind": "student", "area": [...], "n": 10 }`, or `"bag": false` for no bag.

### edits (fix the data)
Data is often wrong. Fix it here, never in `data.js` (it is regenerated). The `//` notes below explain each line; leave them out of the real file (it must be plain JSON).
```json
"edits": {
 "drop": ["0a1b2c3d4e"],                          // building ids to remove (render.py --ids shows ids)
 "floors": { "0a1b2c3d4e": 14 },                   // real floor counts (count them on photos!)
 "kind": { "0a1b2c3d4e": "clubhouse" },             // tower midrise lowrise house commercial school clubhouse shed
 "names": { "0a1b2c3d4e": "Tower A" },
 "add": [ { "id": "towerB", "p": [[x,z],...], "f": 12, "k": "tower", "n": "Tower B" } ],   // traced from sat.jpg
 "dropRoads": ["5f6e7d8c9b"],
 "roads": [ { "id": "inner1", "c": "service", "w": 3, "p": [[x,z],...], "n": "Inner road" } ],   // w = half width (m)
 "areas": [ { "k": "park", "p": [[x,z],...], "n": "Central park" } ],   // park grass pitch play parking scrub pool water plaza
 "gates": [ { "x": 0, "z": 0, "yaw": 1.5708, "w": 7, "name": "Omaxe Hills", "sub": "Gate 1", "color": "#7a4e3a" } ],
 "walls": [ { "p": [[x,z],...], "h": 2.4, "color": "#e6d5c0" } ],
 "trees": [ [x, z, 1.2] ]
}
```
- **Floors are the most visible mistake.** Overture often has no height; then the floors are guessed from the footprint and shown with `?` on the layout. Count floors on the user's photos or a Street View screenshot they send, and set every tower in `floors`.
- A gate with `w` cuts a gap in the walls, gets pillars, a name board, a boom barrier and a guard cabin.
- Roads: other places own the roads they already built, and the old Sector 43 roads are skipped, so neighbours don't double up. Real road widths come from class; set `w` only for traced roads.

### style (the look)
```json
"style": {
 "siteGround": "concrete",                // grass pavers concrete dirt scrub
 "wallColor": "#e6d5c0", "gateColor": "#7a4e3a",
 "all":   { "wall": "#e8dccb" },          // every building
 "kinds": { "tower": { "wall": "#efe2cf", "trim": "#8c5a44", "balcony": "alt" } },
 "buildings": { "0a1b2c3d4e": { "wall": "#d9c2a5" } }
}
```
Building style keys: `wall trim glass frame` (colours), `bay` (m per window bay), `winW winH` (window size, 0 to 1), `balcony` (`none alt front all`), `floorH`, `ground` (`stilt plain shops`), `roof`, `tank`. Defaults per kind are in `src/kit/building.js` (`KIND_STYLE`). Match colours to the photos: pick the colour off the photo, don't guess.

## Stage 3: build, look, fix (check-in 1)

```
python3 tools/geo/build_place.py <id>          # writes src/places/<id>/data.js and the registry
python3 tools/geo/render.py <id>               # _refs/<id>/layout.png
python3 tools/geo/render.py <id> --sat --ids   # _refs/<id>/overlay.png on the satellite image, with ids
```
Look at `overlay.png` yourself first (Read it). Check:
- every real building is there, with the right outline; nothing extra (drop sheds and false detections)
- the site boundary follows the wall; the gate is where the photos show it
- roads line up with the imagery; the inner roads exist (add them if not)
- trees sit on canopy, not on roofs or roads
- floors: no `?` left on towers

Fix in `edits`, rebuild, repeat. Then **send `layout.png` (and `overlay.png`) to the user** with a short list of what you changed and what is still a guess. **Wait for their OK** before stage 4.

## Stage 4: custom spots (only if needed)

The generic builder does buildings, roads, areas, walls, gates and trees. For enterable key spots (a clubhouse lobby, a temple, a shop row, a school reception), add `src/places/<id>/build.js`:

```js
import { build as generic } from '../generic.js';

export function build(ctx) {
  const { w, kit, data, place } = ctx;
  const out = generic(ctx);                        // everything from data first
  // an enterable lobby on the ground floor of Tower A (axis-aligned, in game metres)
  kit.room(w, { x0: 10, z0: 20, x1: 22, z1: 30, y: 0.05, h: 3.2, wall: '#efe6d6',
                door: { side: 'w', at: 0, w: 1.6 }, windows: true });
  w.place('sofa', 14, 0.05, 25, 0);                // props from src/models/props.js (w.proto names)
  w.zones.push({ name: 'Tower A lobby', sub: place.name, x0: 10, z0: 20, x1: 22, z1: 30, y0: -1, y1: 4, indoor: true, pri: 5, place: w.cur });
  out.people.push({ kind: 'resident', area: [12, 22, 20, 28], n: 2 });
  return out;
}
```
Rules for `build.js`:
- Use `w.geo(mat, geometry)` for static geometry (it is merged; never `scene.add` meshes).
- Use `w.place(proto, x, y, z, yaw)` for repeated props (instanced).
- Push colliders with `w.colliders.push(...)` or the kit helpers; everything is tagged to the place and removed on unload.
- Remove the building from data first (`edits.drop`) if you replace it with your own model, or build the room inside its footprint.
- Interiors only for key spots the user asked for.

The kit (`src/kit/`): `building`, `boundaryWall`, `gate`, `guardCabin`, `room`, `areas`, `roads`, `trees`, `flat`, `ribbon`, `dashes`, `bbox`, `centroid`, `area`, `Y` (ground layer heights). Add to the kit when something is reusable (a temple, a shop row); keep one-offs in `build.js`.

## Stage 5: test

```
python3 -m http.server 8000 &                     # then open ?place=<id>&spawn=gate
node tools/test/place.mjs <id>
```
The harness checks, at Medium (laptop) and Low (phone):
- draw calls and triangles in 8 directions at every spawn, against `tools/test/budget.json`
  - Medium: 300 draw calls, 300k triangles. Low: 150 / 120k
- the `checks` walks are clear
- the place unloads when you go far and loads again
- colliders, people count, data size, no JS errors

It writes `_refs/<id>/shots/*.png` and `_refs/<id>/report.json`, and exits 1 on any failure. **Fix every failure; don't raise the budget.** Usual fixes:
- too many draw calls: fewer distinct materials and colours (merge style variants), fewer unique props
- too many triangles: drop invisible detail, lower `n` in people, fewer near trees (`trees.py --cell 6`)
- walk blocked: a wall or collider across the path; check the gate width and position
- also run `node tools/test/place.mjs mvn` if your place is within 600 m of MVN (you share the view)

## Stage 6: screenshots (check-in 2)

```
node tools/test/place.mjs <id> --hq
```
Read the shots in `_refs/<id>/shots/` yourself, compare them with the user's photos, fix what's off. Then **send the shots to the user**, side by side with what each photo shows, and list what is still approximate. **Wait for their OK.**

## Stage 7: log, commit, push

1. Add the place to `PLACES.md` (template at the top of that file): sources, what was traced by hand, what is a guess, the numbers from `report.json`.
2. `python3 tools/geo/build_place.py --index` (registry up to date).
3. Commit `src/places/<id>/` (place.json, data.js, build.js if any), `src/places/index.js`, `PLACES.md` and any kit changes. **Never** commit `_cache/`, `_refs/`, `_test/`, photos or imagery.
4. Push to `main` (GitHub Pages deploys it).

## Rules
- **Real scale, real position.** Everything comes from the shared frame (`tools/geo/frame.py`, `src/engine/geo.js`); never shift a place to make it fit.
- **Light.** Budgets are hard limits. The game must run on a phone.
- **No real logos or brand artwork.** Society names on gate boards are fine (they are place names); company logos are not.
- **People are fictional.** No real names of residents, staff or students.
- **Imagery and photos are references only.** Esri imagery and the user's photos never get committed or shipped.
- **Credit data**: OpenStreetMap (ODbL), Overture Maps (CDLA Permissive 2.0 / ODbL), Google Open Buildings (CC BY 4.0), Microsoft Building Footprints (ODbL). Already in the README; keep it there.
- Scratch places (made only to test something) are deleted before committing, then rerun `build_place.py --index`.

## Where things live
| path | what |
|---|---|
| `tools/geo/` | frame, fetch, build, satellite reference, trees, layout render |
| `tools/test/place.mjs`, `budget.json` | the test harness and limits |
| `src/places/<id>/` | `place.json` (you write), `data.js` (generated), `build.js` (optional) |
| `src/places/index.js` | the generated registry (`build_place.py --index`) |
| `src/places/generic.js` | the default builder |
| `src/kit/` | building blocks for every place |
| `src/engine/places.js` | streaming: loads places near the player, unloads far ones |
| `src/map/` | the legacy hand-built MVN and Sector 43 (core places, always loaded) |
| `PLACES.md` | the log of every place built |
