'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Drive=require('../交通元胞自动机_同学分享版/源码/07_世界在为我让步/camera.js');
const path=[
  {id:0,from:0,u:0,points:[[0,0],[100,0]],offsets:[0,100]},
  {id:1,from:1,u:2,points:[[100,-100],[100,0]],offsets:[0,100]}
];
const cfg={path,seg:{e:path[0]},f:.4,car:{x:40,y:0},W:1100,H:800,scale:.25,X:50,Y:80,dt:1,follow:true};
test('camera looks ahead into the next directed edge and keeps the car anchored',()=>{
  const cam=new Drive.Camera();
  const view=cam.update(cfg);
  assert.equal(view.angle,-Math.PI/2);
  assert.equal(view.y-40*view.scale,.66*cfg.H);
  const turn=cam.update({...cfg,f:.95,car:{x:95,y:0},dt:.05});
  assert.ok(turn.angle>view.angle&&turn.angle<0);
  const end=cam.update({...cfg,seg:{e:path[1]},f:1,car:{x:100,y:-100}});
  assert.ok(Math.abs(end.angle)<.01);
  assert.deepEqual(cam.update({...cfg,follow:false}),{x:50,y:80,angle:0,scale:.25});
});
test('same playback scale before and after departure, independent of duration',()=>{
  for(const duration of [3,8]){
    assert.equal(Drive.advance(-1,1,30,duration),-.5);
    assert.equal(Drive.advance(0,1,30,duration),.5);
    assert.equal(Drive.advance(0,6,30,duration),3);
    assert.equal(Drive.advance(0,16,30,duration),duration);
  }
});
