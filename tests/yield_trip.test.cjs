'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {run}=require('../scripts/yield_trip.cjs');

test('same B commute, one earlier A departure, opposite effects five seconds apart',()=>{
  for(const [start,delta] of [[985,59.35],[990,-18.2]]){
    const a=run(start,false),b=run(start,true);
    assert.equal(a.ghostArrival,undefined);
    assert.ok(b.ghostArrival<start);
    assert.equal(+(a.seconds-b.seconds).toFixed(2),delta);
    for(const trip of [a,b]){
      assert.equal(trip.frames.length,Math.round(trip.seconds*20)+1);
      assert.equal(trip.frames[0].x,0);
      assert.equal(trip.frames.at(-1).x,1600);
      assert.ok(trip.frames.every((f,i)=>!i||f.x>=trip.frames[i-1].x));
    }
  }
});

test('conditional targeting validates one early A trip in the heavier fleet',()=>{
  const {target}=require('../scripts/yield_trip.cjs');
  const plan=target(985,320,7);
  assert.equal(plan.cars,320);
  assert.equal(plan.trials.length,10);
  assert.ok(plan.trials.every(t=>Number.isFinite(t.score)));
  assert.ok(plan.baseline>214);
  const trip=run(985,true,plan);
  assert.ok(trip.ghostArrival<985);
  assert.equal(trip.seconds,plan.seconds);
  assert.ok(plan.baseline-trip.seconds>50);
  assert.equal(plan.seconds,Math.min(...plan.trials.filter(t=>t.arrival<985).map(t=>t.seconds)));
});

test('early merge separates the two commuters before the original clears the queue',()=>{
  const plan=require('../scripts/yield_trip.cjs').target(1040);
  const a=run(1040,false,plan),b=run(1040,true,plan);
  assert.equal(plan.bSection,4);
  assert.ok(a.frames[2400].x<480 && b.frames[2400].x>1100);
  assert.ok(a.slow>110 && b.slow<30);
  assert.ok(a.seconds-b.seconds>75);
});
