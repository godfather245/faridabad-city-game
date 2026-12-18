// Everyone else: seated classes (instanced), walkers, staff, sports games and dialogue.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePerson, randomStudent, randomKid, randomAdult, SKIN, HAIR } from '../models/people.js';
import { HUMANS, bakePose, crowdMaterial, skinTintOf } from '../models/humans.js';
import { rooms, CY, yF, G, NF, GATE, ENTRANCE } from '../map/mvn.js';
import { ROAD } from '../map/surroundings.js';
import { rnd, rr, pick } from '../engine/look.js';

export const LINES = {
  student: [
    'Bhai, kal ka test postpone ho gaya kya?', 'Canteen chal, samose khatam ho jayenge!', 'Yaar ma\'am ne phir se homework de diya.',
    'Bro assembly mein late ho gaye toh scene ho jayega.', 'Physics lab ka record complete hai tera?', 'Chhutti ke baad cricket? Field pe milte hain.',
    'Arre tu naya hai kya? Labs first floor pe hain.', 'Aaj traffic bahut tha, bus 20 minute late aayi.', 'Weekend pe kya plan hai? Crown chalein?',
    'Badminton khelega? Racket hai mere paas.', 'Bhai notes de de, main xerox karwa ke wapas kar dunga.', 'Sir aa rahe hain, chup ho ja!',
    'Pre-boards se pehle syllabus khatam hoga bhi?', 'Maths ka paper bahut lamba tha yaar.', 'Free period hai, library chalein?',
    'Mera ID card ghar reh gaya, guard bhaiya ne roka tha.', 'Lunch mein Maggi kha le, aaj bani hai.', 'Teri handwriting toh doctor wali hai bhai.',
  ],
  teacher: [
    'Beta, corridor mein mat bhaago.', 'Class mein jao, bell lag chuki hai.', 'Where is your ID card?', 'Tie theek karo, aur shirt andar.',
    'Homework kal tak submit karna hai, no excuses.', 'Settle down everyone, open your books to chapter five.', 'Pre-boards are coming. Revise daily, beta.',
  ],
  teaching: [
    'So, Newton\'s second law says F equals m a. Write it down.', 'Who can tell me the answer? Haan, tum bolo.', 'Copy this from the board. I will check notebooks tomorrow.',
    'Silence, please. Back benchers, I can see you.', 'Kal ka homework kisne nahi kiya? Haath upar.',
  ],
  guard: ['Bhaiya ID card dikhao... theek hai, jao.', 'Gate 2:30 baje khulega, abhi bahar nahi ja sakte.', 'Cycle stand ke andar lagao, road pe nahi.', 'Good morning, beta. Jaldi andar jao, assembly shuru hone wali hai.'],
  reception: ['Good morning! Principal ma\'am abhi meeting mein hain.', 'Admission enquiry ke liye counter pe form milega.', 'Lost and found? Haan, blue bottle yahin hai.', 'Please sign the visitor register.'],
  principal: ['Come in, beta. Discipline is the key to success.', 'Board exams are not far. I expect full attendance.', 'Very good. Keep it up, and greet your teachers.'],
  vp: ['Uniform theek se pehno. Tie kahan hai?', 'Late aaye ho? Diary mein note karo.', 'Sports day ki practice kal se shuru hogi.'],
  canteen: ['Samosa ₹15, Maggi ₹40. Kya doon?', 'Cold coffee aaj nahi hai, machine kharab hai.', 'Chhutte do na bhaiya, ₹500 ka nahi hai.'],
  librarian: ['Shh! Library mein baat nahi.', 'Book 7 din mein wapas karni hai, warna fine lagega.', 'Issue register mein naam likho.'],
  coach: ['Bina swimming cap ke pool mein entry nahi!', 'Warm-up karo pehle, phir paani mein.', 'Lane mat badlo, seedha tairo.'],
  sports: ['Pass kar! Idhar khaali hai!', 'Goal! Bhai kya shot tha!', 'Foul hai yaar, haath laga!', 'Next game mein team badlenge.'],
  local: ['Kahan jaana hai? Auto chahiye?', 'Bhaiya sector wali road band hai aaj.', 'Chai pee lo, thand hai.'],
  auto: ['Kahan chaloge? Sector 15, ₹80.', 'Metro station? ₹50 lagenge, meter nahi hai.', 'Baitho bhaiya, jaldi chalo.'],
  resident: ['Namaste beta. Aaj bahut garmi hai.', 'Lift phir se band hai, maintenance wale kab aayenge?', 'RWA ki meeting Sunday ko hai, aana zaroor.', 'Society ka park naya bana hai, achha laga.', 'Doodh wala aaj late aaya.', 'Bachche park mein cricket khel rahe hain, dhyan se.'],
  societyGuard: ['Kis flat mein jaana hai? Register mein entry karo.', 'Visitor ho? Naam aur flat number likho.', 'Delivery wale gate pe hi ruko, resident aa ke le jayenge.', 'Gaadi andar mat lao bina sticker ke.'],
  kid: ['Bhaiya ball phek do!', 'Aao chhupan-chhupai khelein!', 'Mera number hai abhi!'],
  vendor: ['Sabzi le lo! Taaza tamatar, ₹40 kilo.', 'Bhaiya kuch chahiye? Sab milta hai.', 'Doodh, bread, ande. Sab hai.'],
};

const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const FAR_MAX = 240;
// people who can be drawn as a block figure from a distance (not seated, swimming, teaching or otherwise posed)
const FAR_OK = new Set(['loop', 'wander', 'roadwalk', 'path', 'idle', 'chat', 'football', 'bball', 'teach', 'badminton', 'play']);

export class People {
  constructor(world, scene) {
    this.w = world; this.scene = scene;
    this.list = [];
    this.seated = [];
    this.balls = [];
    // how far (walking distance: |dx| + |dz|) people are drawn in full, as the simple body, as a block figure, or not at all
    this.detailDist = 26; this.lodDist = 50; this.visDist = 85;
    this.initFar();
    this.build();
  }
  // Far away people are drawn as cheap block figures (about 180 triangles) in four instanced meshes,
  // instead of a skinned body and hair (about 6,000 triangles, three draw calls each).
  initFar() {
    const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const geos = [
      mergeGeometries([B(0.42, 0.58, 0.24, 0, 1.14, 0), B(0.11, 0.56, 0.13, -0.27, 1.12, 0), B(0.11, 0.56, 0.13, 0.27, 1.12, 0)]),
      new THREE.SphereGeometry(0.115, 8, 6).scale(0.95, 1.1, 1).translate(0, 1.58, 0),
      new THREE.SphereGeometry(0.125, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.62, -0.005),
      mergeGeometries([B(0.16, 0.85, 0.17, -0.1, 0.425, 0), B(0.16, 0.85, 0.17, 0.1, 0.425, 0)]),
    ];
    this.far = { k: 0, meshes: geos.map(g => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), FAR_MAX); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; this.scene.add(m); return m; }) };
  }
  pushFar(n) {
    const F = this.far, i = F.k++, L = n.p.look, sc = L.height / 1.7;
    _m.compose(_p.set(n.x, n.y, n.z), _q.setFromAxisAngle(UP, n.yaw), _s.set(sc, sc, sc));
    if (!n.rgb) { n.rgb = new Float32Array(12); [L.shirt, L.skin, L.hair, L.low].forEach((c, k) => _c.set(c).toArray(n.rgb, k * 3)); }
    for (let k = 0; k < 4; k++) { const m = F.meshes[k]; _m.toArray(m.instanceMatrix.array, i * 16); const a = m.instanceColor.array; a[i * 3] = n.rgb[k * 3]; a[i * 3 + 1] = n.rgb[k * 3 + 1]; a[i * 3 + 2] = n.rgb[k * 3 + 2]; }
    _s.set(1, 1, 1);
  }
  add(person, o) {
    const n = { p: person, x: 0, y: G, z: 0, yaw: 0, speed: 0, mode: 'idle', t: rr(0, 4), talkT: 0, lines: LINES.student, name: 'Student', ...o };
    person.group.position.set(n.x, n.y, n.z); person.group.rotation.y = n.yaw;
    this.scene.add(person.group); this.list.push(n); return n;
  }
  build() {
    const w = this.w;
    this.buildSeated();
    // teachers in classes in session, standing at the board
    for (const r of rooms) if (r.inSession && r.teacherSpot) {
      const t = this.add(randomAdult('teacher'), { x: r.teacherSpot.x, y: r.y, z: r.teacherSpot.z, yaw: r.teacherSpot.yaw, mode: 'teach', lines: LINES.teaching, name: 'Teacher', room: r, school: true });
      t.p.pose = 'teach';
    }
    // corridor walkers on every floor (loop around the gallery)
    for (let n = 0; n < NF; n++) for (let i = 0; i < 11; i++) this.add(randomStudent({ bag: rnd() < 0.4 }), { mode: 'loop', y: yF(n), loopT: rnd(), dir: rnd() < 0.5 ? 1 : -1, speed: rr(1.0, 1.5), school: true, lane: rr(-0.6, 0.6) });
    for (let n = 0; n < NF; n++) for (let i = 0; i < 2; i++) this.add(randomAdult('teacher'), { mode: 'loop', y: yF(n), loopT: rnd(), dir: rnd() < 0.5 ? 1 : -1, speed: 1.0, lines: LINES.teacher, name: 'Teacher', school: true, lane: 0 });
    // chatting groups in corridors
    for (let i = 0; i < 10; i++) {
      const n = Math.floor(rnd() * NF), t = rnd(), c = loopPoint(t, 1.8), y = yF(n);
      for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; const s = this.add(randomStudent({}), { x: c.x + Math.cos(a) * 0.7, z: c.z + Math.sin(a) * 0.7, y, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), mode: 'chat', school: true }); s.p.pose = 'talk'; }
    }
    // courtyard: badminton pairs and wanderers
    this.shuttles = [];
    for (const c of w.courts) {
      const a = this.add(randomStudent({}), { x: c.x, z: c.z - 4.5, yaw: 0, mode: 'badminton', school: true, lines: LINES.sports });
      const b = this.add(randomStudent({}), { x: c.x, z: c.z + 4.5, yaw: Math.PI, mode: 'badminton', school: true, lines: LINES.sports });
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 8), new THREE.MeshLambertMaterial({ color: 0xffffff })); this.scene.add(sh);
      this.shuttles.push({ a, b, sh, t: rnd(), c });
    }
    for (let i = 0; i < 12; i++) this.add(randomStudent({ bag: rnd() < 0.3 }), { mode: 'wander', area: { x0: CY.x0 + 1, x1: CY.x1 - 1, z0: CY.z0 + 1, z1: CY.z1 - 5.5, y: G }, x: rr(CY.x0 + 2, CY.x1 - 2), z: rr(CY.z0 + 2, CY.z1 - 6), speed: rr(0.9, 1.4), school: true });
    // front: students arriving through the gate, parents and the guard
    const av = { x0: GATE.x + 3, x1: -66, z0: ENTRANCE.z - 2.6, z1: ENTRANCE.z + 2.6, y: 0.03 };
    for (let i = 0; i < 12; i++) this.add(randomStudent({ bag: true }), { mode: 'wander', area: av, x: rr(av.x0, av.x1), z: rr(av.z0, av.z1), speed: rr(1, 1.5), school: true });
    const fy = { x0: -52, x1: -36, z0: 0, z1: 7, y: G };
    for (let i = 0; i < 6; i++) this.add(randomStudent({ bag: true }), { mode: 'wander', area: fy, x: rr(fy.x0, fy.x1), z: rr(fy.z0, fy.z1), speed: rr(0.8, 1.2), school: true });
    const hl = { x0: -32, x1: -15, z0: -4, z1: 12, y: G };
    for (let i = 0; i < 8; i++) this.add(randomStudent({ bag: rnd() < 0.5 }), { mode: 'wander', area: hl, x: rr(hl.x0, hl.x1), z: rr(hl.z0, hl.z1), speed: rr(0.8, 1.3), school: true });
    const guard = this.add(randomAdult('guard'), { x: w.guardSpot.x, y: 0.02, z: w.guardSpot.z, yaw: w.guardSpot.yaw, mode: 'idle', lines: LINES.guard, name: 'Guard bhaiya', key: 'guard', always: true });
    this.add(randomAdult('staff'), { x: w.recSpot.x, y: G, z: w.recSpot.z, yaw: w.recSpot.yaw, mode: 'idle', lines: LINES.reception, name: 'Receptionist', key: 'reception', always: true });
    this.add(makePersonPrincipal(), { x: w.principalSpot.x, y: G, z: w.principalSpot.z, yaw: w.principalSpot.yaw, mode: 'sitStill', lines: LINES.principal, name: 'Principal ma\'am', key: 'principal', always: true });
    this.add(randomAdult('teacher'), { x: w.vpSpot.x, y: G, z: w.vpSpot.z, yaw: w.vpSpot.yaw, mode: 'sitStill', lines: LINES.vp, name: 'Vice Principal', key: 'vp', always: true });
    for (const r of rooms) {
      if (r.type === 'canteen' && r.staffSpot) this.add(randomAdult('staff'), { x: r.staffSpot.x, y: r.y, z: r.staffSpot.z, yaw: r.staffSpot.yaw, mode: 'idle', lines: LINES.canteen, name: 'Canteen bhaiya', key: 'canteen', always: true });
      if (r.type === 'library') { const d = r.desks[0]; this.add(randomAdult('teacher'), { x: d.x, y: r.y, z: d.z, yaw: d.yaw, mode: 'sitStill', lines: LINES.librarian, name: 'Librarian', always: true }); }
      if ((r.type === 'staff' || r.type === 'medical' || r.type === 'sports') && r.staffSpot) this.add(randomAdult(r.type === 'sports' ? 'staff' : 'teacher'), { x: r.staffSpot.x, y: r.y, z: r.staffSpot.z, yaw: r.staffSpot.yaw, mode: r.staffSpot.sit ? 'sitStill' : 'idle', lines: r.type === 'sports' ? LINES.sports : LINES.teacher, name: r.type === 'medical' ? 'Nurse' : r.type === 'sports' ? 'Sports sir' : 'Teacher', always: true });
      if (r.type === 'canteen') for (const d of r.desks) if (rnd() < 0.45) this.add(randomStudent({}), { x: d.x, y: r.y, z: d.z, yaw: d.yaw, mode: 'sitStill', school: true, taken: d });
    }
    // football on the field
    const F = w.field;
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), new THREE.MeshLambertMaterial({ color: 0xffffff })); ball.castShadow = true; this.scene.add(ball);
    this.football = { mesh: ball, x: (F.x0 + F.x1) / 2, z: (F.z0 + F.z1) / 2, vx: 0, vz: 0, players: [] };
    for (let i = 0; i < 14; i++) this.football.players.push(this.add(randomStudent({}), { mode: 'football', x: rr(F.x0, F.x1), z: rr(F.z0, F.z1), y: 0, speed: rr(3.2, 4.6), lines: LINES.sports, school: true, team: i % 2 }));
    // basketball
    this.hoopGames = [];
    for (const [i, h] of w.hoops.entries()) if (i % 2 === 0) {
      const bb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshLambertMaterial({ color: 0xd9661f })); this.scene.add(bb);
      const pl = []; for (let k = 0; k < 3; k++) pl.push(this.add(randomStudent({ gender: 'boy' }), { mode: 'bball', x: h.x + rr(-4, 4), z: h.z + h.dirZ * rr(3, 7), y: 0.05, lines: LINES.sports, school: true, speed: 2.5 }));
      this.hoopGames.push({ hoop: h, ball: bb, pl, t: 0, holder: 0, phase: 'dribble' });
    }
    // volleyball and assembly-ground wanderers
    if (w.vball) for (let i = 0; i < 6; i++) this.add(randomStudent({}), { mode: 'play', x: rr(w.vball.x0 + 2, w.vball.x1 - 2), z: i % 2 ? rr(-108, -102) : rr(-98, -92), y: 0.03, yaw: i % 2 ? 0 : Math.PI, lines: LINES.sports, school: true });
    const A = w.assembly; for (let i = 0; i < 10; i++) this.add(randomStudent({}), { mode: 'wander', area: { ...A, y: 0.03 }, x: rr(A.x0, A.x1), z: rr(A.z0, A.z1), speed: rr(0.9, 1.3), school: true });
    // swimmers and coach
    const P = w.pool;
    for (let i = 0; i < 5; i++) { const z = P.z0 + (P.z1 - P.z0) * (i + 0.5) / 6; this.add(makePerson({ gender: rnd() < .5 ? 'girl' : 'boy', style: 'swim', shirt: 0x1d2a5a, pants: 0x1d2a5a, cap: pick([0xe53935, 0x1e88e5, 0xfdd835, 0x43a047]) }), { mode: 'swim', x: rr(P.x0 + 2, P.x1 - 2), z, y: P.y - 0.2, dir: rnd() < .5 ? 1 : -1, speed: rr(0.9, 1.4), lines: ['Glug... paani thanda hai!', 'Race karega? Ek lap?'], name: 'Swimmer', school: true }); }
    this.add(randomAdult('staff'), { x: P.x1 + 1.5, y: 0.3, z: (P.z0 + P.z1) / 2, yaw: -Math.PI / 2, mode: 'idle', lines: LINES.coach, name: 'Swimming coach', always: true });
    // junior kids at the play area
    const J = w.playArea; for (let i = 0; i < 10; i++) this.add(randomStudent({ scale: 0.7 }), { mode: 'wander', area: { ...J, y: 0.06 }, x: rr(J.x0, J.x1), z: rr(J.z0, J.z1), speed: rr(1.4, 2.6), lines: ['Didi/Bhaiya, jhoola do na!', 'Mera number hai abhi!'], name: 'Junior kid', school: true });
    // outside: chai wala, auto drivers waiting at the gate, people walking along Surajkund Road
    const cs = w.chaiSpot; if (cs) this.add(randomAdult('staff'), { x: cs.x, y: 0.1, z: cs.z, yaw: Math.atan2(-cs.x + GATE.x, -cs.z + GATE.z), mode: 'idle', lines: ['Ek cutting chai? Garam hai bilkul.', 'Bun maska bhi hai, ₹20.', 'MVN ke bachche roz aate hain yahan.'], name: 'Chai wala', always: true });
    for (const a of (w.autoStand || [])) { const o = ROAD.at(ROAD.project(a.x, a.z).s); this.add(randomAdult('local'), { x: a.x + o.lx * 1.8, y: 0.1, z: a.z + o.lz * 1.8, yaw: Math.atan2(-o.lx, -o.lz), mode: 'idle', lines: LINES.auto, name: 'Auto driver', always: true }); }
    for (let i = 0; i < 16; i++) this.add(i % 3 ? randomAdult('local') : randomStudent({ bag: true }), { mode: 'roadwalk', s: ROAD.gateS + rr(-160, 160), d: (i % 2 ? 1 : -1) * (ROAD.half + 1.5 + rr(-0.5, 0.5)), dir: rnd() < 0.5 ? 1 : -1, speed: rr(0.9, 1.4), y: 0.1, lines: i % 3 ? LINES.local : LINES.student, name: i % 3 ? 'Local' : 'Student', always: true });
    const gt = { x0: GATE.x + 2, x1: GATE.x + 10, z0: GATE.z - 4, z1: GATE.z + 4, y: 0.03 };
    for (let i = 0; i < 4; i++) this.add(randomStudent({ bag: true }), { mode: 'wander', area: gt, x: rr(gt.x0, gt.x1), z: rr(gt.z0, gt.z1), speed: rr(1, 1.4), school: true });
  }
  buildSeated() {
    // classes in session: instanced seated students (torso, head, hair, legs)
    const seats = [];
    for (const r of rooms) {
      r.inSession = false;
      if (r.type === 'class' && rnd() < 0.62) { r.inSession = true; for (const d of r.desks) if (rnd() < 0.88) seats.push(d); else d.free = true; }
      else if (r.desks) for (const d of r.desks) { if ((r.type === 'library' || r.type === 'laptop' || r.type === 'computer') && rnd() < 0.3) seats.push(d); else d.free = true; }
    }
    this.seatList = seats;
    const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const torso = mergeGeometries([B(0.42, 0.58, 0.24, 0, 0.82, -0.02), B(0.12, 0.42, 0.13, -0.27, 0.86, 0.12).rotateX(0), B(0.12, 0.42, 0.13, 0.27, 0.86, 0.12)]);
    const head = new THREE.SphereGeometry(0.14, 8, 6).scale(0.95, 1.08, 1).translate(0, 1.32, -0.02);
    const hair = new THREE.SphereGeometry(0.15, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.36, -0.03);
    const legs = mergeGeometries([B(0.15, 0.15, 0.5, -0.1, 0.5, 0.2), B(0.15, 0.15, 0.5, 0.1, 0.5, 0.2), B(0.15, 0.45, 0.15, -0.1, 0.25, 0.45), B(0.15, 0.45, 0.15, 0.1, 0.25, 0.45)]);
    // per room: cheap block figures from a distance, real (baked, instanced) students when you are in or at the door
    const byRoom = new Map();
    for (const d of seats) { const r = d.room || this.roomAt(d.x, d.y, d.z); if (!byRoom.has(r)) byRoom.set(r, []); byRoom.get(r).push(d); }
    this.roomCrowds = [];
    const col = new THREE.Color(), H = HUMANS;
    const variants = H ? [
      { girl: false, hair: 'simpleparted' }, { girl: false, hair: 'buzzed' }, { girl: true, hair: 'long', skirt: 1 }, { girl: true, hair: 'buns', skirt: 1 },
    ].map(v => { const b = bakePose(v.girl ? 'girl' : 'boy', 'sit', 0.6, v.hair, v.skirt, true); return { ...v, ...b, mat: crowdMaterial(b.skinTex), pelvis: (v.girl ? H.female : H.male).sitPelvis }; }) : [];
    for (const [r, list] of byRoom) {
      if (!r) continue;
      const far = [torso, head, hair, legs].map(g => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), list.length); m.castShadow = false; m.visible = false; return m; });
      list.forEach((d, i) => {
        _m.compose(_p.set(d.x, d.y + (d.stool ? 0.2 : d.chair ? 0.02 : 0), d.z), _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.yaw), _s);
        for (const pm of far) pm.setMatrixAt(i, _m);
        d.look = { shirt: pick([0xf4f1ea, 0xeadcc8, 0xf4f1ea]), skin: pick(SKIN), hair: pick(HAIR), v: Math.floor(rnd() * variants.length) };
        far[0].setColorAt(i, col.set(d.look.shirt)); far[1].setColorAt(i, col.set(d.look.skin)); far[2].setColorAt(i, col.set(d.look.hair)); far[3].setColorAt(i, col.set(0x5a3626));
      });
      for (const pm of far) { pm.computeBoundingSphere(); this.scene.add(pm); }
      const near = [];
      variants.forEach((v, vi) => {
        const mine = list.filter(d => d.look.v === vi); if (!mine.length) return;
        const g = new THREE.BufferGeometry();
        for (const k of Object.keys(v.geometry.attributes)) g.setAttribute(k, v.geometry.attributes[k]);
        g.setIndex(v.geometry.index);
        const A = n => new Float32Array(n * 3), sk = A(mine.length), sh = A(mine.length), lo = A(mine.length), ca = A(mine.length), ha = A(mine.length);
        const im = new THREE.InstancedMesh(g, v.mat, mine.length); im.castShadow = false; im.visible = false;
        const sc = (v.girl ? 1.6 : 1.71) / v.height;
        mine.forEach((d, i) => {
          _m.compose(_p.set(d.x, d.y + (d.stool ? 0.2 : 0) + 0.52 - v.pelvis * sc, d.z), _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.yaw), new THREE.Vector3(sc, sc, sc));
          im.setMatrixAt(i, _m);
          skinTintOf(d.look.skin).toArray(sk, i * 3); col.set(d.look.shirt).toArray(sh, i * 3); col.set(0x5a3626).toArray(lo, i * 3);
          if (v.skirt) ca.fill(-1, i * 3, i * 3 + 3); else col.set(0x5a3626).toArray(ca, i * 3);
          col.set(d.look.hair).toArray(ha, i * 3);
        });
        for (const [k, arr] of [['iSkin', sk], ['iShirt', sh], ['iLow', lo], ['iCalf', ca], ['iHair', ha]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(arr, 3));
        im.computeBoundingSphere(); this.scene.add(im); near.push(im);
      });
      this.roomCrowds.push({ r, far, near, cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2, state: -1 });
    }
    // free seats become things the player can sit on
    for (const r of rooms) if (r.desks) for (const d of r.desks) if (d.free) this.w.item({ x: d.x, y: d.y + 0.6, z: d.z, r: 0.9, label: 'Sit down', kind: 'sit', seat: { x: d.x, y: d.y + (d.stool ? 0.2 : 0), z: d.z, yaw: d.yaw } });
  }
  setSchoolHours(on) {
    for (const c of this.roomCrowds) c.state = -1;
    for (const n of this.list) if (n.school && !n.always) { n.off = !on; if (!on) n.p.group.visible = false; }
    for (const s of this.shuttles) s.sh.visible = on;
    this.football.mesh.visible = on;
    this.schoolOn = on;
  }
  nearest(x, y, z, r) {
    let best = null, bd = r;
    for (const n of this.list) {
      if (n.off || !n.active || Math.abs(n.y - y) > 2) continue;
      const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  talk(n, px, pz) {
    n.talkT = 4.5; n.faceYaw = Math.atan2(px - n.x, pz - n.z);
    return pick(n.lines);
  }
  // people of a streamed place. specs (from place.json "people" and the builder):
  //   {kind: 'guard'|'vendor', at: [x, z, yaw], name?, lines?}
  //   {kind: 'resident'|'kid'|'maid'|'walker', area: [x0, z0, x1, z1], n, y?}
  //   {kind: 'walker'|'resident', path: [[x, z], ...], n}       walk up and down a path
  //   {kind: 'student', ...}  a school student in uniform with a bag: only for schools and school gates
  // Everyone else is an adult in everyday clothes, or a kid in everyday clothes; never a student.
  addPlace(id, specs) {
    for (const sp of specs) {
      const y = sp.y ?? 0.03, lines = sp.lines || LINES[{ guard: 'societyGuard', kid: 'kid', vendor: 'vendor', student: 'student' }[sp.kind] || 'resident'];
      const who = () => sp.kind === 'student' ? randomStudent({ bag: sp.bag ?? true }) : sp.kind === 'kid' ? randomKid() : sp.kind === 'guard' ? randomAdult('guard') : sp.kind === 'maid' ? randomAdult('local', 'girl') : randomAdult('local');
      const name = sp.name || { guard: 'Guard bhaiya', kid: 'Kid', vendor: 'Vendor', maid: 'Didi', student: 'Student' }[sp.kind] || 'Resident';
      if (sp.at) { this.add(who(), { x: sp.at[0], y, z: sp.at[1], yaw: sp.at[2] || 0, mode: 'idle', lines, name, always: true, placeId: id }); continue; }
      for (let i = 0; i < (sp.n || 1); i++) {
        if (sp.path) {
          const pts = sp.path, L = []; let acc = 0; for (let k = 0; k < pts.length; k++) { if (k) acc += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); L.push(acc); }
          this.add(who(), { mode: 'path', pts, L, s: rnd() * acc, dir: rnd() < 0.5 ? 1 : -1, off: rr(-0.8, 0.8), speed: rr(0.9, 1.4), y, lines, name, always: true, placeId: id });
        } else {
          const [x0, z0, x1, z1] = sp.area, area = { x0, z0, x1, z1, y };
          this.add(who(), { mode: 'wander', area, x: rr(x0, x1), z: rr(z0, z1), speed: sp.kind === 'kid' ? rr(1.4, 2.4) : rr(0.8, 1.3), lines, name, always: true, placeId: id });
        }
      }
    }
  }
  removePlace(id) {
    for (const n of this.list) if (n.placeId === id) {
      this.scene.remove(n.p.group); n.p.dispose?.();
      // per-person materials (skin and clothes colours); geometry and textures are shared
      n.p.group.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
    }
    this.list = this.list.filter(n => n.placeId !== id);
  }
  roomAt(x, y, z) { return rooms.find(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && Math.abs(y - r.y) < 1.5); }
  updateCrowds(px, py, pz) {
    for (const c of this.roomCrowds) {
      const r = c.r, dy = Math.abs(py - r.y);
      const inside = this.schoolOn !== false && dy < 2.6 && px > r.x0 - 4 && px < r.x1 + 4 && pz > r.z0 - 4 && pz < r.z1 + 4;
      const st = this.schoolOn === false ? 0 : inside && c.near.length ? 2 : (dy < 5.5 && Math.abs(c.cx - px) + Math.abs(c.cz - pz) < 70) ? 1 : 0;
      if (st === c.state) continue; c.state = st;
      for (const m of c.far) m.visible = st === 1;
      for (const m of c.near) m.visible = st === 2;
    }
  }
  update(dt, t, player) {
    const px = player.pos.x, pz = player.pos.z, py = player.pos.y;
    this.updateCrowds(px, py, pz);
    this.far.k = 0;
    for (const n of this.list) {
      if (n.off) continue;
      const dist = Math.abs(n.x - px) + Math.abs(n.z - pz), dy = Math.abs(n.y - py);
      // draw only people near the player (and on nearby floors); n.active = close enough to matter in the game
      const vis = n.active = dist < this.visDist && !(dy > 6 && dist > 20);
      // 3 full body, 2 simple body, 1 block figure, 0 not drawn
      let tier = !vis ? 0 : dist < this.detailDist ? 3 : (dist < this.lodDist || n.talkT > 0 || !n.p.look || !FAR_OK.has(n.mode) || this.far.k >= FAR_MAX) ? 2 : 1;
      n.p.group.visible = tier >= 2;
      if (tier >= 2 && n.p.detail) n.p.detail(tier === 3);
      const sh = tier >= 2 && dist < 40;
      if (sh !== n.sh) { n.sh = sh; n.p.group.traverse(o => { if (o.isMesh) o.castShadow = sh; }); }
      const far = tier < 2 || dist > 60;
      if (n.talkT > 0 && (n.mode !== 'scripted' || n.kind === 'date')) {
        n.talkT -= dt;
        if (n.mode !== 'sitStill' && n.mode !== 'swim') { n.yaw = lerpA(n.yaw, n.faceYaw, Math.min(1, dt * 6)); n.p.pose = 'talk'; n.p.animate(dt, 0); }
        else n.p.animate(dt, 0);
        this.apply(n); continue;
      }
      switch (n.mode) {
        case 'loop': {
          const per = 2 * ((CY.x1 - CY.x0) + (CY.z1 - CY.z0) + 12);
          n.loopT = (n.loopT + n.dir * n.speed * dt / per + 1) % 1;
          // avoid walking through the player
          const c = loopPoint(n.loopT, 1.5 + n.lane);
          if (Math.hypot(c.x - px, c.z - pz) < 0.9 && Math.abs(py - n.y) < 1.5) { n.loopT = (n.loopT - n.dir * n.speed * dt / per + 1) % 1; n.p.pose = 'stand'; if (!far) n.p.animate(dt, 0); break; }
          const nx = c.x, nz = c.z; n.yaw = lerpA(n.yaw, Math.atan2(nx - n.x, nz - n.z), Math.min(1, dt * 8)); n.x = nx; n.z = nz;
          n.p.pose = 'walk'; if (!far) n.p.animate(dt, n.speed); break;
        }
        case 'wander': case 'football': case 'bball': {
          if (n.mode === 'wander') {
            if (!n.tx || Math.hypot(n.tx - n.x, n.tz - n.z) < 0.4) { n.wait = rr(0, 3); n.tx = rr(n.area.x0, n.area.x1); n.tz = rr(n.area.z0, n.area.z1); }
            if (n.wait > 0) { n.wait -= dt; n.p.pose = 'stand'; if (!far) n.p.animate(dt, 0); break; }
          }
          const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz);
          if (d > 0.3) {
            let sp = n.speed * (n.mode === 'football' ? Math.min(1, d / 3 + 0.2) : 1);
            if (Math.hypot(px - n.x, pz - n.z) < 0.9 && Math.abs(py - n.y) < 1.5) sp = 0;
            n.x += dx / d * sp * dt; n.z += dz / d * sp * dt; n.yaw = lerpA(n.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
            n.p.pose = 'walk'; if (!far) n.p.animate(dt, sp);
          } else { n.p.pose = 'stand'; if (!far) n.p.animate(dt, 0); }
          if (n.area) n.y = n.area.y;
          break;
        }
        case 'swim': {
          const P = this.w.pool; n.x += n.dir * n.speed * dt; if (n.x > P.x1 - 1) n.dir = -1; if (n.x < P.x0 + 1) n.dir = 1;
          n.yaw = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2; n.p.pose = 'swim'; if (!far) n.p.animate(dt, 1); break;
        }
        case 'roadwalk': {
          n.s += n.dir * n.speed * dt; if (Math.abs(n.s - ROAD.gateS) > 170) n.dir = -Math.sign(n.s - ROAD.gateS);
          const o = ROAD.at(n.s); const nx = o.x + o.lx * n.d, nz = o.z + o.lz * n.d;
          n.yaw = Math.atan2(o.tx * n.dir, o.tz * n.dir); n.x = nx; n.z = nz; n.p.pose = 'walk'; if (!far) n.p.animate(dt, n.speed); break;
        }
        case 'path': {
          const pts = n.pts, L = n.L, tot = L[L.length - 1];
          n.s += n.dir * n.speed * dt; if (n.s > tot) { n.s = tot; n.dir = -1; } if (n.s < 0) { n.s = 0; n.dir = 1; }
          let k = 1; while (k < L.length - 1 && L[k] < n.s) k++;
          const a = pts[k - 1], b = pts[k], seg = (L[k] - L[k - 1]) || 1, u = (n.s - L[k - 1]) / seg;
          const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
          const nx = a[0] + (b[0] - a[0]) * u + tz * n.off * n.dir, nz = a[1] + (b[1] - a[1]) * u - tx * n.off * n.dir;
          if (Math.hypot(nx - px, nz - pz) < 0.9 && Math.abs(py - n.y) < 1.5) { n.s -= n.dir * n.speed * dt; n.p.pose = 'stand'; if (!far) n.p.animate(dt, 0); break; }
          n.yaw = Math.atan2(tx * n.dir, tz * n.dir); n.x = nx; n.z = nz; n.p.pose = 'walk'; if (!far) n.p.animate(dt, n.speed); break;
        }
        case 'scripted': n.st += dt; n.script(n, dt, far); break;
        case 'sitStill': n.p.pose = 'sit'; if (!far) n.p.animate(dt, 0); break;
        case 'teach': n.p.pose = 'teach'; if (!far) n.p.animate(dt, 0); n.yaw = n.room.teacherSpot.yaw + Math.sin(t * 0.4 + n.x) * 0.5; break;
        case 'chat': n.p.pose = Math.sin(t * 0.7 + n.x * 3) > 0.3 ? 'talk' : 'stand'; if (!far) n.p.animate(dt, 0); break;
        case 'play': n.p.pose = 'play'; if (!far) n.p.animate(dt, 0); break;
        case 'badminton': if (!far) n.p.animate(dt, 0); break;
        default: n.p.pose = 'stand'; if (!far) n.p.animate(dt, 0);
      }
      this.apply(n);
      if (tier === 1) this.pushFar(n);
    }
    for (const m of this.far.meshes) { m.count = this.far.k; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    this.updateGames(dt, t);
  }
  apply(n) { n.p.group.position.set(n.x, n.y, n.z); n.p.group.rotation.y = n.yaw; }
  updateGames(dt, t) {
    // badminton: shuttle arcs between the pair; hitter swings
    for (const s of this.shuttles) {
      s.t += dt * 0.55; const k = s.t % 2, fwd = k < 1, u = fwd ? k : k - 1;
      const A = fwd ? s.a : s.b, Bp = fwd ? s.b : s.a;
      const x = A.x + (Bp.x - A.x) * u, z = A.z + (Bp.z - A.z) * u, y = G + 2.0 + Math.sin(u * Math.PI) * 3.2;
      s.sh.position.set(x, y, z); s.sh.rotation.x = fwd ? Math.PI / 2 : -Math.PI / 2;
      A.p.pose = u < 0.15 ? 'play' : 'stand'; Bp.p.pose = u > 0.85 ? 'play' : 'stand';
      A.x += (s.c.x + Math.sin(t * 0.8 + A.z) * 1.5 - A.x) * dt; Bp.x += (s.c.x + Math.sin(t * 0.7 + Bp.z) * 1.5 - Bp.x) * dt;
      s.sh.visible = !A.off;
    }
    // football: players chase, nearest kicks
    const fb = this.football, F = this.w.field;
    if (fb && !fb.players[0].off) {
      fb.x += fb.vx * dt; fb.z += fb.vz * dt; const fr = Math.exp(-dt * 0.9); fb.vx *= fr; fb.vz *= fr;
      if (fb.x < F.x0 || fb.x > F.x1) { fb.vx *= -0.6; fb.x = Math.max(F.x0, Math.min(F.x1, fb.x)); }
      if (fb.z < F.z0 || fb.z > F.z1) { fb.vz *= -0.6; fb.z = Math.max(F.z0, Math.min(F.z1, fb.z)); }
      let near = null, nd = 1e9;
      fb.players.forEach((p, i) => {
        const off = i % 7 === 0 ? 0 : 6 + (i % 4) * 3;
        const ang = i * 1.7;
        p.tx = fb.x + Math.cos(ang) * off * (i % 7 === 0 ? 0 : 1); p.tz = fb.z + Math.sin(ang) * off;
        p.tx = Math.max(F.x0, Math.min(F.x1, p.tx)); p.tz = Math.max(F.z0, Math.min(F.z1, p.tz));
        const d = Math.hypot(p.x - fb.x, p.z - fb.z); if (d < nd) { nd = d; near = p; }
      });
      if (near) { near.tx = fb.x; near.tz = fb.z; }
      if (near && nd < 0.6) { const gx = F.axis === 'z' ? (F.x0 + F.x1) / 2 + rr(-8, 8) : (near.team ? F.x0 : F.x1), gz = F.axis === 'z' ? (near.team ? F.z0 : F.z1) : rr(-20, 20) + (F.z0 + F.z1) / 2; const a = Math.atan2(gz - fb.z, gx - fb.x); const sp = rr(7, 14); fb.vx = Math.cos(a) * sp; fb.vz = Math.sin(a) * sp; }
      const spd = Math.hypot(fb.vx, fb.vz);
      fb.mesh.position.set(fb.x, 0.11 + Math.abs(Math.sin(t * 6)) * Math.min(0.3, spd * 0.02), fb.z); fb.mesh.rotation.x += fb.vz * dt * 4; fb.mesh.rotation.z -= fb.vx * dt * 4;
    }
    // basketball: dribble, pass, shoot
    for (const g of this.hoopGames) {
      if (g.pl[0].off) { g.ball.visible = false; continue; }
      g.ball.visible = true; g.t += dt;
      const h = g.pl[g.holder];
      g.pl.forEach((p, i) => { if (!p.tx || rnd() < dt * 0.3) { p.tx = g.hoop.x + rr(-5, 5); p.tz = g.hoop.z + g.hoop.dirZ * rr(2, 8); } });
      if (g.phase === 'dribble') {
        g.ball.position.set(h.x + Math.sin(h.yaw) * 0.4, 0.15 + Math.abs(Math.sin(g.t * 7)) * 0.8, h.z + Math.cos(h.yaw) * 0.4);
        if (g.t > 3) { g.phase = 'shoot'; g.t = 0; g.from = g.ball.position.clone(); }
      } else {
        const u = Math.min(1, g.t / 1.1), to = new THREE.Vector3(g.hoop.x, 3.1, g.hoop.z);
        g.ball.position.lerpVectors(g.from, to, u); g.ball.position.y += Math.sin(u * Math.PI) * 2.2;
        if (u >= 1) { g.phase = 'dribble'; g.t = 0; g.holder = (g.holder + 1) % g.pl.length; }
      }
    }
  }
}

function makePersonPrincipal() { return makePerson({ gender: 'girl', style: 'saree', shirt: 0x7a1f2b, accent: 0xd4a73a, pants: 0x2d3748, long: true, glasses: true }); }

// point on the gallery loop (rectangle around the courtyard), t in [0,1)
export function loopPoint(t, inset) {
  const x0 = CY.x0 - inset, x1 = CY.x1 + inset, z0 = CY.z0 - inset, z1 = CY.z1 + inset;
  const W = x1 - x0, H = z1 - z0, P = 2 * (W + H); let d = t * P;
  if (d < W) return { x: x0 + d, z: z1 }; d -= W;
  if (d < H) return { x: x1, z: z1 - d }; d -= H;
  if (d < W) return { x: x1 - d, z: z0 }; d -= W;
  return { x: x0, z: z0 + d };
}
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
