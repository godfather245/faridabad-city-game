// Procedural sound with WebAudio: ambience (birds, traffic, crowd, fans), footsteps, horns,
// the school bell, splashes and simple instruments. No audio files needed.
export class Audio {
  constructor() { this.ctx = null; this.vol = 0.7; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = C.createGain(); this.master.gain.value = this.vol; this.master.connect(C.destination);
    // a second bus for ambience that gets muffled indoors
    this.amb = C.createGain(); this.ambLP = C.createBiquadFilter(); this.ambLP.type = 'lowpass'; this.ambLP.frequency.value = 18000;
    this.amb.connect(this.ambLP); this.ambLP.connect(this.master);
    this.noise = this.makeNoise(2, 'white'); this.brown = this.makeNoise(4, 'brown');
    // traffic rumble
    this.traffic = this.loop(this.brown, 'lowpass', 380, 0, this.amb);
    // crowd murmur: band-passed noise with a slow wobble
    this.crowd = this.loop(this.noise, 'bandpass', 520, 0, this.amb); this.crowd.f.Q.value = 1.6;
    this.crowdLfo = C.createOscillator(); this.crowdLfo.frequency.value = 0.7; const lg = C.createGain(); lg.gain.value = 180;
    this.crowdLfo.connect(lg); lg.connect(this.crowd.f.frequency); this.crowdLfo.start();
    // ceiling fan hum (indoor, direct to master)
    this.fan = this.loop(this.brown, 'bandpass', 140, 0, this.master); this.fan.f.Q.value = 3;
    // wind / leaves
    this.wind = this.loop(this.noise, 'highpass', 2500, 0, this.amb);
    // water near the fountain and the pool
    this.water = this.loop(this.noise, 'bandpass', 1400, 0, this.amb); this.water.f.Q.value = 0.6;
    this.birdT = 1; this.dogT = 20; this.indoor = 0;
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  makeNoise(sec, kind) {
    const C = this.ctx, n = C.sampleRate * sec, b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  loop(buf, type, freq, gain, dest) {
    const C = this.ctx, s = C.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = C.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = C.createGain(); g.gain.value = gain; s.connect(f); f.connect(g); g.connect(dest); s.start();
    return { s, f, g };
  }
  set(node, v, k = 0.3) { node.g.gain.setTargetAtTime(v, this.ctx.currentTime, k); }
  // called every frame with the listener's situation
  update(dt, s) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ind = s.indoor ? 1 : 0; this.indoor += (ind - this.indoor) * Math.min(1, dt * 3);
    this.ambLP.frequency.setTargetAtTime(this.indoor > 0.5 ? 900 : 18000, this.ctx.currentTime, 0.2);
    const roadK = Math.max(0, 1 - Math.abs(s.z - 118) / 120);
    this.set(this.traffic, (0.05 + roadK * roadK * 0.5) * (s.night ? 0.5 : 1));
    this.set(this.crowd, s.crowd * 0.09);
    this.set(this.fan, s.fan * 0.08);
    this.set(this.wind, s.indoor ? 0 : 0.012 + (s.roof ? 0.03 : 0));
    this.set(this.water, s.water * 0.06);
    // birds by day, crickets at night
    this.birdT -= dt;
    if (this.birdT < 0 && !s.indoor) { this.birdT = 0.4 + Math.random() * (s.night ? 1 : 3); s.night ? this.cricket() : this.bird(); }
    this.dogT -= dt;
    if (this.dogT < 0) { this.dogT = 25 + Math.random() * 40; if (s.z > 60) this.dog(); }
  }
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  tone(type, f0, f1, dur, vol, dest = this.master, at = 0) {
    const C = this.ctx, t = C.currentTime + at, o = C.createOscillator(), g = C.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, 0.01, vol, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  burst(freq, q, dur, vol, type = 'bandpass', dest = this.master, at = 0) {
    const C = this.ctx, t = C.currentTime + at, s = C.createBufferSource(); s.buffer = this.noise;
    const f = C.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = C.createGain(); this.env(g, t, 0.005, vol, dur); s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  bird() {
    const base = 2200 + Math.random() * 2400, n = 2 + Math.floor(Math.random() * 4), v = 0.015 + Math.random() * 0.02;
    for (let i = 0; i < n; i++) this.tone('sine', base * (1 + Math.random() * 0.2), base * (0.7 + Math.random() * 0.6), 0.07 + Math.random() * 0.06, v, this.amb, i * 0.11);
  }
  cricket() { for (let i = 0; i < 6; i++) this.tone('sine', 4400, 4300, 0.03, 0.01, this.amb, i * 0.05); }
  dog() { for (let i = 0; i < 2 + Math.random() * 3; i++) { this.tone('sawtooth', 520, 300, 0.12, 0.015, this.amb, i * 0.28); this.burst(700, 2, 0.1, 0.02, 'bandpass', this.amb, i * 0.28); } }
  step(surface, run) {
    if (!this.ctx) return;
    const f = { grass: 900, field: 900, dirt: 700, sand: 600, tile: 2600, marble: 3200, wood: 1200, water: 1500 }[surface] ?? 2000;
    this.burst(f * (0.85 + Math.random() * 0.3), surface === 'grass' || surface === 'sand' ? 0.7 : 1.4, run ? 0.07 : 0.09, run ? 0.16 : 0.11);
    if (surface === 'tile' || surface === 'marble') this.tone('sine', 140, 80, 0.05, 0.05);
  }
  splash(big) { if (!this.ctx) return; this.burst(900, 0.5, big ? 0.7 : 0.3, big ? 0.35 : 0.12, 'lowpass'); this.burst(3000, 0.8, big ? 0.5 : 0.2, big ? 0.12 : 0.05); }
  horn(kind, dist, dx, dz) {
    if (!this.ctx) return;
    const v = Math.min(0.25, 6 / (dist + 6)) * 0.6, C = this.ctx;
    const pan = C.createStereoPanner(); pan.pan.value = Math.max(-1, Math.min(1, dx / (dist + 1)));
    pan.connect(this.amb);
    const f = kind === 'bus' ? [220, 277] : kind === 'auto' || kind === 'erick' ? [620, 0] : kind === 'bike' ? [520, 0] : [415, 523];
    const dur = kind === 'auto' ? 0.18 : 0.35 + Math.random() * 0.25, reps = kind === 'auto' || kind === 'bike' ? 2 : 1;
    for (let r = 0; r < reps; r++) for (const fr of f) if (fr) this.tone(kind === 'auto' ? 'square' : 'sawtooth', fr, fr * 0.98, dur, v * 0.5, pan, r * (dur + 0.08));
  }
  bell() {
    // electric school bell: a fast-struck metal tone, about three seconds
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, g = C.createGain(); g.gain.value = 0; g.connect(this.master);
    const o1 = C.createOscillator(), o2 = C.createOscillator(); o1.type = 'square'; o2.type = 'triangle'; o1.frequency.value = 1180; o2.frequency.value = 2380;
    const am = C.createOscillator(), amg = C.createGain(); am.frequency.value = 22; amg.gain.value = 0.05; am.connect(amg); amg.connect(g.gain);
    const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 2;
    o1.connect(f); o2.connect(f); f.connect(g);
    g.gain.setValueAtTime(0.05, t); g.gain.setValueAtTime(0.05, t + 3); g.gain.linearRampToValueAtTime(0, t + 3.3);
    for (const o of [o1, o2, am]) { o.start(t); o.stop(t + 3.4); }
  }
  pianoNote(semi, at = 0) {
    const f = 261.63 * Math.pow(2, semi / 12);
    this.tone('triangle', f, 0, 1.4, 0.12, this.master, at); this.tone('sine', f * 2, 0, 0.9, 0.05, this.master, at); this.tone('sine', f * 3, 0, 0.5, 0.02, this.master, at);
  }
  piano() { const raga = [0, 2, 4, 7, 9, 12, 9, 7, 4, 2, 0]; const s = Math.floor(Math.random() * 4); raga.slice(s, s + 7).forEach((n, i) => this.pianoNote(n, i * 0.28)); }
  tabla() {
    // dha dhin dhin dha | dha dhin dhin dha | na tin tin na | te dhin dhin dha
    const bols = ['dha', 'dhin', 'dhin', 'dha', 'dha', 'dhin', 'dhin', 'dha', 'na', 'tin', 'tin', 'na', 'te', 'dhin', 'dhin', 'dha'];
    bols.forEach((b, i) => {
      const at = i * 0.2, low = b.startsWith('dh'), ring = b === 'na' || b === 'tin' || b.startsWith('dh');
      if (low) this.tone('sine', 110, 70, 0.35, 0.22, this.master, at);
      if (ring) this.tone('sine', 520, 500, 0.25, 0.1, this.master, at);
      this.burst(b === 'te' ? 2500 : 1500, 2, 0.04, 0.08, 'bandpass', this.master, at);
    });
  }
  whoosh() { if (this.ctx) this.burst(1400, 0.7, 0.14, 0.05, 'bandpass'); }
  punch(hard) { if (!this.ctx) return; this.burst(160, 0.8, 0.12, hard ? 0.5 : 0.32, 'lowpass'); this.tone('sine', 120, 50, 0.12, hard ? 0.35 : 0.22); this.burst(2500, 1.2, 0.05, 0.06); }
  whistle() { if (!this.ctx) return; for (let i = 0; i < 2; i++) this.tone('sine', 2900, 2750, 0.22, 0.09, this.master, i * 0.3); }
  laugh() { if (!this.ctx) return; for (let i = 0; i < 5; i++) { this.tone('triangle', 300 + Math.random() * 120, 240, 0.12, 0.05, this.master, i * 0.16); this.burst(900, 2, 0.1, 0.03, 'bandpass', this.master, i * 0.16); } }
  cheer() { if (!this.ctx) return; this.burst(1100, 0.4, 1.2, 0.12, 'bandpass'); this.burst(2200, 0.6, 0.9, 0.06, 'bandpass', this.master, 0.15); }
  ding(good) { if (!this.ctx) return; this.tone('sine', good ? 880 : 330, good ? 1320 : 220, 0.25, 0.08); }
  click() { if (this.ctx) this.tone('sine', 900, 600, 0.05, 0.05); }
  slurp() { if (this.ctx) { this.burst(1800, 3, 0.25, 0.05); this.burst(1300, 3, 0.2, 0.04, 'bandpass', this.master, 0.3); } }
  door() { if (this.ctx) { this.tone('sawtooth', 160, 120, 0.25, 0.02); this.burst(400, 1, 0.15, 0.06); } }
}
