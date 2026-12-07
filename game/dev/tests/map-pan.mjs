import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {routePress} from '../../src/route-drag.mjs';

const src=readFileSync(new URL('../../src/app.mjs',import.meta.url),'utf8');
const input=src.slice(src.indexOf('function pinchMeasure()'),src.indexOf("window.addEventListener('pointermove',dragMove)"));
function fixture(){
  const listeners=new Map(),calls=[];
  let stop=null;
  const canvas={addEventListener:(event,fn)=>listeners.set(event,fn),setPointerCapture(){},focus(){}};
  const view={cam:{z:1},world:(x,y)=>({x,y}),pan:(...args)=>calls.push(['pan',...args]),zoomAt:(...args)=>calls.push(['zoom',...args]),
    stationHit:()=>stop,directionHit:()=>null,endpointHit:()=>null,vehicleHit:()=>null,trackHit:()=>null};
  const ctx={canvas,view,screen:'game',gesture:null,cameraGesture:null,armed:null,touches:new Map(),selected:2,selectedTrain:8,
    game:{},sound:{activate(){}},routePress,dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
    cancelDrag(){ctx.gesture=null;ctx.cameraGesture=null;},stationGesture:()=>({id:0,kind:'route'}),
    attachGesture:(evt,g)=>{ctx.gesture={...g,pointer:evt.pointerId};calls.push([g.kind]);}};
  runInNewContext(input,ctx);
  const event=(x,y,pointerType='mouse',pointerId=1,type='pointermove')=>({
    clientX:x,clientY:y,pointerType,pointerId,button:0,type,preventDefault(){}
  });
  return {ctx,calls,stop:(x,y)=>stop={x,y},down:(...args)=>listeners.get('pointerdown')(event(...args)),
    move:(...args)=>ctx.dragMove(event(...args)),up:(x,y,pointerType,pointerId)=>ctx.dragEnd(event(x,y,pointerType,pointerId,'pointerup'))};
}
for(const pointer of ['touch','mouse']){
  const f=fixture();
  f.down(100,100,pointer); f.move(102,102,pointer);
  assert.deepEqual(f.calls,[],'pointer jitter is not a pan');
  f.move(120,126,pointer);f.up(120,126,pointer,1);
  assert.deepEqual(f.calls,[['pan',20,26]]);
  assert.equal(f.ctx.selected,2,'dragging empty background preserves selected line');
  assert.equal(f.ctx.cameraGesture,null);
  f.down(80,30,pointer);f.up(80,30,pointer,1);
  assert.equal(f.ctx.selected,null,'tapping the background still clears selection');
}
const pinch=fixture();
pinch.down(100,100,'touch',1);pinch.down(140,100,'touch',2);pinch.move(160,100,'touch',2);
assert.deepEqual(pinch.calls,[['pan',10,0],['zoom',130,100,1.5]]);
pinch.up(160,100,'touch',2);pinch.up(100,100,'touch',1);
assert.equal(pinch.ctx.cameraGesture,null);
const station=fixture();
station.stop(100,100);station.down(100,100,'touch',1);
assert.deepEqual(station.calls,[['route']],'a station touch still begins a route, not a pan');
