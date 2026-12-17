'use strict';
const Commute = ((T) => {
  const defaults = {seed: 27, departure: 360, target: 'A', lead: 6, flex: 0, demand: 1000,
                    mode: 'once', taxi: null, taxiFlex: 0, taxiRoute: 'auto',
                    source: 'both', precision: 1, personal: 'A'};
  const roads = ['A', 'B'];

  function settings(options) {
    const c = {...defaults, ...options};
    for (const [key, values] of Object.entries({source: ['trip','nav','both'],
      mode: ['once','manual','passive'], taxiRoute: ['A','B','auto'], personal: ['A','B','alternate'], target: ['A','B','auto']})) {
      if (!values.includes(c[key])) throw new RangeError(key);
    }
    for (const [key, lo, hi] of [['seed',1,99999], ['departure',1,T.ROUNDS], ['lead',0,12],
      ['flex',0,6], ['taxiFlex',0,6], ['demand',1,100000], ['precision',1,300]]) {
      if (!Number.isInteger(c[key]) || c[key] < lo || c[key] > hi) throw new RangeError(key);
    }
    if (c.taxi !== null && (!Number.isInteger(c.taxi) || c.taxi < 1 || c.taxi > T.ROUNDS))
      throw new RangeError('taxi');
    if (c.mode === 'manual' && c.taxi === null) throw new RangeError('请选择打车轮次。');
    return c;
  }

  function timing({departure, lead, flex, mode, taxi, taxiFlex = 0}) {
    const lock = Math.max(1, departure - lead);
    const end = Math.min(T.ROUNDS, departure + flex);
    if (mode === 'passive') return {start:lock, end, firstCall:null, lastCall:null};
    // Without an explicit taxi window, keep the original automatic search.
    const firstCall = taxi ?? lock;
    const lastCall = taxi == null ? departure - 1 : Math.min(taxi + taxiFlex, end - 1);
    if (firstCall > lastCall) {
      if (mode === 'manual') throw new RangeError('打车必须比实际出发至少早一轮。请提前打车或推迟出发。');
      return {start:lock, end, firstCall:null, lastCall:null};
    }
    return {start:Math.min(lock, firstCall), end, firstCall, lastCall};
  }

  // One extra trip adds load on ONE road. The original travellers keep their
  // routes. Only the next round's cost memory and recommendation can change.
  function advance(state, extra, demand) {
    if (!extra) return T.step(state);
    const difference = (extra === 'A' ? 1 - T.B : -T.B) / demand;
    const m = .5 * (state.m + (T.share(state.z) - T.B + difference));
    const advice = T.broadcast(m);
    return {z: T.respond(state.z, m, advice), m, advice};
  }

  function time(route, x, extra, demand, precision = 1) {
    // The corresponding cost increases only on the occupied road.
    const load = extra !== route ? x : x + (route === 'A' ? 1 : -1) / demand;
    return T.trip(route, load, precision).seconds;
  }

  // Available at the decision round only. No seed, true state, realized
  // future observations or reference trajectory are available to the search.
  function plan({x, m}, options) {
    const {departure, target, demand, mode, taxiRoute = 'auto'} = options;
    const window = timing(options);
    const {start, end, firstCall, lastCall} = window;
    const routes = target === 'auto' ? roads : [target];
    const taxis = taxiRoute === 'auto' ? roads : [taxiRoute];
    const manual = mode === 'manual';
    if (!(x > 0 && x < 1 && Number.isFinite(m))) {
      const passive = {t:departure, route:routes[0], when:null, extra:null, seconds:null};
      const chosen = manual ? {...passive, t:Math.max(departure,firstCall+1), when:firstCall, extra:taxis[0]} : passive;
      return {...window, chosen, passive, candidates:[]};
    }
    const candidates = [];
    function evaluate(when, extra) {
      let s = {z:T.logit(x), m};
      for (let t = start; t <= end; t++) {
        if (t >= departure && (when === null || when < t)) {
          for (const route of routes) {
            const seconds = time(route, T.share(s.z), null, demand);
            candidates.push({t, route, when, extra, seconds});
          }
        }
        if (t < end) s = advance(s, t === when ? extra : null, demand);
      }
    }
    evaluate(null, null);
    const best = list => list.reduce((a,b) => a.seconds <= b.seconds ? a : b);
    const passive = best(candidates);
    const passiveCount = candidates.length;
    if (firstCall !== null) {
      for (let t = firstCall; t <= lastCall; t++) for (const route of taxis) evaluate(t, route);
    }
    // An explicit booking is honored even if the passive comparison is faster.
    const chosen = best(manual ? candidates.slice(passiveCount) : candidates);
    return {...window, chosen, passive, candidates};
  }

  function run(options = {}) {
    const cfg = settings(options);
    const {seed, source, precision, personal, ...optionsForPlan} = cfg;
    const {departure, demand} = optionsForPlan;
    const {start} = timing(optionsForPlan);
    const observer = new T.Observer({source, precision});
    let s = T.initial(seed, 3999), base = s, previous = null, extra = null, decision;
    const rows = [];
    for (let t = 1; t <= T.ROUNDS; t++) {
      const prevZ = s.z, basePrevZ = base.z;
      s = advance(s, extra, demand);
      base = T.step(base);
      const estimate = t <= start ? observer.estimate(source === 'trip' ? null : s.advice) : null;
      if (t === start) {
        decision = plan(estimate, optionsForPlan);
      }
      const x = T.share(s.z), natural = T.share(base.z);
      const chosen = decision?.chosen;
      extra = chosen?.when === t ? chosen.extra : null;
      const route = chosen?.t === t ? chosen.route :
        personal === 'alternate' ? (t % 2 ? 'A' : 'B') : personal;
      const seconds = time(route, x, extra, demand, precision);
      rows.push({t, prevZ, z:s.z, basePrevZ, baseZ:base.z, x, natural, advice:s.advice,
        lastRoute:previous?.route, lastSeconds:previous?.seconds, route, seconds, extra,
        estimate:estimate?.x, memory:estimate?.m});
      if (t < start && source !== 'nav') observer.arrive({route, seconds}, 0);
      previous = {route, seconds};
    }
    // After-the-fact comparisons. Keep the actual time and route fixed for
    // the paired effect, even if the passive plan would have chosen differently.
    const {chosen, passive} = decision;
    for (const row of rows) {
      row.duration = time(chosen.route, row.x, row.extra, demand);
      row.baseline = time(chosen.route, row.natural, null, demand);
    }
    const at = rows[chosen.t-1], saved = at.baseline - at.duration;
    const usual = time(personal === 'alternate' ? (departure % 2 ? 'A' : 'B') : personal,
                       rows[departure-1].natural, null, demand);
    const passiveTime = time(passive.route, rows[passive.t-1].natural, null, demand);
    return {cfg, decision, rows, at, saved, usual, passiveTime};
  }
  return {defaults, settings, plan, run, advance, time};
})(typeof module !== 'undefined' && module.exports
  ? require('../04_双路混沌控制/model.js') : TwoRoute);
if (typeof module !== 'undefined') module.exports = Commute;
