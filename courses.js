/* Courses are drawn by a turtle that drops cones and gates as it goes. Metres and degrees. */
(function (root) {
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const RAD = Math.PI / 180;
/* Roominess: K stretches the distance between cones, TURN the corner radius, WIDE the gates. Layouts below are written at 1:1. */
const K = 1.42, TURN = 1.32, WIDE = 1.2;
class Course {
  constructor(d) {
    Object.assign(this, { id: d.id, name: d.name, blurb: d.blurb, gates: [], cones: [], pointers: [], mid: [] });
    this.x = d.start[0] * K; this.z = d.start[1] * K; this.h = d.heading * RAD;
    this.startPose = { x: this.x - Math.sin(this.h) * 6, z: this.z - Math.cos(this.h) * 6, h: this.h };
    this.put(); this.gate(4.6);
    d.run(this);
    this.gate(5); this.finish = this.pos(0, 0);
    this.fwd(27);
    for (const o of [-3.4, 3.4]) for (const b of [0, 3]) this.cone(o, -b, true);
    for (const o of [-2, 0, 2]) this.cone(o, 2.5, true);
    this.buildLine();
  }
  pos(left, ahead) {
    const s = Math.sin(this.h), c = Math.cos(this.h);
    return { x: this.x + s * ahead + c * left, z: this.z + c * ahead - s * left };
  }
  put() { this.mid.push({ x: this.x, z: this.z, h: this.h }); }
  cone(left, ahead = 0, after) { this.cones.push({ ...this.pos(left, ahead), after: !!after }); }
  pointer(left, ahead, aim) { this.pointers.push({ ...this.pos(left, ahead), h: this.h + aim }); }
  /* a gate is a line across the course; lo..hi is the legal part, measured to the left */
  add(lo, hi, kind) { this.gates.push({ x: this.x, z: this.z, h: this.h, lo, hi, kind, at: this.mid.length - 1 }); }
  gate(w = 5.5) { w *= WIDE; this.cone(w / 2); this.cone(-w / 2); this.add(-w / 2, w / 2, 'gate'); return this; }
  fwd(d) { for (let i = 0; i < Math.round(d); i++) { this.x += Math.sin(this.h) * K; this.z += Math.cos(this.h) * K; this.put(); } return this; }
  /* deg > 0 turns left. A gate every `each` degrees. */
  arc(r, deg, each = 60, w = 5.8) {
    const n = Math.round(r * Math.abs(deg) * RAD), dh = deg * RAD / n, step = r * TURN * Math.abs(deg) * RAD / n;
    const gates = Math.round(Math.abs(deg) / each), marks = new Set(Array.from({ length: gates }, (_, i) => Math.round(n * (i + 1) / gates)));
    for (let i = 1; i <= n; i++) {
      this.h += dh / 2; this.x += Math.sin(this.h) * step; this.z += Math.cos(this.h) * step; this.h += dh / 2; this.put();
      if (marks.has(i)) this.gate(w);
    }
    return this;
  }
  /* n cones in a row; side = +1 means the first one is passed on its left */
  slalom(n, gap, side = 1) {
    for (let i = 0; i < n; i++) {
      this.fwd(gap); this.cone(0);
      this.add(side > 0 ? 0 : -7, side > 0 ? 7 : 0, 'slalom');
      this.pointer(-side * .75, 0, side * Math.PI / 2);
      side = -side;
    }
    return this;
  }
  /* slide the course sideways over a distance, then a gate */
  shift(left, d, w = 5.2) {
    const n = Math.round(d), p = { x: this.x, z: this.z }, s = Math.sin(this.h), c = Math.cos(this.h);
    for (let i = 1; i <= n; i++) {
      const t = i / n, k = t * t * (3 - 2 * t) * left * 1.15;
      this.x = p.x + s * i * K + c * k; this.z = p.z + c * i * K - s * k; this.put();
    }
    return this.gate(w);
  }
  /* Ideal line: bend as little as possible while staying inside every gate. */
  buildLine() {
    const m = this.mid, n = m.length, off = new Float64Array(n), lo = new Float64Array(n).fill(-3.2), hi = new Float64Array(n).fill(3.2);
    for (const g of this.gates) for (let k = -2; k <= 2; k++) {
      const i = clamp(g.at + k, 0, n - 1);
      if (g.kind === 'slalom') { if (g.lo === 0) { lo[i] = 1.4; hi[i] = 5; } else { hi[i] = -1.4; lo[i] = -5; } }
      else { const q = g.hi - 1.5; lo[i] = Math.max(lo[i], -q); hi[i] = Math.min(hi[i], q); }
    }
    for (let i = n - 22; i < n; i++) { lo[i] = -.3; hi[i] = .3; }
    for (let i = 0; i < 6; i++) { lo[i] = -.2; hi[i] = .2; }
    const L = m.map(p => [Math.cos(p.h), -Math.sin(p.h)]);
    const X = i => m[i].x + L[i][0] * off[i], Z = i => m[i].z + L[i][1] * off[i];
    for (let it = 0; it < 6000; it++) for (let i = 2; i < n - 2; i++) {
      const gx = X(i-2) - 4*X(i-1) + 6*X(i) - 4*X(i+1) + X(i+2), gz = Z(i-2) - 4*Z(i-1) + 6*Z(i) - 4*Z(i+1) + Z(i+2);
      off[i] = clamp(off[i] - (gx * L[i][0] + gz * L[i][1]) / 6 * 1.5, lo[i], hi[i]);
    }
    this.line = m.map((p, i) => ({ x: X(i), z: Z(i) }));
  }
}
const memo = {};
const DEFS = [
  { id: 'coffee', name: 'Coffee and Cones', blurb: 'Wide gates, an easy slalom and two big turnarounds. Start here.', start: [-90, 45], heading: 90,
    run: c => c.fwd(22).gate().slalom(5, 20).fwd(22).gate().arc(23, 180, 60, 6.5).fwd(26).gate().shift(-5, 24).fwd(22).gate().shift(5, 24).fwd(20).gate()
      .arc(21, -180, 60, 6.5).fwd(28).gate().arc(55, 30, 30, 6.5).arc(55, -30, 30, 6.5).fwd(34) },
  { id: 'devens', name: 'Devens Airfield', blurb: 'Ayer, Massachusetts. Long, open and fast across the old airfield.', start: [-118, 62], heading: 90, scene: 'devens',
    run: c => c.fwd(34).gate().slalom(5, 23).fwd(22).gate().arc(60, 22, 22, 6).arc(60, -22, 22, 6).fwd(22).gate().arc(24, 180, 45, 6.5).fwd(24).gate()
      .shift(-6, 27, 5.8).shift(6, 27, 5.8).fwd(38).gate().arc(45, -32, 32, 6.2).arc(45, 32, 32, 6.2).fwd(14).slalom(2, 24).fwd(20).gate().arc(21, -180, 60, 6.5)
      .fwd(40).gate().slalom(4, 24, -1).fwd(34) },
  { id: 'national', name: 'National Pace', blurb: 'Big sweepers and a long back straight. Brave in second, maybe a grab for third.', start: [-142, -56], heading: 90,
    run: c => c.fwd(40).gate().arc(70, 25, 25, 6).arc(70, -25, 25, 6).fwd(18).slalom(3, 25).fwd(28).gate().arc(30, -180, 45, 6.5).fwd(20).gate()
      .shift(6, 26, 5.6).shift(-6, 26, 5.6).fwd(36).gate().arc(26, 90, 45, 6).arc(26, 90, 45, 6).fwd(20).gate().slalom(4, 24, -1).fwd(30) },
  { id: 'tight', name: 'Parking Ticket', blurb: 'Tight, busy and unforgiving. Hairpins, a box and a slalom that shrinks.', start: [-68, 46], heading: 90,
    run: c => c.fwd(16).gate().shift(5, 19, 5.8).shift(-5, 19, 5.8).fwd(14).gate().slalom(3, 17).fwd(18).gate(6.2).arc(11, 180, 60, 6.4).fwd(16).gate()
      .slalom(4, 18, -1).fwd(16).gate().arc(13, -180, 60, 6.4).fwd(14).gate().shift(-6, 21, 5.8).fwd(9).gate().shift(6, 21, 5.8).fwd(18).gate(6.2).arc(11.5, 180, 60, 6.4)
      .fwd(16).gate().slalom(4, 16).fwd(24) },
];
root.AX = Object.assign(root.AX || {}, { makeCourse: id => memo[id] || (memo[id] = new Course(DEFS.find(d => d.id === id))), COURSES: DEFS, LOT: { x: 242, z: 136 } });
})(typeof window === 'undefined' ? globalThis : window);
