const quarterTurn=Math.PI/2;
const windows=new WeakMap();

// Recognize sharp elbows even when drawn as a rounded fillet. Compare
// successive same-direction deflections; an S-bend doesn't add up to a corner.
export function sharpCurves(path){
  if(windows.has(path))return windows.get(path);
  const corners=[],{points,lengths}=path;
  let run=null;
  const flush=()=>{
    if(run&&Math.abs(run.turn)>=quarterTurn-.055){
      corners.push([Math.max(0,run.start-5),Math.min(path.length,run.end+5)]);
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
  const reduced=cruise*.85;
  for(const [start,end] of sharpCurves(path)){
    if(distance>end)continue;
    const braking=2*108*Math.max(0,start-distance);
    return Math.min(cruise,Math.sqrt(reduced*reduced+braking));
  }
  return cruise;
}
