# Places

Every place on the map, how it was built and how true to life it is. One entry per place, newest last. The pipeline that builds them is `.claude/skills/build-place/SKILL.md`.

## Template

```
## <Name> (`<id>`)
- Where: <lat, lon> · game <x, z> · site about <w> × <d> m
- Built: <date> · builder generic | custom (build.js: <what's in it>)
- Sources: Overture <release> (<n> buildings: OSM <n>, Google <n>, Microsoft <n>) · roads <n> · trees <n> from imagery · photos from the user: <what they showed>
- Fixed by hand: <dropped / added / floors set / gate traced / roads added>
- Still approximate: <what is a guess, and why>
- Enterable: <key spots>
- Numbers (place.mjs): Medium <calls> calls / <tris>k tris · Low <calls> / <tris>k · colliders <n> · people <n> · data <n> KB
```

---

## MVN Aravali Hills (`mvn`)
- Where: 28.44777, 77.28232 (the frame origin) · site about 220 × 165 m
- Built: Dec 2026, by hand (legacy builder: `src/map/mvn.js`, `rooms.js`), before the pipeline existed. A core place: always loaded.
- Sources: OpenStreetMap and Overture outlines for the senior wing, reception block, junior wing and plot; satellite imagery traced for grounds, pool and parking; the user's photos for colours, the palm avenue, reception and courtyard.
- Still approximate: the road-to-reception approach (real one is parking, then a diagonal walk to a gate, then straight, reception on the right); the junior wing is closed; room layouts inside are from memory.
- Enterable: reception, Principal and VP offices, the whole senior wing (classrooms, labs, library, canteen, roof).
- Numbers (Dec 2026, worst of 8 views): Medium 800 calls / 516k tris · Low 686 / 370k (after task 1.1; before it 1283 / 957k and 1206 / 710k). Still over the default budget; task 1.2 and the rebuild (7.1) bring it under. `src/places/mvn/data.js` is the pipeline's starting point for that rebuild.

## Sector 43 surroundings (`sector43`)
- Where: around MVN · Surajkund Road, side roads, about 140 neighbouring buildings
- Built: Dec 2026, by hand (legacy builder: `src/map/surroundings.js`, data in `src/map/data/area.js`). A core place: always loaded.
- Sources: OpenStreetMap and Overture roads and footprints; about 10,000 trees from satellite imagery.
- Still approximate: floors of buildings without height data are guessed; shops and the chai stall are invented.
- Numbers: measured together with MVN (same view).
