// Step 9 of build-place: test a place in the real game, headless, and fail if it is over budget.
//
//   node tools/test/place.mjs <id> [--hq] [--keep-server]
//
// For every spawn and shot in src/places/<id>/place.json it loads the game there and checks:
//   - no JavaScript errors
//   - draw calls and triangles in 8 directions, at Medium (laptop) and Low (phone), against budget.json
//   - the place's data size
//   - walk checks: each "checks" segment in place.json can be walked without hitting a wall
//   - streaming: the place unloads when you go far away and loads again when you come back
// Screenshots go to _refs/<id>/shots/ (--hq for 2x, to send to the user at check-in 2) and a
// report to _refs/<id>/report.json. Exit code 1 if anything fails.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const id = process.argv[2];
const HQ = process.argv.includes('--hq');
if (!id) { console.log('usage: node tools/test/place.mjs <place id> [--hq]'); process.exit(2); }
const readJsJson = f => { const s = fs.readFileSync(f, 'utf8'); return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); };
const reg = readJsJson(path.join(ROOT, 'src/places/index.js')).places;
const man = reg.find(p => p.id === id);
if (!man) { console.log(`no place "${id}" in src/places/index.js: run tools/geo/build_place.py ${id}`); process.exit(2); }
const budgets = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/test/budget.json'), 'utf8'));
const B = { ...budgets.default, ...(budgets.places[id] || {}) };
const out = path.join(ROOT, '_refs', id, 'shots'); fs.mkdirSync(out, { recursive: true });

// a tiny static server for the repo, so no separate server is needed
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { const i = path.join(p, 'index.html'); if (fs.existsSync(i)) { res.writeHead(200, { 'content-type': 'text/html' }); return fs.createReadStream(i).pipe(res); } res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const report = { id, budget: B, checks: [], fails: [] };
const fail = (what, detail) => { report.fails.push({ what, detail }); console.log(`  FAIL ${what}: ${detail}`); };
const ok = (what, detail = '') => console.log(`  ok   ${what}${detail ? ': ' + detail : ''}`);

// data size
const files = ['data.js', 'build.js'].map(f => path.join(ROOT, 'src/places', id, f)).filter(f => fs.existsSync(f));
const kb = Math.round(files.reduce((s, f) => s + fs.statSync(f).size, 0) / 1024);
report.dataKB = kb;
(kb > B.dataKB ? fail : ok)('data size', `${kb} KB (budget ${B.dataKB} KB)`);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const spots = [...Object.entries(man.spawns || {}).map(([n, at]) => ({ name: n, at })), ...(man.shots || [])];
if (!spots.length) fail('spawns', 'place.json has no spawns');

for (const q of ['medium', 'low']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: HQ && q === 'medium' ? 2 : 1 });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));
  const first = spots[0];
  await page.goto(`${base}?auto=1&q=${q}&t=10&at=${first.at.join(',')}`, { waitUntil: 'load' });
  await page.waitForFunction(i => window.game?.player && window.game.world.loaded.has(i), id, { timeout: 240000 });
  const frames = n => page.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  console.log(`\n${man.name} · ${q}`);
  for (const s of spots) {
    await page.evaluate(at => window.game.travelTo(at), s.at);
    await frames(3);
    // look around: 8 directions, worst case counts
    const m = await page.evaluate(async ({ pitch }) => {
      const g = window.game, pl = g.player, res = [];
      for (let k = 0; k < 8; k++) {
        pl.camYaw = k * Math.PI / 4; pl.camPitch = pitch ?? 0.12; pl.camInit = false;
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        res.push([g.renderer.info.render.calls, g.renderer.info.render.triangles]);
      }
      return { calls: Math.max(...res.map(r => r[0])), tris: Math.max(...res.map(r => r[1])) };
    }, { pitch: s.pitch });
    const lim = q === 'low' ? { calls: B.callsLow, tris: B.trisLow } : { calls: B.calls, tris: B.tris };
    const line = `${s.name}: ${m.calls} draw calls, ${Math.round(m.tris / 1000)}k triangles (budget ${lim.calls} / ${Math.round(lim.tris / 1000)}k)`;
    report.checks.push({ q, spot: s.name, ...m });
    (m.calls > lim.calls || m.tris > lim.tris ? fail : ok)(`view ${q}`, line);
    if (q === 'medium') {
      await page.evaluate(({ at, pitch }) => { const pl = window.game.player; pl.camYaw = (at[3] || 0) + Math.PI; pl.camPitch = pitch ?? 0.12; pl.camInit = false; }, { at: s.at, pitch: s.pitch });
      await frames(3);
      await page.screenshot({ path: path.join(out, `${s.name}.png`) });
    }
  }
  if (q === 'medium') {
    // walk checks: straight segments that must be walkable (road to gate, gate to lobby...)
    for (const c of man.checks || []) {
      const r = await page.evaluate(c => {
        const w = window.game.world, [ax, az] = c.from, [bx, bz] = c.to, L = Math.hypot(bx - ax, bz - az);
        let y = Math.max(0, w.heightAt(ax, az, 1));
        for (let d = 0; d <= L; d += 0.25) {
          const x = ax + (bx - ax) * d / L, z = az + (bz - az) * d / L, p = { x, z };
          const h = w.heightAt(x, z, y + 0.62);
          if (h === -Infinity) return { blocked: true, at: [x, z], why: 'step too high or a hole' };
          y = h; w.collide(p, 0.3, y + 0.35, y + 1.7);
          if (Math.hypot(p.x - x, p.z - z) > 0.12) return { blocked: true, at: [+x.toFixed(1), +z.toFixed(1)], why: 'wall in the way' };
        }
        return { blocked: false };
      }, c);
      (r.blocked ? fail : ok)(`walk "${c.name}"`, r.blocked ? `${r.why} at x=${r.at[0]} z=${r.at[1]}` : 'clear');
    }
    // streaming: go far away, it must unload (and its people go); come back, it must load again
    if (!man.core) {
      await page.evaluate(() => window.game.travelTo([-88.3, 0, 2.85, 1.57]));
      const far = man.bounds && Math.hypot((man.bounds[0] + man.bounds[2]) / 2 + 88, (man.bounds[1] + man.bounds[3]) / 2) > (man.load ?? 350) + 300;
      if (far) {
        try {
          await page.waitForFunction(i => !window.game.world.loaded.has(i) && !window.game.people.list.some(n => n.placeId === i), id, { timeout: 120000 });
          ok('unloads when far');
        } catch (e) { fail('unload', 'still loaded after leaving'); }
      }
      await page.evaluate(at => window.game.travelTo(at), first.at);
      await page.waitForFunction(i => window.game.world.loaded.has(i), id, { timeout: 120000 });
      ok('loads again');
    }
    report.colliders = await page.evaluate(i => window.game.world.colliders.filter(c => c.place === i).length, id);
    (report.colliders > B.colliders ? fail : ok)('colliders', `${report.colliders} (budget ${B.colliders})`);
    report.people = await page.evaluate(i => window.game.people.list.filter(n => n.placeId === i).length, id);
    (report.people > B.people ? fail : ok)('people', `${report.people} (budget ${B.people})`);
  }
  if (errs.length) fail(`errors (${q})`, errs.slice(0, 5).join(' | ')); else ok(`no errors (${q})`);
  await page.close();
}
await browser.close(); server.close();
fs.writeFileSync(path.join(ROOT, '_refs', id, 'report.json'), JSON.stringify(report, null, 1));
console.log(`\n${report.fails.length ? 'FAILED: ' + report.fails.length + ' problem(s)' : 'PASSED'} · screenshots in _refs/${id}/shots/ · report _refs/${id}/report.json`);
process.exit(report.fails.length ? 1 : 0);
