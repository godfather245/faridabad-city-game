// School life: fights, teachers acting like cops (stars and chases), the XI-B timetable with attendance
// and bunks, asking someone out, dancing and waving. Hooks into the NPC loop through the 'scripted' mode.
import { rooms, GATE } from '../map/mvn.js';
import { rnd, rr, pick } from '../engine/look.js';

const BOYS = ['Aarav', 'Vivaan', 'Kabir', 'Arjun', 'Rohan', 'Ishaan', 'Kartik', 'Dev', 'Yash', 'Aryan', 'Harsh', 'Nikhil', 'Pranav', 'Sahil', 'Varun', 'Rahul', 'Tanmay', 'Lakshay', 'Manav', 'Raghav', 'Siddharth', 'Gaurav', 'Parth', 'Ayush'];
const GIRLS = ['Ananya', 'Diya', 'Saanvi', 'Ishita', 'Riya', 'Kavya', 'Myra', 'Tanya', 'Simran', 'Nandini', 'Aditi', 'Khushi', 'Pooja', 'Sneha', 'Mehak', 'Navya', 'Shreya', 'Jhanvi', 'Ritika', 'Avni', 'Muskan', 'Palak', 'Tanvi', 'Vanshika'];
const SECTIONS = ['IX-A', 'IX-C', 'X-B', 'X-D', 'XI-A', 'XI-B', 'XI-C', 'XII-A', 'XII-B', 'XII-D'];

const SAY = {
  hitBack: ['Abe! Tu gaya aaj!', 'Kya kar raha hai bhai? Ruk!', 'Oye! Hath kaise uthaya?', 'Chal phir, aaja!'],
  flee: ['Sir! Ye maar raha hai!', 'Pagal hai kya?!', 'Ma\'am ko bataungi!', 'Bachaooo!'],
  crowd: ['Ladai! Ladai!', 'Maar! Maar!', 'Video bana, video bana!', 'Oye hoye, scene ho gaya!', 'Sir aa jayenge, jaldi khatam karo!'],
  ko: ['...', 'Uff... sar ghoom raha hai.', 'Mummy...'],
  giveUp: ['Agli baar dekh lunga!', 'Chhod, tere layak nahi hai.', 'Break mein milta hoon.'],
  spot: ['Ruko! Kahan bhaag rahe ho?', 'Principal office chalo, abhi!', 'Ladai? School mein? Ruko wahin!', 'Tumhari diary mein note hoga!', 'Pakdo isko!'],
  lost: ['Kahan gaya ye bachcha...', 'Bhaag gaya. Kal dekhenge.', 'Hmm. Koi baat nahi, CCTV hai.'],
  bunkWarn: ['Kaunsi class ho? Period chal raha hai, andar jao!', 'Free period nahi hai. Class mein chalo.', 'Corridor mein kya kar rahe ho? Class kahan hai?'],
  bunkCaught: ['Phir se bahar? Bunk kar rahe ho! Chalo mere saath.', 'Bunk? Principal ma\'am se milwata hoon.'],
  run: ['Beta, corridor mein mat bhaago.', 'Dheere! Gir jaoge.'],
  gate: ['Gate se bahar? School time mein bilkul nahi!', 'Ruko! Gate pass kahan hai?'],
  yes: ['Haan... okay! 😊 Recess mein canteen chalein?', 'Sach mein? Haan, chalo!', 'Finally poocha! Haan.', 'Okay, but tu treat dega. Deal?'],
  no: ['Bhai, tu mera bhai hai. 🙏', 'Sorry yaar, abhi padhai pe focus hai.', 'LOL. No.', 'Pehle ID card toh theek se pehen ke aao.', 'Mere boards hain. Bye.', 'Tum mujhe jaante bhi ho?'],
  again: ['Ek baar bol diya na. 🙄', 'Phir se? Bas karo.'],
  ooh: ['Oooooh! 😏', 'Kya baat hai!', 'Hayeee!'],
  laughAt: ['😂😂 Reject ho gaya!', 'Bechara! 😂', 'Haha, kya scene hai!'],
  date: ['Canteen ka samosa best hai na?', 'Tu theek hai na? Aaj thoda alag lag raha hai.', 'Boards ke baad kya plan hai?', 'Haha, tu pagal hai.', 'Mujhe library jaana tha... chal baad mein.'],
  danceJoin: ['Oye, chal main bhi!', 'Naacho! 🕺', 'Kya moves hain!'],
  danceTeacher: ['Ye school hai, disco nahi!', 'Annual function mein naachna. Abhi class jao.'],
  wave: ['Hi!', 'Hello! 👋', 'Kya haal?', 'Yo!'],
  principal: [
    ['Ladai? MVN mein? Kal parents ko lekar aana.', 'Tumhari diary mein remark likh diya hai. Ab jao, aur dhyan rakhna.'],
    ['Bunk karke ghoom rahe the? Detention mein baitho ek ghante.', 'Is baar chhod rahi hoon. Agli baar suspension.'],
  ],
  nurse: ['Kya hua beta? Ladai ki? Lo, paani piyo aur thoda aaram karo.', 'Chot lagi hai. Ice pack rakho. Aur ladai mat karna!'],
};

// XI-B timetable (Monday to Saturday); assembly first, recess after period 4
const SLOTS = [[7.83, 8.5, 'Assembly'], [8.5, 9.25, 2], [9.25, 10.0, 3], [10.0, 10.75, 4], [10.75, 11.25, 'Recess'], [11.25, 12.0, 5], [12.0, 12.75, 6], [12.75, 13.5, 7], [13.5, 14.5, 8]];
const TT = [
  ['Physics', 'Maths', 'English', 'Chemistry', 'Computer Science', 'Hindi', 'Games'],
  ['Maths', 'Chemistry', 'Physics', 'English', 'Physics Lab', 'Computer Science', 'Maths'],
  ['English', 'Physics', 'Maths', 'Chemistry Lab', 'Hindi', 'Games', 'Library'],
  ['Chemistry', 'Maths', 'Computer Science', 'Physics', 'English', 'Maths', 'Hindi'],
  ['Maths', 'English', 'Physics', 'Chemistry', 'Computer Lab', 'Computer Science', 'Games'],
  ['Physics', 'Chemistry', 'Maths', 'Art', 'English', 'Music', 'Club activity'],
];
const AUTH = /Teacher|Principal|Vice Principal|Guard|Sports sir|Librarian|Nurse/;
const CHASER = /Teacher|Vice Principal|Guard|Sports sir/;

export class Life {
  constructor({ world, people, player, ui, audio, state, scene }) {
    Object.assign(this, { w: world, people, player, ui, audio, state, scene });
    this.heat = 0; this.lastSeen = -99; this.chasers = new Set(); this.t = 0;
    this.stats = { attended: 0, bunked: 0, fights: 0, kos: 0, caught: 0, dates: 0, rejections: 0, respect: 0 };
    this.slot = null; this.presentT = 0; this.warned = 0; this.fight = null; this.crowd = new Set(); this.date = null;
    player.hp = 100; player.hurtT = 9;
    this.myClass = rooms.find(r => r.name === 'XI-B' && r.n === 1) || rooms.find(r => r.name === 'XI-B');
    // give everyone a name and a section
    for (const n of people.list) {
      if (n.name === 'Student') { const girl = n.p.gender === 'girl'; n.first = pick(girl ? GIRLS : BOYS); n.name = n.first; n.section = pick(SECTIONS); }
      n.hp = 100;
    }
    this.el = { stars: document.getElementById('stars'), hp: document.getElementById('hp'), period: document.getElementById('period'), banner: document.getElementById('banner'), stats: document.getElementById('stats') };
  }

  // ---------------------------------------------------------------- helpers
  get stars() { return Math.ceil(this.heat - 0.001); }
  banner(text, sub = '', dur = 2.2) {
    const b = this.el.banner; b.innerHTML = ''; b.append(text); if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); }
    b.classList.add('on'); clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.remove('on'), dur * 1000);
  }
  dist(n) { const p = this.player.pos; return Math.hypot(n.x - p.x, n.z - p.z); }
  sameFloor(n) { return Math.abs(n.y - this.player.pos.y) < 2.4; }
  los(n) {
    const p = this.player.pos, dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz), steps = Math.floor(d / 0.8);
    for (let i = 1; i < steps; i++) { const k = i / steps; if (this.w.blocked(n.x + dx * k, n.y + 1.45, n.z + dz * k, 0)) return false; }
    return true;
  }
  sees(n, range = 18) {
    if (n.off || n.ko || !this.sameFloor(n)) return false;
    const d = this.dist(n); if (d > range) return false;
    const p = this.player.pos, fx = Math.sin(n.yaw), fz = Math.cos(n.yaw), dot = ((p.x - n.x) * fx + (p.z - n.z) * fz) / (d || 1);
    if (d > 4 && dot < 0.15 && n.mode !== 'scripted') return false;
    return this.los(n);
  }
  authorities() { return this.people.list.filter(n => AUTH.test(n.name) && !n.off); }
  witness(range) { let best = null, bd = 1e9; for (const n of this.authorities()) if (this.sees(n, range)) { const d = this.dist(n); if (d < bd) { bd = d; best = n; } } return best; }
  nearStudents(x, z, y, r) { return this.people.list.filter(n => n.first && !n.off && !n.ko && Math.abs(n.y - y) < 2 && Math.hypot(n.x - x, n.z - z) < r && n.mode !== 'sitStill' && n.mode !== 'swim'); }
  respect(d) { this.stats.respect += d; }

  // take over an NPC with a script; remember where it belongs
  script(n, kind, fn) {
    if (!n.home) n.home = { mode: n.mode, x: n.x, y: n.y, z: n.z, yaw: n.yaw };
    n.mode = 'scripted'; n.kind = kind; n.script = fn; n.st = 0; n.talkT = 0;
  }
  release(n, walkBack = true) {
    if (!n.home) return;
    const h = n.home;
    if (walkBack && Math.hypot(n.x - h.x, n.z - h.z) > 1.5 && Math.abs(n.y - h.y) < 1) { this.script(n, 'return', (n, dt) => this.walkTo(n, h.x, h.z, 1.4, dt) || n.st > 12 ? this.restore(n) : 0); return; }
    this.restore(n);
  }
  restore(n) { const h = n.home; if (!h) return; Object.assign(n, { x: h.x, y: h.y, z: h.z, yaw: h.yaw, mode: h.mode }); n.home = null; n.kind = null; n.script = null; n.p.pose = 'stand'; }
  // steer towards a point with wall sliding; returns true when there
  walkTo(n, tx, tz, speed, dt, stopAt = 0.35) {
    const dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
    if (d < stopAt) { n.p.pose = 'stand'; n.p.animate(dt, 0); return true; }
    let ux = dx / d, uz = dz / d;
    if (n.side > 0) { n.side -= dt; const s = n.sideDir; [ux, uz] = [ux * 0.3 + -uz * s, uz * 0.3 + ux * s]; }
    const q = { x: n.x + ux * speed * dt, z: n.z + uz * speed * dt };
    this.w.collide(q, 0.3, n.y + 0.35, n.y + 1.6);
    const h = this.w.heightAt(q.x, q.z, n.y + 0.6);
    if (h > n.y - 0.9) { const moved = Math.hypot(q.x - n.x, q.z - n.z); n.x = q.x; n.z = q.z; n.y = Math.max(h, n.y - 0.05); n.stuck = moved < speed * dt * 0.3 ? (n.stuck || 0) + dt : 0; }
    else n.stuck = (n.stuck || 0) + dt;
    if (n.stuck > 0.6) { n.side = 0.9; n.sideDir = rnd() < 0.5 ? 1 : -1; n.stuck = 0; }
    n.yaw = lerpA(n.yaw, Math.atan2(ux, uz), Math.min(1, dt * 10));
    n.p.pose = 'walk'; n.p.animate(dt, speed);
    return false;
  }
  face(n, x, z, dt) { n.yaw = lerpA(n.yaw, Math.atan2(x - n.x, z - n.z), Math.min(1, dt * 8)); }

  // ---------------------------------------------------------------- trouble (stars)
  offence(level, kind, witnessRange = 20) {
    const wn = this.witness(witnessRange);
    if (!wn) return false;
    const before = this.stars;
    this.heat = Math.min(5, this.heat + level); this.lastSeen = this.t;
    if (this.stars > before) { this.audio.whistle(); this.ui.say(wn.name, pick(kind === 'bunk' ? SAY.bunkCaught : kind === 'gate' ? SAY.gate : SAY.spot), 3.5); }
    this.recruit(wn);
    return true;
  }
  recruit(first) {
    const want = Math.min(4, this.stars);
    if (first && CHASER.test(first.name)) this.chase(first);
    const cands = this.authorities().filter(n => CHASER.test(n.name) && !this.chasers.has(n) && !n.ko && n.mode !== 'sitStill' && (this.sameFloor(n) || (n.y < 1 && this.player.pos.y < 1)) && this.dist(n) < 45)
      .sort((a, b) => this.dist(a) - this.dist(b));
    for (const n of cands) { if (this.chasers.size >= want) break; this.chase(n); }
  }
  chase(n) {
    if (this.chasers.has(n)) return;
    this.chasers.add(n);
    this.script(n, 'chase', (n, dt) => {
      const p = this.player.pos;
      const seen = this.t - this.lastSeen < 1.5;
      const tx = seen ? p.x : (n.lastX ?? p.x), tz = seen ? p.z : (n.lastZ ?? p.z);
      if (seen) { n.lastX = p.x; n.lastZ = p.z; }
      const sp = 3.1 + this.stars * 0.35;
      this.walkTo(n, tx, tz, sp, dt, 0.8);
      if (this.dist(n) < 1.05 && Math.abs(n.y - p.y) < 1 && !this.player.sitting) this.busted(n);
    });
  }
  calmDown() {
    for (const n of this.chasers) { if (this.dist(n) < 25 && rnd() < 0.5) this.ui.say(n.name, pick(SAY.lost), 3); this.release(n); }
    this.chasers.clear(); this.heat = 0;
  }
  busted(n) {
    if (this.bustT > 0) return; this.bustT = 3;
    const stars = this.stars; this.stats.caught++; this.respect(-1);
    this.audio.whistle();
    this.banner('PAKDE GAYE! 🚨', 'Principal ke office chalo', 2.6);
    for (const c of this.chasers) this.release(c, false);
    this.chasers.clear(); this.heat = 0;
    setTimeout(() => {
      const ps = this.w.principalSpot; if (!ps) return;
      const fx = Math.sin(ps.yaw), fz = Math.cos(ps.yaw);
      this.player.spawn(ps.x + fx * 1.6, ps.y ?? 0.45, ps.z + fz * 1.6, ps.yaw + Math.PI);
      const L = SAY.principal[stars >= 3 || this.slot?.bunkCaught ? 1 : 0];
      this.ui.say('Principal ma\'am', L[0], 5); setTimeout(() => this.ui.say('Principal ma\'am', L[1], 5), 4200);
      if (stars >= 3) { this.state.hour = Math.min(this.state.hour + 1, 14.4); this.banner('DETENTION', '1 ghanta gaya', 2.5); }
    }, 1400);
  }

  // ---------------------------------------------------------------- fighting
  punch() {
    const pl = this.player, pp = pl.person;
    if (pl.sitting || pl.swimming || this.punchCD > 0 || pl.frozenT > 0) return;
    this.punchCD = 0.48; pl.emote = null;
    const name = (this.combo = !this.combo) ? 'jab' : 'cross';
    pp.act(name, 1.35); this.audio.whoosh();
    pl.lockT = 0.32;
    // who is in front of me?
    const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw); let best = null, bd = 1.45;
    for (const n of this.people.list) {
      if (n.off || n.ko || !n.p.group.visible || Math.abs(n.y - pl.pos.y) > 1) continue;
      const dx = n.x - pl.pos.x, dz = n.z - pl.pos.z, d = Math.hypot(dx, dz);
      if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.45) { bd = d; best = n; }
    }
    if (best) setTimeout(() => this.hit(best, name === 'cross'), 170);
  }
  hit(n, hard) {
    if (n.ko || n.off) return;
    const pl = this.player;
    this.audio.punch(hard);
    n.hp -= hard ? rr(30, 42) : rr(22, 32);
    const dx = n.x - pl.pos.x, dz = n.z - pl.pos.z, d = Math.hypot(dx, dz) || 1;
    const q = { x: n.x + dx / d * 0.35, z: n.z + dz / d * 0.35 }; this.w.collide(q, 0.3, n.y + 0.35, n.y + 1.6); n.x = q.x; n.z = q.z;
    n.yaw = Math.atan2(-dx, -dz);
    const teacher = AUTH.test(n.name);
    if (n.hp <= 0) { this.knockout(n); return; }
    n.p.act(rnd() < 0.5 ? 'hitHead' : 'hitChest');
    if (teacher) {
      this.ui.say(n.name, 'TUMNE MUJHE MAARA?! Ruko!', 3);
      this.heat = Math.min(5, this.heat + 3); this.lastSeen = this.t; this.audio.whistle(); this.recruit(n); return;
    }
    if (n.kind === 'fight') return;
    if (n.mode === 'sitStill' || n.mode === 'swim') { this.ui.say(n.name, pick(SAY.flee), 2.5); this.offence(1, 'fight'); return; }
    n.fighter ??= rnd() < (n.p.gender === 'girl' ? 0.3 : 0.62);
    if (n.fighter) this.startFight(n); else this.flee(n);
    this.offence(1, 'fight');
  }
  startFight(n) {
    this.ui.say(n.name, pick(SAY.hitBack), 2.5);
    this.stats.fights++;
    this.fight = { n, x: n.x, z: n.z, y: n.y, t: 0 };
    n.cd = 0.8;
    this.script(n, 'fight', (n, dt) => {
      const p = this.player.pos; this.fight && (this.fight.x = (n.x + p.x) / 2, this.fight.z = (n.z + p.z) / 2);
      if (n.p.busy) { n.p.animate(dt, 0); return; }
      const d = this.dist(n);
      if (d > 14 || n.st > 25 || this.player.hp <= 0) { this.ui.say(n.name, pick(SAY.giveUp), 2.5); this.endFight(); this.release(n); return; }
      n.cd -= dt;
      if (d > 0.95) this.walkTo(n, p.x, p.z, d > 4 ? 4.2 : 2.4, dt, 0.9);
      else { this.face(n, p.x, p.z, dt); n.p.pose = 'stand'; n.p.animate(dt, 0); }
      if (d < 1.15 && n.cd <= 0 && Math.abs(n.y - p.y) < 1) {
        n.cd = rr(0.9, 1.5); this.face(n, p.x, p.z, 1);
        n.p.act(rnd() < 0.5 ? 'jab' : 'cross', 1.2); this.audio.whoosh();
        setTimeout(() => { if (!n.ko && this.dist(n) < 1.4 && !this.player.sitting) this.hurtPlayer(rr(7, 13)); }, 220);
      }
    });
    this.gather();
  }
  flee(n) {
    this.ui.say(n.name, pick(SAY.flee), 2.5);
    // a victim who runs past a teacher reports you
    this.script(n, 'flee', (n, dt) => {
      const p = this.player.pos, dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz) || 1;
      this.walkTo(n, n.x + dx / d * 3, n.z + dz / d * 3, 4.4, dt, 0.1);
      if (!n.told) for (const a of this.authorities()) if (Math.hypot(a.x - n.x, a.z - n.z) < 6 && Math.abs(a.y - n.y) < 2) { n.told = true; this.ui.say(n.name, `${a.name.split(' ')[0]}, wo ${this.player.person.gender === 'girl' ? 'ladki' : 'ladka'} maar raha hai!`, 3); this.heat = Math.min(5, this.heat + 1); this.lastSeen = this.t; this.recruit(a); break; }
      if (n.st > 5) this.release(n);
    });
  }
  knockout(n) {
    n.ko = true; n.p.act('knockout'); this.audio.punch(true);
    this.stats.kos++; this.respect(n.kind === 'fight' ? 2 : -1);
    this.banner('K.O.! 💥', n.first ? `${n.first} behosh` : '', 1.6);
    this.ui.say(n.name, pick(SAY.ko), 2.5);
    if (n.kind === 'fight') this.endFight();
    this.offence(AUTH.test(n.name) ? 3 : 1, 'fight');
    for (const s of this.nearStudents(n.x, n.z, n.y, 10)) if (s !== n && rnd() < 0.3) { this.ui.say(s.name, pick(['Ohhh! 😱', 'Khatam! 💀', 'Bhai ne gira diya!']), 2); break; }
    this.audio.cheer();
    this.script(n, 'ko', (n, dt) => {
      n.p.animate(dt, 0);
      if (n.st > 7) { n.ko = false; n.hp = 100; n.p.recover(); n.fighter = false; this.release(n, false); }
    });
  }
  endFight() {
    this.fight = null;
    setTimeout(() => { for (const s of this.crowd) this.release(s); this.crowd.clear(); }, 2500);
  }
  // students nearby gather round and cheer
  gather() {
    const f = this.fight; if (!f) return;
    const list = this.nearStudents(f.x, f.z, f.y, 16).filter(s => s !== f.n && !s.kind).slice(0, 7);
    list.forEach((s, i) => {
      this.crowd.add(s); s.ring = (i / list.length) * Math.PI * 2 + rr(-0.2, 0.2);
      this.script(s, 'watch', (s, dt) => {
        const F = this.fight; if (!F) { s.p.pose = 'talk'; s.p.animate(dt, 0); return; }
        const tx = F.x + Math.cos(s.ring) * 3.2, tz = F.z + Math.sin(s.ring) * 3.2;
        if (this.walkTo(s, tx, tz, 3.2, dt, 0.5)) { this.face(s, F.x, F.z, dt); s.p.pose = Math.sin(this.t * 3 + s.ring * 5) > 0 ? 'talk' : 'dance'; s.p.animate(dt, 0); }
        if (rnd() < dt * 0.08) this.ui.say(s.name, pick(SAY.crowd), 1.8);
      });
    });
  }
  hurtPlayer(dmg) {
    const pl = this.player; if (pl.hp <= 0) return;
    pl.hp = Math.max(0, pl.hp - dmg); pl.hurtT = 0;
    pl.person.act(rnd() < 0.5 ? 'hitHead' : 'hitChest'); pl.lockT = 0.35;
    this.audio.punch(dmg > 10); pl.shake = 0.3;
    if (pl.hp <= 0) this.playerKO();
  }
  playerKO() {
    const pl = this.player; pl.person.act('knockout'); pl.frozenT = 3.2;
    this.banner('BEHOSH! 😵', 'Medical room mein aankh khulegi', 2.8);
    if (this.fight) { this.ui.say(this.fight.n.name, 'Haha! Aur maarega? 😎', 3); this.release(this.fight.n); this.endFight(); }
    this.respect(-2);
    setTimeout(() => {
      pl.person.recover?.(); pl.hp = 100;
      const r = rooms.find(r => r.type === 'medical');
      if (r) pl.spawn((r.x0 + r.x1) / 2, r.y, (r.z0 + r.z1) / 2, 0);
      this.calmDown();
      this.ui.say('Nurse', pick(SAY.nurse), 5);
    }, 3000);
  }

  // ---------------------------------------------------------------- asking out, dancing, waving
  askOut(n) {
    if (!n || !n.first || n.ko || n.kind === 'fight') return;
    if (this.date === n) { this.ui.say(n.name, 'Bye! Kal milte hain 👋', 2.5); this.release(n); this.date = null; return; }
    if (n.asked) { this.ui.say(n.name, pick(SAY.again), 2.5); return; }
    n.asked = true; n.faceYaw = Math.atan2(this.player.pos.x - n.x, this.player.pos.z - n.z); n.talkT = 2.5;
    const chance = Math.max(0.05, Math.min(0.85, 0.14 + 0.17 * (n.rel || 0) + 0.05 * this.stats.respect - 0.12 * this.stars + (this.date ? -0.3 : 0)));
    const ok = rnd() < chance;
    const crowd = this.nearStudents(n.x, n.z, n.y, 9).filter(s => s !== n);
    setTimeout(() => {
      if (ok) {
        this.ui.say(n.name, pick(SAY.yes), 4); this.audio.ding(true); this.banner('❤️ Haan bol diya!', `${n.first} ab tumhare saath hai`, 2.4);
        this.stats.dates++; this.respect(1);
        if (this.date) this.release(this.date);
        this.date = n; this.follow(n);
        if (crowd.length) setTimeout(() => this.ui.say(pick(crowd).name, pick(SAY.ooh), 2.5), 1200);
      } else {
        this.ui.say(n.name, pick(SAY.no), 4); this.audio.ding(false); this.stats.rejections++; this.respect(-1);
        if (crowd.length) setTimeout(() => { this.audio.laugh(); this.ui.say(pick(crowd).name, pick(SAY.laughAt), 2.5); }, 1300);
      }
    }, 900);
  }
  follow(n) {
    this.script(n, 'date', (n, dt) => {
      const pl = this.player, p = pl.pos;
      if (Math.abs(n.y - p.y) > 2.5 || this.dist(n) > 30) { // catch up through stairs and doors we cannot path through
        if (!this.onScreen(n)) { const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw); n.x = p.x - s * 1.6 + c * 0.6; n.z = p.z - c * 1.6 - s * 0.6; n.y = p.y; }
      }
      const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), tx = p.x - s * 1.3 + c * 0.7, tz = p.z - c * 1.3 - s * 0.7;
      if (pl.sitting || pl.swimming) { n.p.pose = 'stand'; this.face(n, p.x, p.z, dt); n.p.animate(dt, 0); }
      else if (pl.emote === 'dance') { this.face(n, p.x, p.z, dt); n.p.pose = 'dance'; n.p.animate(dt, 0); }
      else this.walkTo(n, tx, tz, Math.min(5.4, Math.max(1.3, Math.hypot(tx - n.x, tz - n.z) * 1.6)), dt, 0.5) && this.face(n, p.x + s * 3, p.z + c * 3, dt);
      if (rnd() < dt * 0.025) this.ui.say(n.name, pick(SAY.date), 3);
    });
  }
  onScreen(n) {
    const cam = this.player.camera; if (!cam) return true;
    const v = { x: n.x - cam.position.x, z: n.z - cam.position.z }, d = Math.hypot(v.x, v.z), f = { x: -Math.sin(this.player.camYaw), z: -Math.cos(this.player.camYaw) };
    return d < 60 && (v.x * f.x + v.z * f.z) / (d || 1) > 0.5;
  }
  dance() {
    const pl = this.player; if (pl.sitting || pl.swimming) return;
    pl.emote = pl.emote === 'dance' ? null : 'dance';
    if (pl.emote !== 'dance') return;
    let joined = 0;
    for (const s of this.nearStudents(pl.pos.x, pl.pos.z, pl.pos.y, 7)) {
      if (s.kind || rnd() > 0.45) continue; joined++;
      if (joined === 1) this.ui.say(s.name, pick(SAY.danceJoin), 2.5);
      this.script(s, 'dancer', (s, dt) => { this.face(s, this.player.pos.x, this.player.pos.z, dt); s.p.pose = 'dance'; s.p.animate(dt, 0); if (s.st > 9 || this.player.emote !== 'dance') this.release(s); });
    }
    if (joined >= 2 && !this.dancedToday) { this.dancedToday = true; this.respect(1); this.audio.cheer(); }
    const tch = this.witness(10); if (tch && rnd() < 0.7) this.ui.say(tch.name, pick(SAY.danceTeacher), 3);
  }
  wave() {
    const pl = this.player; if (pl.sitting) return;
    pl.person.act('interact'); pl.emote = null;
    const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw);
    const s = this.nearStudents(pl.pos.x, pl.pos.z, pl.pos.y, 9).find(s => !s.kind && ((s.x - pl.pos.x) * fx + (s.z - pl.pos.z) * fz) > 0);
    if (s) setTimeout(() => { s.faceYaw = Math.atan2(pl.pos.x - s.x, pl.pos.z - s.z); s.talkT = 2; this.ui.say(s.name, pick(SAY.wave), 2); s.rel = Math.min(3, (s.rel || 0) + 0.5); }, 400);
  }
  talked(n) { n.rel = Math.min(3, (n.rel || 0) + 1); if (this.date === n) return pick(SAY.date); return null; }

  // ---------------------------------------------------------------- timetable
  currentSlot() {
    const h = this.state.hour, dow = this.state.day % 7;
    if (dow > 5) return null;
    for (const [a, b, k] of SLOTS) if (h >= a && h < b) {
      const subject = typeof k === 'number' ? TT[dow][k - 2] : k;
      return { a, b, k, subject, key: dow + ':' + a };
    }
    return null;
  }
  presentIn(slot) {
    const p = this.player.pos, sub = slot.subject;
    if (sub === 'Recess') return true;
    if (sub === 'Assembly') { const A = this.w.assembly; return A && p.x > A.x0 && p.x < A.x1 && p.z > A.z0 && p.z < A.z1; }
    if (sub === 'Games') { const F = this.w.field; return F && p.x > F.x0 - 15 && p.x < F.x1 + 20 && p.z > F.z0 - 15 && p.z < F.z1 + 30; }
    if (sub === 'Library') return rooms.some(r => r.type === 'library' && p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1 && Math.abs(p.y - r.y) < 1.5);
    if (/Lab/.test(sub)) { const t = sub.startsWith('Physics') ? 'physics' : sub.startsWith('Chem') ? 'chemistry' : null; if (rooms.some(r => (t ? r.type === t : r.type === 'computer' || r.type === 'laptop') && p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1 && Math.abs(p.y - r.y) < 1.5)) return true; }
    const r = this.myClass; return r && p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1 && Math.abs(p.y - r.y) < 1.5;
  }
  where(slot) {
    const s = slot.subject;
    if (s === 'Assembly') return 'Assembly ground';
    if (s === 'Games') return 'Football ground';
    if (s === 'Recess') return 'Canteen ya ground';
    if (s === 'Library') return 'Library, ground floor';
    if (s === 'Physics Lab') return 'Physics lab';
    if (s === 'Chemistry Lab') return 'Chemistry lab';
    if (s === 'Computer Lab') return 'Computer lab';
    return 'XI-B, 1st floor';
  }
  onCampus() { const p = this.player.pos; return p.x > GATE.x && p.x < 120 && p.z > -90 && p.z < 82; }
  skipToBell() {
    const s = this.slot; if (!s || !this.player.sitting || !this.presentIn(s) || s.subject === 'Recess') return false;
    this.presentT = 999; this.state.hour = s.b - 0.004; this.banner('⏩ ' + s.subject, 'Class khatam hone tak baithe raho...', 1.6);
    return true;
  }
  endSlot(s) {
    if (s.subject === 'Recess') return;
    const need = (s.b - s.a) / this.state.speed * 0.33;
    if (this.presentT >= need) { this.stats.attended++; this.ui.say('✅', `${s.subject}: attendance lag gayi.`, 3.5); this.audio.ding(true); }
    else if (this.onCampus()) { this.stats.bunked++; this.respect(0.5); this.ui.say('📝', `${s.subject} bunk ho gaya. Kisi ne dekha toh nahi?`, 3.5); }
  }

  // ---------------------------------------------------------------- per frame
  update(dt, schoolOn) {
    this.t += dt; const pl = this.player, p = pl.pos;
    this.punchCD = Math.max(0, (this.punchCD || 0) - dt); this.bustT = Math.max(0, (this.bustT || 0) - dt);
    pl.hurtT += dt; if (pl.hurtT > 5 && pl.hp < 100) pl.hp = Math.min(100, pl.hp + dt * 6);
    // timetable
    const s = schoolOn ? this.currentSlot() : null;
    if (s?.key !== this.slot?.key) { if (this.slot) this.endSlot(this.slot); this.slot = s; this.presentT = 0; this.warned = 0; }
    if (s && this.presentIn(s)) this.presentT += dt;
    // bunking: a teacher on patrol sees you out of class during a period
    if (s && typeof s.k === 'number' && !this.presentIn(s) && this.onCampus() && this.heat === 0) {
      this.bunkCheck = (this.bunkCheck || 0) - dt;
      if (this.bunkCheck <= 0) {
        this.bunkCheck = 0.6;
        const wn = this.witness(9);
        if (wn && CHASER.test(wn.name) && wn.mode !== 'teach') {
          if (!this.warned) { this.warned = this.t; this.ui.say(wn.name, pick(SAY.bunkWarn), 3.5); }
          else if (this.t - this.warned > 20) { s.bunkCaught = true; this.offence(1, 'bunk', 9); this.warned = this.t; }
        }
      }
    }
    // running in the corridor right past a teacher
    if (pl.speed > 4.5 && schoolOn && (this.runCheck = (this.runCheck || 0) - dt) <= 0) { this.runCheck = 1; const wn = this.witness(5); if (wn && this.heat === 0 && rnd() < 0.5 && !this.w.zoneAt(p.x, p.y + 0.5, p.z)?.name?.match(/Ground|Court|Field|Lawn|Avenue/)) this.ui.say(wn.name, pick(SAY.run), 2.5); }
    // walking out of the gate during school
    const outside = p.x < GATE.x - 0.5;
    if (outside && !this.wasOutside && schoolOn && this.state.hour < 14.4) this.offence(2, 'gate', 22);
    this.wasOutside = outside;
    // stars: refresh while seen, fade when hidden
    if (this.heat > 0) {
      this.seeCheck = (this.seeCheck || 0) - dt;
      if (this.seeCheck <= 0) { this.seeCheck = 0.4; let seen = false; for (const n of this.chasers) if (this.sees(n, 22)) { seen = true; break; } if (!seen && this.witness(14)) seen = true; if (seen) { this.lastSeen = this.t; if (this.chasers.size < Math.min(4, this.stars)) this.recruit(null); } }
      if (this.t - this.lastSeen > 10) { this.heat -= dt / 5; if (this.heat <= 0) this.calmDown(); }
    }
    // run into the football to kick it
    const fb = this.people.football;
    if (fb && !fb.players[0].off && p.y < 0.6) {
      const dx = fb.x - p.x, dz = fb.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.75 && pl.speed > 0.6 && !(this.kickCD > 0)) { const k = 3 + pl.speed * 2.4; fb.vx = dx / d * k; fb.vz = dz / d * k; this.audio.punch(false); this.kickCD = 0.5; if (rnd() < 0.3) this.ui.say(pick(fb.players).name, pick(['Pass de, pass!', 'Goal maar!', 'Kya kick hai!', 'Oye, humari team mein aaja!']), 2.5); }
    }
    this.kickCD = (this.kickCD || 0) - dt;
    // a fight in progress draws more of a crowd now and then
    if (this.fight && (this.fight.t += dt) > 3) { this.fight.t = 0; this.gather(); }
    this.hud();
  }
  hud() {
    const e = this.el, st = this.stars;
    const txt = st > 0 ? '🚨'.repeat(st) + '☆'.repeat(5 - st) : '';
    if (e.stars.textContent !== txt) e.stars.textContent = txt;
    e.stars.classList.toggle('chase', st > 0 && this.t - this.lastSeen < 2);
    e.hp.classList.toggle('show', this.player.hp < 100); e.hp.firstChild.style.width = this.player.hp + '%';
    document.body.classList.toggle('hurt', this.player.hp < 35);
    const s = this.slot;
    let ptxt = '', cls = '';
    if (s) {
      const ok = this.presentIn(s);
      ptxt = (typeof s.k === 'number' ? `P${s.k} · ` : '') + s.subject + (s.subject === 'Recess' ? '' : ' · ' + this.where(s));
      cls = s.subject === 'Recess' ? '' : ok ? 'ok' : 'late';
    }
    if (e.period.textContent !== ptxt) e.period.textContent = ptxt;
    e.period.className = cls;
  }
  statsHTML() {
    const S = this.stats, rows = [['Classes attended', S.attended], ['Classes bunked', S.bunked], ['Fights', S.fights], ['Knockouts', S.kos], ['Times caught', S.caught], ['Said yes', S.dates], ['Rejections', S.rejections], ['Respect', Math.round(S.respect)]];
    return rows.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('') + (this.date ? `<span>With you</span><b>❤️ ${this.date.first}</b>` : '');
  }
  // extra keys shown next to the E prompt
  extraFor(focus) {
    if (!focus?.npc) return '';
    const n = focus.npc;
    if (n.first && !n.ko) return `<kbd>R</kbd> ${this.date === n ? 'Say bye' : 'Ask out'}<kbd>F</kbd> Punch`;
    return '<kbd>F</kbd> Punch';
  }
}

function lerpA(a, b, k) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; }
