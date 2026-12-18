# Faridabad City Game: project definition

Working title: **Faridabad City Game** (domain idea: ncrsimulator)

## What it is
A GTA-style open-world game set in a real Faridabad, playable in the browser from a link. Players walk, drive and take part in day-to-day life (school, work, shops, hanging out), with real roads, sectors, housing societies and schools. Multiplayer comes later.

## Starting point
**Modern Vidya Niketan, Aravali Hills campus.** The school is the centre of the first map area, about 2 km across. The area includes the nearby societies, the main road to school, and the closest market and landmarks. The exact sector still needs to be confirmed.

## Who it's for
Locals who know these places, and people who want to explore their own city in a game.

## Play style (to decide)
- More GTA: driving, missions, open world
- More UW Simulator: school and daily life, goals, money, time of day
- Likely both, starting with daily life

## Tech stack
- **Game:** three.js, TypeScript, Vite
- **Physics:** Rapier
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

## Phases
1. **Setup:** GitHub repo, Firebase project, hosting (in progress)
2. **Map:** the 2 km area imported and drivable
3. **Landmarks:** MVN Aravali Hills campus and nearby societies modelled
4. **Gameplay:** walking, driving, enter and exit vehicles, traffic, day and night, first goals
5. **Expand:** more sectors, missions, sound, multiplayer, then share with friends

## Open questions
- Exact sector of the MVN Aravali Hills campus
- Play style to focus on first
- Domain name (ncrsimulator, if free)
- Public or private repo at launch

## Setup status
- [x] GitHub repo connected to the session
- [x] Placeholder page and GitHub Pages turned on
- [ ] Firebase project created (`ncrsimulator`)
- [ ] Domain bought
- [ ] Firebase connected to the repo
