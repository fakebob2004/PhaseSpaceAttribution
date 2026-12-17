'use strict';
const Commute = ((T) => {
  const defaults = {seed: 27, departure: 360, target: 'A', lead: 6, flex: 0, demand: 1000,
                    mode: 'once', source: 'both', precision: 1, personal: 'A'};
  const roads = ['A', 'B'];

  function settings(options) {
    const c = {...defaults, ...options};
    for (const [key, values] of Object.entries({source: ['trip','nav','both'],
      mode: ['once','passive'], personal: ['A','B','alternate'], target: ['A','B','auto']})) {
      if (!values.includes(c[key])) throw new RangeError(key);
    }
    for (const [key, lo, hi] of [['seed',1,99999], ['departure',1,T.ROUNDS], ['lead',0,12],
      ['flex',0,6], ['demand',1,100000], ['precision',1,300]]) {
      if (!Number.isInteger(c[key]) || c[key] < lo || c[key] > hi) throw new RangeError(key);
    }
    return c;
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
  function plan({x, m}, {departure, lead, flex, target, demand, mode}) {
    const start = Math.max(1, departure - lead);
    const end = Math.min(T.ROUNDS, departure + flex);
    const routes = target === 'auto' ? roads : [target];
    const fallback = {t: departure, route: routes[0], when: null, extra: null, seconds: null};
    if (!(x > 0 && x < 1 && Number.isFinite(m)))
      return {start, end, chosen: fallback, passive: fallback, candidates: []};
    const candidates = [];
    function evaluate(when, extra) {
      let s = {z: T.logit(x), m};
      for (let t = start; t <= end; t++) {
        if (t >= departure) {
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
    if (mode === 'once') {
      for (let t = start; t < departure; t++) for (const route of roads) evaluate(t, route);
    }
    return {start, end, chosen: best(candidates), passive, candidates};
  }

  function run(options = {}) {
    const cfg = settings(options);
    const {seed, source, precision, personal, departure, lead, flex, demand, target, mode} = cfg;
    const start = Math.max(1, departure - lead);
    const observer = new T.Observer({source, precision});
    let s = T.initial(seed, 3999), base = s, previous = null, extra = null, decision;
    const rows = [];
    for (let t = 1; t <= T.ROUNDS; t++) {
      const prevZ = s.z, basePrevZ = base.z;
      s = advance(s, extra, demand);
      base = T.step(base);
      const estimate = t <= start ? observer.estimate(source === 'trip' ? null : s.advice) : null;
      if (t === start) {
        decision = plan(estimate, {departure, lead, flex, demand, target, mode});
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
