// Phone and tablet controls: a floating joystick on the left, swipe to look on the right,
// and on-screen buttons for everything the keyboard does.
const $ = id => document.getElementById(id);

export const isTouch = () => new URLSearchParams(location.search).has('touch') ||
  (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);

const R = 58;          // joystick radius in CSS pixels
const LOOK = 1.7;      // swipe sensitivity relative to the mouse

export class TouchControls {
  // act: { use, punch, ask, dance, wave, skip, view, map, menu }
  constructor(canvas, act) {
    this.act = act; this.player = null; this.run = false;
    this.stickId = null; this.lookId = null; this.o = { x: 0, y: 0 }; this.last = { x: 0, y: 0 };
    this.root = $('touch');
    this.stick = $('stick'); this.knob = this.stick.firstElementChild;
    document.body.classList.add('touch');

    // touches on the game view: left part steers, the rest looks around
    canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });   // no fake mouse clicks, no zoom
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !this.player) return;
      if (e.clientX < innerWidth * 0.42 && this.stickId === null) {
        this.stickId = e.pointerId;
        this.o.x = Math.max(R + 12, e.clientX); this.o.y = Math.min(innerHeight - R - 12, Math.max(R + 12, e.clientY));
        this.stick.style.transform = `translate(${this.o.x - R}px, ${this.o.y - R}px)`;
        this.stick.classList.add('on'); this.moveStick(e.clientX, e.clientY);
      } else if (this.lookId === null) {
        this.lookId = e.pointerId; this.last.x = e.clientX; this.last.y = e.clientY;
      } else return;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId === this.stickId) this.moveStick(e.clientX, e.clientY);
      else if (e.pointerId === this.lookId && this.player) {
        this.player.look((e.clientX - this.last.x) * LOOK, (e.clientY - this.last.y) * LOOK);
        this.last.x = e.clientX; this.last.y = e.clientY;
      }
    });
    const end = e => {
      if (e.pointerId === this.stickId) { this.stickId = null; this.stick.classList.remove('on'); this.setStick(0, 0, 0); }
      if (e.pointerId === this.lookId) this.lookId = null;
    };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

    // buttons: act on press, not on release, so they feel instant
    for (const b of this.root.querySelectorAll('button[data-a]')) {
      const a = b.dataset.a;
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation(); b.classList.add('down');
        if (a === 'jump') { if (this.player) this.player.keys.space = true; }
        else if (a === 'run') { this.run = !this.run; b.classList.toggle('on', this.run); this.syncRun(); }
        else this.act[a]?.();
        navigator.vibrate?.(a === 'punch' ? 18 : 8);
      });
      const up = () => { b.classList.remove('down'); if (a === 'jump' && this.player) this.player.keys.space = false; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
    // the prompt bubble is a button too
    $('prompt').addEventListener('pointerdown', e => { e.preventDefault(); this.act.use(); });
    $('bigmap').addEventListener('pointerdown', () => this.act.map());
  }
  attach(player) { this.player = player; this.root.hidden = false; player.stick = { x: 0, y: 0, m: 0 }; }
  moveStick(x, y) {
    let dx = x - this.o.x, dy = y - this.o.y; const d = Math.hypot(dx, dy);
    const far = d > R * 1.25;                       // drag past the ring to sprint
    const k = d > R ? R / d : 1; dx *= k; dy *= k;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.setStick(dx / R, -dy / R, far);
  }
  setStick(x, y, far) {
    const p = this.player; if (!p) return;
    const m = Math.hypot(x, y);
    p.stick.x = x; p.stick.y = y; p.stick.m = m < 0.12 ? 0 : m;
    this.far = !!far; this.syncRun();
  }
  syncRun() { if (this.player) this.player.keys.shift = this.run || this.far; }
  release() {   // when the game pauses or a note opens, let go of everything
    this.stickId = this.lookId = null; this.stick.classList.remove('on'); this.setStick(0, 0, 0);
    if (this.player) this.player.keys.space = false;
  }
  // called every frame with what the player can do right now
  update(s) {
    const set = (id, show, label) => {
      const b = this.btn?.[id] || ((this.btn ||= {})[id] = this.root.querySelector(`[data-a="${id}"]`));
      if (b.hidden === !show && (label === undefined || b.dataset.l === label)) return;
      b.hidden = !show;
      if (label !== undefined) { b.dataset.l = label; b.querySelector('span').textContent = label; }
    };
    set('use', true, s.use || 'Use');
    this.btn.use.classList.toggle('live', !!s.use);
    set('ask', !!s.ask, s.ask || '');
    set('skip', !!s.skip);
  }
}
