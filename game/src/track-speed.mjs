const quarterTurn=Math.PI/2;
const curveFraction=.80,braking=64,platformRun=18;
export const isQuarterTurn=angle=>angle>=quarterTurn-.025;

export function stationCornerLimit(cruise,remaining){
  const reduced=cruise*curveFraction;
  return Math.min(cruise,Math.sqrt(reduced*reduced+2*braking*Math.max(0,remaining-platformRun)));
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
export function curveSpeedLimit(path,distance,cruise){

  for(const [start,end] of sharpCurves(path)){
    if(distance>end)continue;
    return stationCornerLimit(cruise,start+platformRun-distance);
  }
  return cruise;
}
