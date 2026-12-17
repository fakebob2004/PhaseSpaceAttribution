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
