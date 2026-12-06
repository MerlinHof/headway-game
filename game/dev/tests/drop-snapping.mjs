import assert from 'node:assert/strict';
import {MapView} from '../../src/map.mjs';
import {snapTrack,snapCoach,inInventory} from '../../src/drop.mjs';

const p=(x,y)=>({x,y});
const path=(a,b)=>({points:[a,b],lengths:[0,200],length:200});
const game={
  s:{routes:[{id:0,ids:[0,1]},{id:1,ids:[2,3]}],trains:[]},
  geo:{lines:new Map([[0,new Map([['0:1',path(p(-100,0),p(100,0))]])],
    [1,new Map([['2:3',path(p(0,-100),p(0,100))]])]])},
  canAttach:train=>!train.blocked,
  trainPath:train=>game.geo.lines.get(train.line).values().next().value,
  reversesNext:()=>false, pathAfter:()=>null,coachAt:()=>null
};
const view=Object.assign(Object.create(MapView.prototype),{cam:{z:1}});
const source={line:0,distance:93,cars:0},full={line:0,distance:97,cars:3,blocked:true};
const near={line:0,distance:125,cars:0},far={line:0,distance:178,cars:0};
const other={line:1,distance:97,cars:0};
game.s.trains.push(source,full,far,near,other);

assert.equal(snapTrack(view,game,p(1,1)),null,'no accidental target at the crossing');
const track=snapTrack(view,game,p(1,1),{line:0,coach:true});
assert.equal(track.line,0,'held route wins a close crossing');
assert.equal(snapTrack(view,game,p(2,18),{line:0,coach:true}).line,1,'moves to another route intentionally');
assert.equal(snapCoach(view,game,p(1,1),track,source,false),near,'skips source, full and other route');
assert.equal(snapCoach(view,game,p(-70,0),track,source,false),null,'rejects distant candidates');
assert.equal(snapTrack(view,game,p(60,27),{line:0}).line,0,'train can snap outside its old radius');
assert.equal(snapTrack(view,game,p(60,32),{line:0}),null,'train does not jump from far away');
const bounds={left:300,right:399,top:650,bottom:690,width:99,height:40};
assert(inInventory(p(285,631),bounds));
assert(inInventory(p(418,714),bounds,true));
assert(!inInventory(p(360,735),bounds,true));
assert(!inInventory(p(250,660),bounds,true));
console.log('PASS route lock, eligible nearest coach recipient, train range and bounded inventory drop.');
