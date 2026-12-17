'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Streets=require('../交通元胞自动机_同学分享版/源码/07_世界在为我让步/streets.js');

test('a local queue changes the nearby samples and respects reverse direction',()=>{
  const cars=[{x:0,v:1},{x:7,v:1},{x:14,v:2}];
  const lane={length:150,cars},empty={length:150,cars:[]};
  const forward=Streets.speeds(lane,null,10,60);
  const reverse=Streets.speeds(empty,lane,10,60);
  assert.ok(forward[0]<15&&forward[10]===60);
  assert.ok(reverse[10]<15&&reverse[0]===60);
  assert.ok(forward[2]>forward[1]&&forward[2]<forward[3]);
});
