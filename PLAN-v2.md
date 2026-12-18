# NCR Simulator v2: real map, real-looking people, more to do

> Superseded by `ROADMAP.md` (Dec 2026). Kept for background.

## 1. Real map, to scale (the main thing)
- **Where it is:** MVN Aravali Hills, Gadakhor Basti, Sector 43, on the Surajkund–Badkhal road. OpenStreetMap plot "Moden Vidya Niketan" at 77.2823 E, 28.4478 N, about 230 × 160 m. Aravali International School is to the south and Manav Rachna University to the north.
- **Sources** (all usable offline once fetched):
  - Overture Maps (S3, ODbL/CDLA): building footprints, road centrelines, land use, place names.
  - OSM main building outline with its two courtyards.
  - Esri World Imagery, used only as a tracing reference and never shipped in the game.
- **Layout traced from imagery:**
  - Main building about 68 × 115 m with stepped wings, turned about 8° from north.
  - North courtyard (covered, blue roof) is the junior side; south courtyard (open) is the senior side with badminton courts.
  - Middle block is reception. The porch is at the middle of the west facade, facing the lawn and the road.
  - Gate and guard cabin at the SW corner on the main road; a drive runs north along the lawn strip with parking.
  - Outdoor pool and a small block in the NE; lavender court in the NE corner; two red basketball courts and a football ground on the east side; a smaller ground and a shed along the south wall.
  - School buses park outside the east wall.
- **Method:** convert lon/lat to metres around the site centre and build in a frame turned to the building's axis, so colliders stay axis-aligned. Roads and neighbours come from real footprints and centrelines. Forest is placed from the green areas of the imagery.

## 2. People like UW Simulator
- UW Simulator uses MakeHuman bodies (CC0) with the Quaternius Universal Animation Library (CC0).
- We use Quaternius Universal Base Characters (CC0, male and female, rigged hair) with UAL1 and UAL2, from public GitHub mirrors.
- Clothes: split the body mesh by bone weights into shirt, trousers and shoes, push them out slightly, and give them fabric materials. Add a skirt mesh for girls. Skin tones are tinted.
- Performance:
  - Fully animated skinned people only near the player.
  - Seated classes are baked into one sitting pose and drawn as instances.

## 3. Things to do
- **Fights:** punch (jab and cross), NPCs flinch, fight back or run; knock-outs.
- **Discipline:** teachers, VP and guards act like cops. Getting seen punching, bunking or running in a corridor earns stars; staff chase you and you get taken to the Principal. Hide to lose them.
- **Timetable:** you have a class (XI-B). Attend by sitting at your desk during the period, or bunk. Attendance and marks are tracked.
- **Ask someone out:** dialogue choices; the outcome depends on aura or rep. If they say yes they walk with you; if no, you lose face.
- **Phone:** timetable, attendance, money, aura, messages, map.
- **Small fun things:** emotes and dance, kicking a football, shooting hoops, canteen food, chai, swimming, sleeping in class, raising your hand, pranks.

## Status
- [x] Characters module and player/NPC swap (Quaternius CC0 bodies, shader-painted uniforms, baked seated classes)
- [x] Real campus rebuild (traced footprint, floors, courtyard, grounds, pool)
- [x] Real roads and neighbours (OSM/Overture roads, ~140 buildings, ~10k trees, Surajkund Road traffic in lanes)
- [x] Fights and discipline (punches, knockouts, crowds, stars, chases, Principal's office)
- [x] Timetable, bunk or attend (XI-B periods on the HUD, T skips to the bell)
- [x] Ask out, emotes, small activities (ask out, dance, wave, football kicks); phone still to do
- [ ] Next: phone (messages, map, camera), main gate position check with a real photo, junior wing interior, more of Faridabad
