# NCR Simulator

An open-world, third-person browser game set in Faridabad. Version 1 is the MVN Aravali Hills school campus and the road outside it.

**Play:** https://godfather245.github.io/faridabad-city-game/ (laptop with a mouse is best)

## What's in it
- Palm-lined main gate, guard cabin, bus parking, flag and fountain
- Reception lobby with the Principal's and VP's offices (doors open with E)
- The senior wing: four floors around a courtyard with badminton courts, stairs on two corners, a roof you can walk on
- Classrooms with pink walls, desks, whiteboards, fans and classes in session; physics, chemistry and biology labs, computer and laptop labs, library, canteen, music, art, medical and staff rooms
- Assembly ground, football and cricket field, basketball and volleyball courts, swimming pool (you can swim), junior play area
- The junior wing (closed, modelled from outside)
- Main road with cars, autos, e-rickshaws, bikes and buses that stop and honk; shops, chai stall, auto stand, housing societies and the Aravalli hills
- About 300 people: students, teachers, staff and locals, who talk in Hinglish
- Day and night cycle, school bells, procedural sound, minimap and full map

## Controls
`WASD` move · `Shift` run · `Space` jump · `E` talk, sit, open, read · `V` first or third person · `M` map · `Esc` menu · mouse wheel zoom

## Run locally
Serve the folder with any static server, for example `python3 -m http.server`, then open http://localhost:8000. Debug options in the URL: `?at=x,y,z,yaw` to start at a spot, `?t=21` for the hour, `?q=low|medium|high` for graphics.

## Disclaimer
Unofficial fan project, not affiliated with Modern Vidya Niketan. The layout is built from photos and memory. All people, shops and brands in the game are fictional.

three.js is MIT licensed (see `vendor/three/LICENSE`).
