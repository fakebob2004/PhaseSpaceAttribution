'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {reference,simulate,summary}=require('../scripts/habit_cycles.cjs');

test('habit map reproduces doubling and coexisting periods',()=>{
  assert.deepEqual([20,28,31,32].map(a=>reference(a).period),[1,2,4,8]);
  assert.equal(reference(31,-2).period,3);
  assert.ok(Math.abs(reference(66).exponent-.42)<.02);
});

test('delayed reports change actual choices, without forcing physical periodicity',()=>{
  const run=coupling=>simulate({gain:31,z0:-2,cars:240,delay:20,coupling});
  const control=run(0),weak=run(.01),live=run(1);
  for(const i of [0,1]){
    assert.deepEqual(live[i].slice(0,5),control[i].slice(0,5));
    assert.ok(live[i].some(r=>r.input!==0));
    assert.notDeepEqual(live[i].map(r=>r.chosen),control[i].map(r=>r.chosen));
    assert.equal(control[i].slice(0,12).reduce((n,r)=>n+r.chosen[0]+r.chosen[1],0),120);
    assert.equal(summary(control[i]).state,3);
    const s=summary(weak[i]);
    assert.deepEqual([s.state,s.policy,s.bookings,s.speed],[null,3,null,null]);
  }
});
