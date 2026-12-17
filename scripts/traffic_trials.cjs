// Controlled extensions of the existing CA models, in memory only.
const assert = require('node:assert/strict');
const {loadDemo, names, comparison} = require('./compare_traffic.cjs');
const seeds = Array.from({length: 20}, (_, i) => i + 1);

function finish(sim) {
  sim.cfg.demand = 0;
  while (sim.trips.length < sim.arrivals) {
    assert(sim.t < 7200, 'Queue failed to drain');
    sim.step();
  }
  assert.equal(sim.trips.length, sim.arrivals);
  return sim.trips.filter(c => c.start >= 300).sort((a, b) => a.id - b.id);
}

// Route the same tagged commuter down A at t=900 in every run. Original draws
// are by time and location, so giving the extra car id=0 preserves paired noise.
function priorityTrial() {
  const {Traffic, mean} = loadDemo(names[0]);
  function run(seed, redirected) {
    const sim = new Traffic({seed, adaptive: true});
    const original = sim.guidance.bind(sim);
    sim.guidance = () => redirected.has(sim.t) ? {prob: 0} : original();
    for (let t = 0; t < 1800; t++) {
      if (t === 900) {
        sim.roads[0].queue.push({id: 0, start: t, x: 0, v: 0});
        sim.arrivals++;
      }
      sim.step();
    }
    return finish(sim);
  }
  const refs = seeds.map(seed => run(seed, new Set()));
  return [0, 1, 2, 4, 8].map(budget => {
    const pairs = seeds.map((seed, i) => {
      const ref = refs[i];
      // Inside this 30 s window the 60 s feedback still predates intervention.
      const selected = ref.filter(c => c.lane === 0 && c.start >= 870 && c.start < 900)
        .slice(0, budget);
      const times = new Set(selected.map(c => c.start));
      const trips = budget ? run(seed, times) : ref;
      assert.equal(trips[0].id, 0);
      let extra = 0, harmed = 0, changed = 0;
      for (const [j, car] of trips.entries()) {
        assert.equal(car.id, ref[j].id);
        assert.equal(car.start, ref[j].start);
        if (times.has(car.start)) assert.equal(car.lane, 1);
        if (!j) continue;
        extra += car.time - ref[j].time;
        if (car.time > ref[j].time) harmed++;
        if (car.lane !== ref[j].lane) changed++;
      }
      return {direct: times.size, changed, boss: trips[0].time,
        saved: ref[0].time - trips[0].time, extra, harmed};
    });
    return {budget, ...averages(pairs, mean), wins: pairs.filter(p => p.saved > 0).length};
  });
}

function averages(rows, mean) {
  return Object.fromEntries(Object.keys(rows[0]).map(k => [k, mean(rows.map(row => row[k]))]));
}

// Tag every tenth arrival. Keep its original type for the lane-entry decision.
function slowTrial() {
  const {Traffic, drivers, mean} = loadDemo(names[1]);
  const tagged = drivers.push({...drivers[1]}) - 1;
  class Fleet extends Traffic {
    enter(road) {
      super.enter(road);
      for (const c of road.cars) if (c.id % 10 === 0) c.type = tagged;
    }
  }
  const rows = [];
  for (const change of [false, true]) {
    for (const cap of [10, 9, 8, 7, 6, 5]) {
      drivers[tagged].max = cap;
      const trials = seeds.map(seed => {
        const sim = new Fleet({seed, mix: 3, strength: 0, change});
        for (let t = 0; t < 1800; t++) sim.step();
        const trips = finish(sim);
        return {other: mean(trips.filter(c => c.type !== tagged).map(c => c.time)),
          marked: mean(trips.filter(c => c.type === tagged).map(c => c.time))};
      });
      rows.push({change, cap, ...averages(trials, mean)});
    }
  }
  return rows;
}

// Impose a merge at t=0, bypassing autonomous willingness and gap checks.
// Keep the existing two-lane occupancy and braking rules for all subsequent motion.
function mergeTrial() {
  const {Traffic, drivers, GAP, occupies} = loadDemo(names[1]);
  drivers[1].slow = 0;
  function run(gap, merge) {
    const sim = new Traffic({demand: 0, change: false});
    const car = (id, x, lane) => ({id, x, lane, side: lane, v: 10, type: 1, ready: 0});
    const followers = Array.from({length: 7}, (_, i) => car(i+1, 92 - i*14, 0));
    const entrant = car(0, 92 + GAP + gap, 1);
    if (merge) entrant.move = {at: 0, from: 1, to: 0};
    sim.roads[0].cars = [entrant, ...followers];
    const braking = new Set();
    for (let t = 0; t < 9; t++) {
      sim.step();
      let front = Infinity;
      for (const c of sim.roads[0].cars) {
        assert(c.v >= 0 && c.x < 208);
        if (occupies(c, 0)) {
          assert(front - c.x >= GAP);
          front = c.x;
        }
        if (c.id && c.brake) braking.add(c.id);
      }
    }
    return {brakes: braking.size, distance: followers.reduce((s, c) => s + c.x, 0)};
  }
  return Array.from({length: 13}, (_, i) => {
    const gap = i + 2, base = run(gap, false), cut = run(gap, true);
    assert.equal(base.brakes, 0);
    return {gap, brakes: cut.brakes, lostMeters: 1.5 * (base.distance - cut.distance)};
  });
}

const trials = {delay: () => names.map(comparison), priority: priorityTrial,
  slow: slowTrial, merge: mergeTrial};
const selection = process.argv.slice(2);
const keys = selection.length ? selection : Object.keys(trials);
console.log(JSON.stringify(Object.fromEntries(keys.map(k => [k, trials[k]()])), null, 2));
