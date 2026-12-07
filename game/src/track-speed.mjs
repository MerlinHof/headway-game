const quarterTurn=Math.PI/2;
const curveFraction=.80,braking=64,platformRun=18;
export const isQuarterTurn=angle=>angle>=quarterTurn-.025;

export function stationCornerLimit(cruise,remaining,brake=braking){
  const reduced=cruise*curveFraction;
  return Math.min(cruise,Math.sqrt(reduced*reduced+2*brake*Math.max(0,remaining-platformRun)));
}
const windows=new WeakMap();

// Recognize sharp elbows even when drawn as a rounded fillet. Compare
// successive same-direction deflections; an S-bend doesn't add up to a corner.
export function sharpCurves(path){
  if(windows.has(path))return windows.get(path);
  const corners=[],{points,lengths}=path;
  let run=null;
  const flush=()=>{
    if(run&&Math.abs(run.turn)>=quarterTurn-.055){
      corners.push([Math.max(0,run.start-12),Math.min(path.length,run.end+12)]);
    }
    run=null;
  };
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],p=points[i],b=points[i+1];
    const delta=Math.atan2(b.y-p.y,b.x-p.x)-Math.atan2(p.y-a.y,p.x-a.x);
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(turn)<.005)continue;
    const at=lengths[i];
    if(run&&(at-run.end>13||Math.sign(turn)!==Math.sign(run.turn)))flush();
    if(run){run.turn+=turn;run.end=at;}else run={start:at,end:at,turn};
  }
  flush();windows.set(path,corners);return corners;
}
export function curveSpeedLimit(path,distance,cruise,brake=braking){
  for(const [start,end] of sharpCurves(path)){
    if(distance>end)continue;
    return stationCornerLimit(cruise,start+platformRun-distance,brake);
  }
  return cruise;
}

// Acceleration and stop braking differ by train; the curve rule does not.
export const EXPRESS_SPEED=3.6;
export const EXPRESS_ACCEL=170;
export const EXPRESS_BRAKE=235;
export function expressCurveLimit(path,distance,base){
  return curveSpeedLimit(path,distance,base*EXPRESS_SPEED,EXPRESS_BRAKE);
}
export function quarterTurnDelay(cruise,acceleration,brake){
  const lost=cruise*(1-curveFraction);
  return .5*(lost/cruise)*lost*(1/acceleration+1/brake)+2*platformRun*(1/(cruise*curveFraction)-1/cruise);
}
const fastTripCache=new WeakMap();
// Timetable approximation: run between stops, not length divided by top speed.
export function expressTripTime(path,base){
  let speeds=fastTripCache.get(path);
  if(!speeds){speeds=new Map();fastTripCache.set(path,speeds);}
  if(speeds.has(base))return speeds.get(base);
  const samples=Math.max(1,Math.ceil(path.length/16)),step=path.length/samples;
  let speed=0,time=0;
  for(let i=1;i<=samples;i++){
    const d=i*step;
    const next=Math.min(Math.sqrt(speed*speed+2*EXPRESS_ACCEL*step),
      Math.sqrt(2*EXPRESS_BRAKE*Math.max(0,path.length-d)),expressCurveLimit(path,d,base));
    time+=step*2/Math.max(14,speed+next);speed=next;
  }
  speeds.set(base,time);return time;
}
