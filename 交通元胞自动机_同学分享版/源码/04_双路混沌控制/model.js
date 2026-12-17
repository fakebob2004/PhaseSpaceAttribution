/* The map and units are shared with scripts/route_choice.py. */
'use strict';
const TwoRoute = (() => {
  const B = 0.4, GAIN = 66, SCALE = 1800, ROUNDS = 480, PERIOD = 4;
  const defaults = {seed: 27, source: 'both', personal: 'A', precision: 1, reverse: 0, limit: 50,
                    target: 'A', departure: 360, release: 401};
  // Different JS engines' exp implementations diverge after chaotic warmup.
  // Evaluate exp(-z) with the same operations: |r| <= ln(2)/2, 14 Taylor terms.
  function share(z) {
    const n = Math.round(-z / Math.LN2);
    const r = -z - n * Math.LN2;
    let value = 1;
    for (let k = 14; k >= 1; k--) value = 1 + r * value / k;
    return 1 / (1 + (2 ** n) * value);
  }
  const logit = x => Math.log(x / (1 - x));

  // The public recommendation is the direction, never a numerical cost or
  // memory. Response strength belongs to the simulated population only.
  function broadcast(m) { return m < 0 ? 'A' : m > 0 ? 'B' : 'equal'; }
  function respond(z, m, advice) {
    const direction = advice === 'A' ? 1 : advice === 'B' ? -1 : 0;
    return z + direction * GAIN * Math.abs(m);
  }
  function step({z, m}, u = 0, reverse = false) {
    const y = share(z) + u;
    if (!(y >= 0 && y <= 1)) throw new RangeError('不可行的路线份额');
    const next = 0.5 * (m + y - B);
    const advice = broadcast(reverse ? -next : next);
    return {z: respond(z, next, advice), m: next, advice};
  }

  // Root of step^4(s) - s, verified by tests/test_route_control.py.
  const orbit = [{z: 0.3587682436955544, m: 0.1755820139890686}];
  for (let k = 1; k < PERIOD; k++) orbit.push(step(orbit[k - 1]));
  const X = share(orbit[0].z);
  const K = 0.01319760981186176; // unstable left eigenvector projected through phases 2..4

  function initial(seed, rounds = 4000) {
    // Mix neighboring integer seeds before drawing the initial log odds.
    let draw = seed;
    for (let i = 0; i < 5; i++) draw = (Math.imul(1664525, draw) + 1013904223) >>> 0;
    let state = {z: draw / 4294967296 * 8 - 4, m: 0};
    for (let k = 0; k < rounds; k++) state = step(state);
    return state;
  }

  // The traveller only gets the duration of the route they actually took.
  function trip(route, y, resolution) {
    const cost = route === 'A' ? (1 - B) * y : B * (1 - y);
    return {route, seconds: Math.round((600 + SCALE * cost) / resolution) * resolution};
  }
  function splitFromTrip({route, seconds}) {
    const cost = (seconds - 600) / SCALE;
    const y = route === 'A' ? cost / (1 - B) : 1 - cost / B;
    return Math.min(1, Math.max(0, y));
  }

  // Navigation-only comparator. Fit conditional means on an independent
  // uncontrolled trajectory, never the hidden states of the evaluated run.
  const patterns = new Map();
  function learnPatterns() {
    let state = initial(171234), key = '';
    for (let i = 0; i < 40000; i++) {
      key = (key + state.advice).slice(-8);
      if (key.length === 8) {
        const item = patterns.get(key) || {x: 0, m: 0, n: 0};
        item.n++; item.x += share(state.z); item.m += state.m;
        patterns.set(key, item);
      }
      state = step(state);
    }
  }

  class Observer {
    constructor(cfg) {
      this.cfg = cfg;
      this.memory = 0;
      this.z = null;
      this.key = '';
      if (cfg.source === 'nav' && !patterns.size) learnPatterns();
    }
    // At departure the ONLY new input is the public recommendation.
    estimate(advice) {
      if (this.cfg.source === 'nav') {
        this.key = (this.key + advice).slice(-8);
        const item = patterns.get(this.key);
        return item ? {x: item.x / item.n, m: item.m / item.n} : {x: null, m: null};
      }
      const direction = this.cfg.source === 'trip' ? broadcast(this.memory) : advice;
      if (this.z !== null) this.z = respond(this.z, this.memory, direction);
      return {x: this.z === null ? null : share(this.z), m: this.memory};
    }
    // Only after arrival. A near-saturated split makes the inverse logit
    // ill-conditioned. Keep a consistent earlier prediction or abstain.
    arrive(record, u) {
      if (this.cfg.source === 'nav') return;
      let y = splitFromTrip(record);
      const x = y - u;
      if (x > .025 && x < .975) this.z = logit(x);
      else if (this.z !== null && Math.abs(share(this.z) - x) < 2 * this.cfg.precision / (SCALE * B)) {
        y = Math.min(1, Math.max(0, share(this.z) + u));
      } else this.z = null;
      this.memory = 0.5 * (this.memory + y - B);
    }
  }

  // Phase 2 has nearly empty A, phase 4 nearly empty B.
  function allowed(t, cfg) {
    const lag = cfg.target === 'A' ? 1 : 3;
    return cfg.target === 'any' || (cfg.departure - t - lag) % PERIOD === 0;
  }

  function decide(t, cfg, next, estimate) {
    if (t >= cfg.release || !cfg.limit) return {request: 0, reason: '控制关闭'};
    if (t < 9) return {request: 0, reason: '积累观测'};
    if (t < next || !allowed(t, cfg)) return {request: 0, reason: '等待窗口'};
    const {x, m} = estimate;
    if (x == null || x < 0.28 || x > 0.86 || Math.abs(m - orbit[0].m) > 0.052)
      return {request: 0, reason: '等待轨道靠近'};
    // Cancel the unstable component after one loop, retaining the exact
    // sigmoid change. Quantize the requested correction in units of 0.001.
    const pulse = K * (logit(x) - orbit[0].z) - (x - X) - (m - orbit[0].m);
    const units = Math.round(1000 * pulse);
    if (Math.abs(units) > cfg.limit) return {request: 0, reason: '超出额度'};
    return {request: units ? units / 1000 : 0, reason: units ? '微调分流' : '无需调整'};
  }

  function validate(cfg) {
    if (!['both', 'nav', 'trip'].includes(cfg.source) || !['A', 'B', 'alternate'].includes(cfg.personal) || !['any', 'A', 'B'].includes(cfg.target))
      throw new RangeError('未知的观测或通勤模式');
    for (const [key, min, max] of [['seed', 1, 99999], ['precision', 1, 300], ['reverse', 0, ROUNDS],
      ['limit', 0, 100], ['departure', 1, ROUNDS], ['release', 1, ROUNDS + 1]]) {
      if (!Number.isInteger(cfg[key]) || cfg[key] < min || cfg[key] > max) throw new RangeError(key);
    }
  }

  // Retrospective scoring only. A full lap must pass both tests at all four
  // samples. No measured phase, score, or baseline goes to the observer.
  function matches(state, phase) {
    const ref = orbit[phase];
    return Math.abs(share(state.z) - share(ref.z)) <= 0.04 && Math.abs(state.m - ref.m) <= 0.02;
  }

  function run(options = {}) {
    const cfg = {...defaults, ...options};
    validate(cfg);
    const observer = new Observer({source: cfg.source, precision: cfg.precision});
    let state = initial(cfg.seed, 3999), base = state, next = 1, streak = 0, best = 0, pulses = 0;
    let lastPulse = 0, previousTrip = null;
    const rows = [];
    for (let t = 1; t <= ROUNDS; t++) {
      const prevZ = state.z;
      state = step(state, lastPulse, t === cfg.reverse);
      base = step(base, 0, t === cfg.reverse);
      const estimate = observer.estimate(cfg.source === 'trip' ? null : state.advice);
      const {request, reason} = decide(t, cfg, next, estimate);
      const x = share(state.z);
      // An infeasible request is rejected without revealing the true split.
      const u = x + request >= 0 && x + request <= 1 ? request : 0;
      if (u) { next = t + PERIOD; pulses++; }
      lastPulse = u;
      const usual = cfg.personal === 'alternate' ? (t % 2 ? 'A' : 'B') : cfg.personal;
      const route = t === cfg.departure && cfg.target !== 'any' ? cfg.target : usual;
      const record = trip(route, x + u, cfg.precision);
      if (cfg.source !== 'nav') observer.arrive(record, u);
      const phase = orbit.findIndex((_, i) => matches(state, i));
      const previous = rows.at(-1);
      if (phase < 0 || (previous && phase !== (previous.phase + 1) % PERIOD)) streak = 0;
      if (phase === 0 && streak === 0) streak = 1;
      else if (streak && phase >= 0) streak++;
      const laps = Math.floor(streak / PERIOD);
      if (t < cfg.release) best = Math.max(best, laps);
      rows.push({t, ...state, prevZ, x, y: x + u, base: share(base.z),
                 ...record, lastRoute: previousTrip?.route, lastSeconds: previousTrip?.seconds,
                 estimate: estimate.x, memory: estimate.m, request, u, reason: request !== u ? '余量不足' : reason,
                 phase, laps, best, pulses, window: allowed(t, cfg)});
      previousTrip = record;
    }
    return rows;
  }

  return {B, GAIN, SCALE, PERIOD, ROUNDS, defaults, orbit, K, share, logit, step, initial,
          respond, broadcast, trip, splitFromTrip, Observer, allowed, decide, run};
})();
if (typeof module !== 'undefined') module.exports = TwoRoute;
