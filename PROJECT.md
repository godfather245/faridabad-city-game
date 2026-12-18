# NCR Simulator: project definition

Project name: **ncr-simulator** (domain: ncr-simulator, or ncrsimulator if it's free)

## Goal
The main goal is that it **feels like you're really in the game, as a character in Faridabad**. Graphics don't need to be the best. What matters is that the streets, the societies and the school feel like Faridabad, and that you feel like a person living there.

## What it is
A GTA-style open-world game set in a real Faridabad, playable in the browser from a link. Players walk, drive and take part in day-to-day life (school, work, shops, hanging out), with real roads, sectors, housing societies and schools. Multiplayer comes later.

## Approach: start small, then grow
Build one small area first, make it feel right, then add more of the map one piece at a time. Don't try to build the whole city at once.

## Starting point
**Modern Vidya Niketan, Aravali Hills campus.** The school is the centre of the first map area, about 2 km across. The area includes the nearby societies, the main road to school, and the closest market and landmarks. The exact sector still needs to be confirmed.

## Who it's for
Locals who know these places, and people who want to explore their own city in a game.

## Play style (to decide)
- More GTA: driving, missions, open world
- More UW Simulator: school and daily life, goals, money, time of day
- Likely both, starting with daily life

## Tech stack
- **Game:** three.js (vendored in `vendor/three`), plain JavaScript ES modules, no build step, so GitHub Pages can serve the repo as is
- **Physics:** custom box collision and walkable floors and ramps (`src/engine/world.js`); Rapier later if driving needs it
- **Models, textures, sound:** all made in code (boxes and canvas textures, WebAudio), no downloaded assets yet
- **Multiplayer (later):** Socket.IO with an Express server
- **Hosting:** Firebase Hosting (free plan), with a custom domain later
- **Code and assets:** this GitHub repo

## Map and data
- **Roads, buildings, schools, parks:** OpenStreetMap, credited in the game as "© OpenStreetMap contributors"
- **Terrain:** free elevation data (Copernicus DEM or SRTM), since the Aravalli hills are nearby
- **Building heights:** Open Buildings dataset if it covers Faridabad, otherwise OSM `building:levels` tags and rough estimates by type
- **Google Maps:** used only to look at places, never copied into the game

## Characters and assets
- Bodies, clothes and hair: MakeHuman (CC0)
- Animations: Quaternius (CC0)
- Sounds: freesound.org (check each licence)
- Every asset is credited in the game's credits screen

## Legal and content rules
- Real places (roads, sectors, schools, societies) can appear as locations
- Shops, brands and people are fictional
- Don't use real school logos
- No GTA names, art, music or characters
- Add an "unofficial, not affiliated with" note, like UW Simulator's

## Phases (small area first)
1. **Setup:** GitHub repo, Firebase project, hosting (in progress)

   Each phase below is a small step, finished before the next starts.
2. **Map:** the 2 km area imported, with streets you can walk and drive
3. **Feel:** your character walks the streets, with Faridabad-style details (auto-rickshaws, chai stalls, society gates, school crowds) so it feels like the place
4. **Landmarks:** MVN Aravali Hills campus and nearby societies modelled
5. **Gameplay:** enter and exit vehicles, traffic, day and night, first daily goals
6. **Expand:** add the next sector, then the next, then missions, sound, multiplayer and sharing

## Open questions
- Exact sector of the MVN Aravali Hills campus
- Play style to focus on first
- Domain name (ncr-simulator, if free)
- Public or private repo at launch

## Setup status
- [x] GitHub repo connected to the session
- [x] Placeholder page and GitHub Pages turned on
- [ ] Firebase project created (`ncr-simulator`)
- [ ] Domain bought
- [ ] Firebase connected to the repo
