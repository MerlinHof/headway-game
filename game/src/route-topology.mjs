// A planned route's stop list is replaced, never edited in place.
const cache=new WeakMap();
export function routeTopology(route){
  const {ids,loop}=route;
  const previous=cache.get(route);
  if(previous?.ids===ids&&previous.loop===loop)return previous;
  const index=new Map(),steps=new Map(),legs=[];
  for(const [i,stop] of ids.entries()){
    index.set(stop,i);
    if(i>0)legs.push([ids[i-1],stop]);
    const step=dir=>{
      let j=i+dir;
      if(loop)j=(j+ids.length)%ids.length;
      else if(j<0||j>=ids.length){dir=-dir;j=i+dir;}
      return [ids[j],dir];
    };
    steps.set(stop,[step(-1),step(1)]);
  }
  if(loop)legs.push([ids.at(-1),ids[0]]);
  const result={ids,loop,index,steps,legs};
  cache.set(route,result);
  return result;
}
export function nextStop(route,id,dir){
  return routeTopology(route).steps.get(id)?.[dir>0?1:0]??null;
}
export function direction(route,a,b){
  const {ids,loop,index}=routeTopology(route);
  return ids[(index.get(a)??-1)+1]===b||loop&&ids.at(-1)===a&&ids[0]===b?1:-1;
}

export function connectedRoutes(routes){
  const membership=new Map();
  for(const route of routes)for(const id of route.ids){
    if(!membership.has(id))membership.set(id,[]);
    membership.get(id).push(route);
  }
  return membership;
}

// Penalize short hooks that overshoot the rectangle between adjacent stops.
// With octolinear rails the necessary one-elbow route always stays inside
// it. Big deviations still remain available for shoreline/station bypasses.
export function localHookCost(points){
  if(points.length<4)return 0;
  const start=points[0],end=points.at(-1);
  const x0=Math.min(start.x,end.x),x1=Math.max(start.x,end.x);
  const y0=Math.min(start.y,end.y),y1=Math.max(start.y,end.y);
  let excess=0;
  for(let i=1;i<points.length-1;i++){
    const {x,y}=points[i];
    excess=Math.max(excess,x0-x,x-x1,y0-y,y-y1);
  }
  // Strongest on noticeable but short jogs. Do not penalize broad, clean
  // detours (e.g. intentionally using the next dry strip along a river).
  if(excess<2||excess>30)return 0;
  return Math.min(7,(excess-2)*.75)*(1-Math.max(0,excess-20)*.1);
}
