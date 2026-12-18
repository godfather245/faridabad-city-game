# NCR Simulator roadmap (v1: South Faridabad)

This is the working plan. A new session reads it, picks the **first unchecked task whose inputs are ready**, does exactly that task, ticks it here, and stops for the user's check-in. Older plans (`PLAN-v2.md`, `PROJECT.md`) are background only; where they disagree, this file wins.

---

## The end goal

**v1 is a playable, real-scale slice of South Faridabad that a local recognises immediately.**

You play a regular local guy (or girl). You walk, drive a car or scooter on the real roads, hang out, get into 1v1 fights, and go to school at MVN if you want. Every important place is where it really is, the right size and shape, with the right gate and the right road in front. Everything else is simple but correct.

**Area:** from Badarpur Border in the north to Neelam Chowk in the south along Mathura Road (NH 44), and west to MVN, Surajkund Road and Death Valley. That's about 11 km north to south and 5 km east to west (`tools/geo/targets.json` has the box).

**Places (16), at three levels of detail:**

| Level | Meaning | Places |
|---|---|---|
| **Hub** | Real footprints and floor counts, real gate, styled facades, enterable key spots, own people | MVN, Death Valley, Greenfield, Ibiza, Omaxe Hills, Hills 1, Hills 2, Forespa, Crown Interiorz Mall, Sector 21C market |
| **Landmark** | Exact from outside (gate, boundary, main buildings, signs), no interiors; people outside at the right times | Manav Rachna Charmwood, DPS, MDIS 19, MRIS 21C, Mathura Road (NH 44) with the metro |
| **Block** | Real roads, footprints and heights with generic facades | The road network joining everything, and the buildings along the main roads |

**v1 is done when all of these are true:**
1. Every place above is in the game and the user has signed off its layout and screenshots.
2. You can **drive** from MVN to every place on real roads, and **fast travel** to any of them from the map.
3. **1v1 challenge fights** work: challenge, accept or refuse, cutscene, courtyard arena with a crowd, a real fight, result.
4. Every place passes `node tools/test/place.mjs <id>`. The budgets are 300 draw calls / 300k triangles at Medium and 150 / 120k at Low. MVN has its own interim target (task 1.1).
5. The game still opens fast. The first load is no bigger than it is today plus 2 MB; places stream in after that.

**Not in v1:** multiplayer (but the fight code must be ready for it), missions, interiors beyond key spots, hills or terrain height (the world is flat), and the rest of Faridabad.

---

## How to work (every session)

1. Read this file and `CLAUDE.md`. For anything that builds a place, follow `.claude/skills/build-place/SKILL.md` exactly.
2. Do **one task**. Don't start the next one in the same session unless the user says so.
3. Each task ends with a **check-in**: run the tests, read your own screenshots, send them to the user with a short list of what changed and what's still approximate, and **wait for OK**. Then commit and push to `main` (GitHub Pages deploys it). Tick the task here in the same commit.
4. If a task needs something only the user has (a location, a photo), ask for it in one message, then do the next task that isn't blocked.
5. Budgets only go down. Never raise a number in `tools/test/budget.json` to make a test pass.
6. Keep it light. If something needs more than a few hundred lines, or a new library, stop and ask.

## Decisions already made (the user can still overrule these)

- **D1 The player is a normal guy by default.** Casual clothes, no backpack. The school uniform with a bag stays as an outfit choice. Girl is still an option.
- **D2 People outside schools are adults or kids.** No students with bags in societies, markets or on roads. Students in uniform appear only at schools, and outside school gates at arrival and leaving times.
- **D3 School life is MVN's.** The timetable, bells and class HUD only show while you're inside MVN. Same for the "welcome to MVN" message: each place gets its own greeting.
- **D4 Death Valley is reached by road.** Use the real road from Surajkund Road if OSM or Overture has one. If not, trace one from the satellite reference.
- **D5 NH 44 means Mathura Road** through Faridabad, with the Delhi Metro Violet Line along it. It is built in segments of about 400 m that stream separately.
- **D6 Every school except MVN is a Landmark in v1.** They can be upgraded later.
- **D7 1v1 fights always happen in the MVN courtyard** (the badminton court), as the user asked, wherever the challenge started.

---

## Inputs still needed from the user

Ask for these when the task that needs them comes up, or all together if the user offers. Record answers in `tools/geo/targets.json`.

- [ ] Google Maps link for **Forespa** (not in the map data). Confirm that **Hills 1 and Hills 2** are Omaxe Hills 1 and Omaxe Hills II, found at about 28.4605, 77.2890 (`find.py`)
- [ ] Google Maps links for **Manav Rachna Charmwood, MDIS 19, MRIS 21C**. Also: is "Manav Rachna International School" at 28.49502, 77.28798 the Charmwood one?
- [x] **DPS:** 28.41993, 77.31197 (confirmed by the user)
- [ ] The exact **Sector 21C market** spot
- [ ] Confirm **Ibiza** (28.48293, 77.28959), **Greenfield** (28.4618, 77.29383) and **Death Valley** (28.44943, 77.27419). The layout check-in covers this.
- [ ] The **MVN parking, gate and reception layout picture** (for task 7.1)
- [ ] Reference photos for each Hub, when we get to it

---

## Phase 0: groundwork (small, do these first)

### [x] 0.1 The player is a normal guy, and school stuff stays at school
- **Files:** `src/main.js` (`OUTFITS`, `settings`, the HUD and welcome message), `src/game/player.js` (line 10: the backpack is always on), `src/game/ui.js`.
- **Do:**
  - Make the default outfit casual (for example "Sky shirt"), and add the backpack only with the "School uniform" outfit.
  - Show the timetable, period and class HUD, the bells, and the welcome line only when the player is inside the MVN site. Use `placeById('mvn').site` with `inPoly`.
  - Give other places a greeting from `place.json` (`"greeting": "..."`), or show none.
  - Old saves that still have the uniform from when it was the default (outfit 0, no `v`) move to the new default once; any later choice is kept.
- **Done when:** a fresh start (clear `localStorage`) shows no bag; picking "School uniform" shows it; the HUD only appears at MVN; `node tools/test/place.mjs mvn` passes with no errors.

### [x] 0.2 People outside schools are locals, not students
- **File:** `src/game/npcs.js`, `addPlace()`, the `who()` helper.
- **Do:**
  - `resident`, `walker` and `vendor` become `randomAdult('local')`, with no bags.
  - Add a kind `student` (uniform plus bag) for school Landmarks, with an optional `school` colour set for the uniform.
  - `kid` stays.
- **Done when:** a scratch place with `resident` and `kid` people shows only adults and kids. Build it with the skill's tools anywhere in the slice, check it with `place.mjs`, then delete it and run `build_place.py --index` before committing.

### [x] 0.3 A tool to find places by name
- **New file:** `tools/geo/find.py "<name>"`.
- **Do:**
  - Fetch Overture `place` and `building` rows for the slice box once into `_cache/slice/`. Reuse the fetch code from `fetch_place.py` with `--bbox`.
  - Search names case-insensitively, including fuzzy matches.
  - Print lat, lon, game x/z, category, confidence and source.
- **Run it** for every `missing` target in `targets.json`, and write what it finds as `candidate` with the source.
- **Done when:** the tool works, and `targets.json` is updated. The user still confirms candidates at each layout check-in.

---

## Phase 1: performance

### [x] 1.1 MVN performance pass (first half)
**Result (Dec 2026, gate / reception / courtyard):** Medium 552 / 494 / 609 calls and 375k / 414k / 514k triangles (was 1192 / 1202 / 967 and 704k / 882k / 957k). Low 435 / 440 / 503 calls and 202k / 295k / 357k triangles. Done by: block figures for far people, hair LOD, one shared vertex-coloured material, merged signs (atlas) and classroom decoration, fewer trees close by. Draw calls at Medium are within the target; the rest moved to 1.2.
MVN is the start location and today's heaviest place: 960k triangles and about 1280 draw calls in the worst view at Medium.
- **Interim target:** Medium ≤ 600 draw calls / 500k triangles, Low ≤ 400 / 250k, at the gate, reception and courtyard spawns. When reached, lower MVN's numbers in `budget.json` to the new measurements.
- **How:**
  - First measure what costs the most. Put an `onBeforeRender` tally per mesh and material into a scratch script, and walk the 8 views (see how `tools/test/place.mjs` does it).
  - Likely wins:
    - hide interiors (classrooms, labs, room props, seated crowds) when the player is outside the building or on a different floor (floor groups toggled by player height and position)
    - fewer distinct materials, so more merging
    - instancing for repeated props
    - simpler people beyond 10 m at every quality, not just Low (people use about 18k triangles at full detail)
    - drop invisible faces (backs of walls, slab undersides that can't be seen)
- **Don't change** how MVN looks. Compare screenshots before and after at the same spots.
- **Done when:** the targets are met, `place.mjs mvn` and `place.mjs sector43` pass, and the screenshots match.

### [ ] 1.2 MVN performance pass (second half)
Get the remaining views under the interim target (Medium ≤ 600 calls / 500k tris, Low ≤ 400 / 250k). Left: courtyard at Medium (609 / 514k) and Low (503 calls / 357k).
- Hide interiors (classrooms, labs, room props, seated crowds) when the player is outside the building or on another floor.
- Fewer instanced props (139k triangles in the courtyard view) and merge the rest of the plain Basic/Phong meshes added straight to the scene.
- **Done when:** targets met, `place.mjs mvn` and `sector43` pass, screenshots match; then lower the budgets in `budget.json`.

---

## Phase 2: the road network (everything connected)

### [ ] 2.1 Road tiles for the whole slice
- **New tool:** `tools/geo/build_roads.py`.
- **Do:**
  - Fetch Overture `segment` and `building` rows for the slice box, cached once.
  - Keep the `motorway`, `trunk`, `primary`, `secondary` and `tertiary` roads.
  - **Access roads:** for each target in `targets.json` with a location, add the shortest path along *all* roads (`networkx` on the segment graph) from its gate or centre to the nearest kept road. This is how Death Valley, the societies and the schools get a road that reaches them.
  - Cut everything into **500 m tiles**: places `road-<i>_<j>` with `kind: "roads"`, the generic builder, no site, `load: 300`.
  - Each tile holds its roads, plus Block-level buildings within 35 m of trunk and primary roads (generic facades, real heights where Overture has them).
  - Skip roads inside any place's site, and the legacy Sector 43 roads. `build_place.py` already has the helpers (`claimed_roads`, `legacy_roads`).
  - Tiles are generated files: commit them, but never edit them by hand.
- **Map:** write `src/places/roadmap.js`, the simplified polylines of all kept roads (a few hundred KB at most), and draw it in `ui.js` under everything else. The map then shows the whole network before tiles load. Tiles with `kind: "roads"` don't draw an outline on the map.
- **Done when:**
  - a tile near MVN and a tile on Mathura Road both pass `place.mjs`
  - walking or teleporting along a main road shows roads loading and unloading with no gaps at tile edges
  - the big map shows the network
  - the total size of all tiles is logged in `PLACES.md`

---

## Phase 3: driving

### [ ] 3.1 Drive a car or scooter
- **New file:** `src/game/vehicles.js`. Reuse the car and bike models from `src/game/traffic.js`: export `car()` and `bike()` from there.
- **Getting in:**
  - Parked vehicles come from `place.json` (`"vehicles": [{ "type": "car" | "scooter", "at": [x, z, yaw] }]`), plus a few in MVN's parking.
  - `E` near one gets in, and `E` again gets out.
- **Driving:**
  - Arcade physics: throttle, brake and reverse, steering that tightens at low speed, a top speed (car 60 km/h, scooter 45), and gentle drift.
  - Collide with world colliders using 2 to 3 circles along the vehicle. Stop on a hard hit; slide on a glancing one.
- **Camera:** chase camera behind and above, with a speed readout on the HUD.
- **Phone:** the left stick steers and accelerates; add buttons for brake and get out.
- **People:** a car that hits someone makes them stumble or knock out (existing clips) and gives a trouble star (existing discipline system).
- **Traffic:** traffic cars on Surajkund Road slow and stop behind the player's car (simple distance check).
- **Done when:**
  - a Playwright script gets in at MVN parking and drives 500 m along Surajkund Road without passing through anything
  - it drives into a wall and stops
  - the harness passes on mvn and sector43
  - screenshots are sent for the check-in

### [ ] 3.2 Traffic on the road tiles
- Extend `traffic.js` so loaded road tiles get a few cars and autos on trunk and primary roads. They follow the polyline in the correct lane (keep left) and despawn when the tile unloads.
- Keep it to at most 12 moving vehicles near the player.
- **Done when:** Mathura Road has moving traffic, and the Low budget still passes.

---

## Phase 4: fast travel

### [ ] 4.1 Click the map to go there
- **File:** `src/game/ui.js` (`openBig`; the map already keeps `this.big` for clicks), `src/main.js` (`travelTo` exists).
- **Do:**
  - The big map pans (drag) and zooms (wheel and pinch) across the whole slice, not only 360 m around you.
  - Pins for every `travel` point in `src/places/index.js`, including places that aren't loaded.
  - Tap a pin to see its name and a "Go" button, which fades out, calls `travelTo`, then fades in.
  - Not allowed while you have trouble stars, are in a fight, or are driving.
- **Done when:** a Playwright test opens the map, clicks the Greenfield pin (or any pin outside MVN), and the player arrives with that place loaded.

---

## Phase 5: 1v1 challenge fights

### [ ] 5.1 Duel logic, ready for online play later
- **New file:** `src/game/duel.js`. Pure logic, no three.js:
  - `createDuel(a, b, opts)` returns a state object.
  - `step(state, inputs, dt)` returns `{ state, events }`.
  - Inputs are plain events (`{ t, who, action }`, where action is `light`, `heavy`, `block`, `dodgeL`, `dodgeR`, `move`), so a server can run `step` later.
- **Mechanics:**
  - HP 100 each, plus stamina.
  - Light punch (fast, low damage); heavy punch (charge it, slow, high damage, can be dodged).
  - Block (cuts damage, costs stamina); dodge (short invulnerable step).
  - KO at 0 HP, a 90 s time limit (more HP wins), and one round.
- **NPC brain:** also pure, in `duel.js`. It picks actions from the state with a difficulty level (reaction time, how often it blocks, aggression).
- **Done when:** unit-style tests run with `node` against `duel.js` alone and cover KO, time-out, block and dodge.

### [ ] 5.2 Challenge, cutscene, arena
- **Challenge:** a new prompt option near an NPC, "Challenge" (key `C`, plus a phone button).
  - The NPC answers in Hinglish: accept or refuse, based on their kind and your rep or aura.
  - Teachers, guards and kids always refuse.
- **Cutscene** (about 3 s): letterbox bars, the camera circles both fighters, a "Aarav vs Parth" title card, one taunt line each. Then fade.
- **Arena:**
  - Teleport both fighters to the MVN courtyard badminton court (about `-22, 0.45, 17.5`).
  - A ring of 20 to 30 spectators: baked instanced crowd, the same technique as the seated classes in `npcs.js`. They cheer when someone lands a hit.
  - The discipline system is off during a duel.
- **Fight view:** a new file `src/game/duelView.js` that drives the animations (existing `jab`, `cross`, `hitHead`, `hitChest` and `knockout` clips), HP and stamina bars, and the keys (`F`/click light, hold for heavy, `Q`/right-click block, `Space` plus direction to dodge) and phone buttons.
- **Result:** a win/lose card, rep changes, then fade back to where the challenge started.
- **Done when:** a full duel plays out start to finish in a Playwright test (inputs scripted); the harness on mvn passes; screenshots of the cutscene, the arena and the result are sent for the check-in.

---

## Phase 6: places (one per task, via the build-place skill, two check-ins each)

Each task: follow `.claude/skills/build-place/SKILL.md`, update `targets.json` (`status`, `conf`) and `PLACES.md`, and add the place's travel point and parked vehicles.

- [ ] **6.1 Death Valley** (Hub). The lake and the hangout around it, with the road in from task 2.1. Key spots: the lakeside where people sit. A few vendors (chai, chips), groups of young people hanging out in the evening.
- [ ] **6.2 Greenfield** (Hub). Gate, towers with real floor counts, inner roads, park; enterable: one tower lobby and the clubhouse.
- [ ] **6.3 Crown Interiorz Mall** (Hub). Needs a new kit piece, `kit/mall.js`: a big glass and panel box, an entrance canopy, signage boards with generic text (no real brand logos). Enterable: entrance atrium and ground floor food court. Parking. On Mathura Road.
- [ ] **6.4 Mathura Road (NH 44), first stretch.** From the flyover (`2432, -609`) north to Sarai metro (`1757, -3617`), including the Crown Interiorz frontage, as segments `nh44-01`, `nh44-02`, ... of about 400 m.
  - New kit piece `kit/metro.js`: viaduct pillars every 30 m, deck, and a station box with stairs and signs (station names are fine, no DMRC logo).
  - Buildings on both sides: real footprints and heights, shopfront ground floors where they're commercial; outside only.
  - It shares roads with the 2.1 tiles: the segment owns its stretch of Mathura Road, so rebuild the tiles after it.
- [ ] **6.5 Ibiza** (Hub).
- [ ] **6.6 Sector 21C market** (Hub). Needs its location. Shop rows (a new kit piece, `kit/shoprow.js`, with generic shop names), parking, street food, crowds in the evening.
- [ ] **6.7 Omaxe Hills** (Hub). Needs its location.
- [ ] **6.8 Hills 1** (Hub). Needs its location.
- [ ] **6.9 Hills 2** (Hub). Needs its location.
- [ ] **6.10 Forespa** (Hub). Needs its location.
- [ ] **6.11 Manav Rachna Charmwood** (Landmark). Needs its location. Students in that school's uniform outside the gate at 7:30–8:00 and 14:00–14:30.
- [ ] **6.12 DPS** (Landmark). Location confirmed: 28.41993, 77.31197.
- [ ] **6.13 MDIS 19** (Landmark). Needs its location.
- [ ] **6.14 MRIS 21C** (Landmark). Needs its location.
- [ ] **6.15 Mathura Road, the rest:** Sarai → Badarpur Border, and the flyover → Neelam Chowk.

Order rule: if a task is blocked on a location, skip to the next one that isn't.

---

## Phase 7: MVN, done properly

### [ ] 7.1 Rebuild MVN through the pipeline
Needs the user's parking, gate and reception layout picture.
- **The real approach:** road → parking area → walk diagonally to a gate → straight in → reception on the right.
- **Junior wing:** enterable from reception (key spots: the corridor and two classrooms).
- **Fuller rooms:** a fuller reception (waiting sofas, trophies, notice boards, a visitor desk) and Principal's office.
- **How:** start from `src/places/mvn/data.js`, move what still matters from `src/map/mvn.js` and `rooms.js` into `src/places/mvn/build.js` using the kit, and keep everything that works today (classes, timetable, pool, courtyard, fights arena).
- **Done when:** the user signs off, and MVN passes the **default** budget, or the closest it can get with the gap explained in `PLACES.md`.

---

## Progress log

| Date | Task | Commit | Notes |
|---|---|---|---|
| 2026-12-18 | Pipeline foundation (streamed places, kit, data tools, budgets, skill) | `a480634` | Before this roadmap |
| 2026-12-18 | This roadmap and `targets.json` | | |
| 2026-12-18 | 1.1 MVN performance pass, first half (draw calls halved, triangles −45%) | | Rest in 1.2 |
