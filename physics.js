/* Car data and driving model. No drawing in here, so it can be tested on its own.
   Axes: forward = (sin h, cos h) in world x/z, left is positive for steering, yaw and lateral speed. */
(function (root) {
const G = 9.81, RPM = 60 / (2 * Math.PI);
const TC = 1.4, TB = Math.tan(Math.PI / 2 / TC);           // tire curve, peak at slip = 1
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const curve = s => Math.sin(TC * Math.atan(TB * s));

/* mass includes a 75 kg driver. wf = share of weight on the front axle. roll = share of roll stiffness at the front. */
const CARS = [
  { id: 'gti', name: 'Golf GTI SE', year: 2022, yours: true, color: '#0b0c0e', drive: 'FWD', hp: 241, lb: 3192, wf: .615,
    L: 2.631, track: 1.54, h: .53, R: .322, muF: 1.10, muR: 1.05, roll: .46, lsd: .35, turbo: true, cyl: 4, redline: 6500, idle: 800, launch: 2600,
    tq: [[800,170],[1500,310],[1800,370],[4300,370],[5000,343],[6000,285],[6500,258],[7500,180]],
    gears: [3.77,1.96,1.26,.87,.70,.58], final: 3.45, lock: .60, cda: .68,
    note: 'Front-wheel drive. Brake early, be patient, then let the diff pull you out.' },
  { id: '128i', name: '128i Convertible', year: 2013, yours: true, color: '#0d0d10', drive: 'RWD', hp: 230, lb: 3494, wf: .49,
    L: 2.66, track: 1.49, h: .52, R: .318, muF: 1.0, muR: 1.02, roll: .58, lsd: .02, cyl: 6, redline: 7000, idle: 700, launch: 2700,
    tq: [[700,170],[1500,235],[2750,271],[4500,268],[6000,256],[6500,252],[7000,232],[8000,150]],
    gears: [4.32,2.46,1.66,1.23,1.0,.85], final: 3.23, lock: .62, cda: .70,
    note: 'Smooth straight-six and an open diff. Heavy, honest and easy to read.' },
  { id: 'a5', name: 'A5 Sportback', year: 2022, color: '#566b47', drive: 'AWD', split: .45, hp: 261, lb: 3781, wf: .55,
    L: 2.825, track: 1.585, h: .53, R: .335, muF: 1.08, muR: 1.07, roll: .52, lsd: .06, turbo: true, cyl: 4, redline: 6500, idle: 750, launch: 2400,
    tq: [[750,170],[1500,320],[1700,370],[4500,370],[5250,353],[6000,308],[6500,262],[7500,170]],
    gears: [3.19,2.19,1.52,1.06,.74,.557,.433], final: 4.27, lock: .60, cda: .62,
    note: 'All-wheel drive grips hard out of corners. It is the heaviest car here, so brake early.' },
  { id: 'nb', name: 'Miata NB', year: 1999, color: '#1c6b4a', drive: 'RWD', hp: 140, lb: 2299, wf: .51,
    L: 2.265, track: 1.43, h: .46, R: .289, muF: 1.03, muR: 1.05, roll: .56, lsd: .25, cyl: 4, redline: 7000, idle: 850, launch: 3600,
    tq: [[800,95],[2000,132],[3500,150],[5500,161],[6500,153],[7000,143],[8000,95]],
    gears: [3.136,1.888,1.33,1.0,.814], final: 4.3, lock: .62, cda: .62,
    note: 'Never enough power, never a problem. Keep the speed you already have.' },
  { id: 'nd3', name: 'Miata ND3 Soft Top', year: 2025, color: '#b3122a', drive: 'RWD', hp: 181, lb: 2366, wf: .52,
    L: 2.31, track: 1.50, h: .45, R: .308, muF: 1.06, muR: 1.085, roll: .55, lsd: .35, cyl: 4, redline: 7500, idle: 800, launch: 3300,
    tq: [[800,120],[2000,175],[3000,193],[4000,205],[5500,200],[7000,184],[7500,170],[8500,110]],
    gears: [5.087,2.991,2.035,1.594,1.286,1.0], final: 2.866, lock: .62, cda: .62,
    note: 'Light nose, quick hands. Happiest when you are shuffling weight around.' },
  { id: 'cayman', name: '718 Cayman GTS 4.0', year: 2023, color: '#2377c9', drive: 'RWD', hp: 394, lb: 3166, wf: .45,
    L: 2.475, track: 1.54, h: .45, R: .338, muF: 1.10, muR: 1.19, roll: .55, lsd: .32, cyl: 6, redline: 7800, idle: 850, launch: 3400,
    tq: [[800,230],[2000,315],[3500,360],[5000,420],[6500,420],[7000,400],[7800,350],[8800,220]],
    gears: [3.31,1.95,1.41,1.13,.95,.81], final: 3.89, lock: .58, cda: .66,
    note: 'Engine in the middle, grip everywhere. Long gears, so stay in second.' },
  { id: 'gt3', name: '911 GT3', year: 2022, color: '#e9e6df', drive: 'RWD', hp: 502, lb: 3126, wf: .40,
    L: 2.457, track: 1.58, h: .44, R: .345, muF: 1.20, muR: 1.27, roll: .56, lsd: .40, cyl: 6, redline: 9000, idle: 950, launch: 4200,
    tq: [[900,240],[2500,340],[4500,410],[6100,470],[7500,455],[8400,425],[9000,395],[9900,240]],
    gears: [3.31,1.95,1.41,1.13,.95,.81], final: 3.97, lock: .58, cda: .72,
    note: 'The quickest here. Lift mid-corner and the engine behind you will object.' },
];
for (const c of CARS) {
  c.m = c.lb * .4536 + 75;
  c.Iz = c.m * c.L * c.L * (c.id === 'gt3' ? .245 : c.id === 'cayman' ? .215 : .235);
  /* share of the drive torque at each wheel: FL FR RL RR */
  const f = c.drive === 'FWD' ? 1 : c.drive === 'AWD' ? c.split : 0; c.share = [f / 2, f / 2, (1 - f) / 2, (1 - f) / 2];
  c.tmax = Math.max(...c.tq.map(p => p[1]));
}
function torqueAt(c, rpm) {
  const t = c.tq;
  if (rpm <= t[0][0]) return t[0][1] * clamp(rpm / t[0][0], 0, 1);
  for (let i = 1; i < t.length; i++) if (rpm < t[i][0]) {
    const k = (rpm - t[i-1][0]) / (t[i][0] - t[i-1][0]);
    return t[i-1][1] + k * (t[i][1] - t[i-1][1]);
  }
  return 0;
}

class Sim {
  constructor(car, opts) {
    this.c = car;
    this.o = Object.assign({ clutchPedal: false, abs: true, tc: true }, opts);
    this.surface = () => 1;
    this.reset(0, 0, 0);
  }
  reset(x, z, h) {
    Object.assign(this, { x, z, h, vx: 0, vy: 0, r: 0, ax: 0, ay: 0, fax: 0, fay: 0, steer: 0, sin: 0,
      w: [0,0,0,0], spin: [0,0,0,0], we: this.c.idle / RPM, gear: this.o.clutchPedal ? 0 : 1, held: 0, sinceShift: 9, running: true, blown: false,
      pedal: 0, thr: 0, brk: 0, boost: 0, cut: false, tcCut: 0, shiftT: 0, nextGear: null, startT: 0, slip: [0,0,0,0], sat: 0, events: [], eng: 0 });
    return this;
  }
  get rpm() { return this.we * RPM; }
  get speed() { return Math.hypot(this.vx, this.vy); }
  ratio(g) { return g === 0 ? 0 : (g < 0 ? -this.c.gears[0] * .95 : this.c.gears[g - 1]) * this.c.final; }
  drivenSpeed() { const p = this.c.share, w = this.w; return p[0] * w[0] + p[1] * w[1] + p[2] * w[2] + p[3] * w[3]; }
  shift(dir) { this.setGear(clamp((this.nextGear ?? this.gear) + dir, -1, this.c.gears.length)); }
  setGear(g) {
    const c = this.c;
    if (g === (this.nextGear ?? this.gear) || g > c.gears.length) return;
    const rpmAfter = this.drivenSpeed() * this.ratio(g) * RPM;
    if (g === -1 && this.vx > 2 || g > 0 && this.vx < -2) { this.events.push(['grind', 'Stop first']); return; }
    if (this.o.clutchPedal) {
      if (g !== 0 && this.pedal < .55 && Math.abs(rpmAfter - this.rpm) > 350) { this.events.push(['grind', 'Use the clutch']); return; }
      this.gear = g; this.events.push(['shift']);
    } else {
      if (g > 0 && rpmAfter > c.redline + 250) { this.events.push(['grind', 'Too fast for ' + g]); return; }
      this.nextGear = g; this.shiftT = .22; this.events.push(['shift']);
    }
  }
  /* Automatic: shift near the redline, drop a gear when the revs fall, and go into reverse if the brake is held at a stop. */
  autoBox(dt, inp) {
    const c = this.c, rl = c.redline, still = Math.abs(this.vx) < .7;
    this.sinceShift += dt;
    this.held = still && !inp.park && (this.gear < 0 ? inp.thr : inp.brk) > .5 ? this.held + dt : 0;
    if (this.held > (this.gear < 0 ? .05 : .45)) { this.held = 0; this.setGear(this.gear < 0 ? 1 : -1); return; }
    if (this.gear < 1 || this.nextGear !== null || this.shiftT > 0) return;
    const at = g => this.drivenSpeed() * this.ratio(g) * RPM, g = this.gear;
    const wheelspin = Math.abs(this.drivenSpeed() * c.R - this.vx) > 3;
    if (g < c.gears.length && this.sinceShift > .5 && !wheelspin && this.brk < .1 && at(g) > rl * (this.thr > .75 ? .965 : .66 + .3 * this.thr)) { this.setGear(g + 1); this.sinceShift = 0; }
    else if (g > 1 && this.sinceShift > .6 && at(g - 1) < rl * (g === 2 ? .40 : .66)) { this.setGear(g - 1); this.sinceShift = 0; }
  }
  /* inp: thr, brk, hb, clutch 0..1, steer -1..1 (left positive) */
  step(dt, inp) {
    if (this.o.auto) { this.autoBox(dt, inp); if (this.gear < 0 && !inp.park) inp = Object.assign({}, inp, { thr: inp.brk, brk: inp.thr }); }
    const c = this.c, o = this.o, mu0 = this.surface(this.x, this.z);
    const a = c.L * (1 - c.wf), b = c.L * c.wf, v = Math.abs(this.vx);
    /* pedals and wheel move at human speed */
    const go = (k, t, up, dn) => { const d = t - this[k]; this[k] += clamp(d, -dn * dt, up * dt); };
    go('thr', inp.thr, 7, 12); go('brk', inp.brk, 7, 12);
    go('pedal', inp.clutch || 0, 14, 3.4);
    const back = Math.sign(inp.steer) !== Math.sign(this.sin) || Math.abs(inp.steer) < Math.abs(this.sin);
    go('sin', inp.steer, back ? 8 : 4.6, back ? 8 : 4.6);
    const sap = .125, beta = v > 3 ? Math.atan2(this.vy, v) : 0;
    const lim = Math.min(c.lock, sap * 1.25 + c.L * c.muF * G / Math.max(v * v, 4));
    const db = Math.sign(beta) * Math.max(0, Math.abs(beta) - .05);
    const st = clamp(this.sin * lim + (this.vx > 0 ? db * .85 : 0), -c.lock, c.lock);
    this.steer += clamp(st - this.steer, -7 * dt, 7 * dt);

    /* weight on each wheel: FL FR RL RR */
    this.fax += (this.ax - this.fax) * Math.min(1, dt / .09);
    this.fay += (this.ay - this.fay) * Math.min(1, dt / .09);
    const W = c.m * G, lf = -c.m * this.fax * c.h / c.L, lt = c.m * this.fay * c.h / c.track;
    const Ff = W * c.wf + lf, Fr = W * (1 - c.wf) - lf, tf = lt * c.roll, tr = lt * (1 - c.roll);
    const N = [Ff/2 - tf, Ff/2 + tf, Fr/2 - tr, Fr/2 + tr];
    /* a lifted wheel gives its load to the other side */
    for (const i of [0, 2]) { if (N[i] < 0) { N[i+1] += N[i]; N[i] = 0; } if (N[i+1] < 0) { N[i] += N[i+1]; N[i+1] = 0; } }

    const Iw = 1.1, R = c.R, sr0 = .11, F = [], M = [], K = [], lat = [], D = [];
    const cs = Math.cos(this.steer), sn = Math.sin(this.steer);
    let sat = 0;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, left = i % 2 === 0, px = front ? a : -b, py = (left ? 1 : -1) * c.track / 2;
      const ux = this.vx - this.r * py, uy = this.vy + this.r * px;
      const vl = front ? ux * cs + uy * sn : ux, vt = front ? uy * cs - ux * sn : uy;
      const den = Math.max(Math.abs(vl), 3), q = N[i] / (W / 4);
      D[i] = (front ? c.muF : c.muR) * mu0 * N[i] * clamp(1.07 - .07 * q, .7, 1.1);
      const sx = (this.w[i] * R - vl) / den / sr0, sy = -vt / den / sap, s = Math.hypot(sx, sy);
      const k = s > 1e-4 ? D[i] * curve(s) / s : D[i] * TB * TC;
      F[i] = k * sx; lat[i] = k * sy; K[i] = k / sr0 / den * R;
      M[i] = Iw + dt * K[i] * R;
      this.slip[i] = s * Math.min(1, v / 4 + Math.abs(this.w[i] * R) / 6);
      sat = Math.max(sat, this.slip[i]);
      this._sx = this._sx || []; this._sx[i] = sx * sr0;
    }
    this.sat = sat;

    /* engine */
    const P = c.share, rpm = this.rpm;
    let thr = this.thr;
    if (o.tc && this.gear !== 0) {
      const ss = Math.max(...this._sx.filter((_, i) => P[i]));
      this.tcCut += (clamp((ss - .10) / .14, 0, .92) - this.tcCut) * Math.min(1, dt / .03);
      thr *= 1 - this.tcCut;
    }
    if (this.shiftT > 0) {
      this.shiftT -= dt;
      const want = this.drivenSpeed() * this.ratio(this.nextGear ?? this.gear) * RPM;
      thr = want > rpm + 100 ? .7 : 0;                        // blip for downshifts
      if (this.shiftT < .12 && this.nextGear !== null) { this.gear = this.nextGear; this.nextGear = null; }
    }
    if (rpm > c.redline) this.cut = true; else if (rpm < c.redline - 120) this.cut = false;
    const fric = 14 + rpm * c.tmax * .000022;
    if (c.turbo) { const t = clamp((rpm - 1000) / 900, 0, 1) * thr; this.boost += (t - this.boost) * Math.min(1, dt / (t > this.boost ? .22 : .1)); }
    let fuel = this.cut || !this.running ? 0 : thr;
    if (this.running && !this.cut && rpm < c.idle + 50) fuel = Math.max(fuel, clamp((c.idle + 50 - rpm) / 250, 0, .5));
    const full = torqueAt(c, rpm) * (c.turbo ? .5 + .5 * Math.max(this.boost, 0) : 1);
    const Te = fuel * (full + fric) - (this.we > 1 ? fric : 0);
    this.load = fuel;
    this.we = Math.max(0, this.we + dt * Te / .16);

    /* clutch: how much torque it can carry */
    const g = this.ratio(this.gear);
    let e;
    if (!g) e = 0;
    else if (o.clutchPedal) { const q = 1 - this.pedal; e = q * q * (3 - 2 * q); }
    else if (this.shiftT > 0) e = this.shiftT < .09 ? .5 : 0;
    else {
      const wd = this.drivenSpeed() * g * RPM;
      e = wd > c.idle * 1.25 && Math.abs(wd - rpm) < 900 ? 1 : clamp((this.rpm - c.idle * 1.12) / (c.launch - c.idle), 0, 1) * .62;
      if (this.thr < .03 && wd < c.idle * 1.3) e = 0;
    }
    const cap = c.tmax * 1.65 * e;

    /* wheels: every step below is solved so that it cannot overshoot */
    for (let i = 0; i < 4; i++) this.w[i] += dt * (-F[i] * R) / M[i];
    let axle = 0;
    if (cap > 0) {
      const wd = g * this.drivenSpeed();
      let give = dt / .16; for (let i = 0; i < 4; i++) give += dt * g * g * P[i] * P[i] / M[i];
      const T = clamp((this.we - wd) / give, -cap, cap);
      this.we -= dt * T / .16; axle = T * g;
      for (let i = 0; i < 4; i++) this.w[i] += dt * axle * P[i] / M[i];
      this.slipClutch = Math.abs(this.we - wd) * RPM;
    }
    for (const d of [0, 2]) if (P[d]) {
      const lc = 25 + c.lsd * Math.abs(axle) * P[d] * 2, tl = clamp((this.w[d] - this.w[d+1]) / (dt * (1 / M[d] + 1 / M[d+1])), -lc, lc);
      this.w[d] -= dt * tl / M[d]; this.w[d+1] += dt * tl / M[d+1];
    }
    if (c.drive === 'AWD') {                                    // centre coupling shifts torque to the axle with grip
      const A = 1 / (M[0] + M[1]) + 1 / (M[2] + M[3]), dw = (this.w[0] + this.w[1] - this.w[2] - this.w[3]) / 2, cap2 = 60 + .25 * Math.abs(axle), t = clamp(dw / (dt * A), -cap2, cap2);
      for (let i = 0; i < 4; i++) this.w[i] += (i < 2 ? -1 : 1) * dt * t / (i < 2 ? M[0] + M[1] : M[2] + M[3]);
    }
    const Bt = 1.25 * W * R * Math.max(c.muF, 1) * this.brk, bf = clamp(c.wf + .17, .5, .8);
    for (let i = 0; i < 4; i++) {
      let T = Bt / 2 * (i < 2 ? bf : 1 - bf);
      if (o.abs && v > 1.5 && T > D[i] * R * .97) T = this._sx[i] < -.10 ? D[i] * R * .55 : Math.min(T, D[i] * R * 1.02);
      if (i > 1 && inp.hb) T += W * .5 * R;
      if (T > 0) this.w[i] -= clamp(this.w[i] * M[i] / dt, -T, T) * dt / M[i];
      this.spin[i] += this.w[i] * dt;
    }

    /* stall, restart, over-rev */
    if (this.running && this.we * RPM < 420 && g) { this.running = false; this.startT = 0; this.events.push(['stall']); }
    if (!this.running && !this.blown) {
      const free = o.clutchPedal ? this.pedal > .8 || !this.gear : true;
      if (free) { this.startT += dt; if (this.startT > .6) { this.running = true; this.we = c.idle / RPM; this.events.push(['start']); } }
    }
    if (!this.blown && this.we * RPM > c.redline + 1300) { this.blown = true; this.running = false; this.events.push(['blown']); }

    /* body */
    let X = 0, Y = 0, Z = 0;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, px = front ? a : -b, py = (i % 2 === 0 ? 1 : -1) * c.track / 2;
      const fx = front ? F[i] * cs - lat[i] * sn : F[i], fy = front ? F[i] * sn + lat[i] * cs : lat[i];
      X += fx; Y += fy; Z += px * fy - py * fx;
    }
    X -= .6 * c.cda * this.vx * v + W * .013 * clamp(this.vx, -1, 1) * (mu0 < .9 ? 6 : 1);
    this.ax = X / c.m; this.ay = Y / c.m;
    this.vx += dt * (this.ax + this.r * this.vy);
    this.vy += dt * (this.ay - this.r * this.vx);
    this.r += dt * Z / c.Iz;
    this.h += this.r * dt;
    const s = Math.sin(this.h), k = Math.cos(this.h);
    this.x += dt * (this.vx * s + this.vy * k);
    this.z += dt * (this.vx * k - this.vy * s);
  }
}
root.AX = Object.assign(root.AX || {}, { CARS, Sim, clamp });
})(typeof window === 'undefined' ? globalThis : window);
