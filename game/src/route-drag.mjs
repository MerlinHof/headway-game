// Pick by what is visibly under the finger, not the enlarged drop target.
export function routePress(stationGap,trackGap,handleGap,vehicleGap,touch){
  if(touch){
    if(handleGap<=10&&handleGap+2<stationGap&&handleGap<=trackGap+3&&vehicleGap>8)return 'end';
    if(stationGap<=10&&vehicleGap>6)return 'stop';
    if(vehicleGap<=10&&vehicleGap<=trackGap+4)return 'train';
    if(trackGap<=16&&(stationGap>15||trackGap+5<stationGap))return 'track';
    if(stationGap<=19)return 'stop';
    if(trackGap<=16)return 'track';
    if(vehicleGap<=19)return 'train';
    if(handleGap<=14)return 'end';
    return null;
  }
  if(handleGap<13&&stationGap>12&&vehicleGap===Infinity)return 'end';
  if(vehicleGap<17&&(stationGap===Infinity||vehicleGap<8||stationGap>11))return 'train';
  if(stationGap<21)return 'stop';
  if(trackGap<12)return 'track';
  return null;
}

export function departureDrag(anchor,stop,point,zoom,touch){
  const reach=touch?51:36, threshold=touch?20:24;
  if(Math.hypot(anchor.x-stop.x,anchor.y-stop.y)*zoom>reach)return false;
  const dx=point.x-anchor.x,dy=point.y-anchor.y;
  const sideways=Math.abs(dx*Math.sin(anchor.angle)-dy*Math.cos(anchor.angle))*zoom;
  return sideways>=threshold&&Math.hypot(point.x-stop.x,point.y-stop.y)*zoom>=threshold;
}

// Resolve once per distinct snapped edit, never for individual pointer samples.
// Release reuses the same immutable geometry; a newly snapped release can plan
// synchronously if no animation frame has painted it yet.
export function draftPlan(game,gesture){
  const draft=gesture.unhook??(gesture.changed?gesture:null);
  if(!draft)return null;
  const key=gesture.id+'/'+Number(draft.loop)+'/'+draft.ids.join('/');
  const cached=gesture.planned;
  if(cached?.game===game&&cached.base===game.geo&&cached.key===key)return cached.plan;
  const plan=game.planEdit(gesture.id,draft.ids,draft.loop,true);
  gesture.planned={game,base:game.geo,key,plan};
  return plan;
}
